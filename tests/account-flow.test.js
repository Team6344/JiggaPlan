/* SPDX-License-Identifier: GPL-3.0-only */
import test from "node:test";import assert from "node:assert/strict";import {Store} from "../server/store.js";import {SyncEngine} from "../web/sync.js";
const pass="fictional-bootstrap-password";
test("explicit Admin/Coach/Student types preserve internal roles; account/system authority separate from planning",()=>{const s=new Store(":memory:",{adminPassword:pass,bootstrapUsername:"admin",demo:true});try{
 const login=s.authenticate("admin",pass),a=login.account;assert.equal(a.accountType,"admin");assert.deepEqual(s.listAccounts(a).map(x=>x.username),["admin"]);assert.throws(()=>s.authenticate("coach",pass),/Invalid local/);
 const coach=s.createAccount(a,{username:"shop-coach",role:"coach",password:"fictional-coach-password"}),student=s.createAccount(a,{username:"cad-student",role:"student",workspaceId:"ws-cad",password:"fictional-group-password"});
 assert.equal(coach.role,"mentor");assert.equal(coach.accountType,"coach");assert.equal(student.role,"lead");assert.equal(student.accountType,"student");assert.equal(s.ownership(coach).accountFlow,1);
 assert.throws(()=>s.createAccount(coach,{username:"forged-admin",role:"admin",password:pass}),/Admin/);assert.throws(()=>s.editAccount(coach,{username:"shop-coach",role:"admin"}),/Admin/);assert.throws(()=>s.disableAccount(coach,"admin"),/Admin/);assert.throws(()=>s.export(coach),/Admin/);assert.throws(()=>s.restore(coach,{},"REPLACE TEST DATA"),/Admin/);assert.throws(()=>s.resetSample(coach,{confirm:"RESET SAMPLE DATA"}),/Admin/);assert.throws(()=>s.listAccounts(student),/Admin/);assert.throws(()=>s.editAccount(a,{username:"admin",role:"coach"}),/own admin/);assert.throws(()=>s.disableAccount(a,"admin"),/current account/);assert.throws(()=>s.createAccount(a,{username:"cad-student",role:"student",workspaceId:"ws-cad",password:pass}),/already exists/);
 let i=0;const op=(actor,action,id,fields={},reason="")=>s.operate(actor,{opId:"role-test-"+(++i),recordId:id,baseRev:s.get(id)?.rev||0,epoch:s.epoch(),action,fields,reason});
 assert.equal(op(coach,"create","season-extra",{kind:"season",title:"Fictional planning season"}).ok,true);
 assert.equal(op(coach,"create","workspace-extra",{kind:"workspace",title:"Fictional planning workspace",seasonId:"season-extra"}).ok,true);
 assert.equal(op(coach,"create","project-extra",{kind:"project",title:"Fictional project",seasonId:"season-extra"}).ok,true);
 assert.equal(op(student,"create","forged-project",{kind:"project",title:"Forbidden",seasonId:"season-demo"}).ok,false);
 assert.equal(op(student,"edit","workspace-extra",{title:"Forbidden"}).ok,false);
 assert.equal(op(coach,"edit","project-extra",{title:"Updated fictional project"}).ok,true);
 assert.equal(op(coach,"archive","project-extra",{},"Fictional cleanup").ok,true);
 assert.equal(op(student,"create","task-default",{kind:"task",title:"Group fixture",seasonId:"season-demo",workspaceId:"ws-cad",acceptance:"Test only"}).record.owner.type,"workspace");
 assert.equal(op(student,"create","task-unassigned",{kind:"task",title:"Unassigned fixture",seasonId:"season-demo",workspaceId:"ws-cad",acceptance:"Test only",ownershipChoice:"unassigned"}).record.owner,undefined);
 assert.equal(op(student,"create","task-idea",{kind:"task",title:"Optional fixture",seasonId:"season-demo",workspaceId:"ws-cad",isIdea:true}).record.owner,undefined);
 assert.equal(op(student,"create","task-forged",{kind:"task",title:"Forbidden",seasonId:"season-demo",workspaceId:"ws-mechanical"}).ok,false);
 assert.equal(op(student,"approve","b3-drawing").ok,false);assert.equal(s.get("b3-drawing").owner,undefined);
 const ctoken=s.authenticate("shop-coach","fictional-coach-password").token;s.editAccount(a,{username:"shop-coach",role:"student",workspaceId:"ws-cad"});assert.equal(s.session(ctoken).accountType,"student");assert.equal(op(coach,"create","revoked-project",{kind:"project",title:"Denied stale Coach",seasonId:"season-demo"}).ok,false);assert.ok(s.userAudit(a,{user:"shop-coach"}).items.some(x=>x.action==="account-edit"&&x.summary.includes("Coach")&&x.summary.includes("Student")));
 assert.equal(s.session(login.token).accountType,"admin");assert.equal(JSON.stringify(s.export(a)).includes("fictional-coach-password"),false);
 }finally{s.close();}});
test("Beta11 capability missing stops queued Beta11.1 team-default creation without sending it",async()=>{const s=new Store(":memory:",{adminPassword:pass,demo:true}),a=s.authenticate("coach",pass).account;try{
 const memory=new Map(),storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};let requests=0;
 const request=async(path,method,body)=>{if(path==="/api/me")return {account:a,ownership:{version:1,eligibleByWorkspace:{},invalidOwnerIds:[]}};requests++;throw Error("Should not send unsupported new task");};
 const e=new SyncEngine({storage,key:"new-owner",initial:{account:a,epoch:s.epoch(),records:s.records(),ownership:s.ownership(a)},request});e.enqueue("create","new-team-task",{kind:"task",title:"Fictional",workspaceId:"ws-cad",seasonId:"season-demo",ownershipChoice:"workspace"},"",{baseRev:0});await assert.rejects(e.sync(),/Beta 11.1/);assert.equal(e.state.queue.length,1);assert.equal(requests,0);
 }finally{s.close();}});
