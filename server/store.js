/* SPDX-License-Identifier: GPL-3.0-only */
import { DatabaseSync } from "node:sqlite";
import { randomBytes,randomUUID,scryptSync,timingSafeEqual,createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { KINDS,WORK,STATES,PRIORITIES,canApprove,canEdit,validApproval,readiness,startReasons,needsReview } from "../web/model.js";
import { fictionalSample } from "./sample.js";
const idPattern=/^[a-zA-Z0-9-]{1,100}$/;
const userPattern=/^[a-z0-9_-]{3,40}$/;
const MAX_RECORDS=2000,MAX_HISTORY=50000;
export class StoreError extends Error{constructor(message,status=400){super(message);this.status=status;}}
const fail=(message,status=400)=>{throw new StoreError(message,status)};
const hashToken=token=>createHash("sha256").update(token).digest("hex");
const now=()=>new Date().toISOString();
const str=(value,max=4096)=>{if(typeof value!=="string"||value.length>max)fail("Invalid text field");return value.trim();};
const id=(v,optional=false)=>{if(optional&&v==="")return "";if(typeof v!=="string"||!idPattern.test(v))fail("Invalid record identifier");return v;};
function listIds(v){if(!Array.isArray(v)||v.length>100)fail("Invalid linked records");const a=v.map(x=>id(x));if(new Set(a).size!==a.length)fail("Duplicate linked record");return a;}
function passwordHash(password,salt=randomBytes(16).toString("hex")){if(typeof password!=="string"||password.length<12||password.length>128)fail("Use a password of 12–128 characters");return salt+":"+scryptSync(password,salt,32).toString("hex");}
function verifyPassword(password,stored){try{if(typeof password!=="string"||password.length>128)return false;const [salt,hash]=stored.split(":");return timingSafeEqual(scryptSync(password,salt,32),Buffer.from(hash,"hex"));}catch{return false;}}
const defaults={title:"",seasonId:"",workspaceId:"",projectId:"",details:"",due:"",priority:"Should",acceptance:"",checklist:[],links:[],traceIds:[],blocker:"",revisionLabel:"",phase:"before",recipientId:"",evidence:"",requiresReview:false,isIdea:false,startDate:"",durationDays:1,milestone:false,resourceName:"",resourceReady:true};
function normalizeFields(raw){
 if(!raw||typeof raw!=="object"||Array.isArray(raw))fail("Invalid record");
 const r={...defaults,...raw};
 if(!KINDS.includes(r.kind))fail("Unknown record kind");
 const out={id:id(r.id),kind:r.kind,title:str(r.title,160),seasonId:id(r.seasonId,true),workspaceId:id(r.workspaceId,true),projectId:id(r.projectId,true),details:str(r.details),due:str(r.due,10),priority:str(r.priority,12),acceptance:str(r.acceptance),blocker:str(r.blocker,500),revisionLabel:str(r.revisionLabel,80),recipientId:id(r.recipientId,true),phase:str(r.phase,10),evidence:str(r.evidence),links:listIds(r.links),traceIds:listIds(r.traceIds),requiresReview:r.requiresReview===true,isIdea:r.kind==="task"&&r.isIdea===true,startDate:str(r.startDate,10),durationDays:r.durationDays,milestone:r.milestone===true,resourceName:str(r.resourceName,160),resourceReady:r.resourceReady!==false};
 if(!out.title||!PRIORITIES.includes(out.priority)||!["before","during","after"].includes(out.phase))fail("Title, priority or meeting phase invalid");
 if(out.due&&!/^\d{4}-\d{2}-\d{2}$/.test(out.due))fail("Due date must be YYYY-MM-DD");
 if(out.startDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(out.startDate)||!Number.isFinite(Date.parse(out.startDate))||new Date(out.startDate).toISOString().slice(0,10)!==out.startDate))fail("Start date must be valid YYYY-MM-DD");
 if(!Number.isInteger(out.durationDays)||out.durationDays<1||out.durationDays>365)fail("Duration must be 1–365 days");
 if(!Array.isArray(r.checklist)||r.checklist.length>30)fail("Checklist limit is 30");
 out.checklist=r.checklist.map(c=>{if(!c||typeof c.done!=="boolean")fail("Invalid checklist item");const text=str(c.text,200);if(!text)fail("Empty checklist item");return{text,done:c.done};});
 return out;
}
function validateRef(record,records){
 const ref=(key,kind,required=false)=>{
  const val=record[key];if(!val){if(required)fail("Choose "+kind);return;}
  const other=records.find(x=>x.id===val);
  if(!other||other.kind!==kind||other.status==="archived")fail("Unknown or archived "+kind);
  if(kind!=="season"&&other.seasonId!==record.seasonId)fail("References must belong to the same season");
 };
 ref("seasonId","season",record.kind!=="season");ref("workspaceId","workspace",WORK.includes(record.kind));
 ref("projectId","project");ref("recipientId","workspace");
 if(record.kind==="season"&&(record.seasonId||record.workspaceId||record.projectId))fail("Season cannot belong to another record");
 if(record.kind==="workspace"&&(record.workspaceId||record.projectId))fail("Workspace cannot belong to a workspace or project");
 if(record.kind==="project"&&record.projectId)fail("Project cannot belong to itself or another project");
 if(record.kind==="handoff"&&(!record.recipientId||record.recipientId===record.workspaceId))fail("Handoff needs a different receiving workspace");
 for(const k of [...record.links,...record.traceIds]){
  const x=records.find(z=>z.id===k);
  if(!x||x.status==="archived"||x.id===record.id||x.seasonId!==record.seasonId||!WORK.includes(x.kind))fail("Invalid linked work record");
 }
 const visited=new Set(),stack=[...record.links];while(stack.length){const key=stack.pop();if(key===record.id)fail("Circular prerequisite");if(visited.has(key))continue;visited.add(key);stack.push(...(records.find(x=>x.id===key)?.links||[]));}
}
export class Store{
 constructor(file,{adminPassword,demo=false,sampleProvider=fictionalSample}={}){
  if(file!==":memory:")mkdirSync(dirname(file),{recursive:true});
  this.db=new DatabaseSync(file);
  this.db.exec("PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=4000;");
  this.db.exec(`CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY,value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS accounts(username TEXT PRIMARY KEY,role TEXT NOT NULL,workspace TEXT,password TEXT NOT NULL,active INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,username TEXT NOT NULL,expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY,json TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY AUTOINCREMENT,record_id TEXT NOT NULL,actor TEXT NOT NULL,action TEXT NOT NULL,stamp TEXT NOT NULL,json TEXT NOT NULL,reason TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS ops(id TEXT PRIMARY KEY,actor TEXT NOT NULL,body TEXT NOT NULL,result TEXT NOT NULL);`);
  if(!this.db.prepare("SELECT username FROM accounts WHERE role='admin'").get()){
   if(!adminPassword)fail("Set a unique JIGGAPLAN_ADMIN_PASSWORD to initialize the Hub",500);
   const hashed=passwordHash(adminPassword);
   this.tx(()=>{
    this.db.prepare("INSERT INTO accounts VALUES(?,?,?,?,1)").run("coach","admin","",hashed);
    this.setMeta("epoch",randomUUID());
    if(demo)this.seedSample(sampleProvider(),"system");
   });
  }
  if(!this.epoch())fail("Database requires recovery",500);
 }
 seedSample(samples,actor){
  const rows=samples.map(sample=>({...normalizeFields(sample),rev:1,status:["in-progress","approved","submitted"].includes(sample.seedStatus)?sample.seedStatus:"draft",approvalBasis:{},updated:now()}));
  if(rows.length>MAX_RECORDS||new Set(rows.map(r=>r.id)).size!==rows.length)fail("Sample records invalid",409);
  for(const r of rows)validateRef(r,rows);
  for(const r of rows){if(r.status==="approved"&&(r.kind!=="task"||needsReview(r)||r.links.length||!validApproval(r,rows)))fail("Invalid completed fictional task",409);this.putRecord(r);this.event(r,actor,"seed","Fictional Beta 3 sample, not an actual approval or completed job");}
 }
 resetSample(actor,data){
  if(actor.role!=="admin"||data?.confirm!=="RESET SAMPLE DATA")fail("Admin confirmation required",403);
  return this.tx(()=>{
   if(data.epoch!==this.epoch()||data.cursor!==this.cursor())fail("Data changed since backup. Export again and confirm.",409);
   const sample=fictionalSample(),known=new Set(sample.map(r=>r.id));
   for(const a of this.db.prepare("SELECT DISTINCT workspace FROM accounts WHERE role='lead'").all()){
    if(!a.workspace)continue;
    id(a.workspace);
    if(known.has(a.workspace)){if(sample.find(r=>r.id===a.workspace)?.kind!=="workspace")fail("A custom workspace ID conflicts with the sample; back up and rename it first",409);continue;}
    const previous=this.get(a.workspace);
    sample.push({id:a.workspace,kind:"workspace",seasonId:"season-demo",title:previous?.kind==="workspace"?previous.title:"Retained workspace",workspaceId:"",projectId:""});
    known.add(a.workspace);
   }
   this.db.exec("DELETE FROM records; DELETE FROM events; DELETE FROM ops; DELETE FROM sqlite_sequence WHERE name='events';");
   this.setMeta("epoch",randomUUID());
   this.seedSample(sample,actor.username);
   return {epoch:this.epoch(),cursor:this.cursor(),records:this.records()};
  });
 }
 close(){this.db.close();}
 tx(f){this.db.exec("BEGIN IMMEDIATE");try{const v=f();this.db.exec("COMMIT");return v;}catch(e){this.db.exec("ROLLBACK");throw e;}}
 setMeta(k,v){this.db.prepare("INSERT INTO meta VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(k,v);}
 epoch(){return this.db.prepare("SELECT value FROM meta WHERE key='epoch'").get()?.value;}
 records(){return this.db.prepare("SELECT json FROM records ORDER BY id").all().map(x=>JSON.parse(x.json));}
 get(id){const row=this.db.prepare("SELECT json FROM records WHERE id=?").get(id);return row?JSON.parse(row.json):null;}
 putRecord(record){this.db.prepare("INSERT INTO records VALUES(?,?) ON CONFLICT(id) DO UPDATE SET json=excluded.json").run(record.id,JSON.stringify(record));}
 event(r,actor,action,reason=""){this.db.prepare("INSERT INTO events(record_id,actor,action,stamp,json,reason) VALUES(?,?,?,?,?,?)").run(r.id,actor,action,now(),JSON.stringify(r),reason);}
 cursor(){return Number(this.db.prepare("SELECT COALESCE(MAX(seq),0) n FROM events").get().n);}
 account(username){const a=this.db.prepare("SELECT username,role,workspace,active FROM accounts WHERE username=?").get(username);return a?{username:a.username,role:a.role,workspaceId:a.workspace,active:!!a.active}:null;}
 authenticate(username,password){
  const row=this.db.prepare("SELECT * FROM accounts WHERE username=?").get(typeof username==="string"?username:"");
  // Do comparable work even for unknown accounts, and return a uniform auth error.
  const good=verifyPassword(password,row?.password||"00000000000000000000000000000000:0000000000000000000000000000000000000000000000000000000000000000");
  if(!row?.active||!good)fail("Invalid local account or password",401);
  const token=randomBytes(32).toString("hex");
  this.db.prepare("DELETE FROM sessions WHERE expires<?").run(Date.now());
  this.db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(hashToken(token),row.username,Date.now()+12*3600*1000);
  return{token,account:this.account(row.username),epoch:this.epoch()};
 }
 session(token){if(typeof token!=="string"||!/^[a-f0-9]{64}$/.test(token))fail("Sign in to the Hub",401);
  const s=this.db.prepare("SELECT username FROM sessions WHERE hash=? AND expires>?").get(hashToken(token),Date.now());
  const a=s&&this.account(s.username);if(!a?.active||a.role==="lead"&&(!this.get(a.workspaceId)||this.get(a.workspaceId).status==="archived"))fail("Sign in to the Hub",401);return a;}
 logout(token){if(token)this.db.prepare("DELETE FROM sessions WHERE hash=?").run(hashToken(token));}
 listAccounts(actor){if(actor.role!=="admin")fail("Admin only",403);return this.db.prepare("SELECT username FROM accounts ORDER BY username").all().map(x=>this.account(x.username));}
 createAccount(actor,data){
  if(actor.role!=="admin")fail("Admin only",403);
  const {username,role}=data;if(typeof username!=="string"||!userPattern.test(username)||!["admin","mentor","lead"].includes(role))fail("Use a fictional account alias and valid role");
  const workspaceId=role==="lead"?id(data.workspaceId):"";
  if(workspaceId){const w=this.get(workspaceId);if(!w||w.kind!=="workspace"||w.status==="archived")fail("Choose active workspace");}
  if(this.account(username))fail("That account already exists",409);
  const hashed=passwordHash(data.password);this.db.prepare("INSERT INTO accounts VALUES(?,?,?,?,1)").run(username,role,workspaceId,hashed);return this.account(username);
 }
 disableAccount(actor,username){
  if(actor.role!=="admin"||username===actor.username)fail("Admin cannot disable their current account",403);
  this.tx(()=>{this.db.prepare("UPDATE accounts SET active=0 WHERE username=?").run(username);this.db.prepare("DELETE FROM sessions WHERE username=?").run(username);});
 }
 pull(after,epoch){
  const cursor=this.cursor(),current=this.epoch();
  if(epoch!==current||!Number.isSafeInteger(after)||after<0||after>cursor)return{epoch:current,cursor,full:true,records:this.records()};
  const events=this.db.prepare("SELECT seq,json FROM events WHERE seq>? ORDER BY seq LIMIT 1000").all(after);
  return{epoch:current,cursor:events.at(-1)?.seq??after,full:false,records:events.map(x=>JSON.parse(x.json)),more:events.length===1000};
 }
 history(recordId){return this.db.prepare("SELECT seq,actor,action,stamp,json,reason FROM events WHERE record_id=? ORDER BY seq DESC LIMIT 100").all(id(recordId)).map(x=>({seq:x.seq,actor:x.actor,action:x.action,stamp:x.stamp,record:JSON.parse(x.json),reason:x.reason}));}
 operate(actor,op){
  if(!op||typeof op!=="object")fail("Invalid operation");id(op.opId);id(op.recordId);
  if(op.epoch!==this.epoch())return{ok:false,conflict:true,error:"Hub dataset changed; inspect server records before resubmission",current:this.get(op.recordId),epoch:this.epoch()};
  const body=JSON.stringify(op);if(body.length>60000)fail("Operation too large",413);
  return this.tx(()=>{
   const prior=this.db.prepare("SELECT * FROM ops WHERE id=?").get(op.opId);
   if(prior){if(prior.actor!==actor.username||prior.body!==body)fail("Operation ID reused with different data",409);return JSON.parse(prior.result);}
   let result;
   try{result={ok:true,record:this.mutate(actor,op),epoch:this.epoch()};}
   catch(e){if(!(e instanceof StoreError))throw e;result={ok:false,conflict:e.status===409,status:e.status,error:e.message,current:this.get(op.recordId),epoch:this.epoch()};}
   this.db.prepare("INSERT INTO ops VALUES(?,?,?,?)").run(op.opId,actor.username,body,JSON.stringify(result));return result;
  });
 }
 mutate(actor,op){
  const current=this.get(op.recordId),records=this.records(),reason=str(op.reason||"",500);
  if(!Number.isSafeInteger(op.baseRev)||op.baseRev<0)fail("Invalid base revision");
  if((current?.rev||0)!==op.baseRev)fail("Record changed since this edit; review current revision",409);
  let r;const action=op.action;
  if(action==="create"){
   if(current)fail("Record already exists",409);if(records.length>=MAX_RECORDS)fail("Dataset record limit reached");
   r={...normalizeFields({...op.fields,id:op.recordId}),status:"draft",rev:1,approvalBasis:{},updated:now()};
   if(!canEdit(actor,r))fail("Role cannot create this record",403);validateRef(r,records);
  }else{
   if(!current)fail("Record missing",409);if(current.status==="archived")fail("Record archived",409);
   if(action==="edit"){
    if(!canEdit(actor,current))fail("Role cannot edit this record",403);
    r={...normalizeFields({...current,...op.fields,id:current.id,kind:current.kind}),status:"draft",rev:current.rev+1,approvalBasis:{},updated:now()};
    if(current.requiresReview===true&&r.requiresReview===false&&!canApprove(actor))fail("Mentor or Admin must remove formal review requirement",403);
    if(actor.role!=="admin"&&(r.seasonId!==current.seasonId||r.workspaceId!==current.workspaceId))fail("Only admin may move work between workspaces/seasons",403);
    validateRef(r,records);
   }else if(action==="checklist"){
    if(!canEdit(actor,current)||!WORK.includes(current.kind))fail("Role cannot update checklist",403);
    const i=op.fields?.checklistIndex,checked=op.fields?.checked;
    if(!Number.isInteger(i)||i<0||i>=current.checklist.length||typeof checked!=="boolean")fail("Invalid checklist change");
    if(current.status==="submitted"||current.status==="approved")fail("Return or edit reviewed work before changing checklist",409);
    r={...current,checklist:current.checklist.map((c,j)=>j===i?{...c,done:checked}:c),rev:current.rev+1,approvalBasis:{},updated:now()};
   }else if(action==="start"||action==="complete"){
    if(!canEdit(actor,current)||current.kind!=="task")fail("Role cannot start or complete this task",403);
    if(action==="start"){
     if(!["draft","returned","in-progress"].includes(current.status)&&!(current.status==="approved"&&!validApproval(current,records)))fail("Task cannot be started in this state",409);
     const reasons=startReasons(current,records);if(reasons.length)fail(reasons.join("; "),409);
     r={...current,status:"in-progress",rev:current.rev+1,approvalBasis:{},updated:now()};
    }else{
     if(current.status!=="in-progress")fail("Start task first",409);
     if(needsReview(current))fail("Submit this task for mentor review instead",409);
     const reasons=readiness(current,records);if(reasons.length)fail(reasons.join("; "),409);
     const basis=op.reviewBasis;
     if(!basis||Object.keys(basis).length!==current.links.length||current.links.some(k=>basis[k]!==this.get(k)?.rev))fail("Prerequisite revision changed; inspect and retry",409);
     r={...current,status:"approved",rev:current.rev+1,approvalBasis:Object.fromEntries(current.links.map(k=>[k,this.get(k).rev])),updated:now()};
    }
   }else if(action==="submit"){
    if(!canEdit(actor,current)||!WORK.includes(current.kind))fail("Role cannot submit this record",403);
    if(current.status!=="draft"&&current.status!=="in-progress"&&current.status!=="returned"&&!(current.status==="approved"&&!validApproval(current,records)))fail("Only draft, returned or stale work can be submitted",409);
    if(!current.acceptance)fail("Define acceptance criteria first");
    if(current.isIdea)fail("Commit idea before submission");
    r={...current,status:"submitted",rev:current.rev+1,approvalBasis:{},updated:now()};
   }else if(action==="approve"||action==="return"){
    if(!canApprove(actor)||!WORK.includes(current.kind))fail("Only mentor/admin may approve or return work",403);
    if(action==="approve"){
     if(current.status!=="submitted")fail("Submit work for review before approval",409);
     const reasons=readiness(current,records);if(reasons.length)fail(reasons.join("; "),409);
     // A mentor must approve precisely the prerequisite revisions actually reviewed.
     const basis=op.reviewBasis;
     if(!basis||typeof basis!=="object"||Array.isArray(basis)||Object.keys(basis).length!==current.links.length||
       current.links.some(k=>basis[k]!==this.get(k)?.rev))fail("Prerequisite changed since review; inspect and approve again",409);
     r={...current,status:"approved",rev:current.rev+1,approvalBasis:Object.fromEntries(current.links.map(k=>[k,this.get(k).rev])),updated:now()};
    }else{
     if(!["submitted","approved"].includes(current.status)||!reason)fail("Return submitted or approved work with a reason");
     r={...current,status:"returned",rev:current.rev+1,approvalBasis:{},updated:now()};
    }
   }else if(action==="archive"){
    if(actor.role!=="admin"||!reason)fail("Admin archive with reason required",403);
    if(records.some(x=>x.id!==current.id&&x.status!=="archived"&&[x.seasonId,x.workspaceId,x.projectId,x.recipientId,...x.links,...x.traceIds].includes(current.id)))fail("Archive dependents or remove references first",409);
    r={...current,status:"archived",rev:current.rev+1,approvalBasis:{},updated:now()};
   }else fail("Unknown operation");
  }
  if(this.cursor()>=MAX_HISTORY)fail("History limit reached; export/archive in a separate dataset",409);
  this.putRecord(r);this.event(r,actor.username,action,reason);return r;
 }
 export(actor){
  if(actor.role!=="admin")fail("Admin only",403);
  return{format:"jiggaplan-lab-backup-v1",records:this.records(),events:this.db.prepare("SELECT seq,record_id,actor,action,stamp,json,reason FROM events ORDER BY seq").all(),exportedAt:now(),epoch:this.epoch(),cursor:this.cursor()};
 }
 restore(actor,data,confirm){
  if(actor.role!=="admin"||confirm!=="REPLACE TEST DATA")fail("Admin explicit restore confirmation required",403);
  if(data?.format!=="jiggaplan-lab-backup-v1"||!Array.isArray(data.records)||data.records.length>MAX_RECORDS||!Array.isArray(data.events)||data.events.length>MAX_HISTORY)fail("Invalid backup format or limits");
  const records=data.records.map(raw=>{
   const r=normalizeFields(raw);if(!STATES.includes(raw.status)||!Number.isSafeInteger(raw.rev)||raw.rev<1||raw.rev>1e8)fail("Invalid record state/revision");
   if(!raw.approvalBasis||typeof raw.approvalBasis!=="object"||Array.isArray(raw.approvalBasis))fail("Invalid approval history");
   const basis={};for(const [key,n]of Object.entries(raw.approvalBasis)){id(key);if(!Number.isSafeInteger(n)||n<1)fail("Invalid revision basis");basis[key]=n;}
   return{...r,status:raw.status,rev:raw.rev,approvalBasis:basis,updated:str(raw.updated,50)};
  });
  if(new Set(records.map(x=>x.id)).size!==records.length)fail("Duplicate record ID");
  for(const r of records){if(r.status!=="archived")validateRef(r,records);}
  // Backup is not authenticated evidence; approvals require fresh Mentor review.
  // Keep historical audit events, reset approved records to submitted and invalidate queued epochs.
  const events=data.events.map(e=>{
    if(!Number.isSafeInteger(e.seq)||e.seq<1||e.seq>MAX_HISTORY||!idPattern.test(e.record_id)||typeof e.json!=="string"||e.json.length>60000)fail("Invalid audit event");
    const raw=JSON.parse(e.json);const normalized=normalizeFields(raw);
    if(normalized.id!==e.record_id||!STATES.includes(raw.status)||!Number.isSafeInteger(raw.rev)||raw.rev<1)fail("Invalid audit record");
    return [e.seq,e.record_id,str(e.actor,40),str(e.action,40),str(e.stamp,50),JSON.stringify({...normalized,status:raw.status,rev:raw.rev,approvalBasis:raw.approvalBasis||{},updated:str(raw.updated,50)}),str(e.reason,500)];
  });
  if(new Set(events.map(e=>e[0])).size!==events.length||events.length+records.length>MAX_HISTORY)fail("Invalid event sequence or history size");
  return this.tx(()=>{
   this.db.exec("DELETE FROM records; DELETE FROM events; DELETE FROM ops; DELETE FROM sqlite_sequence WHERE name='events';");
   this.setMeta("epoch",randomUUID());
   const insert=this.db.prepare("INSERT INTO events(seq,record_id,actor,action,stamp,json,reason) VALUES(?,?,?,?,?,?,?)");
   for(const e of events)insert.run(...e);
   for(const record of records){
    const r=record.status==="approved"?{...record,status:"submitted",approvalBasis:{},rev:record.rev+1,updated:now()}:record;
    this.putRecord(r);this.event(r,actor.username,"restore","Restored test record; prior approval requires fresh review");
   }
   return{epoch:this.epoch(),records:this.records(),cursor:this.cursor()};
  });
 }
}
