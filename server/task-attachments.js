/* SPDX-License-Identifier: GPL-3.0-only */
import {createHash} from "node:crypto";
import {constants, openSync, closeSync, fstatSync, createReadStream, rmSync} from "node:fs";
import {join} from "node:path";
import {canEdit,canApprove} from "../web/model.js";
import {StoreError} from "./store.js";
const MAX_HISTORY=50000, MAX_TASK_FILES=12, MAX_METADATA=20000;
const idPattern=/^[a-zA-Z0-9-]{1,100}$/;
const filePattern=/^[a-z0-9]{8}-[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{12}$/i;
const types={pdf:"application/pdf",jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",txt:"text/plain"};
const fail=(message,status=400)=>{throw new StoreError(message,status);};
function metadata(name,size){
 if(typeof name!=="string"||!/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}$/.test(name)||name.includes("..")||!Object.hasOwn(types,name.split(".").at(-1).toLowerCase())||!name.includes("."))fail("Use a PDF, JPEG, PNG or TXT file with a simple filename");
 if(!Number.isSafeInteger(size)||size<1)fail("Invalid file size");
 return {name,size,mime:types[name.split(".").at(-1).toLowerCase()]};
}
function verifyPrefix(mime,prefix){
 const p=Buffer.from(prefix);
 if(mime==="application/pdf"&&p.subarray(0,5).toString("ascii")!=="%PDF-"||
    mime==="image/jpeg"&&!(p[0]===255&&p[1]===216&&p[2]===255)||
    mime==="image/png"&&!p.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))fail("File contents do not match the selected extension",415);
}
function validateText(s){if(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(s))fail("Text attachments must contain UTF-8 text",415);}
function publicRow(r){return {id:r.id,name:r.name,mime:r.mime,size:r.size,stamp:r.stamp,uploader:r.uploader};}
export class TaskAttachments{
 constructor(store,storage){
  this.store=store;this.storage=storage;
  store.db.exec("CREATE TABLE IF NOT EXISTS task_attachments(id TEXT PRIMARY KEY, epoch TEXT NOT NULL, record_id TEXT NOT NULL, name TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, sha256 TEXT NOT NULL, uploader TEXT NOT NULL, stamp TEXT NOT NULL); CREATE INDEX IF NOT EXISTS task_attachments_record ON task_attachments(epoch,record_id);");
 }
 task(token,context,write=false){
  const {recordId,epoch,rev}=context;
  const actor=this.store.session(token);
  if(typeof recordId!=="string"||!idPattern.test(recordId)||typeof epoch!=="string"||!Number.isSafeInteger(rev)||rev<1)fail("Invalid task attachment request");
  if(epoch!==this.store.epoch())fail("Dataset changed; sync and reload the task",409);
  const r=this.store.get(recordId);
  if(!r||r.kind!=="task"||!canEdit(actor,r))fail("Task not available in this account's workspace",403);
  if(r.rev!==rev)fail("Task changed; sync and reload the task",409);
  if(write&&["approved","submitted","archived"].includes(r.status))fail("Return reviewed work before changing attachments",409);
  return {actor,r};
 }
 rows(context){return this.store.db.prepare("SELECT * FROM task_attachments WHERE epoch=? AND record_id=? ORDER BY stamp,id").all(context.epoch,context.recordId);}
 list(token,context){
  const {actor,r}=this.task(token,context);
  const policy=this.storage.policy(),files=this.rows(context).map(x=>({...publicRow(x),canRemove:!["approved","submitted"].includes(r.status)&&(canApprove(actor)||actor.username===x.uploader)}));
  let available=true;try{this.storage.usage();}catch{available=false;}
  return {files,available,maxFileBytes:policy.maxFileMiB*1024*1024,canUpload:available&&!["approved","submitted"].includes(r.status)&&files.length<MAX_TASK_FILES};
 }
 bump(r,actor,action){
  if(this.store.cursor()>=MAX_HISTORY)fail("History limit reached; export/archive in a separate dataset",409);
  const next={...r,rev:r.rev+1,updated:new Date().toISOString(),approvalBasis:{}};
  // No attachment names or IDs are added to general record/delta/history JSON.
  this.store.putRecord(next);this.store.event(next,actor.username,action,"Task attachment changed");return next;
 }
 async upload(token,context,{name,size},chunks){
  this.task(token,context,true);
  const m=metadata(name,size);
  if(this.rows(context).length>=MAX_TASK_FILES||Number(this.store.db.prepare("SELECT COUNT(*) n FROM task_attachments").get().n)>=MAX_METADATA)fail("Attachment count limit reached",409);
  const id=this.storage.reserve(size),hash=createHash("sha256"),prefix=Buffer.alloc(8);
  let prefixLength=0,finished=false;
  const decoder=m.mime==="text/plain"?new TextDecoder("utf-8",{fatal:true}):null;
  async function* checked(){
   for await(const chunk of chunks){
    if(prefixLength<8){const n=Math.min(8-prefixLength,chunk.byteLength);Buffer.from(chunk).copy(prefix,prefixLength,0,n);prefixLength+=n;}
    if(decoder){let text;try{text=decoder.decode(chunk,{stream:true});}catch{fail("Text attachments must contain UTF-8 text",415);}validateText(text);}
    hash.update(chunk);yield chunk;
   }
   verifyPrefix(m.mime,prefix.subarray(0,prefixLength));
   if(decoder){let tail;try{tail=decoder.decode();}catch{fail("Text attachments must contain UTF-8 text",415);}validateText(tail);}
  }
  try{
   await this.storage.writeReserved(id,checked());finished=true;
   const digest=hash.digest("hex");
   return this.store.tx(()=>{
    const {actor,r}=this.task(token,context,true); // includes session/scope/epoch/revision recheck after streaming
    if(this.rows(context).length>=MAX_TASK_FILES||Number(this.store.db.prepare("SELECT COUNT(*) n FROM task_attachments").get().n)>=MAX_METADATA)fail("Attachment count limit reached",409);
    const row={id,epoch:context.epoch,record_id:r.id,...m,sha256:digest,uploader:actor.username,stamp:new Date().toISOString()};
    this.store.db.prepare("INSERT INTO task_attachments VALUES(?,?,?,?,?,?,?,?,?)").run(id,row.epoch,row.record_id,m.name,m.mime,m.size,digest,row.uploader,row.stamp);
    return {file:publicRow(row),record:this.bump(r,actor,"attachment-add")};
   });
  }catch(e){if(finished)try{rmSync(join(this.storage.safeRoot(),id+".bin"),{force:true});}catch{}throw e;}
  finally{this.storage.release(id);}
 }
 row(context,id){
  if(typeof id!=="string"||!filePattern.test(id))fail("Invalid attachment ID");
  const row=this.store.db.prepare("SELECT * FROM task_attachments WHERE id=? AND epoch=? AND record_id=?").get(id,context.epoch,context.recordId);
  if(!row)fail("Attachment not found",404);return row;
 }
 download(token,context,id){
  this.task(token,context);
  const row=this.row(context,id);metadata(row.name,row.size);
  const path=join(this.storage.safeRoot(),row.id+".bin");
  let fd;
  try{
   fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW);
   const stat=fstatSync(fd);if(!stat.isFile()||stat.nlink!==1||stat.size!==row.size)fail("Attachment storage unavailable; ask Admin to inspect backup",503);
   return {file:publicRow(row),stream:createReadStream(path,{fd,autoClose:true})};
  }catch(e){if(fd!==undefined)closeSync(fd);if(e instanceof StoreError)throw e;fail("Attachment storage unavailable; ask Admin to inspect backup",503);}
 }
 remove(token,context,id){
  const result=this.store.tx(()=>{
   const {actor,r}=this.task(token,context,true),row=this.row(context,id);
   if(!canApprove(actor)&&actor.username!==row.uploader)fail("Coach/Admin or the uploading account may remove this file",403);
   this.store.db.prepare("DELETE FROM task_attachments WHERE id=?").run(row.id);
   return {record:this.bump(r,actor,"attachment-remove")};
  });
  // Remove metadata first: if unlink fails, private unlinked bytes still count
  // toward quota and require stopped-volume operator inspection.
  try{rmSync(join(this.storage.safeRoot(),id+".bin"),{force:true});}catch{}
  return result;
 }
}
