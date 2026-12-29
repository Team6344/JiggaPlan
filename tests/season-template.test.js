/* SPDX-License-Identifier: GPL-3.0-only */
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {Store} from "../server/store.js";
import {makeServer} from "../server/index.js";
import {fictionalSample} from "../server/sample.js";
import {canEdit} from "../web/model.js";
const password="fictional-season-template-password",anchor="2027-01-09",next="2028-01-15";
const dayMs=86400000,shift=Math.round((Date.parse(next)-Date.parse(anchor))/dayMs),add=(d,n)=>d?new Date(Date.parse(d)+n*dayMs).toISOString().slice(0,10):"";
function sample96(){
 const base=fictionalSample(new Date("2027-01-09T12:00:00Z")),task=base.find(r=>r.id==="b3-software"),count=base.filter(r=>r.kind==="task").length;
 return [...base,...Array.from({length:96-count},(_,i)=>({...task,id:"practice-task-"+i,title:"Fictional reusable task "+i,links:i?["practice-task-"+(i-1)]:["b3-sketch"]}))];
}
function fixture(file=":memory:"){
 const options={adminPassword:password,demo:true,sampleProvider:sample96},store=new Store(file,options),admin=store.authenticate("coach",password).account;
 if(process.env.PLAN_TEST_BACKUP)store.restore(admin,JSON.parse(readFileSync(process.env.PLAN_TEST_BACKUP,"utf8")),"REPLACE TEST DATA");
 const coach=store.createAccount(admin,{username:"shop-coach",role:"coach",password}),student=store.createAccount(admin,{username:"cad-group",role:"student",workspaceId:"ws-cad",password});
 const season=store.records().find(r=>r.kind==="season");
 return{store,admin,coach,student,season,options};
}
function exportArgs(season){return {seasonId:season.id,anchorType:"kickoff",anchorDate:anchor};}
function status(n){return e=>e.status===n;}
const clone=value=>JSON.parse(JSON.stringify(value));
test("96-task dated season template: preview, fresh IDs, all dependency remaps, clean draft state, existing data and scopes unchanged",()=>{
 const {store,admin,coach,student,season}=fixture();try{
  const source=store.records().find(r=>r.kind==="task"&&r.workspaceId==="ws-cad"&&r.status!=="approved"&&r.status!=="submitted");
  let n=0;const op=(action,fields)=>{const result=store.operate(admin,{opId:"template-test-"+(++n),recordId:source.id,baseRev:store.get(source.id).rev,action,fields,epoch:store.epoch()});assert.equal(result.ok,true,result.error);};
  op("edit",{blocker:"Fictional prior blocker",evidence:"Fictional prior evidence",revisionLabel:"Historical revision",resourceReady:false});
  if(source.checklist.length)op("checklist",{checklistIndex:0,checked:true});
  op("assign",{owner:{type:"account",workspaceId:"ws-cad",username:student.username}});
  op("evidence",{evidenceRefs:[{type:"drawing",label:"Prior drawing",reference:"fictional/old-drawing.pdf",revision:"C"}]});
  const before=store.records(),history=store.export(admin).events,epoch=store.epoch(),cursor=store.cursor(),accounts=store.listAccounts(admin);
  assert.equal(before.filter(r=>r.kind==="task").length,96);
  const template=store.exportSeasonTemplate(coach,exportArgs(season)),serialized=JSON.stringify(template);
  assert.equal(template.format,"jiggaplan-season-template-v1");assert.equal(template.records.filter(r=>r.kind==="task").length,96);
  for(const forbidden of ["Fictional prior blocker","Fictional prior evidence","Historical revision","fictional/old-drawing.pdf",student.username,'"approvalBasis"','"owner"','"status"','"done"','"updated"','"evidenceRefs"'])assert.ok(!serialized.includes(forbidden),forbidden);
  assert.ok(template.records.every(r=>/^r[1-9]\d*$/.test(r.id)));
  const data={template,title:"2028 fictional new season",anchorDate:next},preview=store.previewSeasonTemplate(coach,data);
  assert.equal(preview.tasks,96);assert.equal(preview.workspaces,8);assert.equal(preview.projects,2+(process.env.PLAN_TEST_BACKUP?6:0));assert.equal(preview.dayShift,shift);assert.equal(preview.anchorType,"kickoff");assert.equal(preview.leadAccounts,1);
  assert.deepEqual(store.records(),before);assert.equal(store.cursor(),cursor);
  assert.throws(()=>store.createSeasonTemplate(coach,{...data,previewToken:preview.previewToken}),status(403));
  assert.throws(()=>store.createSeasonTemplate(coach,{...data,title:"Changed",previewToken:preview.previewToken,confirm:"CREATE NEW SEASON"}),status(409));
  const result=store.createSeasonTemplate(coach,{...data,previewToken:preview.previewToken,confirm:"CREATE NEW SEASON"});
  const all=store.records(),fresh=all.filter(r=>r.id===result.seasonId||r.seasonId===result.seasonId);
  assert.equal(fresh.length,before.length);assert.equal(store.epoch(),epoch);assert.equal(store.cursor(),cursor+fresh.length);assert.deepEqual(store.listAccounts(admin),accounts);
  assert.deepEqual(before,before.map(r=>store.get(r.id)));assert.deepEqual(store.export(admin).events.slice(0,history.length),history);
  const mapping=new Map(before.map(r=>[r.id,r.kind==="season"?result.seasonId:fresh.find(t=>t.kind===r.kind&&t.title===r.title)?.id]));
  assert.ok([...mapping.values()].every(Boolean));assert.equal(new Set(mapping.values()).size,fresh.length);
  const oldIds=new Set(before.map(r=>r.id));
  for(const r of before){
   const c=store.get(mapping.get(r.id));assert.ok(!oldIds.has(c.id));assert.equal(c.status,"draft");assert.equal(c.rev,1);assert.deepEqual(c.approvalBasis,{});
   assert.equal(c.startDate,add(r.startDate,shift));assert.equal(c.due,add(r.due,shift));assert.equal(c.durationDays,r.durationDays);
   assert.deepEqual(c.links,r.links.map(k=>mapping.get(k)));assert.deepEqual(c.traceIds,r.traceIds.map(k=>mapping.get(k)));
   for(const ref of ["seasonId","workspaceId","projectId","recipientId"])assert.equal(c[ref],r[ref]?mapping.get(r[ref]):"");
   assert.equal(c.owner,undefined);assert.equal(c.evidenceRefs,undefined);assert.equal(c.evidence,"");assert.equal(c.revisionLabel,"");assert.equal(c.blocker,"");assert.equal(c.resourceReady,true);assert.ok(c.checklist.every(i=>!i.done));
   if(c.kind==="task")assert.equal(canEdit(student,c),false);
   assert.ok(store.history(c.id).every(h=>h.action==="template-create"&&h.actor===coach.username));
  }
  // A fast runner can timestamp more than 50 task creates in the same
  // millisecond; the paginated configuration audit still must contain the event.
  let foundAudit=false,offset=0;
  do{const page=store.userAudit(admin,{offset});foundAudit||=page.items.some(i=>i.action==="season-template-create"&&i.target===result.seasonId);offset=page.nextOffset;}while(offset!==null&&!foundAudit);
  assert.ok(foundAudit,"template creation is present in paginated user audit");
  assert.deepEqual(store.createSeasonTemplate(coach,{...data,previewToken:preview.previewToken,confirm:"CREATE NEW SEASON"}),result);
  assert.equal(store.records().length,all.length);assert.equal(store.cursor(),cursor+fresh.length);
  assert.throws(()=>store.previewSeasonTemplate(coach,data),status(409));
  // Competition anchor shifts the same structure by a different signed offset.
  const comp=store.exportSeasonTemplate(admin,{seasonId:season.id,anchorType:"competition",anchorDate:"2027-03-19"});
  assert.equal(comp.anchor.type,"competition");assert.equal(store.previewSeasonTemplate(admin,{template:comp,title:"Alternative competition anchor",anchorDate:"2028-03-10"}).dayShift,357);
 }finally{store.close();}
});
test("malformed or stale template, duplicate alias, cycle, invalid date, added evidence/owner, permissions: no partial writes",()=>{
 const {store,admin,coach,student,season}=fixture();try{
  const template=store.exportSeasonTemplate(admin,exportArgs(season)),before=store.records(),cursor=store.cursor(),epoch=store.epoch();
  const data={template,title:"New season",anchorDate:next};
  assert.throws(()=>store.exportSeasonTemplate(student,exportArgs(season)),status(403));assert.throws(()=>store.previewSeasonTemplate(student,data),status(403));
  const preview=store.previewSeasonTemplate(coach,data);
  assert.throws(()=>store.createSeasonTemplate(student,{...data,previewToken:preview.previewToken,confirm:"CREATE NEW SEASON"}),status(403));
  assert.throws(()=>store.createSeasonTemplate(admin,{...data,previewToken:preview.previewToken,confirm:"CREATE NEW SEASON"}),status(409));
  assert.throws(()=>store.previewSeasonTemplate(admin,{...data,anchorDate:"2028-02-30"}),status(400));
  assert.throws(()=>store.previewSeasonTemplate(admin,{...data,title:season.title.toUpperCase()}),status(409));
  const variants=[
   t=>t.format="jiggaplan-lab-backup-v1",
   t=>t.records[1].id=t.records[0].id,
   t=>t.records.find(r=>r.kind==="task").links=["r9999"],
   t=>{const a=t.records.find(r=>r.kind==="task"),b=t.records.find(r=>r.kind==="task"&&r!==a);a.links=[b.id];b.links=[a.id];},
   t=>t.records.find(r=>r.kind==="task").dueOffset=3661,
   t=>t.records.find(r=>r.kind==="task").owner={username:"forged"},
   t=>t.records.find(r=>r.kind==="task").evidenceRefs=[],
   t=>t.records.find(r=>r.kind==="task").checklist=[{text:"forged",done:true}],
   t=>t.records.find(r=>r.kind==="task").seasonId="r9999",
   t=>t.records.find(r=>r.kind==="task").workspaceId=t.records[0].id,
   t=>t.anchor.date="2027-02-29"
  ];
  for(const modify of variants){const bad=clone(template);modify(bad);assert.throws(()=>store.previewSeasonTemplate(coach,{...data,template:bad}),status(400));assert.throws(()=>store.createSeasonTemplate(coach,{...data,template:bad,previewToken:preview.previewToken,confirm:"CREATE NEW SEASON"}));}
  assert.deepEqual(store.records(),before);assert.equal(store.cursor(),cursor);assert.equal(store.epoch(),epoch);
  store.restore(admin,store.export(admin),"REPLACE TEST DATA");
  assert.throws(()=>store.createSeasonTemplate(coach,{...data,previewToken:preview.previewToken,confirm:"CREATE NEW SEASON"}),status(409));
 }finally{store.close();}
});
test("real Hub HTTP routes, durable server preview and idempotent creation survive restart",async()=>{
 const dir=mkdtempSync(join(tmpdir(),"plan-template-test-")),file=join(dir,"hub.sqlite");let store,server;
 try{
  const f=fixture(file);store=f.store;server=makeServer(store);await new Promise(r=>server.listen(0,"127.0.0.1",r));let origin="http://127.0.0.1:"+server.address().port;
  const login=user=>store.authenticate(user,password),coach=login(f.coach.username),student=login(f.student.username);
  const post=async(path,token,body)=>fetch(origin+path,{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify(body)});
  assert.equal((await post("/api/templates/export",student.token,exportArgs(f.season))).status,403);
  const exported=await post("/api/templates/export",coach.token,exportArgs(f.season));assert.equal(exported.status,200);
  const data={template:await exported.json(),title:"HTTP test season",anchorDate:next},response=await post("/api/templates/preview",coach.token,data);
  assert.equal(response.status,200);const preview=await response.json();assert.equal(preview.tasks,96);
  const payload={...data,previewToken:preview.previewToken,confirm:"CREATE NEW SEASON"};
  assert.equal((await post("/api/templates/create",student.token,payload)).status,403);
  await new Promise(r=>server.close(r));server=null;store.close();store=new Store(file,f.options);
  server=makeServer(store);await new Promise(r=>server.listen(0,"127.0.0.1",r));origin="http://127.0.0.1:"+server.address().port;
  const created=await post("/api/templates/create",coach.token,payload);assert.equal(created.status,201);const result=await created.json(),count=store.records().length;
  await new Promise(r=>server.close(r));server=null;store.close();store=new Store(file,f.options);
  server=makeServer(store);await new Promise(r=>server.listen(0,"127.0.0.1",r));origin="http://127.0.0.1:"+server.address().port;
  const retry=await post("/api/templates/create",coach.token,payload);assert.equal(retry.status,201);assert.deepEqual(await retry.json(),result);assert.equal(store.records().length,count);
 }finally{if(server)await new Promise(r=>server.close(r));if(store)store.close();rmSync(dir,{recursive:true,force:true});}
});
