/* SPDX-License-Identifier: GPL-3.0-only */
import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {Store} from "../server/store.js";
import {fictionalSample as legacySample} from "./fixtures/beta2-sample.js";
import {validApproval,effectiveStatus} from "../web/model.js";
import {SyncEngine} from "../web/sync.js";
let n=0;const password="fictional-password-123";
function setup(file=":memory:"){const s=new Store(file,{adminPassword:password,demo:true,sampleProvider:legacySample});const admin=s.authenticate("coach",password).account;s.createAccount(admin,{username:"cad-lead",password,role:"lead",workspaceId:"ws-cad"});s.createAccount(admin,{username:"mentor-demo",password,role:"mentor"});return{s,admin,lead:s.authenticate("cad-lead",password).account,mentor:s.authenticate("mentor-demo",password).account};}
function op(s,id,action,fields={},baseRev=s.get(id)?.rev||0,extra={}){return{opId:"test-op-"+(++n),recordId:id,action,fields,baseRev,epoch:s.epoch(),...extra};}
function apply(s,actor,id,action,fields={},extra={}){let o=op(s,id,action,fields,s.get(id)?.rev||0,extra);return s.operate(actor,o);}
function approve(s,actor,id){const r=s.get(id);return apply(s,actor,id,"approve",{},{reviewBasis:Object.fromEntries(r.links.map(x=>[x,s.get(x).rev]))});}
test("local accounts, no default password, server authorization",()=>{
 assert.throws(()=>new Store(":memory:",{}),/unique/);
 const {s,admin,lead,mentor}=setup();
 try{
  assert.equal(s.authenticate("coach",password).account.role,"admin");
  assert.throws(()=>s.authenticate("coach","wrong"),/Invalid/);
  const login=s.authenticate("cad-lead",password);
  assert.equal(s.session(login.token).workspaceId,"ws-cad");
  assert.equal(apply(s,lead,"t-build","edit",{title:"Unauthorized"}).ok,false);
  assert.equal(apply(s,lead,"t-design","edit",{title:"CAD edit"}).ok,true);
  assert.equal(apply(s,lead,"ws-cad","edit",{title:"No"}).ok,false);
  assert.equal(apply(s,mentor,"ws-cad","edit",{title:"Coach planning edit"}).ok,true);
  assert.throws(()=>s.createAccount(lead,{username:"another",password,role:"admin"}),/Admin/);
  s.disableAccount(admin,"cad-lead");assert.throws(()=>s.session(login.token),/Sign in/);
 }finally{s.close();}
});
test("idempotent durable operations, conflicts and no stale approvals",()=>{
 const {s,admin,lead,mentor}=setup();
 try{
  const a=op(s,"d-concept","edit",{details:"First offline edit"});
  let r=s.operate(lead,a);assert.equal(r.ok,true);assert.equal(r.record.rev,2);
  assert.deepEqual(s.operate(lead,a),r);assert.equal(s.get("d-concept").rev,2);
  assert.throws(()=>s.operate(lead,{...a,fields:{details:"Modified retry"}}),/reused/);
  assert.equal(s.operate(lead,op(s,"d-concept","edit",{title:"Stale"},1)).conflict,true);
  assert.equal(apply(s,lead,"d-concept","submit").ok,true);
  assert.equal(approve(s,lead,"d-concept").ok,false);
  assert.equal(approve(s,mentor,"d-concept").ok,true);
  assert.equal(apply(s,lead,"t-design","edit",{checklist:[{text:"Check",done:true}]}).ok,true);
  assert.equal(apply(s,lead,"t-design","submit").ok,true);
  const reviewed=op(s,"t-design","approve",{},s.get("t-design").rev,{reviewBasis:{"d-concept":s.get("d-concept").rev}});
  assert.equal(apply(s,lead,"d-concept","edit",{details:"Changed again"}).ok,true);
  assert.equal(apply(s,lead,"d-concept","submit").ok,true);assert.equal(approve(s,mentor,"d-concept").ok,true);
  assert.equal(s.operate(mentor,reviewed).conflict,true);
  assert.equal(approve(s,mentor,"t-design").ok,true);
  assert.equal(validApproval(s.get("t-design"),s.records()),true);
  assert.equal(apply(s,mentor,"d-concept","return",{},{reason:"Check fabrication evidence"}).ok,true);
  assert.equal(effectiveStatus(s.get("t-design"),s.records()),"needs-review");
  assert.equal(apply(s,admin,"g-release","submit").ok,true);assert.equal(approve(s,admin,"g-release").ok,false);
 }finally{s.close();}
});
test("linked test evidence, handoff and gate require reviewed prerequisites; return reason mandatory",()=>{
 const {s,admin,mentor}=setup();
 try{
  assert.equal(apply(s,admin,"d-concept","submit").ok,true);assert.equal(approve(s,mentor,"d-concept").ok,true);
  assert.equal(apply(s,admin,"r-drawing","submit").ok,true);assert.equal(approve(s,mentor,"r-drawing").ok,true);
  assert.equal(apply(s,admin,"t-design","edit",{checklist:[{text:"Checked drawing",done:true}]}).ok,true);
  for(const key of ["t-design","h-drawing","t-build","t-inspect","g-release"]){
   if(key==="t-build")assert.equal(apply(s,admin,key,"edit",{checklist:[{text:"Fictional inspection",done:true}]}).ok,true);
   assert.equal(apply(s,admin,key,"submit").ok,true);
   assert.equal(approve(s,mentor,key).ok,true,key);
  }
  assert.equal(validApproval(s.get("g-release"),s.records()),true);
  assert.equal(apply(s,mentor,"t-inspect","return").ok,false);
  assert.equal(apply(s,mentor,"t-inspect","return",{},{reason:"Drawing revision mismatch"}).ok,true);
  assert.equal(effectiveStatus(s.get("g-release"),s.records()),"needs-review");
  assert.equal(apply(s,admin,"t-design","edit",{links:["g-release"]}).ok,false);
 }finally{s.close();}
});
test("SQLite restart, full snapshot, delta pull and export/restore epoch",()=>{
 const dir=mkdtempSync(join(tmpdir(),"jiggaplan-test-")),file=join(dir,"hub.sqlite");let {s,admin,lead,mentor}=setup(file);
 try{
  const snapshot=s.pull(0,""),cursor=snapshot.cursor,old=s.epoch();
  const operation=op(s,"d-concept","edit",{details:"Persist through restart"});
  let r=s.operate(lead,operation);assert.equal(r.ok,true);s.close();
  s=new Store(file);assert.equal(s.get("d-concept").details,"Persist through restart");assert.deepEqual(s.operate(lead,operation),r);
  const delta=s.pull(cursor,old);assert.equal(delta.full,false);assert.equal(delta.records.length,1);
  assert.equal(apply(s,lead,"d-concept","submit").ok,true);assert.equal(approve(s,mentor,"d-concept").ok,true);
  const backup=s.export(admin);assert.ok(!JSON.stringify(backup).includes(password));assert.throws(()=>s.restore(admin,backup,""),/confirmation/);
  const stale=op(s,"d-concept","edit",{title:"Old queued work"});
  const restored=s.restore(admin,backup,"REPLACE TEST DATA");assert.notEqual(restored.epoch,old);
  assert.equal(s.get("d-concept").status,"submitted");assert.equal(s.operate(lead,stale).conflict,true);
  assert.equal(s.pull(cursor,old).full,true);assert.equal(s.history("d-concept")[0].action,"restore");
 }finally{s.close();rmSync(dir,{recursive:true,force:true});}
});
test("two device caches persist queues, retry lost acknowledgments, explicit conflicts and epoch restore",async()=>{
 const {s,admin,lead}=setup();
 class MemoryStorage{constructor(){this.map=new Map()}getItem(k){return this.map.get(k)||null}setItem(k,v){this.map.set(k,v)}}
 let offline=false,lose=false;
 const transport=async(path,method,data)=>{
  if(offline)throw Error("offline");
  if(path==="/api/me")return{account:lead,epoch:s.epoch()};
  if(path.startsWith("/api/pull")){const u=new URL("http://localhost"+path);return s.pull(Number(u.searchParams.get("after")),u.searchParams.get("epoch"));}
  if(path==="/api/op"){const r=s.operate(lead,data);if(lose){lose=false;throw Error("lost ACK");}return r;}
  throw Error("unknown");
 };
 const a=new MemoryStorage(),b=new MemoryStorage();
 let one=new SyncEngine({storage:a,key:"a",initial:{account:lead},request:transport}),two=new SyncEngine({storage:b,key:"b",initial:{account:lead},request:transport});
 try{
  await one.sync();await two.sync();
  offline=true;one.enqueue("edit","d-concept",{details:"Device 1 offline"});two.enqueue("edit","t-design",{details:"Device 2 independent"});
  await assert.rejects(()=>one.sync(),/offline/);
  one=new SyncEngine({storage:a,key:"a",initial:{account:lead},request:transport});assert.equal(one.state.queue.length,1);
  offline=false;lose=true;await assert.rejects(()=>one.sync(),/lost ACK/);assert.equal(one.state.queue.length,1);
  const persistedRev=s.get("d-concept").rev;await one.sync();assert.equal(s.get("d-concept").rev,persistedRev);assert.equal(one.state.queue.length,0);
  await two.sync();await one.sync();assert.equal(one.state.records.find(x=>x.id==="t-design").details,"Device 2 independent");
  two.enqueue("edit","d-concept",{details:"Concurrent 2"});one.enqueue("edit","d-concept",{details:"Concurrent 1"});await one.sync();await two.sync();
  assert.equal(two.state.conflicts.length,1);assert.equal(s.get("d-concept").details,"Concurrent 1");
  two.discardConflict(two.state.conflicts[0].op.opId);assert.equal(two.state.conflicts.length,0);
  two.enqueue("edit","t-design",{title:"Pending before restore"});const backup=s.export(admin);s.restore(admin,backup,"REPLACE TEST DATA");await two.sync();assert.equal(two.state.queue.length,0);assert.equal(two.state.conflicts.length,1);
 }finally{s.close();}
});

