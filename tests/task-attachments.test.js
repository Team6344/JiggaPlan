/* SPDX-License-Identifier: GPL-3.0-only */
import assert from "node:assert/strict";
import {test} from "node:test";
import {mkdtempSync,rmSync,readdirSync,writeFileSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {Store} from "../server/store.js";
import {AttachmentStorage} from "../server/attachment-storage.js";
import {TaskAttachments} from "../server/task-attachments.js";
import {makeServer} from "../server/index.js";
import {backupStopped,prepareRestoreStopped} from "../server/maintenance.js";
const pw="fictional-attachment-test-password",pdf=Buffer.from("%PDF-1.4\nfictional drawing\n%%EOF\n"),png=Buffer.from([137,80,78,71,13,10,26,10,0]),recordId="b3-drawing";
function fixture(){
 const root=mkdtempSync(join(tmpdir(),"plan-task-files-")),dir=join(root,"source"),store=new Store(join(dir,"jiggaplan.sqlite"),{adminPassword:pw,demo:true}),admin=store.authenticate("coach",pw);
 for(const [username,workspaceId] of [["cad-a","ws-cad"],["cad-b","ws-cad"],["outside","ws-mechanical"]])store.createAccount(admin.account,{username,role:"student",workspaceId,password:pw});
 return {root,dir,store,admin,a:store.authenticate("cad-a",pw),b:store.authenticate("cad-b",pw),outside:store.authenticate("outside",pw)};
}
const context=(store)=>({recordId,epoch:store.epoch(),rev:store.get(recordId).rev});
const url=(s,suffix="",params={},ctx=context(s))=>"/api/task-attachments"+suffix+"?"+new URLSearchParams({...ctx,...params});
const status=n=>e=>e.status===n;
async function listen(s){const server=makeServer(s);await new Promise(r=>server.listen(0,"127.0.0.1",r));return {server,request:(path,token,method="GET",body)=>fetch("http://127.0.0.1:"+server.address().port+path,{method,headers:{...(token?{Authorization:"Bearer "+token}:{}),...(body?{"Content-Type":"application/octet-stream"}:{})},body})};}
test("actual HTTP attached files are scoped, revision-checked, private, retained on approval and restart; full-volume restore, portable epoch isolation",async()=>{
 const f=fixture(),{root,dir,admin,a,b,outside}=f;let s=f.store,server,req;
 try{
  ({server,request:req}=await listen(s));
  assert.equal((await req(url(s),outside.token)).status,403);assert.equal((await req(url(s),null)).status,401);
  const original=context(s),upload=await req(url(s,"",{name:"Drawing A.pdf",size:pdf.length}),a.token,"POST",pdf);
  assert.equal(upload.status,201);const created=await upload.json();assert.equal(created.record.rev,original.rev+1);assert.equal(s.get(recordId).status,"in-progress");
  const id=created.file.id;assert.equal(created.file.name,"Drawing A.pdf");
  assert.equal((await req(url(s,"",{name:"stale.pdf",size:pdf.length},original),a.token,"POST",pdf)).status,409);
  assert.equal((await req(url(s,"/download",{id}),outside.token)).status,403);
  assert.equal((await req("/attachments/"+id+".bin",a.token)).status,404);
  const response=await req(url(s,"/download",{id}),b.token);assert.equal(response.status,200);assert.equal(response.headers.get("content-type"),"application/octet-stream");assert.match(response.headers.get("content-disposition"),/^attachment;/);assert.equal(response.headers.get("cache-control"),"no-store");assert.deepEqual(Buffer.from(await response.arrayBuffer()),pdf);
  const list=await (await req(url(s),b.token)).json();assert.equal(list.files.length,1);assert.equal(list.files[0].canRemove,false);
  assert.equal((await req(url(s,"/remove",{id}),b.token,"POST")).status,403);
  assert.equal((await req(url(s,"",{name:"bad.pdf",size:png.length}),a.token,"POST",png)).status,415);
  assert.equal((await req(url(s,"",{name:"../bad.pdf",size:pdf.length}),a.token,"POST",pdf)).status,400);
  assert.equal((await req(url(s,"",{name:"bad.html",size:pdf.length}),a.token,"POST",pdf)).status,400);
  assert.equal((await req(url(s,"",{name:"bad.pdf",size:pdf.length+1}),a.token,"POST",pdf)).status,400);
  assert.equal(readdirSync(join(dir,"attachments")).length,1);
  // Follow normal checklist/complete operations; attachment metadata is not
  // part of general record JSON, yet remains associated through revisions.
  const r=s.get(recordId);for(let i=0;i<r.checklist.length;i++)if(!s.get(recordId).checklist[i].done){const c=context(s);assert.equal(s.operate(a.account,{opId:"check-"+i,recordId,epoch:c.epoch,baseRev:c.rev,action:"checklist",fields:{checklistIndex:i,checked:true}}).ok,true);}
  let c=context(s);assert.equal(s.operate(a.account,{opId:"complete-file-task",recordId,epoch:c.epoch,baseRev:c.rev,action:"complete",reviewBasis:Object.fromEntries(s.get(recordId).links.map(k=>[k,s.get(k).rev]))}).ok,true);
  assert.equal(s.get(recordId).status,"approved");
  assert.equal((await req(url(s,"/remove",{id}),admin.token,"POST")).status,409);
  assert.equal((await req(url(s,"",{name:"new.pdf",size:pdf.length}),admin.token,"POST",pdf)).status,409);
  const approvedList=await (await req(url(s),a.token)).json();assert.equal(approvedList.canUpload,false);assert.equal(approvedList.files[0].id,id);
  assert.equal(JSON.stringify(s.pull(0,"")).includes("Drawing A.pdf"),false);
  const oldEpoch=s.epoch(),backup=s.export(admin.account);
  await new Promise(r=>server.close(r));server=null;s.close();s=null;
  backupStopped(dir,join(root,"backup"));
  const backupFile=join(root,"backup","attachments",id+".bin"),tampered=Buffer.from(pdf);tampered[tampered.length-1]^=1;writeFileSync(backupFile,tampered);
  assert.throws(()=>prepareRestoreStopped(join(root,"backup"),join(root,"corrupt")),/Attachment checksum mismatch/);writeFileSync(backupFile,pdf);
  prepareRestoreStopped(join(root,"backup"),join(root,"restored"));
  s=new Store(join(root,"restored","jiggaplan.sqlite"),{adminPassword:pw});({server,request:req}=await listen(s));assert.notEqual(s.epoch(),oldEpoch);
  const restoredAdmin=s.authenticate("coach",pw);const restoredList=await(await req(url(s),restoredAdmin.token)).json();assert.equal(restoredList.files[0].id,id);
  assert.equal((await req(url(s,"/download",{id},{...context(s),epoch:oldEpoch}),restoredAdmin.token)).status,409);
  assert.deepEqual(Buffer.from(await (await req(url(s,"/download",{id}),restoredAdmin.token)).arrayBuffer()),pdf);
  s.restore(restoredAdmin.account,backup,"REPLACE TEST DATA");
  assert.equal((await (await req(url(s),restoredAdmin.token)).json()).files.length,0);
  assert.equal((await req(url(s,"/download",{id}),restoredAdmin.token)).status,404);
  assert.equal(readFileSync(join(root,"restored","attachments",id+".bin")).equals(pdf),true);
 }finally{if(server)await new Promise(r=>server.close(r));if(s)s.close();rmSync(root,{recursive:true,force:true});}
});
test("reservation concurrency and exact stream enforcement; revoke account/scope midstream; staged failures remove private files",async()=>{
 const f=fixture(),{root,dir,store:s,admin,a}=f,storage=new AttachmentStorage(s),files=new TaskAttachments(s,storage);
 try{
  storage.update(admin.account,{maxFileMiB:1,totalMiB:1});
  const chunk=Buffer.alloc(700000,65),ctx=context(s);
  let release,started;const gate=new Promise(r=>release=r),entered=new Promise(r=>started=r);
  async function* slow(){started();await gate;yield chunk;}
  const first=files.upload(a.token,ctx,{name:"notes.txt",size:chunk.length},slow());await entered;
  await assert.rejects(files.upload(a.token,ctx,{name:"other.txt",size:chunk.length},[chunk]),status(413));
  s.editAccount(admin.account,{username:"cad-a",role:"student",workspaceId:"ws-mechanical"});
  release();await assert.rejects(first,status(403));assert.equal(storage.usage().usedBytes,0);assert.equal(storage.usage().reservedBytes,0);
  s.editAccount(admin.account,{username:"cad-a",role:"student",workspaceId:"ws-cad"});
  await assert.rejects(files.upload(a.token,ctx,{name:"short.txt",size:10},[Buffer.from("x")]),status(400));
  await assert.rejects(files.upload(a.token,ctx,{name:"oversize.txt",size:2},[Buffer.from("xxx")]),status(413));
  await assert.rejects(files.upload(a.token,ctx,{name:"large.pdf",size:1024*1024+1},[pdf]),status(413));
  await assert.rejects(files.upload(a.token,ctx,{name:"bad.txt",size:3},[Buffer.from([0,1,2])]),status(415));
  assert.equal(storage.usage().usedBytes,0);
  const uploaded=await files.upload(a.token,ctx,{name:"notes.txt",size:chunk.length},[chunk]);
  assert.equal(storage.usage().usedBytes,chunk.length);
  files.remove(a.token,context(s),uploaded.file.id);
  assert.equal(storage.usage().usedBytes,0);assert.equal(readdirSync(join(dir,"attachments")).length,0);
 }finally{s.close();rmSync(root,{recursive:true,force:true});}
});
