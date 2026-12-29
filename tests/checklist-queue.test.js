/* SPDX-License-Identifier: GPL-3.0-only */
import test from "node:test";import assert from "node:assert/strict";
import {Store} from "../server/store.js";import {SyncEngine} from "../web/sync.js";
const setup=()=>{
 const pass="fictional-queue-password",store=new Store(":memory:",{adminPassword:pass,demo:true}),account=store.authenticate("coach",pass).account,record=store.records().find(r=>r.kind==="task"&&r.checklist.length>1&&r.status==="draft");
 const storage=new Map(),adapter={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},request=async(path,method,body)=>path==="/api/me"?{account}:path.startsWith("/api/pull")?{records:store.records(),epoch:store.epoch(),cursor:store.cursor(),full:true,more:false}:store.operate(account,body);
 const engine=new SyncEngine({storage:adapter,key:"test",initial:{account,epoch:store.epoch(),records:store.records()},request});return{store,account,record,adapter,engine,request};
};
test("rapid checklist checks durable ordered revisions and check/uncheck across restart",async()=>{
 const {store,record,adapter,engine,request}=setup();for(const [i,checked]of [[0,true],[1,true],[0,false]])engine.enqueue("checklist",record.id,{checklistIndex:i,checked},"",{baseRev:record.rev});
 assert.deepEqual(engine.state.queue.map(q=>q.baseRev),[record.rev,record.rev+1,record.rev+2]);
 const restarted=new SyncEngine({storage:adapter,key:"test",initial:{},request});await restarted.sync();assert.equal(store.get(record.id).checklist[0].done,false);assert.equal(store.get(record.id).checklist[1].done,true);assert.equal(restarted.state.queue.length,0);
});
test("competing revision rejects entire dependent chain; never apply later check at coincidental revision",async()=>{
 const {store,record,account,engine}=setup();for(const i of [0,1])engine.enqueue("checklist",record.id,{checklistIndex:i,checked:true},"",{baseRev:record.rev});
 const result=store.operate(account,{opId:"other-change",recordId:record.id,baseRev:record.rev,epoch:store.epoch(),action:"checklist",fields:{checklistIndex:0,checked:false}});assert.equal(result.ok,true);await engine.sync();assert.equal(engine.state.conflicts.length,2);assert.equal(store.get(record.id).rev,record.rev+1);
});