test("ordinary tasks and direct checklist operations preserve authorization, revision and dependency safety",()=>{
 const {s,admin,lead,mentor}=setup();
 try{
  const key="ordinary-cad-task",fields={kind:"task",title:"Fictional task",seasonId:s.get("t-design").seasonId,workspaceId:"ws-cad",acceptance:"Checklist completed",checklist:[{text:"Check item",done:false}],resourceName:"Mock CAD workstation",resourceReady:false};
  assert.equal(apply(s,lead,key,"create",fields).ok,true);
  assert.equal(apply(s,lead,key,"start").ok,false);
  assert.equal(apply(s,lead,key,"edit",{resourceReady:true}).ok,true);
  assert.equal(apply(s,lead,key,"start").ok,true);
  assert.equal(apply(s,lead,key,"complete",{},{reviewBasis:{}}).ok,false);
  assert.equal(apply(s,lead,key,"checklist",{checklistIndex:0,checked:true}).ok,true);
  assert.equal(s.get(key).status,"in-progress");
  assert.equal(apply(s,lead,key,"complete",{},{reviewBasis:{}}).ok,true);
  assert.equal(validApproval(s.get(key),s.records()),true);
  assert.equal(apply(s,lead,key,"checklist",{checklistIndex:0,checked:false}).ok,false);
  assert.equal(apply(s,lead,"t-build","checklist",{checklistIndex:0,checked:true}).ok,false);
  assert.equal(apply(s,lead,"t-design","edit",{requiresReview:false}).ok,false);
  assert.equal(apply(s,lead,"t-design","complete",{},{reviewBasis:{}}).ok,false);
  assert.equal(apply(s,lead,"g-release","complete",{},{reviewBasis:{}}).ok,false);
  assert.equal(apply(s,lead,key,"edit",{isIdea:true}).ok,true);
  assert.equal(apply(s,lead,key,"start").ok,false);
 }finally{s.close();}
});

