/* SPDX-License-Identifier: GPL-3.0-only */
import test from "node:test";import assert from "node:assert/strict";
import {Store} from "../server/store.js";import {SyncEngine} from "../web/sync.js";import {reconcileAlerts,alertsFor} from "../web/alerts.js";import {makeServer} from "../server/index.js";
const pass="fictional-readiness-test-password",replacement="fictional-replacement-password";
function setup(){
 const store=new Store(":memory:",{adminPassword:pass,demo:true}),admin=store.authenticate("coach",pass).account;
 const cad=store.createAccount(admin,{username:"cad-student",role:"student",workspaceId:"ws-cad",password:pass}),mech=store.createAccount(admin,{username:"mech-student",role:"student",workspaceId:"ws-mechanical",password:pass}),coach=store.createAccount(admin,{username:"shop-coach",role:"coach",password:pass});let n=0;
 const op=(actor,id,action,fields={},rev=store.get(id)?.rev||0,epoch=store.epoch())=>store.operate(actor,{opId:"readiness-"+(++n),recordId:id,baseRev:rev,action,fields,epoch});
 return {store,admin,cad,mech,coach,op};
}
test("confirmed alert transitions, read persistence, scope and epoch baseline, no initial/reconnect duplicates",()=>{
 const {store,admin,cad,mech,op}=setup();try{
 const r=op(admin,"alert-test","create",{kind:"task",title:"Fictional alert task",seasonId:"season-demo",workspaceId:"ws-cad",acceptance:"Test",ownershipChoice:"unassigned",due:"2027-02-04",links:["b3-sketch"]}).record;
 const sync=(old,day="2027-01-31",a=cad,epoch=store.epoch())=>reconcileAlerts(old,{account:a,records:store.records(),epoch,day,invalidOwnerIds:store.ownership(a).invalidOwnerIds});
 let state=sync(null);assert.equal(state.feed.length,0);
 assert.equal(op(admin,r.id,"assign",{owner:{type:"account",workspaceId:"ws-cad",username:cad.username}}).ok,true);
 state=sync(state);assert.equal(state.feed.filter(e=>e.id===r.id&&e.type==="assigned").length,1);
 state.feed.find(e=>e.id===r.id).read=true;state=sync(JSON.parse(JSON.stringify(state)));assert.equal(state.feed.find(e=>e.id===r.id).read,true);
 state=sync(state,"2027-02-01");assert.ok(state.feed.some(e=>e.id===r.id&&e.type==="due-soon"));state=sync(state,"2027-02-05");assert.ok(state.feed.some(e=>e.id===r.id&&e.type==="overdue"));assert.ok(!state.feed.some(e=>e.id===r.id&&e.type==="due-soon"));
 assert.deepEqual(alertsFor(state,mech,store.epoch()),[]);assert.deepEqual(sync(state,"2027-02-05",mech).feed,[]);assert.deepEqual(sync(state,"2027-02-05",cad,"restored-epoch").feed,[]);
 // Genuine blocked→ready prerequisite transition (independent synthetic graph).
 const prerequisite={id:"dep",kind:"task",workspaceId:"ws-cad",status:"in-progress",acceptance:"done",links:[],checklist:[],rev:1};
 const dependent={...prerequisite,id:"next",status:"draft",links:["dep"]};
 const input={account:cad,epoch:"e",day:"2027-02-01",records:[prerequisite,dependent]};
 let before=reconcileAlerts(null,input);assert.equal(before.feed.length,0);
 let after=reconcileAlerts(before,{...input,records:[{...prerequisite,status:"approved",rev:2,approvalBasis:{}},dependent]});assert.deepEqual(after.feed.map(e=>e.type),["unblocked"]);assert.deepEqual(reconcileAlerts(after,{...input,records:[{...prerequisite,status:"approved",rev:2,approvalBasis:{}},dependent]}).feed,after.feed);
 }finally{store.close();}
});
test("evidence metadata revision, role/forged actions, review and legacy edits, old Hub queue guard",async()=>{
 const {store,admin,cad,mech,coach,op}=setup();try{
 const r=op(admin,"evidence-test","create",{kind:"task",title:"Fictional evidence",seasonId:"season-demo",workspaceId:"ws-cad",acceptance:"Test",requiresReview:true,evidence:"Existing note"}).record;
 const refs=[{type:"drawing",label:"Demo bracket",reference:"drawings/bracket.pdf",revision:"A"},{type:"photo",label:"Sample photo",reference:"https://docs.example.invalid/safe/photo",revision:"B"}];
 assert.equal(op(mech,r.id,"evidence",{evidenceRefs:refs}).ok,false);
 assert.equal(op(cad,r.id,"edit",{evidenceRefs:refs}).ok,false);
 for(const reference of ["javascript:alert(1)","data:text/html,test","file:///etc/passwd","http://docs.example.invalid/a","https://user:pass@docs.example.invalid/a","https://docs.example.invalid/a?secret=1"])assert.equal(op(cad,r.id,"evidence",{evidenceRefs:[{...refs[0],reference}]}).ok,false,reference);
 const saved=op(cad,r.id,"evidence",{evidenceRefs:refs});assert.equal(saved.ok,true);assert.equal(saved.record.rev,r.rev+1);assert.deepEqual(saved.record.evidenceRefs,refs);
 assert.equal(op(cad,r.id,"evidence",{evidenceRefs:[]},r.rev).conflict,true);assert.deepEqual(op(cad,r.id,"edit",{title:"Legacy client text edit"}).record.evidenceRefs,refs);
 assert.equal(op(cad,r.id,"submit").ok,true);assert.equal(op(cad,r.id,"evidence",{evidenceRefs:[]}).ok,false);
 const backup=store.export(admin);store.restore(admin,backup,"REPLACE TEST DATA");assert.deepEqual(store.get(r.id).evidenceRefs,refs);assert.equal(store.get(r.id).evidence,"Existing note");assert.ok(store.history(r.id).some(h=>h.action==="evidence"&&h.actor===cad.username));
 const storage=new Map(),adapter={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};let calls=0;
 const engine=new SyncEngine({storage:adapter,key:"legacy",initial:{account:cad,epoch:store.epoch(),records:store.records(),ownership:store.ownership(cad)},request:async(path)=>{if(path==="/api/me"){const ownership=store.ownership(cad);delete ownership.readinessTools;return {account:cad,ownership};}calls++;throw Error("Unexpected request");}});
 engine.enqueue("evidence",r.id,{evidenceRefs:[]});await assert.rejects(engine.sync(),/Upgrade the Hub to Beta 12/);assert.equal(engine.state.queue.length,1);assert.equal(calls,0);
 }finally{store.close();}
});
test("Admin password reset endpoint: no secret response, old sessions revoked, roles and records unchanged",async()=>{
 const {store,admin,cad,mech,coach,op}=setup();const server=makeServer(store);await new Promise(r=>server.listen(0,"127.0.0.1",r));try{
 const origin="http://127.0.0.1:"+server.address().port;const old=store.authenticate(cad.username,pass),old2=store.authenticate(cad.username,pass),auth=store.authenticate(admin.username,pass),mentor=store.authenticate(coach.username,pass),before=store.records();
 const request=(token,username,password)=>fetch(origin+"/api/accounts/password",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({username,password})});
 assert.equal((await request(old.token,cad.username,replacement)).status,403);assert.equal((await request(mentor.token,cad.username,replacement)).status,403);assert.equal((await request(auth.token,admin.username,replacement)).status,403);
 const result=await request(auth.token,cad.username,replacement);assert.equal(result.status,200);assert.deepEqual(await result.json(),{ok:true});
 assert.throws(()=>store.session(old.token),/Sign in/);assert.throws(()=>store.session(old2.token),/Sign in/);assert.throws(()=>store.authenticate(cad.username,pass));assert.equal(store.authenticate(cad.username,replacement).account.username,cad.username);assert.deepEqual(store.account(cad.username),cad);assert.deepEqual(store.records(),before);assert.ok(store.userAudit(admin).items.some(e=>e.action==="password-reset"&&e.target===cad.username));
 }finally{await new Promise(r=>server.close(r));store.close();}
});
