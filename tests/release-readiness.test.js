/* SPDX-License-Identifier: GPL-3.0-only */
import assert from "node:assert/strict";
import {test} from "node:test";
import {request as httpRequest} from "node:http";
import {readFileSync} from "node:fs";
import {Store} from "../server/store.js";
import {makeServer} from "../server/index.js";

test("an interrupted JSON edit is still authenticated after its body arrives",async()=>{
 const pw="fictional-readiness-secret",s=new Store(":memory:",{adminPassword:pw,demo:true}),admin=s.authenticate("coach",pw);
 if(process.env.PLAN_TEST_BACKUP)s.restore(admin.account,JSON.parse(readFileSync(process.env.PLAN_TEST_BACKUP,"utf8")),"REPLACE TEST DATA");
 s.createAccount(admin.account,{username:"cad-check",role:"student",workspaceIds:["ws-cad"],password:pw});
 const student=s.authenticate("cad-check",pw);
 const target=s.records().find(r=>r.kind==="task"&&r.workspaceId==="ws-cad"&&["draft","in-progress","returned"].includes(r.status));assert.ok(target);
 const before=s.get(target.id),server=makeServer(s);await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const origin="http://127.0.0.1:"+server.address().port;
 try{
  const originalSession=s.session.bind(s);let initialAuth;
  const started=new Promise(r=>initialAuth=r);
  s.session=token=>{const result=originalSession(token);if(token===student.token)initialAuth();return result;};
  const payload=JSON.stringify({opId:"rc-interrupted-session",recordId:target.id,baseRev:target.rev,epoch:s.epoch(),action:"edit",fields:{due:"2028-01-09"}});
  // A local test connection begins normally, then pauses until the Admin
  // changes the group password, as a real stalled tablet request might.
  const pending=httpRequest(origin+"/api/op",{method:"POST",headers:{Authorization:"Bearer "+student.token,"Content-Type":"application/json","Content-Length":Buffer.byteLength(payload)}});
  const response=new Promise((resolve,reject)=>{pending.on("error",reject);pending.on("response",r=>{let body="";r.setEncoding("utf8");r.on("data",x=>body+=x);r.on("end",()=>resolve({status:r.statusCode,body}));});});
  pending.write(payload.slice(0,10));
  await started;
  const reset=await fetch(origin+"/api/accounts/password",{method:"POST",headers:{Authorization:"Bearer "+admin.token,"Content-Type":"application/json"},body:JSON.stringify({username:"cad-check",password:"new-pass"})});
  assert.equal(reset.status,200);await reset.json();
  pending.end(payload.slice(10));assert.equal((await response).status,401);
  assert.deepEqual(s.get(target.id),before);
  const next=s.authenticate("cad-check","new-pass");
  const result=await fetch(origin+"/api/op",{method:"POST",headers:{Authorization:"Bearer "+next.token,"Content-Type":"application/json"},body:payload});
  assert.equal(result.status,200);const data=await result.json();assert.equal(data.ok,true);assert.equal(s.get(target.id).due,"2028-01-09");
 }finally{await new Promise(r=>server.close(r));s.close();}
});