test("upgrade exact Beta1 disk, accounts, history, prior ACK and queued edits", {skip:!process.env.BETA1_SOURCE},async()=>{
 const dir=mkdtempSync(join(tmpdir(),"jiggaplan-upgrade-")),file=join(dir,"hub.sqlite");
 const {Store:Beta1}=await import("file://"+process.env.BETA1_SOURCE+"/server/store.js");
 let s=new Beta1(file,{adminPassword:password,demo:true});
 try{
  const a=s.authenticate("coach",password).account;
  s.createAccount(a,{username:"lead-upgrade",password,role:"lead",workspaceId:"ws-cad"});
  const lead=s.authenticate("lead-upgrade",password).account;
  const before=op(s,"d-concept","edit",{details:"Before upgrade"});const ack=s.operate(lead,before);assert.equal(ack.ok,true);
  assert.equal(apply(s,lead,"d-concept","submit").ok,true);assert.equal(approve(s,a,"d-concept").ok,true);
  const pending=op(s,"t-design","edit",{details:"Beta1 offline pending",priority:"Could"}),epoch=s.epoch(),cursor=s.cursor(),history=s.history("d-concept");
  s.close();s=new Store(file);
  assert.equal(s.epoch(),epoch);assert.equal(s.cursor(),cursor);assert.deepEqual(s.history("d-concept"),history);assert.equal(validApproval(s.get("d-concept"),s.records()),true);
  assert.deepEqual(s.operate(lead,before),ack);assert.equal(s.authenticate("lead-upgrade",password).account.workspaceId,"ws-cad");
  assert.equal(s.operate(lead,pending).ok,true);assert.equal(s.get("t-design").priority,"Could");assert.equal(s.get("t-design").details,"Beta1 offline pending");
 }finally{s.close();rmSync(dir,{recursive:true,force:true});}
});

