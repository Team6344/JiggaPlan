/* SPDX-License-Identifier: GPL-3.0-only */
import { randomId,byId } from "./model.js";
import {alertScope,alertsFor,validAlertSnapshot} from "./alerts.js";
const copy=x=>JSON.parse(JSON.stringify(x));
const ownerInfo=x=>x?.version===1&&x.eligibleByWorkspace&&typeof x.eligibleByWorkspace==="object"&&Array.isArray(x.invalidOwnerIds)?x:null;
export function hubUrl(value,native=false){
 if(!native)return "";
 const url=new URL(value);
 if(!["http:","https:"].includes(url.protocol)||url.username||url.password||url.pathname!=="/"||url.search||url.hash)throw Error("Enter the Hub origin only (for example http://192.168.1.10:8787)");
 if(url.protocol==="http:"){
  const p=url.hostname.split(".").map(Number),privateIp=p.length===4&&p.every(n=>Number.isInteger(n)&&n>=0&&n<=255)&&(p[0]===127||p[0]===10||p[0]===192&&p[1]===168||p[0]===172&&p[1]>=16&&p[1]<=31);
  if(!privateIp&&url.hostname!=="localhost")throw Error("Unencrypted HTTP is limited to a private LAN IP for home testing");
 }
 return url.origin;
}
export class HubError extends Error{constructor(msg,status=0){super(msg);this.status=status;}}
export function apiFactory(hub,getToken){
 return async(path,method="GET",body)=>{
  const headers={};const token=getToken();if(token)headers.Authorization="Bearer "+token;if(body!==undefined)headers["Content-Type"]="application/json";
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
  try{
   const r=await fetch(hub+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:"no-store",signal:controller.signal});
   const data=await r.json().catch(()=>null);
   if(!r.ok)throw new HubError(data?.error||"Hub request failed",r.status);
   if(!data||typeof data!=="object"||Array.isArray(data))throw new HubError("Invalid Hub response",502);
   return data;
  }catch(e){if(e instanceof HubError)throw e;throw new HubError("Hub unreachable; saved offline edits are retained");}
  finally{clearTimeout(timer);}
 };
}
export function stateKey(hub,username){return "jiggaplan.v1:"+encodeURIComponent(hub||location.origin)+":"+encodeURIComponent(username);}
export class SyncEngine{
 constructor({storage,key,initial,request,notify=()=>{}}){
  this.storage=storage;this.key=key;this.request=request;this.notify=notify;this.running=false;
  let old;try{old=JSON.parse(storage.getItem(key));}catch{old=null;}
  this.state={epoch:"",cursor:0,records:[],queue:[],conflicts:[],ownership:null,alerts:null,alertReadQueue:[],...old,...initial};
  this.save(s=>this.sanitizeAlerts(s));
 }
 save(f,source="local"){const next=copy(this.state);f(next);this.storage.setItem(this.key,JSON.stringify(next));this.state=next;this.notify(source);}
 sanitizeAlerts(s){
  if(!s.account||!validAlertSnapshot(s.alerts)||s.alerts.scope!==alertScope(s.account)||s.alerts.epoch!==s.epoch){s.alerts=null;s.alertReadQueue=[];return;}
  const ids=new Set(s.alerts.feed.filter(e=>!e.read).map(e=>e.eventId));
  s.alertReadQueue=[...new Set(Array.isArray(s.alertReadQueue)?s.alertReadQueue.filter(id=>ids.has(id)):[])];
 }
 adoptAccount(s,me){
  s.account=me.account;s.ownership=ownerInfo(me.ownership);
  this.sanitizeAlerts(s);
  if(me.epoch&&me.epoch!==s.epoch){s.alerts=null;s.alertReadQueue=[];}
 }
 visibleAlerts(){
  if(this.state.ownership?.hubAlerts!==1||!this.state.account)return [];
  const pending=new Set(this.state.alertReadQueue);
  return alertsFor(this.state.alerts,this.state.account,this.state.epoch).map(e=>pending.has(e.eventId)?{...e,read:true}:e);
 }
 markAlertsRead(eventIds){
  const eligible=new Set(this.visibleAlerts().filter(e=>!e.read).map(e=>e.eventId)),selected=[...new Set(eventIds.filter(id=>eligible.has(id)))];
  if(!selected.length)return;
  this.save(s=>{s.alertReadQueue=[...new Set([...s.alertReadQueue,...selected])];this.sanitizeAlerts(s);},"alerts");
 }
 async syncAlerts(){
  if(this.state.ownership?.hubAlerts!==1)return;
  const epoch=this.state.epoch,scope=alertScope(this.state.account),eventIds=[...this.state.alertReadQueue];
  const result=await this.request("/api/alerts",eventIds.length?"POST":"GET",eventIds.length?{epoch,scope,eventIds}:undefined);
  if(!validAlertSnapshot(result))throw new HubError("Invalid Hub alert response",502);
  if(result.epoch!==epoch||result.scope!==scope){
   this.save(s=>{s.alerts=null;s.alertReadQueue=[];},"alerts");
   throw new HubError("Account scope or dataset changed during alert sync; retry to verify",409);
  }
  this.save(s=>{
   // Keep read requests queued while this request was in flight; discard
   // acknowledged/obsolete event IDs but never make a read event unread.
   s.alerts=result;
   const sent=new Set(eventIds);
   s.alertReadQueue=s.alertReadQueue.filter(id=>!sent.has(id));
   this.sanitizeAlerts(s);
  },"alerts");
 }
 upsert(state,record){
  if(!record)return;const old=state.records.findIndex(r=>r.id===record.id);if(old<0)state.records.push(record);else if(state.records[old].rev<=record.rev)state.records[old]=record;
 }
 enqueue(action,recordId,fields={},reason="",review={}){
  const current=byId(this.state.records,recordId);
  if(action==="create"&&fields.kind==="task"&&fields.ownershipChoice!==undefined&&this.state.ownership?.accountFlow!==1)throw Error("Upgrade Hub to Beta 11.1 and sync before creating newly owned tasks");
  if(this.state.account?.role==="mentor"&&["season","workspace","project"].includes(fields.kind||current?.kind)&&this.state.ownership?.accountFlow!==1)throw Error("Upgrade Hub to Beta 11.1 for Coach planning access");
  if(action==="evidence"&&this.state.ownership?.readinessTools!==1)throw Error("Upgrade Hub to Beta 12 and sync before adding evidence references");
  if(action==="assign"&&this.state.ownership?.version!==1)throw Error("Upgrade the Hub to Beta 11 and sync before assigning tasks");
  const queued=this.state.queue.filter(x=>x.recordId===recordId);
  if((queued.length&&(action!=="checklist"||queued.some(x=>x.action!=="checklist")))||this.state.conflicts.some(x=>x.op.recordId===recordId))throw Error("Resolve the existing queued edit or conflict for this record first");
  if(!this.state.epoch)throw Error("Connect once to load this Hub before saving");
  if(review.baseRev!==undefined&&review.baseRev!==(queued[0]?.baseRev??current?.rev??0))throw Error("Record changed while open. Close and inspect the current revision before retrying.");
  const op={opId:randomId(),recordId,baseRev:queued.length?queued.at(-1).baseRev+1:current?.rev||0,action,fields,reason,epoch:this.state.epoch};
  if(action==="approve"||action==="complete")op.reviewBasis=review.reviewBasis||Object.fromEntries((current?.links||[]).map(id=>[id,byId(this.state.records,id)?.rev||0]));
  this.save(s=>s.queue.push(op),action==="checklist"?"checklist":"local");return op;
 }
 discardConflict(id){this.save(s=>{s.conflicts=s.conflicts.filter(x=>x.op.opId!==id);});}
 discardQueued(id){this.save(s=>{const op=s.queue.find(x=>x.opId===id);s.queue=s.queue.filter(x=>x.opId!==id&&!(op&&x.recordId===op.recordId&&x.baseRev>op.baseRev));});}
 async pull(){
  for(let i=0;i<60;i++){
   const data=await this.request("/api/pull?after="+this.state.cursor+"&epoch="+encodeURIComponent(this.state.epoch));
   if(!data||!Array.isArray(data.records)||data.records.some(r=>!r||typeof r.id!=="string"||typeof r.kind!=="string"||typeof r.title!=="string"||!Array.isArray(r.links)||!Array.isArray(r.checklist)||!Number.isSafeInteger(r.rev))||typeof data.epoch!=="string"||!Number.isSafeInteger(data.cursor)||typeof data.full!=="boolean"||(!data.full&&typeof data.more!=="boolean"))throw new HubError("Invalid Hub pull response",502);
   this.save(s=>{
    if(data.epoch!==s.epoch&&s.epoch){for(const op of s.queue)s.conflicts.push({op,error:"Hub restored or replaced; review against current records",current:data.records.find(x=>x.id===op.recordId)||null});s.queue=[];}
    if(data.full)s.records=data.records;else for(const r of data.records)this.upsert(s,r);
    s.epoch=data.epoch;s.cursor=data.cursor;this.sanitizeAlerts(s);
   },"remote");
   if(!data.more)return;
  }
  throw Error("Hub change list too large; retry sync");
 }
 async sync(){
  if(this.running)return;this.running=true;this.notify("sync");
  try{
   const me=await this.request("/api/me");if(!me?.account||typeof me.account.username!=="string"||!["admin","mentor","lead"].includes(me.account.role))throw new HubError("Invalid Hub account response",502);this.save(s=>this.adoptAccount(s,me),"account");
   if(this.state.queue.some(op=>op.action==="evidence")&&this.state.ownership?.readinessTools!==1)throw new HubError("Upgrade the Hub to Beta 12; queued evidence remains saved",409);
   if(this.state.queue.some(op=>op.action==="assign")&&this.state.ownership?.version!==1)throw new HubError("Upgrade the Hub to Beta 11; queued assignments remain saved",409);
   if(this.state.ownership?.accountFlow!==1&&this.state.queue.some(op=>op.action==="create"&&op.fields?.ownershipChoice!==undefined||this.state.account?.role==="mentor"&&["season","workspace","project"].includes(op.fields?.kind||byId(this.state.records,op.recordId)?.kind)))throw new HubError("Upgrade Hub to Beta 11.1; queued planning edits remain saved",409);
   await this.pull();
   while(this.state.queue.length){
    const op=this.state.queue[0];
    const result=await this.request("/api/op","POST",op);
    if(!result||typeof result.ok!=="boolean"||(result.ok&&!result.record))throw new HubError("Invalid Hub operation response",502);
    // One atomic durable commit to local storage: ACK, authoritative revision and queue update together.
    this.save(s=>{
     if(result.ok)this.upsert(s,result.record);
     else {this.upsert(s,result.current);s.conflicts.push({op,error:result.error,current:result.current||null});for(const child of s.queue.filter(x=>x.recordId===op.recordId&&x.opId!==op.opId)){s.conflicts.push({op:child,error:"Earlier checklist change was rejected; inspect before retrying",current:result.current||null});}s.queue=s.queue.filter(x=>x.recordId!==op.recordId);}
     s.queue=s.queue.filter(x=>x.opId!==op.opId);
    },"remote");
   }
   await this.pull();
   // Scope can be revoked while a slow pull/ACK is in flight. Verify again before presentation commit.
   const finalMe=await this.request("/api/me");if(!finalMe?.account||typeof finalMe.account.username!=="string"||!["admin","mentor","lead"].includes(finalMe.account.role))throw new HubError("Invalid Hub account response",502);this.save(s=>this.adoptAccount(s,finalMe),"account");if(finalMe.epoch&&finalMe.epoch!==this.state.epoch)throw new HubError("Hub dataset changed during sync; retry to verify",409);await this.syncAlerts();return true;
  }catch(e){
   if(e?.status===401||e?.status===403)this.save(s=>{s.alerts=null;s.alertReadQueue=[];},"alerts");
   throw e;
  }finally{this.running=false;this.notify("sync");}
 }
}
