/* SPDX-License-Identifier: GPL-3.0-only */
export const KINDS=["season","workspace","project","task","requirement","decision","handoff","test","gate","meeting"];
export const WORK=["task","requirement","decision","handoff","test","gate","meeting"];
export const STATES=["draft","in-progress","submitted","returned","approved","archived"];
export const PRIORITIES=["Must","Should","Could"];
export function byId(records,id){return records.find(r=>r.id===id);}
export function canApprove(account){return account?.role==="admin"||account?.role==="mentor";}
export function accountWorkspaceIds(account){
 if(account?.role!=="lead")return [];
 if(Array.isArray(account.workspaceIds))return account.workspaceIds;
 return account.viewId?[]:account.workspaceId?[account.workspaceId]:[];
}
export function canEdit(account,record){
 if(!account||record.status==="archived")return false;
 if(account.role==="admin"||account.role==="mentor")return true;
 if(!WORK.includes(record.kind))return false;
 return account.role==="lead"&&accountWorkspaceIds(account).includes(record.workspaceId);
}
// Derived readiness prevents stale approvals after any prerequisite revision changes.
// Server and client run the same rule. Queued operations never create green status.
export function validApproval(record,records,seen=new Set()){
 if(!record||record.status!=="approved"||seen.has(record.id))return false;
 if(record.isIdea||record.resourceReady===false||record.blocker||!record.acceptance||record.checklist.some(c=>!c.done))return false;
 if(record.kind==="gate"&&!record.links.length)return false;
 const branch=new Set(seen).add(record.id);
 return record.links.every(id=>{const dep=byId(records,id);return dep&&record.approvalBasis?.[id]===dep.rev&&validApproval(dep,records,branch);});
}
export function effectiveStatus(record,records){
 return record.status==="approved"&&!validApproval(record,records)?"needs-review":record.status;
}
export function readiness(record,records){
 const reasons=[];
 if(!record.acceptance)reasons.push("Define acceptance criteria");
 if(record.resourceReady===false)reasons.push("Resource unavailable: "+(record.resourceName||"assigned resource"));
 if(record.isIdea)reasons.push("Move idea into committed work first");
 if(record.blocker)reasons.push("Resolve blocker: "+record.blocker);
 if(record.checklist.some(x=>!x.done))reasons.push("Complete all checklist items");
 if(record.kind==="gate"&&!record.links.length)reasons.push("Link at least one prerequisite before release");
 if(record.kind==="handoff"&&!record.recipientId)reasons.push("Choose receiving workspace");
 for(const id of record.links){const dep=byId(records,id);if(!validApproval(dep,records))reasons.push("Waiting for: "+(dep?.title||id));}
 return reasons;
}
export function sortByDue(a,b){return (a.due||"9999").localeCompare(b.due||"9999")||(a.kind==="requirement"&&b.kind==="requirement"?PRIORITIES.indexOf(a.priority)-PRIORITIES.indexOf(b.priority):0)||a.title.localeCompare(b.title);}
export function randomId(){if(globalThis.crypto?.randomUUID)return crypto.randomUUID();const a=new Uint8Array(16);crypto.getRandomValues(a);a[6]=(a[6]&15)|64;a[8]=(a[8]&63)|128;const h=Array.from(a,x=>x.toString(16).padStart(2,"0")).join("");return h.slice(0,8)+"-"+h.slice(8,12)+"-"+h.slice(12,16)+"-"+h.slice(16,20)+"-"+h.slice(20);}

export function needsReview(record){return record.kind!=="task"||record.requiresReview===true;}
export function startReasons(record,records){return readiness(record,records).filter(x=>x!=="Complete all checklist items");}
export function boardStatus(record,records){
 if(record.isIdea)return "Ideas";
 if(validApproval(record,records))return "Done";
 if(record.status==="submitted")return "Review";
 if(record.status==="approved")return "Waiting";
 if(record.status==="in-progress")return startReasons(record,records).length?"Waiting":"In progress";
 return startReasons(record,records).length?"Waiting":"Ready";
}
export function scheduleEnd(record){if(!record.startDate)return "";const d=new Date(record.startDate+"T00:00:00Z");if(!Number.isFinite(d.getTime()))return "";d.setUTCDate(d.getUTCDate()+Math.max(0,(record.durationDays||1)-1));return d.toISOString().slice(0,10);}
export function scheduleWarnings(record,records){
 const warnings=[];const end=scheduleEnd(record);if(!end)return warnings;
 if(record.due&&end>record.due)warnings.push("Scheduled finish is after due date");
 for(const id of record.links||[]){const dep=byId(records,id);if(dep&&scheduleEnd(dep)>=record.startDate)warnings.push("Dependency overlaps: "+dep.title);}
 if(record.resourceName)for(const other of records){if(other.id!==record.id&&other.kind==="task"&&other.status!=="archived"&&!other.isIdea&&other.seasonId===record.seasonId&&other.resourceName?.trim().toLowerCase()===record.resourceName.trim().toLowerCase()&&other.startDate&&other.startDate<=end&&scheduleEnd(other)>=record.startDate)warnings.push("Resource overlap: "+other.title);}
 return warnings;
}

// Prerequisites are authoritative links only, never traceability. The full
// dataset intentionally includes cross-workspace dependencies hidden by a board filter.
export function dependencyState(record,records,{confirmed=true,uncertain=()=>false}={}){
 if(!record)return "missing";
 if(record.status==="archived")return "archived";
 if(uncertain(record))return "pending";
 if(validApproval(record,records))return confirmed?"complete":"unverified";
 return "incomplete";
}
export function dependencyGraph(record,records,options={}){
 const state=r=>dependencyState(r,records,options);
 const reference=id=>{const r=byId(records,id);return {id,record:r,state:state(r)};};
 const upstream=(record.links||[]).map(reference);
 const current=state(record);
 const downstream=records.filter(r=>r.id!==record.id&&r.seasonId===record.seasonId&&WORK.includes(r.kind)&&r.status!=="archived"&&!r.isIdea&&r.links?.includes(record.id)).sort(sortByDue).map(r=>{
  const otherWaiting=(r.links||[]).filter(id=>id!==record.id).map(reference).filter(x=>x.state!=="complete");
  return {id:r.id,record:r,state:state(r),otherWaiting};
 });
 return {current,upstream,waiting:upstream.filter(x=>x.state!=="complete"),downstream,holding:current==="complete"?[]:downstream.filter(x=>x.state!=="complete")};
}
