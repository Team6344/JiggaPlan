/* SPDX-License-Identifier: GPL-3.0-only */
// Local Hub attachment policy. Beta 13 exposes policy/usage only; no binary
// upload, download or storage URL is exposed to HTTP clients. The admission
// guard below is designed for the later scoped upload feature.
import {randomUUID} from "node:crypto";
import {accessSync,constants,closeSync,fsyncSync,lstatSync,mkdirSync,openSync,readdirSync,renameSync,rmSync,statfsSync,writeSync} from "node:fs";
import {dirname,join,resolve} from "node:path";
import {StoreError} from "./store.js";
const MiB=1024*1024, META="attachment-storage-policy-v1", FLOOR=64*MiB;
const DEFAULTS=Object.freeze({maxFileMiB:10,totalMiB:1024});
const fail=(message,status=400)=>{throw new StoreError(message,status);};
function validated(data){
 if(!data||!Number.isInteger(data.maxFileMiB)||!Number.isInteger(data.totalMiB)||data.maxFileMiB<1||data.maxFileMiB>100||data.totalMiB<data.maxFileMiB||data.totalMiB>16384)fail("Choose 1–100 MiB per file and a total of at least that amount (maximum 16384 MiB)");
 return {maxFileMiB:data.maxFileMiB,totalMiB:data.totalMiB};
}
const safeInteger=b=>Number(b>BigInt(Number.MAX_SAFE_INTEGER)?BigInt(Number.MAX_SAFE_INTEGER):b);
function persistentAttachmentRoot(store){
 const file=store.db.prepare("PRAGMA database_list").all().find(row=>row.name==="main")?.file;
 return file?join(dirname(file),"attachments"):null;
}
export class AttachmentStorage{
 constructor(store,{root=persistentAttachmentRoot(store),diskSpace=statfsSync}={}){
  this.store=store;this.root=root?resolve(root):null;this.diskSpace=diskSpace;this.reservations=new Map();
 }
 admin(actor){const current=this.store.account(actor.username);if(!current?.active||current.role!=="admin")fail("Admin only",403);}
 policy(){const row=this.store.db.prepare("SELECT value FROM meta WHERE key=?").get(META);return row?validated(JSON.parse(row.value)):{...DEFAULTS};}
 // Fail closed on symlinks, directories and special files. Any abandoned
 // partial file still occupies quota; only the stopped-volume operator can
 // inspect/delete it. Never auto-delete existing or unrecognized data.
 safeRoot(){
  if(!this.root)fail("Attachment storage unavailable without a persistent appdata directory",503);
  mkdirSync(this.root,{mode:0o700,recursive:true});
  const st=lstatSync(this.root);
  if(!st.isDirectory()||st.isSymbolicLink()||(st.mode&0o077)!==0)fail("Attachment storage must be a private directory (mode 700)",503);
  accessSync(this.root,constants.R_OK|constants.W_OK|constants.X_OK);
  return this.root;
 }
 usage(){
  const root=this.safeRoot();
  let usedBytes=0,fileCount=0;
  const entries=readdirSync(root);
  if(entries.length>20000)fail("Attachment directory exceeds file-count inspection limit; ask the host operator to inspect storage",503);
  for(const entry of entries){
   const stat=lstatSync(join(root,entry));
   if(!stat.isFile()||stat.isSymbolicLink()||stat.nlink!==1)fail("Unexpected non-regular attachment entry; ask the host operator to inspect storage",503);
   if(!Number.isSafeInteger(stat.size)||usedBytes>Number.MAX_SAFE_INTEGER-stat.size)fail("Attachment storage size unavailable",503);
   usedBytes+=stat.size;fileCount++;
  }
  // This is intentionally conservative: bytes in .part files are included
  // in physical usage as well as their outstanding reservation.
  const reservedBytes=[...this.reservations.values()].reduce((n,r)=>n+r.size,0);
  const fs=this.diskSpace(root,{bigint:true}),diskFreeBytes=safeInteger(fs.bavail*fs.bsize);
  return {usedBytes,fileCount,reservedBytes,diskFreeBytes,diskReserveBytes:FLOOR};
 }
 status(actor){
  this.admin(actor);const p=this.policy(),caps={...p,uploadsEnabled:false,scope:"appdata/attachments",maxFileBytes:p.maxFileMiB*MiB,totalBytes:p.totalMiB*MiB};
  try{const u=this.usage();return {...caps,...u,available:true,remainingBytes:Math.max(0,Math.min(caps.totalBytes-u.usedBytes-u.reservedBytes,u.diskFreeBytes-FLOOR-u.reservedBytes))};}
  catch{return {...caps,available:false,usedBytes:null,fileCount:null,reservedBytes:null,diskFreeBytes:null,diskReserveBytes:FLOOR,remainingBytes:0};}
 }
 update(actor,data){
  this.admin(actor);const p=validated(data),old=this.policy(),u=this.usage();
  if([...this.reservations.values()].some(r=>r.size>p.maxFileMiB*MiB))fail("Per-file limit cannot be lowered while a larger transfer is reserved",409);
  if(p.totalMiB*MiB<u.usedBytes+u.reservedBytes)fail("Total limit cannot be below existing files and reserved space",409);
  if(p.maxFileMiB===old.maxFileMiB&&p.totalMiB===old.totalMiB)return this.status(actor);
  this.store.tx(()=>{
   this.store.setMeta(META,JSON.stringify(p));
   this.store.configAudit(actor.username,"attachment-storage-policy","attachments",old.maxFileMiB+" MiB/file, "+old.totalMiB+" MiB total → "+p.maxFileMiB+" MiB/file, "+p.totalMiB+" MiB total",[]);
  });
  return this.status(actor);
 }
 // Called before any future binary transfer. Do not make HTTP routes call
 // this until actor/record authorization, attachment metadata, epoch, and
 // client behavior are designed and reviewed. One Hub process owns /data.
 reserve(size){
  const p=this.policy();
  if(!Number.isSafeInteger(size)||size<1||size>p.maxFileMiB*MiB)fail("Attachment exceeds per-file limit or has no valid declared size",413);
  const u=this.usage();
  if(size>p.totalMiB*MiB-u.usedBytes-u.reservedBytes)fail("Attachment storage quota exhausted",413);
  if(size>u.diskFreeBytes-FLOOR-u.reservedBytes)fail("Insufficient free appdata space",507);
  const id=randomUUID();this.reservations.set(id,{size,writing:false});return id;
 }
 release(id){const r=this.reservations.get(id);if(r&&!r.writing)this.reservations.delete(id);}
 // Internal staged write primitive (no route). The generated key, never a
 // client filename/path, is the only resulting pathname. Bound bytes again
 // while reading and atomically publish only a complete file of exact size.
 async writeReserved(id,chunks){
  const reservation=this.reservations.get(id);
  if(!reservation||reservation.writing)fail("Invalid or consumed attachment reservation",409);
  let part,fd,owned=false;let written=0;
  reservation.writing=true;
  try{
   const root=this.safeRoot();
   part=join(root,id+".part");
   const final=join(root,id+".bin");
   fd=openSync(part,"wx",0o600);owned=true;
   for await(const chunk of chunks){
    if(!Buffer.isBuffer(chunk)&&!(chunk instanceof Uint8Array))fail("Invalid attachment chunk");
    if(chunk.byteLength>reservation.size-written)fail("Attachment exceeds declared size",413);
    let position=0;
    while(position<chunk.byteLength){const n=writeSync(fd,chunk,position,chunk.byteLength-position);if(n<=0)fail("Attachment write did not make progress",507);position+=n;}
    written+=chunk.byteLength;
   }
   if(written!==reservation.size)fail("Attachment size did not match declaration",400);
   fsyncSync(fd);closeSync(fd);fd=undefined;
   // UUID destination is internally generated and never reused.
   renameSync(part,final);owned=false;return {id,size:written};
  }finally{
   try{if(fd!==undefined)closeSync(fd);}finally{
    try{if(owned&&part)rmSync(part,{force:true});}finally{this.reservations.delete(id);}
   }
  }
 }
}
