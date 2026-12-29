/* SPDX-License-Identifier: GPL-3.0-only */
import { DatabaseSync } from "node:sqlite";
import { randomBytes,randomUUID,scryptSync,timingSafeEqual,createHash,createHmac } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { KINDS,WORK,STATES,PRIORITIES,canApprove,canEdit,validApproval,readiness,startReasons,needsReview } from "../web/model.js";
import { fictionalSample } from "./sample.js";
import {reconcileAlerts,acknowledgeAlerts} from "../web/alerts.js";
import {exportSeasonTemplate,stageSeasonTemplate,materializeSeasonTemplate} from "./season-template.js";
function hubDay(){
 const parts=new Intl.DateTimeFormat("en-CA",{year:"numeric",month:"2-digit",day:"2-digit",...(process.env.JIGGAPLAN_TIME_ZONE?{timeZone:process.env.JIGGAPLAN_TIME_ZONE}:{})}).formatToParts(new Date());
 return ["year","month","day"].map(t=>parts.find(p=>p.type===t).value).join("-");
}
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
// Keep bootstrap/recovery Admin-strength policy; only new Coach/Student
// credentials use the relaxed minimum. Hash format is unchanged.
function passwordHash(password,{role="admin",salt=randomBytes(16).toString("hex")}={}){
 const minimum=role==="admin"?12:8;
 if(typeof password!=="string"||password.length<minimum||password.length>128)fail("Use a password of "+minimum+"–128 characters");
 return salt+":"+scryptSync(password,salt,32).toString("hex");
}
function verifyPassword(password,stored){try{if(typeof password!=="string"||password.length>128)return false;const [salt,hash]=stored.split(":");return timingSafeEqual(scryptSync(password,salt,32),Buffer.from(hash,"hex"));}catch{return false;}}
const defaults={title:"",seasonId:"",workspaceId:"",projectId:"",details:"",due:"",priority:"Should",acceptance:"",checklist:[],links:[],traceIds:[],blocker:"",revisionLabel:"",phase:"before",recipientId:"",evidence:"",requiresReview:false,isIdea:false,startDate:"",durationDays:1,milestone:false,resourceName:"",resourceReady:true};
function normalizeOwner(value,workspaceId){
 if(!value||typeof value!=="object"||Array.isArray(value)||!["account","workspace","review"].includes(value.type)||value.workspaceId!==workspaceId)fail("Invalid task ownership");
 if(value.type==="account"){if(typeof value.username!=="string"||!userPattern.test(value.username))fail("Invalid owner alias");return{type:"account",workspaceId,username:value.username};}
 return{type:value.type,workspaceId};
}
function normalizeEvidence(values){
 if(!Array.isArray(values)||values.length>12)fail("Up to 12 evidence references per record");
 return values.map(v=>{
  if(!v||typeof v!=="object"||!["drawing","document","photo","other"].includes(v.type))fail("Choose an evidence type");
  const label=str(v.label,120),reference=str(v.reference,500),revision=str(v.revision,80);
  if(!label||!reference||!revision||/[\x00-\x1f\x7f]/.test(reference))fail("Evidence label, reference and revision required");
  if(/^[a-z][a-z0-9+.-]*:/i.test(reference)&&!/^([a-z]:[\\/]|https:\/\/)/i.test(reference))fail("Only HTTPS links or plain local paths/references");
  if(/^https:/i.test(reference)){let u;try{u=new URL(reference);}catch{fail("Invalid HTTPS reference");}if(u.protocol!=="https:"||u.username||u.password||u.search||u.hash)fail("Use a plain HTTPS URL without credentials, query or fragment");}
  return {type:v.type,label,reference,revision};
 });
}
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
 if(r.evidenceRefs!==undefined){if(!WORK.includes(r.kind))fail("Evidence applies only to work records");out.evidenceRefs=normalizeEvidence(r.evidenceRefs);}if(r.owner!==undefined&&r.owner!==null){if(out.kind!=="task")fail("Ownership applies only to tasks");out.owner=normalizeOwner(r.owner,r.workspaceId);}return out;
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
 constructor(file,{adminPassword,demo=false,sampleProvider=fictionalSample,bootstrapUsername="coach",alertDay=hubDay}={}){
  if(file!==":memory:")mkdirSync(dirname(file),{recursive:true});
  this.alertDay=alertDay;this.alertsReady=false;
  this.db=new DatabaseSync(file);
  this.db.exec("PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=4000;");
  this.db.exec(`CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY,value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS accounts(username TEXT PRIMARY KEY,role TEXT NOT NULL,workspace TEXT,password TEXT NOT NULL,active INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,username TEXT NOT NULL,expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY,json TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY AUTOINCREMENT,record_id TEXT NOT NULL,actor TEXT NOT NULL,action TEXT NOT NULL,stamp TEXT NOT NULL,json TEXT NOT NULL,reason TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS ops(id TEXT PRIMARY KEY,actor TEXT NOT NULL,body TEXT NOT NULL,result TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS custom_views(id TEXT PRIMARY KEY,name TEXT NOT NULL,workspaces TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS account_views(username TEXT PRIMARY KEY,view_id TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS account_scopes(username TEXT PRIMARY KEY,workspaces TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS config_audit(seq INTEGER PRIMARY KEY AUTOINCREMENT,actor TEXT NOT NULL,stamp TEXT NOT NULL,action TEXT NOT NULL,target TEXT NOT NULL,summary TEXT NOT NULL,affected TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS alert_state(username TEXT PRIMARY KEY,json TEXT NOT NULL);`);
  if(!this.db.prepare("SELECT username FROM accounts WHERE role='admin'").get()){
   if(!userPattern.test(bootstrapUsername))fail("Invalid bootstrap Admin alias",500);
   if(!adminPassword)fail("Set a unique JIGGAPLAN_ADMIN_PASSWORD to initialize the Hub",500);
   const hashed=passwordHash(adminPassword);
   this.tx(()=>{
    this.db.prepare("INSERT INTO accounts VALUES(?,?,?,?,1)").run(bootstrapUsername,"admin","",hashed);
    this.setMeta("epoch",randomUUID());
    if(demo)this.seedSample(sampleProvider(),"system");
   });
  }
  if(!this.epoch())fail("Database requires recovery",500);
  this.initializeViews();
  this.alertsReady=true;
  this.tx(()=>{if(!this.db.prepare("SELECT value FROM meta WHERE key='season-template-key-v1'").get())this.setMeta("season-template-key-v1",randomBytes(32).toString("hex"));}); // establish account baselines and preview key
 }
 seedSample(samples,actor){
  const rows=samples.map(sample=>({...normalizeFields(sample),rev:1,status:["in-progress","approved","submitted"].includes(sample.seedStatus)?sample.seedStatus:"draft",approvalBasis:{},updated:now()}));
  if(rows.length>MAX_RECORDS||new Set(rows.map(r=>r.id)).size!==rows.length)fail("Sample records invalid",409);
  for(const r of rows)validateRef(r,rows);
  for(const r of rows){if(r.status==="approved"&&(r.kind!=="task"||needsReview(r)||r.links.length||!validApproval(r,rows)))fail("Invalid completed fictional task",409);this.putRecord(r);this.event(r,actor,"seed","Fictional Beta 3 sample, not an actual approval or completed job");}
 }
 resetSample(actor,data){
  if(this.account(actor.username)?.role!=="admin"||!this.account(actor.username)?.active||data?.confirm!=="RESET SAMPLE DATA")fail("Admin confirmation required",403);
  return this.tx(()=>{
   if(data.epoch!==this.epoch()||data.cursor!==this.cursor())fail("Data changed since backup. Export again and confirm.",409);
   const sample=fictionalSample(),known=new Set(sample.map(r=>r.id));
   const assigned=this.db.prepare("SELECT DISTINCT workspace FROM accounts WHERE role='lead'").all();
   for(const v of [...this.db.prepare("SELECT workspaces FROM custom_views").all(),...this.db.prepare("SELECT workspaces FROM account_scopes").all()])for(const workspace of JSON.parse(v.workspaces))assigned.push({workspace});
   for(const a of assigned){
    if(!a.workspace)continue;
    id(a.workspace);
    if(known.has(a.workspace)){if(sample.find(r=>r.id===a.workspace)?.kind!=="workspace")fail("A custom workspace ID conflicts with the sample; back up and rename it first",409);continue;}
    const previous=this.get(a.workspace);
    sample.push({id:a.workspace,kind:"workspace",seasonId:"season-demo",title:previous?.kind==="workspace"?previous.title:"Retained workspace",workspaceId:"",projectId:""});
    known.add(a.workspace);
   }
   this.db.exec("DELETE FROM records; DELETE FROM events; DELETE FROM ops; DELETE FROM sqlite_sequence WHERE name='events';");
   this.setMeta("epoch",randomUUID());
   this.seedSample(sample,actor.username);this.configAudit(actor.username,"sample-reset","dataset","Explicit fictional sample reset",[]);
   return {epoch:this.epoch(),cursor:this.cursor(),records:this.records()};
  });
 }
 close(){this.db.close();}
 tx(f,{alerts=true}={}){this.db.exec("BEGIN IMMEDIATE");try{const v=f();if(this.alertsReady&&alerts)this.refreshAllAlerts();this.db.exec("COMMIT");return v;}catch(e){this.db.exec("ROLLBACK");throw e;}}
 alertAccounts(){
  return new Map(this.db.prepare("SELECT username FROM accounts WHERE active=1").all().map(({username})=>[username,this.account(username)]));
 }
 alertSnapshot(account,records,accounts,day){
  const previous=this.db.prepare("SELECT json FROM alert_state WHERE username=?").get(account.username)?.json;
  const activeWorkspaces=new Set(records.filter(r=>r.kind==="workspace"&&r.status!=="archived").map(r=>r.id));
  const invalidOwnerIds=records.filter(r=>{
   if(r.kind!=="task"||!r.owner)return false;
   const owner=r.owner,target=owner.type==="account"?accounts.get(owner.username):null;
   return owner.type==="review"||owner.workspaceId!==r.workspaceId||!activeWorkspaces.has(r.workspaceId)||owner.type==="account"&&(!target||target.role==="lead"&&!target.workspaceIds.includes(r.workspaceId));
  }).map(r=>r.id);
  const state=reconcileAlerts(previous?JSON.parse(previous):null,{account,records,epoch:this.epoch(),day,invalidOwnerIds});
  const serialized=JSON.stringify(state);
  if(serialized!==previous)this.db.prepare("INSERT INTO alert_state VALUES(?,?) ON CONFLICT(username) DO UPDATE SET json=excluded.json").run(account.username,serialized);
  return state;
 }
 refreshAllAlerts(){
  const accounts=this.alertAccounts(),records=this.records(),day=this.alertDay();
  this.db.exec("DELETE FROM alert_state WHERE username NOT IN (SELECT username FROM accounts WHERE active=1)");
  for(const account of accounts.values())this.alertSnapshot(account,records,accounts,day);
 }
 alerts(actor,ack=null){
  return this.tx(()=>{
   const accounts=this.alertAccounts(),fresh=accounts.get(actor.username);
   if(!fresh||fresh.role==="lead"&&!fresh.workspaceIds.length)fail("Sign in to the Hub",401);
   const state=this.alertSnapshot(fresh,this.records(),accounts,this.alertDay());
   let next=state;
   if(ack!==null){
    if(!ack||typeof ack.epoch!=="string"||typeof ack.scope!=="string"||!Array.isArray(ack.eventIds)||ack.eventIds.length>500||ack.eventIds.some(x=>typeof x!=="string"||!/^[a-f0-9-]{36}$/.test(x)))fail("Invalid alert acknowledgement");
    // A stale epoch or scope is a no-op. Return the current authoritative
    // feed so an offline client can safely discard its old acknowledgements.
    if(ack.epoch===state.epoch&&ack.scope===state.scope){
     next=acknowledgeAlerts(state,ack.eventIds);
     if(JSON.stringify(next)!==JSON.stringify(state))this.db.prepare("UPDATE alert_state SET json=? WHERE username=?").run(JSON.stringify(next),fresh.username);
    }
   }
   return {epoch:next.epoch,scope:next.scope,feed:next.feed.map(({eventId,id,type,day,read})=>({eventId,id,type,day,read}))};
  },{alerts:false});
 }
 setMeta(k,v){this.db.prepare("INSERT INTO meta VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(k,v);}
 epoch(){return this.db.prepare("SELECT value FROM meta WHERE key='epoch'").get()?.value;}
 records(){return this.db.prepare("SELECT json FROM records ORDER BY id").all().map(x=>JSON.parse(x.json));}
 get(id){const row=this.db.prepare("SELECT json FROM records WHERE id=?").get(id);return row?JSON.parse(row.json):null;}
 putRecord(record){this.db.prepare("INSERT INTO records VALUES(?,?) ON CONFLICT(id) DO UPDATE SET json=excluded.json").run(record.id,JSON.stringify(record));}
 event(r,actor,action,reason=""){this.db.prepare("INSERT INTO events(record_id,actor,action,stamp,json,reason) VALUES(?,?,?,?,?,?)").run(r.id,actor,action,now(),JSON.stringify(r),reason);}
 cursor(){return Number(this.db.prepare("SELECT COALESCE(MAX(seq),0) n FROM events").get().n);}
 workspaceActive(workspace){const w=this.get(workspace);return w?.kind==="workspace"&&w.status!=="archived";}
 getView(viewId){const r=this.db.prepare("SELECT id,name,workspaces FROM custom_views WHERE id=?").get(viewId);return r?{id:r.id,name:r.name,workspaceIds:JSON.parse(r.workspaces)}:null;}
 initializeViews(){
  if(this.db.prepare("SELECT value FROM meta WHERE key='views-initialized-v1'").get())return;
  this.tx(()=>{
   for(const [key,name,ids]of [["technical-student-lead","Technical Student Lead",["ws-strategy","ws-cad","ws-mechanical","ws-electrical","ws-programming"]],["business-student-lead","Business Student Lead",["ws-business","ws-fundraising","ws-marketing"]]]){
    const valid=ids.filter(id=>this.workspaceActive(id));if(valid.length)this.db.prepare("INSERT OR IGNORE INTO custom_views VALUES(?,?,?)").run(key,name,JSON.stringify(valid));
   }
   this.setMeta("views-initialized-v1","1");
  });
 }
 listViews(actor){if(this.account(actor.username)?.role!=="admin"||!this.account(actor.username)?.active)fail("Admin only",403);return this.db.prepare("SELECT id FROM custom_views ORDER BY name").all().map(r=>this.getView(r.id));}
 saveView(actor,data){
  if(this.account(actor.username)?.role!=="admin"||!this.account(actor.username)?.active)fail("Admin only",403);
  const viewId=data.id?id(data.id):randomUUID(),name=str(data.name,80),workspaceIds=listIds(data.workspaceIds);
  if(!name||!workspaceIds.length||workspaceIds.some(w=>!this.workspaceActive(w)))fail("Choose a name and at least one active workspace");
  if(data.id&&!this.getView(viewId))fail("View does not exist",404);
  if(this.db.prepare("SELECT id FROM custom_views WHERE lower(name)=lower(?) AND id<>?").get(name,viewId))fail("View name already exists",409);
  if(!data.id&&this.db.prepare("SELECT COUNT(*) n FROM custom_views").get().n>=100)fail("View limit reached",409);
  return this.tx(()=>{const old=this.getView(viewId);this.db.prepare("INSERT INTO custom_views VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,workspaces=excluded.workspaces").run(viewId,name,JSON.stringify(workspaceIds));
   const affected=this.db.prepare("SELECT username FROM account_views WHERE view_id=?").all(viewId).map(r=>r.username);
   this.configAudit(actor.username,old?"view-edit":"view-create",viewId,(old?old.name+" ["+this.scopeLabels(old.workspaceIds)+"] → ":"")+name+" ["+this.scopeLabels(workspaceIds)+"]",affected);return this.getView(viewId);});
 }
 deleteView(actor,viewId){
  if(this.account(actor.username)?.role!=="admin"||!this.account(actor.username)?.active)fail("Admin only",403);
  id(viewId);if(this.db.prepare("SELECT username FROM account_views WHERE view_id=?").get(viewId))fail("Reassign every account using this view before deleting it",409);
  const existing=this.getView(viewId);if(!existing)fail("View does not exist",404);
  this.tx(()=>{this.db.prepare("DELETE FROM custom_views WHERE id=?").run(viewId);this.configAudit(actor.username,"view-delete",viewId,existing.name,[]);});
 }
 account(username){
  const a=this.db.prepare("SELECT username,role,workspace,active FROM accounts WHERE username=?").get(username);if(!a)return null;
  const assignment=this.db.prepare("SELECT view_id FROM account_views WHERE username=?").get(username),view=assignment?this.getView(assignment.view_id):null;
  const viewId=a.role==="lead"?assignment?.view_id||"":"";
  const direct=this.db.prepare("SELECT workspaces FROM account_scopes WHERE username=?").get(username);
  const workspaceIds=a.role==="lead"?(viewId?(view?.workspaceIds||[]):direct?JSON.parse(direct.workspaces):a.workspace?[a.workspace]:[]).filter(w=>this.workspaceActive(w)):[];
  return {username:a.username,role:a.role,accountType:a.role==="admin"?"admin":a.role==="mentor"?"coach":"student",workspaceId:a.workspace,workspaceIds,viewId,viewName:viewId?view?.name||"Unavailable view":direct&&a.role==="lead"?"Custom workspace selection":"",active:!!a.active};
 }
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
  const a=s&&this.account(s.username);if(!a?.active||a.role==="lead"&&!a.workspaceIds.length)fail("Sign in to the Hub or ask Admin to assign active workspaces",401);return a;}
 logout(token){if(token)this.db.prepare("DELETE FROM sessions WHERE hash=?").run(hashToken(token));}
 ownerEligible(username,workspace){const a=this.account(username);return !!a?.active&&this.workspaceActive(workspace)&&(a.role==="admin"||a.role==="mentor"||a.role==="lead"&&a.workspaceIds.includes(workspace));}
 ownership(actor){
  const fresh=this.account(actor.username);if(!fresh?.active)fail("Sign in to the Hub",401);
  const all=this.records(),workspaces=all.filter(r=>r.kind==="workspace"&&r.status!=="archived"&&(fresh.role!=="lead"||fresh.workspaceIds.includes(r.id)));
  const allowed=new Set(workspaces.map(r=>r.id)),accounts=this.db.prepare("SELECT username FROM accounts WHERE active=1 ORDER BY username").all().map(r=>this.account(r.username));
  const eligibleByWorkspace=Object.fromEntries(workspaces.map(w=>[w.id,accounts.filter(a=>a.role==="lead"?a.workspaceIds.includes(w.id):fresh.role!=="lead").map(a=>a.username)]));
  const invalidOwnerIds=all.filter(r=>r.kind==="task"&&allowed.has(r.workspaceId)&&r.owner&&(r.owner.type==="review"||r.owner.workspaceId!==r.workspaceId||r.owner.type==="account"&&!this.ownerEligible(r.owner.username,r.workspaceId))).map(r=>r.id);
  return{version:1,accountFlow:1,defaultTeamOwnership:true,readinessTools:1,hubAlerts:1,bulkTasks:1,seasonTemplates:1,rolePasswordPolicy:1,eligibleByWorkspace,invalidOwnerIds};
 }
 listAccounts(actor){const current=this.account(actor.username);if(current?.role!=="admin"||!current.active)fail("Admin only",403);return this.db.prepare("SELECT username FROM accounts ORDER BY username").all().map(x=>this.account(x.username));}
 accountAssignment(data){
  const role=data.role==="coach"?"mentor":data.role==="student"?"lead":data.role;if(!["admin","mentor","lead"].includes(role))fail("Choose Admin, Coach or Student role");
  if(role!=="lead")return {role,workspaceId:"",viewId:"",direct:[]};
  const viewId=data.viewId?id(data.viewId):"",selected=Array.isArray(data.workspaceIds)?listIds(data.workspaceIds):null;
  if(viewId){
   const v=this.getView(viewId);if(!v||!v.workspaceIds.length||v.workspaceIds.some(w=>!this.workspaceActive(w)))fail("Choose an available custom view");
   if(selected&&(selected.length!==v.workspaceIds.length||selected.some(w=>!v.workspaceIds.includes(w))))fail("Preset changed; reload or save the exact checked workspaces as custom scope",409);
   return {role,workspaceId:"",viewId,direct:[]};
  }
  const ids=selected||[id(data.workspaceId)];
  if(!ids.length||ids.some(w=>!this.workspaceActive(w)))fail("Choose at least one active workspace");
  return {role,workspaceId:ids.length===1?ids[0]:"",viewId:"",direct:ids.length>1?ids:[]};
 }
 scopeLabels(ids){return ids.map(w=>this.get(w)?.title||w).join(", ");}
 scopeSummary(a){return a.role==="lead"?"Student · "+(a.viewName?a.viewName+" · ":"")+this.scopeLabels(a.workspaceIds):a.role==="admin"?"Admin":"Coach";}
 configAudit(actor,action,target,summary,affected=[]){
  if(Number(this.db.prepare("SELECT COUNT(*) n FROM config_audit").get().n)>=MAX_HISTORY)fail("Configuration audit limit reached; back up the Hub",409);
  this.db.prepare("INSERT INTO config_audit(actor,stamp,action,target,summary,affected) VALUES(?,?,?,?,?,?)").run(actor,now(),action,target,summary,JSON.stringify(affected));
 }
 userAudit(actor,{user="",offset=0}={}){
  const current=this.account(actor.username);if(!current?.active||current.role!=="admin")fail("Admin only",403);
  if(user&&!this.account(user))fail("Unknown account",404);
  if(!Number.isSafeInteger(offset)||offset<0||offset>MAX_HISTORY*2)fail("Invalid page");
  const q=this.db.prepare(`SELECT * FROM (
   SELECT seq,actor,stamp,action,record_id AS target,json AS summary,'task' AS source FROM events WHERE (?='' OR actor=?)
   UNION ALL SELECT seq,actor,stamp,action,target,summary,'config' AS source FROM config_audit WHERE (?='' OR actor=? OR target=? OR EXISTS(SELECT 1 FROM json_each(affected) WHERE value=?))
  ) ORDER BY stamp DESC,source DESC,seq DESC LIMIT 51 OFFSET ?`);
  const rows=q.all(user,user,user,user,user,user,offset),items=rows.slice(0,50).map(r=>{let summary=r.summary;if(r.source==="task"){const data=JSON.parse(r.summary);summary=data.title||r.target;}return {...r,summary};});
  return {accounts:this.listAccounts(actor),items,nextOffset:rows.length>50?offset+50:null};
 }
 createAccount(actor,data){
  if(this.account(actor.username)?.role!=="admin"||!this.account(actor.username)?.active)fail("Admin only",403);
  const {username}=data;if(typeof username!=="string"||!userPattern.test(username))fail("Use a non-personal local account alias");
  const {role,workspaceId,viewId,direct}=this.accountAssignment(data);
  if(this.account(username))fail("That account already exists",409);
  const hashed=passwordHash(data.password,{role});
  return this.tx(()=>{this.db.prepare("INSERT INTO accounts VALUES(?,?,?,?,1)").run(username,role,workspaceId,hashed);if(viewId)this.db.prepare("INSERT INTO account_views VALUES(?,?)").run(username,viewId);if(direct.length)this.db.prepare("INSERT INTO account_scopes VALUES(?,?)").run(username,JSON.stringify(direct));const created=this.account(username);this.configAudit(actor.username,"account-create",username,this.scopeSummary(created),[username]);return created;});
 }
 editAccount(actor,data){
  if(this.account(actor.username)?.role!=="admin"||!this.account(actor.username)?.active)fail("Admin only",403);
  const username=data.username;if(!this.account(username))fail("Account not found",404);
  const {role,workspaceId,viewId,direct}=this.accountAssignment(data);
  if(username===actor.username&&role!=="admin")fail("You cannot remove your own admin permission",403);
  return this.tx(()=>{
   const old=this.account(username);
   const promotion=role==="admin"&&old.role!=="admin";
   // A scrypt digest does not carry password length. Do not promote even a
   // legacy account based on an unverifiable existing credential. Reset to a
   // fresh Admin-strength password atomically with the explicit role change.
   if(promotion){
    if(!old.active)fail("Cannot promote a disabled account",409);
    if(typeof data.password!=="string"||!data.password)fail("Promotion to Admin requires a new password of 12–128 characters");
    const hashed=passwordHash(data.password,{role:"admin"});
    this.db.prepare("UPDATE accounts SET password=? WHERE username=?").run(hashed,username);
    this.db.prepare("DELETE FROM sessions WHERE username=?").run(username);
   }else if(data.password!==undefined&&data.password!=="")fail("Use the separate password reset workflow; ordinary account edits preserve credentials");
   this.db.prepare("UPDATE accounts SET role=?,workspace=? WHERE username=?").run(role,workspaceId,username);
   this.db.prepare("DELETE FROM account_views WHERE username=?").run(username);this.db.prepare("DELETE FROM account_scopes WHERE username=?").run(username);
   if(viewId)this.db.prepare("INSERT INTO account_views VALUES(?,?)").run(username,viewId);if(direct.length)this.db.prepare("INSERT INTO account_scopes VALUES(?,?)").run(username,JSON.stringify(direct));
   const updated=this.account(username);this.configAudit(actor.username,"account-edit",username,this.scopeSummary(old)+" → "+this.scopeSummary(updated)+(promotion?"; new Admin password set; sessions revoked":""),[username]);return updated;
  });
 }
 resetPassword(actor,{username,password}){
  const source=this.account(actor.username),target=this.account(username);
  if(!source?.active||source.role!=="admin"||!target?.active||target.role==="admin")fail("Admin may reset active non-admin accounts only",403);
  const hashed=passwordHash(password,{role:target.role});
  return this.tx(()=>{this.db.prepare("UPDATE accounts SET password=? WHERE username=?").run(hashed,username);this.db.prepare("DELETE FROM sessions WHERE username=?").run(username);this.configAudit(actor.username,"password-reset",username,"Password reset; sessions revoked",[username]);return {ok:true};});
 }
 disableAccount(actor,username){
  if(this.account(actor.username)?.role!=="admin"||!this.account(actor.username)?.active||username===actor.username)fail("Admin cannot disable their current account",403);
  this.tx(()=>{this.db.prepare("UPDATE accounts SET active=0 WHERE username=?").run(username);this.db.prepare("DELETE FROM sessions WHERE username=?").run(username);this.configAudit(actor.username,"account-disable",username,"Account disabled",[username]);});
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
   const fresh=this.account(actor.username);if(!fresh?.active)fail("Account is disabled",403);actor=fresh;
   const prior=this.db.prepare("SELECT * FROM ops WHERE id=?").get(op.opId);
   if(prior){if(prior.actor!==actor.username||prior.body!==body)fail("Operation ID reused with different data",409);return JSON.parse(prior.result);}
   let result;
   try{result={ok:true,record:this.mutate(actor,op),epoch:this.epoch()};}
   catch(e){if(!(e instanceof StoreError))throw e;result={ok:false,conflict:e.status===409,status:e.status,error:e.message,current:this.get(op.recordId),epoch:this.epoch()};}
   this.db.prepare("INSERT INTO ops VALUES(?,?,?,?)").run(op.opId,actor.username,body,JSON.stringify(result));return result;
  });
 }
 bulkTasks(actor,op){
  // Online-only atomic transaction. The same request ID can safely be retried
  // if the response is lost; unlike individual task operations, a failed batch
  // records no successes and cannot partially change a task.
  if(!op||typeof op!=="object"||Array.isArray(op)||op.confirm!=="APPLY BULK TASK EDIT")fail("Review and confirm the bulk task edit");
  id(op.opId);
  if(!Array.isArray(op.items)||op.items.length<1||op.items.length>200||op.items.some(x=>!x||typeof x!=="object"||!Number.isSafeInteger(x.baseRev)||x.baseRev<1))fail("Select 1–200 saved task revisions");
  const ids=op.items.map(x=>id(x.id));if(new Set(ids).size!==ids.length)fail("Duplicate selected task");
  const changes=op.changes;if(!changes||typeof changes!=="object"||Array.isArray(changes)||!Object.keys(changes).length||Object.keys(changes).some(k=>!["due","owner","projectId"].includes(k)))fail("Choose only due date, assignment, or project changes");
  const dateValid=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v&&v>="1900-01-01"&&v<="9999-12-31";
  if(Object.hasOwn(changes,"due")){
   const v=changes.due;if(!v||!["set","clear","shift"].includes(v.mode)||v.mode==="set"&&!dateValid(v.date)||v.mode==="shift"&&(!Number.isInteger(v.days)||Math.abs(v.days)>3650||v.days===0))fail("Choose a valid due date, clear it, or shift by 1–3650 days");
  }
  if(Object.hasOwn(changes,"owner")){const v=changes.owner;if(!v||!["workspace","unassigned","account"].includes(v.mode)||v.mode==="account"&&(typeof v.username!=="string"||!userPattern.test(v.username)))fail("Choose a valid task owner");}
  if(Object.hasOwn(changes,"projectId"))id(changes.projectId,true);
  const body=JSON.stringify(op);if(body.length>60000)fail("Bulk operation too large",413);
  return this.tx(()=>{
   const fresh=this.account(actor.username);if(!fresh?.active||!canApprove(fresh))fail("Coach or Admin only",403);
   if(op.epoch!==this.epoch())fail("Hub dataset changed; sync and review the batch again",409);
   const prior=this.db.prepare("SELECT * FROM ops WHERE id=?").get(op.opId);
   if(prior){if(prior.actor!==fresh.username||prior.body!==body)fail("Operation ID reused with different data",409);return JSON.parse(prior.result);}
   const records=this.records(),byRecord=new Map(records.map(r=>[r.id,r])),revisions=new Map(op.items.map(x=>[x.id,x.baseRev])),updates=[];
   for(const taskId of ids){
    const current=byRecord.get(taskId);
    if(!current||current.rev!==revisions.get(taskId))fail("A selected task changed; no tasks modified. Sync and review again",409);
    if(current.kind!=="task"||current.isIdea||!["draft","in-progress","returned"].includes(current.status))fail("Bulk edits apply only to unfinished committed tasks; return reviewed work first",409);
    if(!canEdit(fresh,current))fail("Role cannot edit a selected task",403);
    const next={...current},notes=[];
    if(Object.hasOwn(changes,"due")){
     const v=changes.due;let d=v.mode==="set"?v.date:"";
     if(v.mode==="shift"){
      if(!dateValid(current.due))fail("Selected task has no valid due date; set a date instead: "+current.title,409);
      const n=new Date(current.due+"T00:00:00Z");n.setUTCDate(n.getUTCDate()+v.days);d=n.toISOString().slice(0,10);
      if(!dateValid(d))fail("Shifted due date out of range: "+current.title,409);
     }
     if(d!==current.due){next.due=d;notes.push("due "+(current.due||"none")+" → "+(d||"none"));}
    }
    if(Object.hasOwn(changes,"owner")){
     const v=changes.owner;
     const owner=v.mode==="workspace"?{type:"workspace",workspaceId:current.workspaceId}:v.mode==="account"?{type:"account",workspaceId:current.workspaceId,username:v.username}:null;
     if(owner?.type==="account"&&!this.ownerEligible(owner.username,current.workspaceId))fail("Owner is disabled or outside a selected task workspace: "+current.title,403);
     if(JSON.stringify(owner)!==JSON.stringify(current.owner||null)){
      if(owner)next.owner=owner;else delete next.owner;
      const label=o=>o?.type==="account"?o.username:o?.type==="workspace"?"workspace team":o?.type==="review"?"review":"unassigned";
      notes.push("owner "+label(current.owner)+" → "+label(owner));
     }
    }
    if(Object.hasOwn(changes,"projectId")&&changes.projectId!==current.projectId){
     next.projectId=changes.projectId;notes.push("project "+(byRecord.get(current.projectId)?.title||"none")+" → "+(byRecord.get(next.projectId)?.title||"none"));
    }
    if(!notes.length)continue;
    // Only the chosen planning metadata changes. Preserve all checklist work,
    // status, prerequisite/trace links, evidence and nonselected fields.
    validateRef(next,records);
    updates.push({record:{...next,rev:current.rev+1,approvalBasis:{},updated:now()},reason:("Bulk planning edit · "+notes.join("; ")).slice(0,500)});
   }
   // A changed prerequisite revision invalidates downstream reviewed work.
   // Fail safe rather than silently invalidate submitted or approved records.
   const changed=new Set(updates.map(x=>x.record.id)),seen=new Set(changed),queue=[...changed];
   while(queue.length){const k=queue.shift();for(const r of records){if(r.status!=="archived"&&!seen.has(r.id)&&r.links.includes(k)){seen.add(r.id);queue.push(r.id);if(["submitted","approved"].includes(r.status))fail("A selected task is a prerequisite of reviewed work: "+r.title+". Return reviewed work before bulk editing.",409);}}}
   if(this.cursor()+updates.length>MAX_HISTORY)fail("History limit reached; export/archive in a separate dataset",409);
   for(const {record,reason}of updates){this.putRecord(record);this.event(record,fresh.username,"bulk-edit",reason);}
   const result={ok:true,changed:updates.length,selected:ids.length,epoch:this.epoch()};
   this.db.prepare("INSERT INTO ops VALUES(?,?,?,?)").run(op.opId,fresh.username,body,JSON.stringify(result));
   return result;
  });
 }
 mutate(actor,op){
  const current=this.get(op.recordId),records=this.records(),reason=str(op.reason||"",500);
  if(!Number.isSafeInteger(op.baseRev)||op.baseRev<0)fail("Invalid base revision");
  if((current?.rev||0)!==op.baseRev)fail("Record changed since this edit; review current revision",409);
  let r;const action=op.action;
  if((action==="create"||action==="edit")&&Object.hasOwn(op.fields||{},"evidenceRefs"))fail("Use dedicated revision-checked evidence action",403);
  if((action==="create"||action==="edit")&&Object.hasOwn(op.fields||{},"owner"))fail("Use the dedicated revision-checked assignment action",403);
  if(action==="create"){
   if(current)fail("Record already exists",409);if(records.length>=MAX_RECORDS)fail("Dataset record limit reached");
   r={...normalizeFields({...op.fields,id:op.recordId}),status:"draft",rev:1,approvalBasis:{},updated:now()};
   if(!canEdit(actor,r))fail("Role cannot create this record",403);validateRef(r,records);
   if(r.kind==="task"){const choice=op.fields?.ownershipChoice;if(choice!==undefined&&choice!=="workspace"&&choice!=="unassigned")fail("Choose Workspace Team or Unassigned");if(!r.isIdea&&choice!=="unassigned")r.owner={type:"workspace",workspaceId:r.workspaceId};}
  }else{
   if(!current)fail("Record missing",409);if(current.status==="archived")fail("Record archived",409);
   if(action==="edit"){
    if(!canEdit(actor,current))fail("Role cannot edit this record",403);
    const raw={...current,...op.fields,id:current.id,kind:current.kind};if(current.owner&&raw.workspaceId!==current.workspaceId)raw.owner={type:"review",workspaceId:raw.workspaceId};
    r={...normalizeFields(raw),status:"draft",rev:current.rev+1,approvalBasis:{},updated:now()};
    if(current.requiresReview===true&&r.requiresReview===false&&!canApprove(actor))fail("Coach or Admin must remove formal review requirement",403);
    if(actor.role==="lead"&&r.seasonId!==current.seasonId)fail("Only Admin or Coach may move work between seasons",403);
    if(actor.role==="lead"&&!canEdit(actor,r))fail("Destination workspace outside assigned view",403);
    validateRef(r,records);
   }else if(action==="evidence"){
    if(!canEdit(actor,current)||!WORK.includes(current.kind))fail("Role cannot edit evidence",403);
    if(["approved","submitted"].includes(current.status))fail("Return reviewed work before changing evidence",409);
    r={...current,evidenceRefs:normalizeEvidence(op.fields?.evidenceRefs),rev:current.rev+1,approvalBasis:{},updated:now()};
   }else if(action==="assign"){
    if(current.kind!=="task"||current.isIdea||!canEdit(actor,current))fail("Role cannot assign this task",403);
    if(["approved","submitted"].includes(current.status))fail("Return reviewed work before changing assignment",409);
    const owner=op.fields?.owner;
    if(owner===undefined)fail("Choose a task owner");
    r={...current,rev:current.rev+1,updated:now()};
    if(owner===null)delete r.owner;
    else{
     const next=normalizeOwner(owner,current.workspaceId);
     if(next.type==="review")fail("Review state is not an assignable owner");
     if(next.type==="account"){
      if(!this.ownerEligible(next.username,current.workspaceId))fail("Account is disabled or outside the task workspace",403);
      const target=this.account(next.username);if(actor.role==="lead"&&target.role!=="lead")fail("Students may assign eligible students in their workspace only",403);
     }
     r.owner=next;
    }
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
     if(needsReview(current))fail("Submit this task for Coach review instead",409);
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
    if(!canApprove(actor)||!WORK.includes(current.kind))fail("Only Coach/Admin may approve or return work",403);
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
    if(!canApprove(actor)||!reason)fail("Admin or Coach archive with reason required",403);
    if(current.kind==="workspace"&&(this.db.prepare("SELECT username FROM accounts WHERE role='lead' AND workspace=?").get(current.id)||[...this.db.prepare("SELECT workspaces FROM custom_views").all(),...this.db.prepare("SELECT workspaces FROM account_scopes").all()].some(v=>JSON.parse(v.workspaces).includes(current.id))))fail("Remove workspace from custom views and reassign accounts first",409);
    if(records.some(x=>x.id!==current.id&&x.status!=="archived"&&[x.seasonId,x.workspaceId,x.projectId,x.recipientId,...x.links,...x.traceIds].includes(current.id)))fail("Archive dependents or remove references first",409);
    r={...current,status:"archived",rev:current.rev+1,approvalBasis:{},updated:now()};
   }else fail("Unknown operation");
  }
  if(this.cursor()>=MAX_HISTORY)fail("History limit reached; export/archive in a separate dataset",409);
  this.putRecord(r);this.event(r,actor.username,action,action==="assign"?(r.owner?.type==="account"?"Assigned to "+r.owner.username:r.owner?.type==="workspace"?"Assigned to workspace team":"Unassigned"):reason);return r;
 }
 templateActor(actor){
  const fresh=this.account(actor.username);
  if(!fresh?.active||!canApprove(fresh))fail("Admin or Coach only",403);
  return fresh;
 }
 exportSeasonTemplate(actor,input){
  this.templateActor(actor);
  return exportSeasonTemplate(this.records(),input,{fail,normalizeFields,validateRef});
 }
 templateToken(actor,staged){
  const key=this.db.prepare("SELECT value FROM meta WHERE key='season-template-key-v1'").get()?.value;
  if(!key)fail("Season template preview unavailable",500);
  // Bind to authorized account, dataset epoch, normalized plan and anchor.
  // Stable across restarts and retries. The signed preview is not a write.
  const digest=createHash("sha256").update(JSON.stringify({epoch:this.epoch(),actor:actor.username,preview:staged.preview,rows:staged.rows})).digest("hex");
  const token=createHmac("sha256",Buffer.from(key,"hex")).update(digest).digest("hex");
  return {digest,token};
 }
 validateTemplateCapacity(staged){
  const records=this.records();
  if(records.some(r=>r.kind==="season"&&r.title.trim().toLowerCase()===staged.preview.title.toLowerCase()))fail("A season with this title already exists; choose a distinct name",409);
  if(records.length+staged.rows.length>MAX_RECORDS||this.cursor()+staged.rows.length>MAX_HISTORY)fail("New season would exceed the Hub record or history limit",409);
 }
 previewSeasonTemplate(actor,input){
  actor=this.templateActor(actor);
  const staged=stageSeasonTemplate(input,{fail,normalizeFields,validateRef});
  this.validateTemplateCapacity(staged);
  return {...staged.preview,leadAccounts:Number(this.db.prepare("SELECT COUNT(*) n FROM accounts WHERE active=1 AND role='lead'").get().n),previewToken:this.templateToken(actor,staged).token};
 }
 createSeasonTemplate(actor,input){
  return this.tx(()=>{
   actor=this.templateActor(actor);
   if(input?.confirm!=="CREATE NEW SEASON")fail("Explicit new season confirmation required",403);
   const staged=stageSeasonTemplate(input,{fail,normalizeFields,validateRef}),{digest,token}=this.templateToken(actor,staged);
   if(typeof input.previewToken!=="string"||!/^[a-f0-9]{64}$/.test(input.previewToken)||!timingSafeEqual(Buffer.from(input.previewToken,"hex"),Buffer.from(token,"hex")))fail("Preview the exact season and dates again before creating",409);
   const opId="season-template-"+token,previous=this.db.prepare("SELECT actor,body,result FROM ops WHERE id=?").get(opId);
   if(previous){if(previous.actor!==actor.username||previous.body!==digest)fail("Template preview token already used",409);return JSON.parse(previous.result);}
   this.validateTemplateCapacity(staged);
   const records=materializeSeasonTemplate(staged,{validateRef}),season=records.find(r=>r.kind==="season");
   for(const r of records){if(this.get(r.id))fail("New record ID collision; preview again",409);this.putRecord(r);this.event(r,actor.username,"template-create","Created new draft from reusable season template");}
   const result={ok:true,seasonId:season.id,...staged.preview};
   this.configAudit(actor.username,"season-template-create",season.id,"Created new season "+season.title+" ("+records.length+" fresh draft records)",[]);
   this.db.prepare("INSERT INTO ops VALUES(?,?,?,?)").run(opId,actor.username,digest,JSON.stringify(result));
   return result;
  });
 }
 export(actor){
  if(this.account(actor.username)?.role!=="admin"||!this.account(actor.username)?.active)fail("Admin only",403);
  return{format:"jiggaplan-lab-backup-v1",records:this.records(),events:this.db.prepare("SELECT seq,record_id,actor,action,stamp,json,reason FROM events ORDER BY seq").all(),exportedAt:now(),epoch:this.epoch(),cursor:this.cursor()};
 }
 restore(actor,data,confirm){
  if(this.account(actor.username)?.role!=="admin"||!this.account(actor.username)?.active||confirm!=="REPLACE TEST DATA")fail("Admin explicit restore confirmation required",403);
  if(data?.format!=="jiggaplan-lab-backup-v1"||!Array.isArray(data.records)||data.records.length>MAX_RECORDS||!Array.isArray(data.events)||data.events.length>MAX_HISTORY)fail("Invalid backup format or limits");
  const records=data.records.map(raw=>{
   const r=normalizeFields(raw);if(!STATES.includes(raw.status)||!Number.isSafeInteger(raw.rev)||raw.rev<1||raw.rev>1e8)fail("Invalid record state/revision");
   if(!raw.approvalBasis||typeof raw.approvalBasis!=="object"||Array.isArray(raw.approvalBasis))fail("Invalid approval history");
   const basis={};for(const [key,n]of Object.entries(raw.approvalBasis)){id(key);if(!Number.isSafeInteger(n)||n<1)fail("Invalid revision basis");basis[key]=n;}
   if(r.owner?.type==="account")r.owner={type:"review",workspaceId:r.workspaceId}; // portable aliases are not identity proof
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
   this.configAudit(actor.username,"dataset-restore","dataset","Explicit test-data restore",[]);
   return{epoch:this.epoch(),records:this.records(),cursor:this.cursor()};
  });
 }
}
