/* SPDX-License-Identifier: GPL-3.0-only */
import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {Store} from "../server/store.js";
import {makeServer} from "../server/index.js";
import {SyncEngine,apiFactory,HubError} from "../web/sync.js";
import {fictionalSample} from "../server/sample.js";
import {alertScope} from "../web/alerts.js";
const password="fictional-alert-test-password";
const scope={seasonId:"season-demo",workspaceId:"ws-cad",projectId:"demo-build",kind:"task",acceptance:"Test only",ownershipChoice:"unassigned"};
function fixture(file=":memory:"){
 let day="2027-02-01";const options={adminPassword:password,demo:true,alertDay:()=>day,sampleProvider:()=>fictionalSample(new Date("2027-02-01T12:00:00Z"))},store=new Store(file,options),admin=store.authenticate("coach",password).account;
 const cad=store.createAccount(admin,{username:"cad-group",role:"student",workspaceId:"ws-cad",password}),mech=store.createAccount(admin,{username:"mech-group",role:"student",workspaceId:"ws-mechanical",password});
 let n=0;
 const op=(id,action,fields={})=>{const current=store.get(id),r=store.operate(admin,{opId:"alert-op-"+(++n),recordId:id,baseRev:current?.rev||0,action,fields,epoch:store.epoch(),reviewBasis:Object.fromEntries((current?.links||[]).map(k=>[k,store.get(k).rev]))});assert.equal(r.ok,true,r.error);return r.record;};
 const task=(id,fields={})=>op(id,"create",{...scope,title:id,...fields});
 const assign=(id,owner={type:"account",workspaceId:"ws-cad",username:cad.username})=>op(id,"assign",{owner});
 return{store,admin,cad,mech,op,task,assign,options,setDay:d=>day=d};
}
const find=(snapshot,id,type)=>snapshot.feed.find(e=>e.id===id&&e.type===type);
const adapter=()=>{const m=new Map();return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};};
test("Hub persists alert transitions even before anyone signs in; due/unblocked and account isolation",()=>{
 const {store,cad,mech,op,task,assign,setDay}=fixture();
 try{
  assert.equal(store.alerts(cad).feed.length,0);
  task("assigned-task");assign("assigned-task");
  task("dependency");task("dependent",{links:["dependency"],due:"2027-02-05"});
  op("dependency","start");op("dependency","complete");
  const a=store.alerts(cad),shared=store.alerts(cad),other=store.alerts(mech);
  assert.ok(find(a,"assigned-task","assigned"));assert.ok(find(a,"dependent","unblocked"));assert.ok(!find(a,"dependent","due-soon"));
  assert.deepEqual(a,shared);assert.ok(!find(other,"assigned-task","assigned"));assert.ok(!find(other,"dependent","unblocked"));
  setDay("2027-02-02");let after=store.alerts(cad);assert.ok(find(after,"dependent","due-soon"));
  const due=find(after,"dependent","due-soon");assert.equal(due.read,false);
  const ack={epoch:after.epoch,scope:after.scope,eventIds:[due.eventId]};
  after=store.alerts(cad,ack);assert.equal(find(after,"dependent","due-soon").read,true);assert.deepEqual(store.alerts(cad,ack),after);
  setDay("2027-02-06");after=store.alerts(cad);const overdue=find(after,"dependent","overdue");assert.ok(overdue&&!overdue.read);assert.ok(!find(after,"dependent","due-soon"));
  assert.notEqual(overdue.eventId,due.eventId);assert.equal(find(store.alerts(cad,ack),"dependent","overdue").read,false);
  const earlier=find(after,"assigned-task","assigned");assign("assigned-task",null);assign("assigned-task");
  after=store.alerts(cad);const reassigned=find(after,"assigned-task","assigned");
  assert.notEqual(reassigned.eventId,earlier.eventId);assert.equal(find(store.alerts(cad,{epoch:after.epoch,scope:after.scope,eventIds:[earlier.eventId]}),"assigned-task","assigned").read,false);
 }finally{store.close();}
});
test("upgrade creates baseline without modifying records, restart retains event ID and read state, restore rotates epoch",()=>{
 const dir=mkdtempSync(join(tmpdir(),"plan-alert-test-")),file=join(dir,"hub.db");
 let s;try{
  const {store,admin,cad,task,assign,options}=fixture(file);s=store;
  task("pre-upgrade");assign("pre-upgrade");const before=store.records(),epoch=store.epoch(),cursor=store.cursor();
  // Model the exact Beta12 DB shape by removing only the new table.
  store.db.exec("DROP TABLE alert_state");store.close();s=null;s=new Store(file,options);
  assert.equal(s.epoch(),epoch);assert.equal(s.cursor(),cursor);assert.deepEqual(s.records(),before);assert.equal(s.alerts(cad).feed.length,0);
  const r=s.get("pre-upgrade"),op=(n,fields)=>s.operate(admin,{opId:"restart-"+n,recordId:r.id,baseRev:s.get(r.id).rev,action:"assign",fields,epoch});
  assert.equal(op(1,{owner:null}).ok,true);assert.equal(op(2,{owner:{type:"workspace",workspaceId:"ws-cad"}}).ok,true);
  const a=s.alerts(cad),id=find(a,r.id,"assigned").eventId,ack={epoch:a.epoch,scope:a.scope,eventIds:[id]};
  assert.equal(find(s.alerts(cad,ack),r.id,"assigned").read,true);s.close();s=null;s=new Store(file,options);
  assert.equal(find(s.alerts(cad),r.id,"assigned").eventId,id);assert.equal(find(s.alerts(cad),r.id,"assigned").read,true);
  const backup=s.export(admin);s.restore(admin,backup,"REPLACE TEST DATA");assert.notEqual(s.epoch(),epoch);assert.deepEqual(s.alerts(cad,ack).feed,[]);
 }finally{if(s)s.close();rmSync(dir,{recursive:true,force:true});}
});
test("same account devices reconcile offline durable monotonic reads, retries and fresh device; scope revocation/epoch purges",async()=>{
 const {store,admin,cad,mech,task,assign}=fixture(),server=makeServer(store);
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port;
 try{
  function device(user,key){
   const login=store.authenticate(user,password),storage=adapter(),net={offline:false,lose:false,pause:null};
   const raw=apiFactory(origin,()=>login.token),request=async(path,method,body)=>{
    if(net.offline)throw new HubError("offline");
    const result=await raw(path,method,body);
    if(path==="/api/alerts"&&method==="POST"&&net.lose){net.lose=false;throw new HubError("lost alert ACK");}
    if(path==="/api/alerts"&&net.pause){const p=net.pause;net.pause=null;await p;}
    return result;
   };
   const make=(initial={})=>new SyncEngine({key,storage,initial,request});let engine=make({account:login.account,token:login.token});
   return {login,net,storage,make,get engine(){return engine;},restart(){engine=make();return engine;}};
  }
  // No account device has connected or called /api/alerts yet.
  task("first-task");assign("first-task");task("second-task");assign("second-task");
  const a=device(cad.username,"browser"),b=device(cad.username,"tablet"),other=device(mech.username,"other");
  await Promise.all([a.engine.sync(),b.engine.sync(),other.engine.sync()]);
  const first=a.engine.visibleAlerts().find(e=>e.id==="first-task"),second=a.engine.visibleAlerts().find(e=>e.id==="second-task");
  assert.ok(first&&!first.read);assert.ok(second&&!second.read);assert.deepEqual(a.engine.visibleAlerts(),b.engine.visibleAlerts());assert.equal(other.engine.visibleAlerts().length,0);
  a.net.offline=true;a.engine.markAlertsRead([first.eventId]);assert.equal(a.engine.visibleAlerts().find(e=>e.id==="first-task").read,true);await assert.rejects(a.engine.sync(),/offline/);
  a.restart();assert.equal(a.engine.visibleAlerts().find(e=>e.id==="first-task").read,true);assert.deepEqual(a.engine.state.alertReadQueue,[first.eventId]);
  await b.engine.sync();assert.equal(b.engine.visibleAlerts().find(e=>e.id==="first-task").read,false);
  a.net.offline=false;a.net.lose=true;await assert.rejects(a.engine.sync(),/lost alert ACK/);assert.deepEqual(a.engine.state.alertReadQueue,[first.eventId]);
  await b.engine.sync();assert.equal(b.engine.visibleAlerts().find(e=>e.id==="first-task").read,true);
  await a.engine.sync();assert.equal(a.engine.state.alertReadQueue.length,0);assert.deepEqual(a.engine.visibleAlerts(),b.engine.visibleAlerts());
  const c=device(cad.username,"new-tablet");await c.engine.sync();assert.deepEqual(c.engine.visibleAlerts(),a.engine.visibleAlerts());
  // Identical stale read is harmless, and another account cannot mark a CAD alert.
  await apiFactory(origin,()=>other.login.token)("/api/alerts","POST",{scope:alertScope(cad),epoch:store.epoch(),eventIds:[second.eventId]});
  assert.equal(find(store.alerts(cad),"second-task","assigned").read,false);
  // Read while fetching: new local acknowledgement survives the in-flight result.
  let release;const gate=new Promise(resolve=>release=resolve);a.net.pause=gate;
  const pending=a.engine.sync();while(a.net.pause!==null)await new Promise(resolve=>setTimeout(resolve,5));
  a.engine.markAlertsRead([second.eventId]);release();await pending;assert.deepEqual(a.engine.state.alertReadQueue,[second.eventId]);
  await a.engine.sync();await b.engine.sync();assert.equal(b.engine.visibleAlerts().find(e=>e.id==="second-task").read,true);assert.equal(a.engine.state.alertReadQueue.length,0);
  // Lose and regain scope while device is offline; never carry old IDs forward.
  task("third-task");assign("third-task");await a.engine.sync();const third=a.engine.visibleAlerts().find(e=>e.id==="third-task");
  a.engine.markAlertsRead([third.eventId]);store.editAccount(admin,{username:cad.username,role:"student",workspaceId:"ws-mechanical"});
  await a.engine.sync();assert.equal(a.engine.visibleAlerts().length,0);assert.equal(a.engine.state.alertReadQueue.length,0);
  store.editAccount(admin,{username:cad.username,role:"student",workspaceId:"ws-cad"});
  await a.engine.sync();assert.equal(a.engine.visibleAlerts().length,0);
  assign("third-task",null);assign("third-task");await a.engine.sync();
  const newThird=a.engine.visibleAlerts().find(e=>e.id==="third-task");assert.notEqual(newThird.eventId,third.eventId);assert.equal(newThird.read,false);
  a.engine.markAlertsRead([newThird.eventId]);const oldEpoch=store.epoch();store.restore(admin,store.export(admin),"REPLACE TEST DATA");
  await a.engine.sync();assert.notEqual(a.engine.state.epoch,oldEpoch);assert.equal(a.engine.visibleAlerts().length,0);assert.equal(a.engine.state.alertReadQueue.length,0);
  store.disableAccount(admin,cad.username);
  await assert.rejects(apiFactory(origin,()=>a.login.token)("/api/alerts","POST",{epoch:oldEpoch,scope:alertScope(cad),eventIds:[third.eventId]}),e=>e.status===401);
 }finally{await new Promise(r=>server.close(r));store.close();}
});
