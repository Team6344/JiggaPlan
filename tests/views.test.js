/* SPDX-License-Identifier: GPL-3.0-only */
import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {Store} from "../server/store.js";
import {canEdit} from "../web/model.js";
const password="fictional-test-password";
let index=0;
function op(s,actor,id,action,fields={},extra={}){return s.operate(actor,{opId:"view-test-"+(++index),recordId:id,epoch:s.epoch(),baseRev:s.get(id)?.rev||0,action,fields,...extra});}
test("custom student view scopes writes across technical/business area, rejects other areas, unauthorized management and formal approval",()=>{
 const s=new Store(":memory:",{adminPassword:password,demo:true});try{
 const admin=s.authenticate("coach",password).account;
 const views=s.listViews(admin);assert.equal(views.length,2);
 const tech=s.createAccount(admin,{username:"technical-demo",password,role:"lead",viewId:"technical-student-lead"}),business=s.createAccount(admin,{username:"business-demo",password,role:"lead",viewId:"business-student-lead"});
 assert.equal(tech.workspaceIds.length,5);assert.equal(business.workspaceIds.length,3);
 assert.equal(canEdit(tech,s.get("b3-drawing")),true);assert.equal(canEdit(tech,s.get("b3-cut")),true);assert.equal(canEdit(tech,s.get("b3-poster")),false);
 assert.equal(op(s,tech,"b3-drawing","edit",{details:"CAD fictional work"}).ok,true);
 assert.equal(op(s,tech,"b3-cut","edit",{details:"Mechanical fictional work"}).ok,true);
 assert.equal(op(s,business,"b3-goal","edit",{details:"Fundraising fictional work"}).ok,true);
 assert.equal(op(s,business,"b3-poster","edit",{details:"Marketing fictional work"}).ok,true);
 assert.equal(op(s,tech,"b3-poster","edit",{title:"Unauthorized"}).status,403);
 assert.equal(op(s,business,"b3-cut","edit",{title:"Unauthorized"}).status,403);
 const base={kind:"task",title:"New fictional",seasonId:"season-demo",acceptance:"Practice",workspaceId:"ws-mechanical"};
 assert.equal(op(s,tech,"tech-new","create",base).ok,true);
 assert.equal(op(s,tech,"tech-new","edit",{workspaceId:"ws-electrical"}).ok,true);
 assert.equal(op(s,tech,"tech-new","edit",{workspaceId:"ws-business"}).status,403);
 assert.equal(op(s,tech,"outside-new","create",{...base,workspaceId:"ws-business"}).status,403);
 assert.equal(op(s,tech,"b3-pit-review","approve",{}, {reviewBasis:{}}).status,403);
 assert.throws(()=>s.listViews(tech),/Admin/);assert.throws(()=>s.saveView(tech,{name:"bad",workspaceIds:["ws-cad"]}),/Admin/);
 assert.throws(()=>s.editAccount(tech,{username:tech.username,role:"admin"}),/Admin/);
 assert.throws(()=>s.deleteView(admin,"technical-student-lead"),/Reassign/);
 assert.throws(()=>s.saveView(admin,{name:"bad",workspaceIds:["missing"]}),/active/);
 assert.throws(()=>s.editAccount(admin,{username:"coach",role:"mentor"}),/own admin/);
 }finally{s.close();}
});
test("view edits and account reassignment immediately revoke queued writes, persist scope, retain IDs and account authority",()=>{
 const dir=mkdtempSync(join(tmpdir(),"jiggaplan-view-"));const file=join(dir,"hub.sqlite");let s=new Store(file,{adminPassword:password,demo:true});try{
 const admin=s.authenticate("coach",password).account;
 const custom=s.saveView(admin,{name:"CAD and mechanical",workspaceIds:["ws-cad","ws-mechanical"]});
 const actor=s.createAccount(admin,{username:"group-demo",password,role:"lead",viewId:custom.id}),session=s.authenticate(actor.username,password);
 const before={opId:"offline-old-scope",recordId:"b3-cut",baseRev:s.get("b3-cut").rev,epoch:s.epoch(),action:"edit",fields:{title:"Stale offline edit"}};
 const result=s.saveView(admin,{id:custom.id,name:"CAD only",workspaceIds:["ws-cad"]});assert.equal(result.id,custom.id);
 assert.deepEqual(s.session(session.token).workspaceIds,["ws-cad"]);
 assert.equal(s.operate(actor,before).status,403);assert.notEqual(s.get("b3-cut").title,"Stale offline edit");
 assert.equal(op(s,actor,"b3-drawing","edit",{details:"Still allowed"}).ok,true);
 s.editAccount(admin,{username:actor.username,role:"lead",workspaceId:"ws-mechanical"});
 assert.deepEqual(s.session(session.token).workspaceIds,["ws-mechanical"]);
 assert.equal(op(s,actor,"b3-drawing","edit",{details:"Now revoked"}).status,403);
 s.deleteView(admin,custom.id);
 s.close();s=new Store(file);assert.equal(s.getView(custom.id),null);assert.deepEqual(s.authenticate(actor.username,password).account.workspaceIds,["ws-mechanical"]);
 }finally{s.close();rmSync(dir,{recursive:true,force:true});}
});
test("actual Beta4 database upgrades without record history, account, epoch, or singleton scope change",{skip:!process.env.BETA4_SOURCE},async()=>{
 const dir=mkdtempSync(join(tmpdir(),"jiggaplan-beta4-upgrade-")),file=join(dir,"hub.sqlite");const {Store:Old}=await import("file://"+process.env.BETA4_SOURCE+"/server/store.js");
 let s=new Old(file,{adminPassword:password,demo:true});try{
  const admin=s.authenticate("coach",password).account;s.createAccount(admin,{username:"single-demo",password,role:"lead",workspaceId:"ws-cad"});
  const login=s.authenticate("single-demo",password);const before=s.export(admin);s.close();s=new Store(file);
  const now=s.export(admin);assert.deepEqual(now.records,before.records);assert.deepEqual(now.events,before.events);assert.equal(now.epoch,before.epoch);assert.equal(now.cursor,before.cursor);
  const single=s.session(login.token);assert.equal(single.workspaceId,"ws-cad");assert.deepEqual(single.workspaceIds,["ws-cad"]);assert.equal(single.viewId,"");
  assert.equal(op(s,single,"b3-cut","edit",{details:"Unauthorized"}).status,403);assert.equal(op(s,single,"b3-drawing","edit",{details:"Authorized"}).ok,true);
  assert.equal(s.listViews(admin).length,2);
 }finally{s.close();rmSync(dir,{recursive:true,force:true});}
});

