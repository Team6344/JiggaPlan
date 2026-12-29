/* SPDX-License-Identifier: GPL-3.0-only */
import {accountWorkspaceIds,validApproval,startReasons} from "./model.js";
const scopeKey=a=>JSON.stringify([a.username,a.role,[...accountWorkspaceIds(a)].sort()]);
const datePlus=(day,n)=>{const d=new Date(day+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
// Only call after a complete, successful, authoritative sync. A fresh scope or
// epoch establishes a baseline, never a burst of historical notifications.
export function reconcileAlerts(previous,{account,records,epoch,day,invalidOwnerIds=[]}){
 const scope=scopeKey(account),old=previous?.epoch===epoch&&previous.scope===scope&&previous.tasks&&Array.isArray(previous.feed)?previous:null;
 const invalid=new Set(invalidOwnerIds),ids=accountWorkspaceIds(account);
 const current={}; const feed=[];
 for(const r of records){
  if(r.kind!=="task"||r.isIdea||r.status==="archived"||validApproval(r,records)||(account.role==="lead"&&!ids.includes(r.workspaceId)))continue;
  const owner=r.owner;
  const assigned=!!owner&&!invalid.has(r.id)&&(owner.type==="account"&&owner.username===account.username||owner.type==="workspace"&&account.role==="lead"&&ids.includes(r.workspaceId));
  const ownership=assigned?JSON.stringify(owner):"";
  const ready=!startReasons(r,records).length&&["draft","returned","in-progress"].includes(r.status);
  const dependencies=JSON.stringify(r.links);
  const blocked=r.links.some(id=>!validApproval(records.find(x=>x.id===id),records));
  const due=r.due&&r.due<day?"overdue":r.due&&r.due<=datePlus(day,3)?"due-soon":"";
  current[r.id]={ownership,ready,blocked,dependencies,due,dueDate:r.due};
  const was=old?.tasks?.[r.id],existing=old?.feed?.filter(e=>e.id===r.id)||[];
  // Keep only currently relevant events. Each transition is inserted once;
  // a changed deadline/owner retires the previous event.
  for(const event of existing){
   if(event.type==="assigned"&&ownership&&event.value===ownership||event.type==="unblocked"&&ready&&event.value===dependencies||event.type===due&&event.value===r.due)feed.push(event);
  }
  if(!old)continue;
  const add=(type,value)=>{if(!feed.some(e=>e.id===r.id&&e.type===type&&e.value===value))feed.push({id:r.id,type,value,day,read:false});};
  if(ownership&&ownership!==was?.ownership)add("assigned",ownership);
  if(was?.blocked&&!blocked&&ready&&r.links.length)add("unblocked",dependencies);
  if(due&&(due!==was?.due||r.due!==was?.dueDate))add(due,r.due);
 }
 return {epoch,scope,tasks:current,feed:feed.slice(-500)};
}
export function alertsFor(state,account,epoch){return state?.epoch===epoch&&state.scope===scopeKey(account)&&Array.isArray(state.feed)?state.feed:[];}
