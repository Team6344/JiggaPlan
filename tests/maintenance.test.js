/* SPDX-License-Identifier: GPL-3.0-only */
import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,existsSync,rmSync,symlinkSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {Store} from "../server/store.js";
import {backupStopped,prepareRestoreStopped} from "../server/maintenance.js";
const orig="fictional-original-password",next="fictional-recovery-password";
const maintenance=new URL("../server/maintenance.js",import.meta.url).pathname;
const run=(args,input)=>spawnSync(process.execPath,[maintenance,...args],{input,encoding:"utf8"});
test("host CLI resets only named existing Admin and revokes its sessions, not other accounts or epoch",()=>{
 const dir=mkdtempSync(join(tmpdir(),"plan-maint-")),file=join(dir,"jiggaplan.sqlite");
 try{
  let s=new Store(file,{adminPassword:orig,demo:true,bootstrapUsername:"legacy-admin"});
  const login=s.authenticate("legacy-admin",orig),epoch=s.epoch(),records=s.records();
  s.createAccount(login.account,{username:"scout-demo",role:"student",workspaceId:"ws-cad",password:orig});
  const student=s.authenticate("scout-demo",orig);s.close();
  assert.notEqual(run(["reset-admin",file,"legacy-admin"],next+"\n").status,0);
  assert.notEqual(run(["reset-admin",file,"scout-demo","--stopped"],next+"\n").status,0);
  assert.notEqual(run(["reset-admin",file,"new-admin","--stopped"],next+"\n").status,0);
  assert.notEqual(run(["reset-admin",file,"legacy-admin","--stopped"],"short\n").status,0);
  const result=run(["reset-admin",file,"legacy-admin","--stopped"],next+"\n");assert.equal(result.status,0,result.stderr);
  assert.ok(!result.stdout.includes(next)&&!result.stderr.includes(next));
  s=new Store(file);assert.throws(()=>s.authenticate("legacy-admin",orig));assert.throws(()=>s.session(login.token));
  assert.equal(s.authenticate("legacy-admin",next).account.username,"legacy-admin");assert.equal(s.session(student.token).username,"scout-demo");
  assert.equal(s.account("new-admin"),null);assert.equal(s.epoch(),epoch);assert.deepEqual(s.records(),records);
  assert.ok(s.db.prepare("SELECT action FROM config_audit WHERE action='offline-admin-password-reset'").get());s.close();
  const bad=join(dir,"nonexistent.sqlite");assert.notEqual(run(["reset-admin",bad,"legacy-admin","--stopped"],next+"\n").status,0);assert.equal(existsSync(bad),false);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test("full stopped appdata backup and fresh restore stage preserve records, accounts, scoped views, file bytes; purge sessions and stale operations",()=>{
 const dir=mkdtempSync(join(tmpdir(),"plan-backup-")),source=join(dir,"source"),backup=join(dir,"backup"),restored=join(dir,"restored"),file=join(source,"jiggaplan.sqlite");
 try{
  mkdirSync(source);mkdirSync(join(source,"evidence"));writeFileSync(join(source,"evidence","fixture.bin"),Buffer.from([1,2,3,255]));
  let s=new Store(file,{adminPassword:orig,demo:true,bootstrapUsername:"legacy-admin"}),login=s.authenticate("legacy-admin",orig),epoch=s.epoch();
  s.createAccount(login.account,{username:"student-demo",role:"student",viewId:"technical-student-lead",password:orig});
  const op={opId:"fixture-old-op",recordId:"b3-drawing",epoch,baseRev:s.get("b3-drawing").rev,action:"edit",fields:{details:"Offline recovery specimen"}};
  assert.equal(s.operate(login.account,op).ok,true);const records=s.records(),scope=s.account("student-demo");s.close();
  assert.throws(()=>backupStopped(source,join(source,"inner")),/outside/);
  const invalid=join(source,"link");symlinkSync(file,invalid);assert.throws(()=>backupStopped(source,backup),/symlinks/);rmSync(invalid);
  backupStopped(source,backup);assert.throws(()=>backupStopped(source,backup),/already exists/);
  const result=prepareRestoreStopped(backup,restored);assert.notEqual(result.epoch,epoch);
  const b=new Store(file);assert.equal(b.epoch(),epoch);assert.equal(b.session(login.token).username,"legacy-admin");b.close();
  const r=new Store(join(restored,"jiggaplan.sqlite"));assert.deepEqual(r.records(),records);assert.deepEqual(r.account("student-demo"),scope);
  assert.throws(()=>r.session(login.token));assert.equal(r.db.prepare("SELECT count(*) n FROM sessions").get().n,0);
  assert.equal(r.db.prepare("SELECT count(*) n FROM ops").get().n,0);
  const newLogin=r.authenticate("legacy-admin",orig);assert.equal(r.operate(newLogin.account,{...op,opId:"stale-queue",baseRev:r.get(op.recordId).rev}).conflict,true);
  assert.ok(r.db.prepare("SELECT action FROM config_audit WHERE action='offline-full-restore'").get());r.close();
  assert.deepEqual(readFileSync(join(restored,"evidence","fixture.bin")),Buffer.from([1,2,3,255]));
  assert.throws(()=>prepareRestoreStopped(backup,restored),/already exists/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
