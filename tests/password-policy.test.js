/* SPDX-License-Identifier: GPL-3.0-only */
import test from "node:test";
import assert from "node:assert/strict";
import {Store} from "../server/store.js";
import {makeServer} from "../server/index.js";
const pass="fictional-admin-bootstrap",short="12345678",short2="87654321",promoted="123456789012";
function fixture(){
 const store=new Store(":memory:",{adminPassword:pass,demo:true}),admin=store.authenticate("coach",pass).account;
 return {store,admin};
}
test("role-specific password minima, same scrypt hash format, no password disclosure",()=>{
 const {store:s,admin}=fixture();
 try{
  assert.throws(()=>new Store(":memory:",{adminPassword:short}),/12–128/);
  const coach=s.createAccount(admin,{username:"shop-coach",role:"coach",password:short}),student=s.createAccount(admin,{username:"cad-student",role:"student",workspaceId:"ws-cad",password:short});
  assert.equal(s.authenticate(coach.username,short).account.role,"mentor");
  assert.equal(s.authenticate(student.username,short).account.role,"lead");
  assert.equal(s.ownership(coach).rolePasswordPolicy,1);
  const h1=s.db.prepare("SELECT password FROM accounts WHERE username=?").get(coach.username).password,h2=s.db.prepare("SELECT password FROM accounts WHERE username=?").get(student.username).password;
  assert.match(h1,/^[0-9a-f]{32}:[0-9a-f]{64}$/);assert.match(h2,/^[0-9a-f]{32}:[0-9a-f]{64}$/);assert.notEqual(h1,h2);
  assert.throws(()=>s.createAccount(admin,{username:"short-coach",role:"coach",password:"1234567"}),/8–128/);
  assert.throws(()=>s.createAccount(admin,{username:"short-student",role:"student",workspaceId:"ws-cad",password:"1234567"}),/8–128/);
  assert.throws(()=>s.createAccount(admin,{username:"short-admin",role:"admin",password:short}),/12–128/);
  assert.throws(()=>s.createAccount(admin,{username:"long-student",role:"student",workspaceId:"ws-cad",password:"a".repeat(129)}),/8–128/);
  assert.equal(s.createAccount(admin,{username:"valid-admin",role:"admin",password:promoted}).role,"admin");
  assert.equal(s.authenticate("valid-admin",promoted).account.role,"admin");
  assert.equal(JSON.stringify(s.listAccounts(admin)).includes(short),false);assert.equal(JSON.stringify(s.userAudit(admin)).includes(short),false);
 }finally{s.close();}
});
test("reset, legacy existing credentials, and Admin promotion require explicit new Admin-strength password atomically",()=>{
 const {store:s,admin}=fixture();
 try{
  const coach=s.createAccount(admin,{username:"shop-coach",role:"coach",password:short}),student=s.createAccount(admin,{username:"cad-student",role:"student",workspaceId:"ws-cad",password:short}),legacy=s.createAccount(admin,{username:"legacy-coach",role:"coach",password:"fictional-existing-password"});
  const c=s.authenticate(coach.username,short),t=s.authenticate(student.username,short),legacyToken=s.authenticate(legacy.username,"fictional-existing-password").token;
  assert.throws(()=>s.resetPassword(coach,{username:student.username,password:short2}),/Admin/);
  assert.throws(()=>s.resetPassword(admin,{username:admin.username,password:promoted}),/non-admin/);
  assert.throws(()=>s.resetPassword(admin,{username:student.username,password:"1234567"}),/8–128/);
  assert.equal(s.session(t.token).username,student.username);
  s.resetPassword(admin,{username:student.username,password:short2});assert.throws(()=>s.session(t.token),/Sign in/);assert.throws(()=>s.authenticate(student.username,short),/Invalid local/);assert.equal(s.authenticate(student.username,short2).account.role,"lead");
  s.resetPassword(admin,{username:coach.username,password:short2});assert.throws(()=>s.session(c.token),/Sign in/);assert.equal(s.authenticate(coach.username,short2).account.role,"mentor");
  const fresh=s.authenticate(student.username,short2).token,before=s.account(student.username);
  assert.throws(()=>s.editAccount(admin,{username:student.username,role:"admin"}),/new password of 12–128/);
  assert.throws(()=>s.editAccount(admin,{username:student.username,role:"admin",password:short2}),/12–128/);
  assert.deepEqual(s.account(student.username),before);assert.equal(s.session(fresh).role,"lead");
  assert.throws(()=>s.editAccount(admin,{username:legacy.username,role:"admin"}),/new password/);assert.equal(s.session(legacyToken).role,"mentor");
  s.editAccount(admin,{username:student.username,role:"admin",password:promoted});assert.equal(s.account(student.username).role,"admin");assert.throws(()=>s.session(fresh),/Sign in/);assert.throws(()=>s.authenticate(student.username,short2),/Invalid local/);
  const newToken=s.authenticate(student.username,promoted).token;s.editAccount(admin,{username:student.username,role:"admin",password:""});assert.equal(s.session(newToken).role,"admin");
  assert.throws(()=>s.editAccount(admin,{username:student.username,role:"admin",password:short2}),/separate password reset/);assert.equal(s.authenticate(student.username,promoted).account.role,"admin");
  s.editAccount(admin,{username:legacy.username,role:"student",workspaceId:"ws-cad"});assert.equal(s.session(legacyToken).role,"lead");assert.equal(s.authenticate(legacy.username,"fictional-existing-password").account.role,"lead");
  s.editAccount(admin,{username:student.username,role:"coach"});assert.equal(s.authenticate(student.username,promoted).account.role,"mentor");
  const audit=s.userAudit(admin,{user:student.username}).items;assert.ok(audit.some(x=>x.action==="account-edit"&&x.summary.includes("new Admin password set; sessions revoked")));
  assert.equal(JSON.stringify(audit).includes(promoted),false);assert.equal(JSON.stringify(s.export(admin)).includes(short2),false);
 }finally{s.close();}
});
test("real HTTP API enforces role minima and promotion password on older client payloads",async()=>{
 const {store:s,admin}=fixture(),server=makeServer(s);await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port;
 try{
  const token=s.authenticate(admin.username,pass).token,post=async(path,body)=>fetch(base+path,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify(body)});
  const req={username:"short-coach",role:"coach",password:short};
  assert.equal((await post("/api/accounts",req)).status,201);
  assert.equal((await post("/api/accounts/edit",{username:req.username,role:"admin",password:""})).status,400);
  assert.equal(s.account(req.username).role,"mentor");
  assert.equal((await post("/api/accounts/password",{username:req.username,password:short2})).status,200);
  assert.equal((await post("/api/accounts/edit",{username:req.username,role:"admin",password:promoted})).status,200);
  assert.equal(s.authenticate(req.username,promoted).account.role,"admin");
 }finally{await new Promise(r=>server.close(r));s.close();}
});
