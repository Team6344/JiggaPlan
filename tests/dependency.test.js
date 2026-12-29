/* SPDX-License-Identifier: GPL-3.0-only */
import {test} from "node:test";
import assert from "node:assert/strict";
import {Store} from "../server/store.js";
import {dependencyGraph,dependencyState,boardStatus} from "../web/model.js";
const password="fictional-test-password";
function complete(s,actor,id){const current=s.get(id);let rev=current.rev;for(let i=0;i<current.checklist.length;i++)if(!current.checklist[i].done){const r=s.operate(actor,{opId:id+"-check-"+i,recordId:id,epoch:s.epoch(),baseRev:rev,action:"checklist",fields:{checklistIndex:i,checked:true}});assert.equal(r.ok,true);rev=r.record.rev;}const r=s.operate(actor,{opId:id+"-complete",recordId:id,epoch:s.epoch(),baseRev:rev,action:"complete",reviewBasis:Object.fromEntries(current.links.map(k=>[k,s.get(k).rev])),fields:{}});assert.equal(r.ok,true);}
test("Beta3 bracket workflow uses direct cross-workspace links, distinguishes completed prerequisites and unblocks only when all are done",()=>{
 const s=new Store(":memory:",{adminPassword:password,demo:true});try{
 const actor=s.authenticate("coach",password).account;
 const drawing=s.get("b3-drawing"),sketch=s.get("b3-sketch"),cut=s.get("b3-cut");
 let g=dependencyGraph(drawing,s.records());assert.equal(g.upstream[0].record.title,sketch.title);assert.equal(g.upstream[0].state,"complete");assert.equal(g.waiting.length,0);assert.equal(g.holding[0].id,cut.id);assert.equal(g.holding[0].record.workspaceId,"ws-mechanical");
 assert.equal(boardStatus(cut,s.records()),"Waiting");complete(s,actor,drawing.id);g=dependencyGraph(s.get(drawing.id),s.records());
 assert.equal(g.current,"complete");assert.equal(g.holding.length,0);assert.equal(g.downstream[0].otherWaiting.length,0);assert.equal(boardStatus(s.get(cut.id),s.records()),"Ready");
 const multiple={...s.get(cut.id),links:[drawing.id,"b3-software"]};const records=s.records().map(r=>r.id===multiple.id?multiple:r);
 const m=dependencyGraph(s.get(drawing.id),records);assert.equal(m.downstream[0].otherWaiting[0].id,"b3-software");assert.equal(boardStatus(multiple,records),"Waiting");
 }finally{s.close();}
});
test("dependency graph excludes trace-only, archived, optional and other-season targets; missing and uncertain links never count as clear",()=>{
 const s=new Store(":memory:",{adminPassword:password,demo:true});try{
 const records=s.records(),drawing=s.get("b3-drawing"),sketch=s.get("b3-sketch"),cut=s.get("b3-cut");
 const extras=[{...cut,id:"archive",status:"archived"},{...cut,id:"idea",isIdea:true},{...cut,id:"trace",links:[],traceIds:[drawing.id]},{...cut,id:"different",seasonId:"elsewhere"}];
 const g=dependencyGraph({...drawing,links:[sketch.id,"missing", "archive"]},[...records,...extras]);
 assert.deepEqual(g.downstream.map(x=>x.id),[cut.id]);assert.deepEqual(g.waiting.map(x=>x.state),["missing","archived"]);
 const offline=dependencyGraph(drawing,records,{confirmed:false});assert.equal(offline.upstream[0].state,"unverified");
 const pending=dependencyGraph(drawing,records,{uncertain:r=>r.id===sketch.id});assert.equal(pending.upstream[0].state,"pending");
 assert.equal(dependencyState(sketch,records,{confirmed:false}),"unverified");
 }finally{s.close();}
});