test("direct workspace checkboxes save exact independent scope and user audit protects task/config history",()=>{
 const s=new Store(":memory:",{adminPassword:password,demo:true});try{
 const admin=s.authenticate("coach",password).account;
 const direct=s.createAccount(admin,{username:"direct-demo",role:"lead",password,workspaceIds:["ws-cad","ws-programming"]});
 assert.deepEqual(direct.workspaceIds,["ws-cad","ws-programming"]);assert.equal(direct.viewId,"");
 assert.equal(op(s,direct,"b3-drawing","edit",{details:"Direct CAD work"}).ok,true);
 assert.equal(op(s,direct,"b3-software","start").ok,true);
 assert.equal(op(s,direct,"b3-cut","edit",{details:"Denied"}).status,403);
 s.saveView(admin,{id:"technical-student-lead",name:"Technical renamed",workspaceIds:["ws-cad","ws-mechanical"]});
 assert.deepEqual(s.account(direct.username).workspaceIds,["ws-cad","ws-programming"]);
 assert.throws(()=>s.createAccount(admin,{username:"stale-view",role:"lead",password,viewId:"technical-student-lead",workspaceIds:["ws-cad"]}),/Preset changed/);
 s.editAccount(admin,{username:"direct-demo",role:"lead",workspaceIds:["ws-cad"]});
 assert.equal(op(s,direct,"b3-software","edit",{details:"Revoked"}).status,403);
 const audit=s.userAudit(admin,{user:"direct-demo"});assert.equal(audit.accounts.find(a=>a.username==="direct-demo").workspaceId,"ws-cad");
 assert.ok(audit.items.some(e=>e.action==="account-create"&&e.target==="direct-demo"));
 assert.ok(audit.items.some(e=>e.action==="account-edit"&&e.target==="direct-demo"));
 assert.ok(audit.items.some(e=>e.actor==="direct-demo"&&e.action==="start"&&e.summary==="Plan drive test"));
 assert.ok(!JSON.stringify(audit).includes(password));assert.throws(()=>s.userAudit(direct,{}),/Admin/);
 const mentor=s.createAccount(admin,{username:"mentor-demo",role:"mentor",password});assert.throws(()=>s.userAudit(mentor,{}),/Admin/);
 for(let i=0;i<55;i++)assert.equal(op(s,admin,"b3-drawing","edit",{details:"Audit test "+i}).ok,true);
 const first=s.userAudit(admin);assert.equal(first.items.length,50);assert.equal(first.nextOffset,50);
 const next=s.userAudit(admin,{offset:first.nextOffset});assert.ok(next.items.length>0);assert.notDeepEqual(first.items[0],next.items[0]);
 }finally{s.close();}
});
