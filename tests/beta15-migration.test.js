/* SPDX-License-Identifier: GPL-3.0-only */
import assert from "node:assert/strict";
import {test} from "node:test";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
import {Store} from "../server/store.js";
import {makeServer} from "../server/index.js";
import {backupStopped,prepareRestoreStopped} from "../server/maintenance.js";

test("exact Beta14 appdata with files/short credentials/alert state upgrades and recovers", {skip:!process.env.BETA14_SOURCE},async()=>{
 const previous=process.env.BETA14_SOURCE,root=mkdtempSync(join(tmpdir(),"plan15-migrate-")),dir=join(root,"data"),db=join(dir,"jiggaplan.sqlite");
 const {Store:OldStore}=await import(pathToFileURL(join(previous,"server/store.js")));
 const {makeServer:oldServer}=await import(pathToFileURL(join(previous,"server/index.js")));
 const pass="fictional-admin-password",short="shortcad",bytes=Buffer.from("Fictional previous-season material\n");
 let store,server,origin;
 async function start(ctor,serve,file){store=new ctor(file,{adminPassword:pass,demo:true});server=serve(store);await new Promise(r=>server.listen(0,"127.0.0.1",r));origin="http://127.0.0.1:"+server.address().port;}
 async function stop(){if(server){await new Promise(r=>server.close(r));server=null;}if(store){store.close();store=null;}}
 async function api(path,token,{method="GET",json,binary}={}){return fetch(origin+path,{method,headers:{...(token?{Authorization:"Bearer "+token}:{}),...(binary?{"Content-Type":"application/octet-stream"}:json?{"Content-Type":"application/json"}:{})},body:binary??(json?JSON.stringify(json):undefined)});}
 const q=(r,epoch,extra={})=>new URLSearchParams({recordId:r.id,epoch,rev:String(r.rev),...extra}).toString();
 try{
  await start(OldStore,oldServer,db);const oldAdmin=store.authenticate("coach",pass),admin=oldAdmin.account;
  store.createAccount(admin,{username:"cad-group",role:"student",workspaceIds:["ws-cad"],password:short});const oldCad=store.authenticate("cad-group",short);
  let epoch=store.epoch(),r=store.get("b3-drawing");assert.ok(store.operate(admin,{opId:"rc-prior-assignment",recordId:r.id,baseRev:r.rev,epoch,action:"assign",fields:{owner:{type:"workspace",workspaceId:"ws-cad"}}}).ok);
  r=store.get(r.id);
  let res=await api("/api/attachment-storage",oldAdmin.token,{method:"POST",json:{maxFileMiB:8,totalMiB:256}});assert.equal(res.status,200);
  res=await api("/api/task-attachments?"+q(r,epoch,{name:"prior.txt",size:String(bytes.length)}),oldCad.token,{method:"POST",binary:bytes});assert.equal(res.status,201);const uploaded=await res.json(),file=uploaded.file.id;r=uploaded.record;
  const a=store.alerts(oldCad.account),event=a.feed.find(e=>e.id===r.id&&e.type==="assigned");assert.ok(event);
  const alerts=store.alerts(oldCad.account,{epoch,scope:a.scope,eventIds:[event.eventId]}),before=store.export(admin);
  const hashes=store.db.prepare("SELECT * FROM accounts ORDER BY username").all();
  await stop();
  await start(Store,makeServer,db);
  const account=store.authenticate("cad-group",short),afterAdmin=store.authenticate("coach",pass);
  assert.deepEqual(store.db.prepare("SELECT * FROM accounts ORDER BY username").all(),hashes);
  assert.deepEqual(store.alerts(account.account),alerts);
  const after=store.export(afterAdmin.account);for(const k of ["records","events","cursor","epoch"])assert.deepEqual(after[k],before[k]);
  assert.deepEqual(account.account.workspaceIds,["ws-cad"]);
  res=await api("/api/task-attachments/download?"+q(r,epoch,{id:file}),account.token);assert.equal(res.status,200);assert.deepEqual(Buffer.from(await res.arrayBuffer()),bytes);
  res=await api("/api/attachment-storage",afterAdmin.token);let quota=await res.json();assert.equal(quota.maxFileMiB,8);assert.equal(quota.totalMiB,256);assert.equal(quota.usedBytes,bytes.length);
  const previousToken=afterAdmin.token;await stop();
  const vault=join(root,"backup"),recovered=join(root,"recovered");backupStopped(dir,vault);prepareRestoreStopped(vault,recovered);
  await start(Store,makeServer,join(recovered,"jiggaplan.sqlite"));
  assert.notEqual(store.epoch(),epoch);res=await api("/api/me",previousToken);assert.equal(res.status,401);
  const finalAdmin=store.authenticate("coach",pass),finalCad=store.authenticate("cad-group",short),final=store.export(finalAdmin.account);
  for(const k of ["records","events","cursor"])assert.deepEqual(final[k],before[k]);
  assert.deepEqual(finalCad.account.workspaceIds,["ws-cad"]);
  res=await api("/api/task-attachments/download?"+q(r,store.epoch(),{id:file}),finalCad.token);assert.equal(res.status,200);assert.deepEqual(Buffer.from(await res.arrayBuffer()),bytes);
  res=await api("/api/task-attachments/download?"+q(r,epoch,{id:file}),finalCad.token);assert.equal(res.status,409);
 }finally{await stop();rmSync(root,{recursive:true,force:true});}
});
