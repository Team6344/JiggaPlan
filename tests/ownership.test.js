/* SPDX-License-Identifier: GPL-3.0-only */
import test from "node:test";import assert from "node:assert/strict";
import {Store} from "../server/store.js";import {SyncEngine} from "../web/sync.js";
const pass="fictional-owner-password";
function setup(){const store=new Store(":memory:",{adminPassword:pass,demo:true}),admin=store.authenticate("coach",pass).account;
 const cad=store.createAccount(admin,{username:"cad-student",role:"lead",workspaceId:"ws-cad",password:pass});
 const same=store.createAccount(admin,{username:"cad-peer",role:"lead",workspaceId:"ws-cad",password:pass});
 const other=store.createAccount(admin,{username:"mech-student",role:"lead",workspaceId:"ws-mechanical",password:pass});
 const mentor=store.createAccount(admin,{username:"mentor-test",role:"mentor",password:pass});
 const r=store.operate(admin,{opId:"create-owner-fixture",recordId:"owner-fixture",baseRev:0,epoch:store.epoch(),action:"create",fields:{kind:"task",title:"Fictional owner fixture",ownershipChoice:"unassigned",seasonId:"season-demo",workspaceId:"ws-cad",acceptance:"Test only"}}).record;
 let i=0;const operate=(actor,action,fields,baseRev=store.get(r.id).rev)=>store.operate(actor,{opId:"owner-op-"+(++i),recordId:r.id,baseRev,epoch:store.epoch(),action,fields});
 const owner=username=>({type:"account",workspaceId:r.workspaceId,username});return{store,admin,cad,same,other,mentor,r,operate,owner};}
test("revision checked ownership, scoped aliases, forged assignment denied and no access expansion",()=>{const {store,admin,cad,same,other,mentor,r,operate,owner}=setup();try{
 assert.equal(store.records().filter(r=>r.owner).length,0);
 const options=store.ownership(cad);assert.deepEqual(options.eligibleByWorkspace["ws-cad"],["cad-peer","cad-student"]);assert.equal(options.eligibleByWorkspace["ws-mechanical"],undefined);
 assert.equal(operate(other,"assign",{owner:owner(cad.username)}).ok,false);assert.equal(operate(cad,"assign",{owner:owner(other.username)}).ok,false);assert.equal(operate(cad,"assign",{owner:owner(mentor.username)}).ok,false);assert.equal(operate(cad,"edit",{owner:owner(same.username)}).ok,false);
 const assigned=operate(cad,"assign",{owner:owner(same.username)},r.rev);assert.equal(assigned.ok,true);assert.equal(assigned.record.status,r.status);assert.deepEqual(assigned.record.owner,owner(same.username));
 assert.equal(operate(cad,"assign",{owner:null},r.rev).conflict,true);
 const edited=operate(cad,"edit",{title:"Edited fictional task"});assert.equal(edited.ok,true);assert.deepEqual(edited.record.owner,owner(same.username));
 assert.ok(store.history(r.id).some(h=>h.action==="assign"&&h.actor===cad.username&&h.stamp&&h.record.owner.username===same.username));
 store.editAccount(admin,{username:same.username,role:"lead",workspaceId:"ws-mechanical"});assert.ok(store.ownership(cad).invalidOwnerIds.includes(r.id));assert.equal(store.get(r.id).owner.username,same.username);
 assert.equal(operate(cad,"assign",{owner:owner(same.username)}).ok,false);
 assert.equal(operate(cad,"assign",{owner:{type:"workspace",workspaceId:r.workspaceId}}).ok,true);
 assert.equal(operate(cad,"assign",{owner:owner(cad.username)}).ok,true);store.disableAccount(admin,cad.username);assert.ok(store.ownership(admin).invalidOwnerIds.includes(r.id));assert.throws(()=>operate(cad,"assign",{owner:null}),/disabled/);assert.equal(operate(admin,"assign",{owner:null}).ok,true);
 }finally{store.close();}});
test("owner queued assignment conflict/revocation and unsupported older Hub retain safe state",async()=>{const {store,admin,cad,same,r,operate,owner}=setup();try{
 const storage=new Map(),adapter={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
 let legacy=false,requests=0;const request=async(path,method,body)=>{if(path==="/api/me")return{account:store.account(cad.username),...(legacy?{}:{ownership:store.ownership(cad)})};if(path.startsWith("/api/pull"))return store.pull(Number(new URL(path,"http://hub").searchParams.get("after")),new URL(path,"http://hub").searchParams.get("epoch"));if(path==="/api/alerts")return store.alerts(cad,body??null);requests++;return store.operate(cad,body);};
 const engine=new SyncEngine({storage:adapter,key:"owner-test",initial:{account:cad,epoch:store.epoch(),records:store.records(),ownership:store.ownership(cad)},request});
 engine.enqueue("assign",r.id,{owner:owner(same.username)},"",{baseRev:r.rev});
 const restart=new SyncEngine({storage:adapter,key:"owner-test",initial:{},request});legacy=true;await assert.rejects(restart.sync(),/Upgrade the Hub/);assert.equal(restart.state.queue.length,1);assert.equal(requests,0);
 legacy=false;store.editAccount(admin,{username:same.username,role:"lead",workspaceId:"ws-mechanical"});await restart.sync();assert.equal(restart.state.conflicts.length,1);assert.equal(store.get(r.id).owner,undefined);assert.equal(restart.state.queue.length,0);
 restart.discardConflict(restart.state.conflicts[0].op.opId);restart.enqueue("assign",r.id,{owner:owner(cad.username)},"",{baseRev:r.rev});const other=operate(admin,"edit",{title:"Concurrent authoritative change"});assert.equal(other.ok,true);await restart.sync();assert.equal(restart.state.conflicts.length,1);assert.equal(store.get(r.id).title,"Concurrent authoritative change");assert.equal(store.get(r.id).owner,undefined);
 }finally{store.close();}});
test("portable restore requires explicit personal re-selection; workspace ownership preserved; legacy backup accepted",()=>{const {store,admin,cad,r,operate,owner}=setup();try{
 assert.equal(operate(cad,"assign",{owner:owner(cad.username)}).ok,true);const original=store.export(admin);assert.equal(original.records.find(x=>x.id===r.id).owner.username,cad.username);
 store.restore(admin,original,"REPLACE TEST DATA");assert.equal(store.get(r.id).owner.type,"review");assert.ok(store.ownership(cad).invalidOwnerIds.includes(r.id));assert.ok(store.history(r.id).some(x=>x.action==="assign"));
 assert.equal(operate(cad,"assign",{owner:{type:"workspace",workspaceId:r.workspaceId}}).ok,true);const shared=store.export(admin);store.restore(admin,shared,"REPLACE TEST DATA");assert.equal(store.get(r.id).owner.type,"workspace");
 const legacy=store.export(admin);for(const record of legacy.records)delete record.owner;store.restore(admin,legacy,"REPLACE TEST DATA");assert.equal(store.get(r.id).owner,undefined);
 }finally{store.close();}});
