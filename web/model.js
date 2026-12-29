/* SPDX-License-Identifier: GPL-3.0-only */
export const KINDS=["season","workspace","project","task","requirement","decision","handoff","test","gate","meeting"];
export const WORK=["task","requirement","decision","handoff","test","gate","meeting"];
export const STATES=["draft","submitted","returned","approved","archived"];
export const PRIORITIES=["Must","Should","Could"];
export function byId(records,id){return records.find(r=>r.id===id);}
export function canApprove(account){return account?.role==="admin"||account?.role==="mentor";}
export function canEdit(account,record){
 if(!account||record.status==="archived")return false;
 if(account.role==="admin")return true;
 if(!WORK.includes(record.kind))return false;
 return account.role==="mentor"||account.role==="lead"&&record.workspaceId===account.workspaceId;
}
// Derived readiness prevents stale approvals after any prerequisite revision changes.
// Server and client run the same rule. Queued operations never create green status.
export function validApproval(record,records,seen=new Set()){
 if(!record||record.status!=="approved"||seen.has(record.id))return false;
 if(record.blocker||!record.acceptance||record.checklist.some(c=>!c.done))return false;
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
 if(record.blocker)reasons.push("Resolve blocker: "+record.blocker);
 if(record.checklist.some(x=>!x.done))reasons.push("Complete all checklist items");
 if(record.kind==="gate"&&!record.links.length)reasons.push("Link at least one prerequisite before release");
 if(record.kind==="handoff"&&!record.recipientId)reasons.push("Choose receiving workspace");
 for(const id of record.links){const dep=byId(records,id);if(!validApproval(dep,records))reasons.push("Await approved "+(dep?.title||id));}
 return reasons;
}
export function sortByDue(a,b){return (a.due||"9999").localeCompare(b.due||"9999")||PRIORITIES.indexOf(a.priority)-PRIORITIES.indexOf(b.priority)||a.title.localeCompare(b.title);}
export function randomId(){if(globalThis.crypto?.randomUUID)return crypto.randomUUID();const a=new Uint8Array(16);crypto.getRandomValues(a);a[6]=(a[6]&15)|64;a[8]=(a[8]&63)|128;const h=Array.from(a,x=>x.toString(16).padStart(2,"0")).join("");return h.slice(0,8)+"-"+h.slice(8,12)+"-"+h.slice(12,16)+"-"+h.slice(16,20)+"-"+h.slice(20);}
