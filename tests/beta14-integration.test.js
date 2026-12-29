/* SPDX-License-Identifier: GPL-3.0-only */
import assert from "node:assert/strict";
import {test} from "node:test";
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
import {Store} from "../server/store.js";
import {makeServer} from "../server/index.js";
const pw="fictional-beta14-integration-secret";

test("exact Beta13 migration preserves records, accounts, alert history and attachment quota", {skip:!process.env.BETA13_SOURCE},async()=>{
 const previous=process.env.BETA13_SOURCE,dir=mkdtempSync(join(tmpdir(),"plan14-migrate-")),db=join(dir,"jiggaplan.sqlite");
 const {Store:PreviousStore}=await import(pathToFileURL(join(previous,"server/store.js")));
 const {AttachmentStorage}=await import(pathToFileURL(join(previous,"server/attachment-storage.js")));
 let old,newer,server;
 try {
  old=new PreviousStore(db,{adminPassword:pw,demo:true});const admin=old.authenticate("coach",pw).account;
  old.createAccount(admin,{username:"cad-group",role:"student",workspaceIds:["ws-cad"],password:pw});
  const cad=old.authenticate("cad-group",pw).account,storage=new AttachmentStorage(old);
  storage.update(admin,{maxFileMiB:8,totalMiB:256});
  const epoch=old.epoch(),r=old.get("b3-drawing");
  assert.ok(old.operate(admin,{opId:"prior-assign",recordId:r.id,baseRev:r.rev,epoch,action:"assign",fields:{owner:{type:"workspace",workspaceId:"ws-cad"}}}).ok);
  const initial=old.alerts(cad);const event=initial.feed.find(x=>x.id===r.id&&x.type==="assigned");assert.ok(event);
  const alerts=old.alerts(cad,{epoch,scope:initial.scope,eventIds:[event.eventId]});assert.equal(alerts.feed.find(x=>x.eventId===event.eventId).read,true);
  const before=old.export(admin);old.close();old=null;
  newer=new Store(db,{adminPassword:"different-ignored-password",demo:true});
  let auth=newer.authenticate("coach",pw),after=newer.export(auth.account);
  for(const field of ["records","events","epoch","cursor"])assert.deepEqual(after[field],before[field]);
  const currentCad=newer.authenticate("cad-group",pw).account;assert.deepEqual(currentCad.workspaceIds,["ws-cad"]);
  assert.deepEqual(newer.alerts(currentCad),alerts);
  server=makeServer(newer);await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port;
  const response=await fetch(origin+"/api/attachment-storage",{headers:{Authorization:"Bearer "+auth.token}});
  assert.equal(response.status,200);const quota=await response.json();assert.equal(quota.maxFileMiB,8);assert.equal(quota.totalMiB,256);assert.equal(quota.available,true);
 }finally{if(server)await new Promise(r=>server.close(r));if(newer)newer.close();if(old)old.close();rmSync(dir,{recursive:true,force:true});}
});

test("attachment, bulk edit and season template cooperate without copying files",async()=>{
 const dir=mkdtempSync(join(tmpdir(),"plan14-cross-")),db=join(dir,"jiggaplan.sqlite"),store=new Store(db,{adminPassword:pw,demo:true}),server=makeServer(store);
 try{
  const auth=store.authenticate("coach",pw),admin=auth.account;
  store.createAccount(admin,{username:"cad-group",role:"student",workspaceIds:["ws-cad"],password:pw});
  const cad=store.authenticate("cad-group",pw),token=auth.token,origin="http://127.0.0.1:";
  await new Promise(r=>server.listen(0,"127.0.0.1",r));const root=origin+server.address().port;
  const request=async(path,{method="GET",json,bytes,as=cad.token}={})=>{
   const headers={Authorization:"Bearer "+as};
   if(json!==undefined)headers["Content-Type"]="application/json";
   if(bytes!==undefined)headers["Content-Type"]="application/octet-stream";
   return fetch(root+path,{method,headers,body:json!==undefined?JSON.stringify(json):bytes});
  };
  const context=r=>new URLSearchParams({recordId:r.id,epoch:store.epoch(),rev:String(r.rev)});
  const start=store.get("b3-drawing"),file=Buffer.from("Fictional drawing evidence, revision A\n"),uploadQ=context(start);uploadQ.set("name","drawing.txt");uploadQ.set("size",String(file.length));
  let res=await request("/api/task-attachments?"+uploadQ,{method:"POST",bytes:file});
  assert.equal(res.status,201);const uploaded=await res.json();assert.equal(uploaded.file.name,"drawing.txt");
  const one=store.get(start.id);assert.equal(one.rev,start.rev+1);
  const bulk={confirm:"APPLY BULK TASK EDIT",opId:"cross-feature-bulk",epoch:store.epoch(),items:[{id:one.id,baseRev:one.rev}],changes:{due:{mode:"shift",days:2}}};
  res=await request("/api/bulk-tasks",{method:"POST",json:bulk,as:token});assert.equal(res.status,200);assert.equal((await res.json()).changed,1);
  const two=store.get(start.id);assert.equal(two.rev,one.rev+1);assert.deepEqual(two.checklist,start.checklist);
  const download=context(two);download.set("id",uploaded.file.id);
  res=await request("/api/task-attachments/download?"+download);assert.equal(res.status,200);assert.deepEqual(Buffer.from(await res.arrayBuffer()),file);
  res=await request("/api/templates/export",{method:"POST",json:{seasonId:"season-demo",anchorType:"kickoff",anchorDate:"2027-01-09"},as:token});assert.equal(res.status,200);const template=await res.json();
  assert.ok(template.records.some(r=>r.title===two.title));assert.ok(!JSON.stringify(template).includes(uploaded.file.id));assert.ok(!JSON.stringify(template).includes(uploaded.file.name));
  const plan={template,title:"Fictional next season",anchorDate:"2028-01-08"};
  res=await request("/api/templates/preview",{method:"POST",json:plan,as:token});assert.equal(res.status,200);const preview=await res.json();assert.ok(preview.previewToken);
  res=await request("/api/templates/create",{method:"POST",json:{...plan,previewToken:preview.previewToken,confirm:"CREATE NEW SEASON"},as:token});assert.equal(res.status,201);const result=await res.json();
  const copied=store.records().find(r=>r.seasonId===result.seasonId&&r.title===two.title);assert.ok(copied&&copied.id!==two.id&&copied.status==="draft");
  assert.deepEqual(store.get(two.id),two);
  res=await request("/api/task-attachments?"+context(copied),{as:token});assert.equal(res.status,200);assert.deepEqual((await res.json()).files,[]);
  res=await request("/api/task-attachments?"+context(copied));assert.equal(res.status,403);
  res=await request("/api/task-attachments/download?"+download);assert.equal(res.status,200);assert.deepEqual(Buffer.from(await res.arrayBuffer()),file);
 }finally{await new Promise(r=>server.close(r));store.close();rmSync(dir,{recursive:true,force:true});}
});
