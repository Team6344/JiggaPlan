/* SPDX-License-Identifier: GPL-3.0-only */
import assert from "node:assert/strict";
import {test} from "node:test";
import {mkdtempSync,readFileSync,writeFileSync,readdirSync,rmSync,lstatSync,symlinkSync,chmodSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {Store} from "../server/store.js";
import {AttachmentStorage} from "../server/attachment-storage.js";
import {makeServer} from "../server/index.js";
import {backupStopped,prepareRestoreStopped} from "../server/maintenance.js";
const MiB=1024*1024, password="fictional-storage-test-only";
const largeDisk=()=>({bavail:100000n,bsize:4096n});
const fixture=()=>mkdtempSync(join(tmpdir(),"jiggaplan-storage-"));
const status=(code)=>e=>e.status===code;
test("persistent Admin attachment policy, independent byte quotas and concurrent reservations, exact staged writes and failure cleanup",async()=>{
 const dir=fixture(),db=join(dir,"jiggaplan.sqlite");
 let s;
 try{
  s=new Store(db,{adminPassword:password,demo:true});const admin=s.authenticate("coach",password).account;
  let storage=new AttachmentStorage(s,{diskSpace:largeDisk});
  let info=storage.status(admin);
  assert.equal(info.maxFileMiB,10);assert.equal(info.totalMiB,1024);assert.equal(info.usedBytes,0);assert.equal(info.uploadsEnabled,false);assert.equal(info.scope,"appdata/attachments");
  assert.equal(lstatSync(join(dir,"attachments")).mode&0o777,0o700);
  assert.throws(()=>storage.update(admin,{maxFileMiB:0,totalMiB:1}),status(400));
  assert.throws(()=>storage.update(admin,{maxFileMiB:1,totalMiB:0}),status(400));
  assert.throws(()=>storage.update(admin,{maxFileMiB:101,totalMiB:1024}),status(400));
  assert.throws(()=>storage.update(admin,{maxFileMiB:1,totalMiB:16385}),status(400));
  assert.throws(()=>storage.update(admin,{maxFileMiB:1.5,totalMiB:10}),status(400));
  storage.update(admin,{maxFileMiB:1,totalMiB:2});
  assert.throws(()=>storage.reserve(MiB+1),status(413));assert.throws(()=>storage.reserve(0),status(413));assert.throws(()=>storage.reserve(NaN),status(413));
  const a=storage.reserve(MiB),b=storage.reserve(MiB);
  assert.equal(storage.status(admin).reservedBytes,2*MiB);assert.equal(storage.status(admin).remainingBytes,0);
  assert.throws(()=>storage.reserve(1),status(413));
  assert.throws(()=>storage.update(admin,{maxFileMiB:1,totalMiB:1}),status(409));
  const actual=Buffer.alloc(MiB,25),one=await storage.writeReserved(a,[actual.subarray(0,13),actual.subarray(13)]);
  assert.equal(one.size,MiB);const final=join(dir,"attachments",one.id+".bin");assert.deepEqual(readFileSync(final),actual);assert.equal(lstatSync(final).mode&0o777,0o600);
  assert.equal(storage.status(admin).usedBytes,MiB);assert.equal(storage.status(admin).reservedBytes,MiB);
  async function* failedStream(){yield Buffer.alloc(256,1);throw new Error("connection closed");}
  await assert.rejects(()=>storage.writeReserved(b,failedStream()),/connection closed/);
  assert.deepEqual(readdirSync(join(dir,"attachments")),[one.id+".bin"]);
  assert.equal(storage.status(admin).reservedBytes,0);assert.equal(storage.status(admin).remainingBytes,MiB);
  const c=storage.reserve(2);await assert.rejects(()=>storage.writeReserved(c,[Buffer.alloc(3)]),status(413));
  const d=storage.reserve(2);await assert.rejects(()=>storage.writeReserved(d,[Buffer.alloc(1)]),status(400));
  const e=storage.reserve(2);storage.release(e);assert.equal(storage.status(admin).reservedBytes,0);
  assert.equal(storage.status(admin).fileCount,1);
  // Physical partial bytes after a crashed process count conservatively and
  // are not deleted by normal startup. The operator owns cleanup.
  writeFileSync(join(dir,"attachments","abandoned.part"),Buffer.alloc(25),{mode:0o600});
  const originalEpoch=s.epoch(),originalRecords=s.records(),originalCursor=s.cursor();
  s.close();s=new Store(db);storage=new AttachmentStorage(s,{diskSpace:largeDisk});
  assert.equal(storage.status(admin).usedBytes,MiB+25);assert.equal(storage.status(admin).maxFileMiB,1);assert.equal(storage.status(admin).totalMiB,2);
  assert.throws(()=>storage.reserve(MiB),status(413));assert.deepEqual(s.records(),originalRecords);assert.equal(s.epoch(),originalEpoch);assert.equal(s.cursor(),originalCursor);
  assert.equal(s.db.prepare("SELECT COUNT(*) n FROM config_audit WHERE action='attachment-storage-policy'").get().n,1);
  assert.ok(!Object.hasOwn(s.export(admin),"attachments"));
 }finally{if(s)s.close();rmSync(dir,{recursive:true,force:true});}
});
test("actual disk-space reserve, private directory policy, unexpected entries refused and appdata-only placement",()=>{
 const dir=fixture(),s=new Store(join(dir,"jiggaplan.sqlite"),{adminPassword:password,demo:true});
 try{
  const admin=s.authenticate("coach",password).account;
  const storage=new AttachmentStorage(s,{diskSpace:()=>({bavail:16384n,bsize:4096n})});
  assert.equal(storage.status(admin).remainingBytes,0);assert.throws(()=>storage.reserve(1),status(507));
  const root=join(dir,"attachments");chmodSync(root,0o755);
  assert.equal(storage.status(admin).available,false);assert.throws(()=>storage.reserve(1),status(503));chmodSync(root,0o700);
  symlinkSync(join(dir,"jiggaplan.sqlite"),join(root,"untrusted"));assert.equal(storage.status(admin).available,false);assert.throws(()=>storage.reserve(1),status(503));rmSync(join(root,"untrusted"));
  assert.equal(storage.status(admin).available,true);assert.deepEqual(readdirSync(root),[]);
 }finally{s.close();rmSync(dir,{recursive:true,force:true});}
});
test("HTTP Admin-only quota endpoints; no file upload/download route or public access; durable config and full stopped appdata restore",async()=>{
 const dir=fixture(),source=join(dir,"source"),file=join(source,"jiggaplan.sqlite"),backup=join(dir,"backup"),restored=join(dir,"restore");
 let s,server;
 try{
  s=new Store(file,{adminPassword:password,demo:true});const login=s.authenticate("coach",password),admin=login.account;
  s.createAccount(admin,{username:"cad-student",role:"student",workspaceId:"ws-cad",password});
  s.createAccount(admin,{username:"test-mentor",role:"coach",password});
  const student=s.authenticate("cad-student",password),coach=s.authenticate("test-mentor",password);
  server=makeServer(s);await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port;
  const req=(path,token,method="GET",body)=>fetch(origin+path,{method,headers:{...(token?{Authorization:"Bearer "+token}:{}),...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{})});
  for(const token of [student.token,coach.token]){
   assert.equal((await req("/api/attachment-storage",token)).status,403);
   assert.equal((await req("/api/attachment-storage",token,"POST",{maxFileMiB:1,totalMiB:1})).status,403);
  }
  assert.equal((await req("/api/attachment-storage",null)).status,401);
  const initial=await (await req("/api/attachment-storage",login.token)).json();
  assert.equal(initial.available,true);assert.equal(initial.usedBytes,0);assert.equal(initial.uploadsEnabled,false);
  const updated=await req("/api/attachment-storage",login.token,"POST",{maxFileMiB:2,totalMiB:20});assert.equal(updated.status,200);
  assert.equal((await updated.json()).totalMiB,20);
  assert.equal((await req("/api/attachments",login.token,"POST",{data:"ignored"})).status,404);
  assert.equal((await req("/api/attachments/demo",login.token)).status,404);
  writeFileSync(join(source,"attachments","fixture.bin"),Buffer.from([1,2,3]),{mode:0o600});
  assert.equal((await req("/attachments/fixture.bin",login.token)).status,404);
  const state=await (await req("/api/attachment-storage",login.token)).json();assert.equal(state.usedBytes,3);assert.equal(state.fileCount,1);
  const oldEpoch=s.epoch(),records=s.records(),cursor=s.cursor();
  await new Promise(r=>server.close(r));server=null;s.close();s=null;
  backupStopped(source,backup);const recovered=prepareRestoreStopped(backup,restored);assert.notEqual(recovered.epoch,oldEpoch);
  s=new Store(join(restored,"jiggaplan.sqlite"));
  const a=new AttachmentStorage(s);const restoredStatus=a.status(admin);
  assert.equal(restoredStatus.maxFileMiB,2);assert.equal(restoredStatus.totalMiB,20);assert.equal(restoredStatus.usedBytes,3);assert.deepEqual(readFileSync(join(restored,"attachments","fixture.bin")),Buffer.from([1,2,3]));
  assert.deepEqual(s.records(),records);assert.equal(s.cursor(),cursor);
  assert.throws(()=>s.session(login.token));assert.equal(s.account("cad-student").role,"lead");
 }finally{if(server)await new Promise(r=>server.close(r));if(s)s.close();rmSync(dir,{recursive:true,force:true});}
});