test("Beta3 fresh demo is task-only with useful lane variety and date ranges",()=>{
 const s=new Store(":memory:",{adminPassword:password,demo:true});
 try{
  const all=s.records(),tasks=all.filter(r=>r.kind==="task");
  assert.equal(tasks.length,15);
  assert.equal(all.filter(r=>["gate","handoff","meeting","requirement","decision","test"].includes(r.kind)).length,0);
  assert.ok(tasks.every(t=>t.startDate&&t.due&&t.acceptance&&t.checklist.length));
  for(const status of ["approved","in-progress","submitted","draft"])assert.ok(tasks.some(t=>t.status===status));
  assert.ok(tasks.some(t=>t.links.some(k=>!validApproval(s.get(k),all))));
  assert.ok(tasks.some(t=>t.status==="approved"&&validApproval(t,all)));
 }finally{s.close();}
});

test("upgrade exact Beta2 disk, preserve until explicit reset, reject stale backup/ops, retain local accounts", {skip:!process.env.BETA2_SOURCE},async()=>{
 const dir=mkdtempSync(join(tmpdir(),"jiggaplan-beta3-upgrade-")),file=join(dir,"hub.sqlite");
 const {Store:Beta2}=await import("file://"+process.env.BETA2_SOURCE+"/server/store.js");
 let s=new Beta2(file,{adminPassword:password,demo:true});
 try{
  const a=s.authenticate("coach",password).account;
  s.createAccount(a,{username:"cad-upgrade",password,role:"lead",workspaceId:"ws-cad"});
  assert.equal(apply(s,a,"custom-workspace","create",{kind:"workspace",title:"Mock custom",seasonId:"season-demo"}).ok,true);
  s.createAccount(a,{username:"custom-upgrade",password,role:"lead",workspaceId:"custom-workspace"});
  const lead=s.authenticate("cad-upgrade",password).account;
  assert.equal(apply(s,lead,"d-concept","submit").ok,true);assert.equal(approve(s,a,"d-concept").ok,true);
  const pending=op(s,"t-design","edit",{details:"old pending work"});
  const epoch=s.epoch(),history=s.history("d-concept"),cursor=s.cursor();
  s.close();s=new Store(file);
  assert.equal(s.epoch(),epoch);assert.equal(s.cursor(),cursor);assert.deepEqual(s.history("d-concept"),history);assert.equal(validApproval(s.get("d-concept"),s.records()),true);
  const backup=s.export(a);assert.equal(backup.records.length>0,true);
  assert.throws(()=>s.resetSample(lead,{confirm:"RESET SAMPLE DATA",epoch,cursor}),/Admin/);
  assert.throws(()=>s.resetSample(a,{confirm:"wrong",epoch,cursor}),/Admin/);
  assert.throws(()=>s.resetSample(a,{confirm:"RESET SAMPLE DATA",epoch,cursor:cursor-1}),/changed/);
  assert.ok(s.get("t-design"));
  const result=s.resetSample(a,{confirm:"RESET SAMPLE DATA",epoch:backup.epoch,cursor:backup.cursor});
  assert.notEqual(result.epoch,epoch);assert.equal(s.get("t-design"),null);assert.equal(s.history("d-concept").length,0);
  assert.equal(s.records().filter(r=>r.kind==="task").length,15);
  assert.equal(s.authenticate("cad-upgrade",password).account.workspaceId,"ws-cad");
  const custom=s.authenticate("custom-upgrade",password);assert.equal(custom.account.workspaceId,"custom-workspace");assert.equal(s.session(custom.token).workspaceId,"custom-workspace");
  assert.equal(s.operate(lead,pending).conflict,true);assert.equal(s.pull(cursor,epoch).full,true);
  assert.throws(()=>s.resetSample(a,{confirm:"RESET SAMPLE DATA",epoch,cursor}),/changed/);
  s.close();s=new Store(file);assert.ok(s.get("b3-drawing"));assert.equal(s.get("t-design"),null);
 }finally{s.close();rmSync(dir,{recursive:true,force:true});}
});
