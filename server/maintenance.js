/* SPDX-License-Identifier: GPL-3.0-only */
// Offline host operator only. Not imported by the HTTP server.
import { DatabaseSync } from "node:sqlite";
import { randomBytes, randomUUID, scryptSync, createHash } from "node:crypto";
import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readSync, realpathSync, rmSync, openSync, closeSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
const dbName="jiggaplan.sqlite", aliasPattern=/^[a-z0-9_-]{3,40}$/;
const fail=m=>{throw new Error(m);};
function absolutePath(p){if(typeof p!=="string"||!isAbsolute(p))fail("Use an absolute path");return resolve(p);}
function regularFile(p){if(!existsSync(p)||!lstatSync(p).isFile())fail("Expected an existing regular SQLite file");return realpathSync(p);}
function integrity(db){
 const checks=db.prepare("PRAGMA integrity_check").all();
 if(checks.length!==1||Object.values(checks[0])[0]!=="ok")fail("SQLite integrity check failed");
 for(const table of ["meta","accounts","sessions","records","events","ops","custom_views","account_views","account_scopes","config_audit"]){if(!db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table))fail("Not a supported initialized JiggaPlan database");}
 if(!db.prepare("SELECT value FROM meta WHERE key='epoch'").get()?.value||!db.prepare("SELECT username FROM accounts WHERE role='admin'").get())fail("Not an initialized JiggaPlan database");
}
function openExisting(file, action){
 file=regularFile(absolutePath(file));
 const db=new DatabaseSync(file);
 try{
  db.exec("PRAGMA busy_timeout=3000; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON; BEGIN IMMEDIATE");
  try{integrity(db);const result=action(db);db.exec("COMMIT");return result;}catch(e){db.exec("ROLLBACK");throw e;}
 }finally{db.close();}
}
function audit(db,action,target,summary,affected){db.prepare("INSERT INTO config_audit(actor,stamp,action,target,summary,affected) VALUES(?,?,?,?,?,?)").run("offline-maintenance",new Date().toISOString(),action,target,summary,JSON.stringify(affected));}
export function resetAdmin(file,alias,password){
 if(typeof alias!=="string"||!aliasPattern.test(alias))fail("Use the exact existing Admin alias");
 if(typeof password!=="string"||password.length<12||password.length>128||/[\r\n\0]/.test(password))fail("Use a unique password of 12–128 characters (single line)");
 const salt=randomBytes(16).toString("hex"),hash=salt+":"+scryptSync(password,salt,32).toString("hex");
 return openExisting(file,db=>{
  const account=db.prepare("SELECT username,role,active FROM accounts WHERE username=?").get(alias);
  if(!account||account.role!=="admin"||account.active!==1)fail("Recovery requires an existing active Admin; no account created or promoted");
  db.prepare("UPDATE accounts SET password=? WHERE username=?").run(hash,alias);
  db.prepare("DELETE FROM sessions WHERE username=?").run(alias);
  audit(db,"offline-admin-password-reset",alias,"Existing Admin password reset offline; sessions revoked",[alias]);
  return {alias};
 });
}
function inspectTree(p){
 const st=lstatSync(p);
 if(st.isSymbolicLink()||(!st.isFile()&&!st.isDirectory()))fail("Backup does not accept symlinks or special files");
 if(st.isDirectory())for(const n of readdirSync(p))inspectTree(join(p,n));
}
function checkNewDestination(source,dest){
 source=absolutePath(source);dest=absolutePath(dest);
 if(!existsSync(source)||!lstatSync(source).isDirectory())fail("Source must be an existing appdata/backup directory");
 inspectTree(source);source=realpathSync(source);
 const parent=realpathSync(dirname(dest));dest=join(parent,basename(dest));
 const rel=relative(source,dest);
 if(!rel||(!rel.startsWith(".."+"/")&&rel!==".."&&!isAbsolute(rel)))fail("Destination must be outside the source directory");
 if(existsSync(dest))fail("Destination already exists; choose a fresh directory");
 regularFile(join(source,dbName));
 return {source,dest};
}
function validateAttachmentBackup(db,root){
 if(!db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='task_attachments'").get())return;
 const epoch=db.prepare("SELECT value FROM meta WHERE key='epoch'").get()?.value;
 const rows=db.prepare("SELECT id,size,sha256 FROM task_attachments WHERE epoch=?").all(epoch);
 for(const row of rows){
  if(!/^[a-f0-9-]{36}$/.test(row.id)||!Number.isSafeInteger(row.size)||row.size<1||row.size>100*1024*1024||!/^[a-f0-9]{64}$/.test(row.sha256))fail("Invalid attachment metadata");
  const path=join(root,"attachments",row.id+".bin");
  if(!existsSync(path)||!lstatSync(path).isFile()||lstatSync(path).size!==row.size)fail("Attachment bytes missing or incomplete");
  const fd=openSync(path,"r"),hash=createHash("sha256"),buf=Buffer.alloc(65536);
  try{let n;while((n=readSync(fd,buf,0,buf.length,null))>0)hash.update(buf.subarray(0,n));}finally{closeSync(fd);}
  if(hash.digest("hex")!==row.sha256)fail("Attachment checksum mismatch");
 }
}
function copyChecked(source,dest,restore){
 ({source,dest}=checkNewDestination(source,dest));
 // Exclusive fresh directory; never modify source or overwrite existing appdata.
 mkdirSync(dest,{mode:0o700});
 try{
  for(const n of readdirSync(source))cpSync(join(source,n),join(dest,n),{recursive:true,errorOnExist:true,force:false,preserveTimestamps:true});
  chmodSync(dest,0o700);
  const result=openExisting(join(dest,dbName),db=>{
   validateAttachmentBackup(db,dest);
   if(!restore)return {directory:dest};
   const previousEpoch=db.prepare("SELECT value FROM meta WHERE key='epoch'").get()?.value,epoch=randomUUID();
   if(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='task_attachments'").get())db.prepare("UPDATE task_attachments SET epoch=? WHERE epoch=?").run(epoch,previousEpoch);
   db.prepare("UPDATE meta SET value=? WHERE key='epoch'").run(epoch);
   db.exec("DELETE FROM sessions; DELETE FROM ops;");
   audit(db,"offline-full-restore","dataset","Prepared stopped-volume restore; epoch rotated and sessions revoked",[]);
   return{directory:dest,epoch};
  });
  return result;
 }catch(e){rmSync(dest,{recursive:true,force:true});throw e;}
}
export function backupStopped(source,dest){return copyChecked(source,dest,false);}
export function prepareRestoreStopped(source,dest){return copyChecked(source,dest,true);}
function readPassword(){
 // No password in args, environment, output, or shell history. Cap memory even
 // if the caller accidentally pipes a file instead of a single line.
 const buf=Buffer.alloc(1025);let total=0;
 try{while(total<buf.length){const n=readSync(0,buf,total,buf.length-total,null);if(!n)break;total+=n;}
  if(total>=buf.length)fail("Password input too long");
  return buf.subarray(0,total).toString("utf8").replace(/\r?\n$/,"");
 }finally{buf.fill(0);}
}
function main(argv){
 const [command,a,b,flag,...rest]=argv;
 if(rest.length||flag!=="--stopped"||!a||!b)fail("Stop the Hub first. Usage: reset-admin ABS_DB EXISTING_ALIAS --stopped (password stdin only); backup ABS_APPDATA ABS_NEW_DIR --stopped; prepare-restore ABS_BACKUP ABS_NEW_DIR --stopped");
 if(command==="reset-admin"){const result=resetAdmin(a,b,readPassword());console.log("Existing Admin password reset; sessions revoked for "+result.alias);}
 else if(command==="backup"){backupStopped(a,b);console.log("Complete stopped-volume backup prepared: "+b);}
 else if(command==="prepare-restore"){prepareRestoreStopped(a,b);console.log("Restored staging directory validated, epoch rotated, sessions revoked: "+b+"; keep Hub stopped until switching the mount.");}
 else fail("Unknown offline maintenance command");
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){try{main(process.argv.slice(2));}catch(e){console.error("Offline maintenance failed: "+e.message);process.exitCode=1;}}
