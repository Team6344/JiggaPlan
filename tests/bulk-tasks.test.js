/* SPDX-License-Identifier: GPL-3.0-only */
import test from "node:test";
import assert from "node:assert/strict";
import {Store} from "../server/store.js";
import {makeServer} from "../server/index.js";
const password="fictional-bulk-password";
function fixture(){
 const sample=()=>{
  const season={id:"s1",kind:"season",title:"Fictional season"};
  const workspaces=Array.from({length:8},(_,i)=>({id:"ws-"+i,kind:"workspace",seasonId:"s1",title:"Workspace "+i}));
  const projects=["p1","p2"].map(id=>({id,kind:"project",seasonId:"s1",title:id}));
  const tasks=Array.from({length:96},(_,i)=>({id:"t-"+i,kind:"task",seasonId:"s1",workspaceId:"ws-"+i%8,projectId:"p1",title:"Fictional task "+i,due:"2027-02-01",startDate:"2027-01-28",acceptance:"Complete test",checklist:[{text:"Check it",done:i===2}],links:i>=8?["t-"+(i-8)]:[],traceIds:i>=16?["t-"+(i-16)]:[],...(i===2?{seedStatus:"in-progress"}:{})}));
  return [season,...workspaces,...projects,...tasks,{id:"s2",kind:"season",title:"Other season"},{id:"p3",kind:"project",seasonId:"s2",title:"Other project"}];
 };
 const store=new Store(":memory:",{adminPassword:password,demo:true,sampleProvider:sample,alertDay:()=>"2027-01-01"});
 const admin=store.authenticate("coach",password).account;
 const mentor=store.createAccount(admin,{username:"mentor-one",role:"coach",password});
 const student=store.createAccount(admin,{username:"student-one",role:"student",workspaceId:"ws-0",password});
 let i=0;const op=(ids,changes)=>({opId:"bulk-"+(++i),epoch:store.epoch(),items:ids.map(id=>({id,baseRev:store.get(id).rev})),changes,confirm:"APPLY BULK TASK EDIT"});
 return {store,admin,mentor,student,op};
}
test("bulk 96 tasks: revision/audit, dates, links, progress, assignments and idempotent ACK",()=>{
 const {store,admin,mentor,student,op}=fixture();
 try{
  const all=store.records().filter(r=>r.kind==="task"),cursor=store.cursor();
  const request=op(all.map(r=>r.id),{due:{mode:"shift",days:7},projectId:"p2",owner:{mode:"workspace"}});
  const result=store.bulkTasks(mentor,request);assert.deepEqual(result,{ok:true,changed:96,selected:96,epoch:store.epoch()});assert.equal(store.cursor(),cursor+96);
  for(const before of all){
   const after=store.get(before.id);assert.equal(after.rev,before.rev+1);assert.equal(after.projectId,"p2");assert.equal(after.due,"2027-02-08");assert.equal(after.status,before.status);
   assert.deepEqual(after.owner,{type:"workspace",workspaceId:before.workspaceId});assert.deepEqual(after.links,before.links);assert.deepEqual(after.traceIds,before.traceIds);assert.deepEqual(after.checklist,before.checklist);assert.equal(after.startDate,before.startDate);
   const e=store.history(before.id)[0];assert.equal(e.actor,mentor.username);assert.equal(e.action,"bulk-edit");assert.match(e.reason,/Bulk planning edit/);
  }
  assert.equal(store.alerts(student).feed.filter(e=>e.type==="assigned").length,12);
  assert.deepEqual(store.bulkTasks(mentor,request),result);assert.equal(store.cursor(),cursor+96);
  const noChange=store.bulkTasks(admin,op(["t-0","t-1"],{projectId:"p2"}));assert.equal(noChange.changed,0);assert.equal(store.cursor(),cursor+96);
 }finally{store.close();}
});
test("bulk invalid, stale, role, epoch, missing date and cross-season errors are atomic",()=>{
 const {store,admin,mentor,student,op}=fixture();
 try{
  const unchanged=()=>({records:store.records(),cursor:store.cursor()});
  const attempt=(actor,request,pattern)=>{const before=unchanged();assert.throws(()=>store.bulkTasks(actor,request),pattern);assert.deepEqual(unchanged(),before);};
  attempt(student,op(["t-0"],{due:{mode:"clear"}}),/Coach or Admin/);
  const stale=op(["t-0","t-1"],{due:{mode:"set",date:"2027-02-05"}});stale.items[1].baseRev++;attempt(mentor,stale,/changed/);
  attempt(mentor,op(["t-0","t-1"],{owner:{mode:"account",username:"student-one"}}),/outside/);
  attempt(admin,op(["t-0","t-1"],{projectId:"p3"}),/same season/);
  attempt(admin,op(["t-0"],{due:{mode:"set",date:"2027-02-30"}}),/valid due date/);
  attempt(admin,op(["t-0"],{status:"approved"}),/only due date/);
  attempt(admin,{...op(["t-0"],{due:{mode:"clear"}}),epoch:"wrong"},/dataset changed/);
  const duplicate=op(["t-0","t-0"],{due:{mode:"clear"}});attempt(admin,duplicate,/Duplicate/);
  store.bulkTasks(admin,op(["t-1"],{due:{mode:"clear"}}));
  attempt(admin,op(["t-0","t-1"],{due:{mode:"shift",days:7}}),/no valid due date/);
  const reviewed=store.operate(admin,{opId:"submit-1",epoch:store.epoch(),recordId:"t-8",baseRev:store.get("t-8").rev,action:"submit",fields:{}});assert.equal(reviewed.ok,true);
  attempt(admin,op(["t-0","t-2"],{due:{mode:"clear"}}),/prerequisite of reviewed work/);
  attempt(admin,op(["t-8"],{owner:{mode:"unassigned"}}),/return reviewed work/);
  const readOnly=store.get("t-8");assert.equal(readOnly.status,"submitted");
 }finally{store.close();}
});
test("real Hub API: authentication, role rejection, idempotent retry; revision conflict rolls back whole batch",async()=>{
 const {store,admin,mentor,student,op}=fixture(),server=makeServer(store);
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const url="http://127.0.0.1:"+server.address().port;
 try{
  const token=role=>store.authenticate(role.username,password).token;
  const call=async(token,body)=>fetch(url+"/api/bulk-tasks",{method:"POST",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},body:JSON.stringify(body)});
  const valid=op(["t-0","t-8"],{due:{mode:"set",date:"2027-03-01"}});
  assert.equal((await call(null,valid)).status,401);assert.equal((await call(token(student),valid)).status,403);
  const coach=token(mentor),success=await call(coach,valid);assert.equal(success.status,200);assert.equal((await success.json()).changed,2);
  const retry=await call(coach,valid);assert.equal(retry.status,200);assert.equal((await retry.json()).changed,2);
  assert.equal((await call(coach,{...valid,changes:{due:{mode:"clear"}}})).status,409);
  const stale=op(["t-1","t-8"],{due:{mode:"clear"}});stale.items[1].baseRev--;const a=store.get("t-1"),b=store.get("t-8");assert.equal((await call(coach,stale)).status,409);assert.deepEqual(store.get("t-1"),a);assert.deepEqual(store.get("t-8"),b);
 }finally{await new Promise(r=>server.close(r));store.close();}
});
