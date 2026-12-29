/* SPDX-License-Identifier: GPL-3.0-only */
import {accountWorkspaceIds,validApproval,startReasons,randomId} from "./model.js";
export const alertScope=a=>JSON.stringify([a.username,a.role,[...accountWorkspaceIds(a)].sort()]);
const datePlus=(day,n)=>{const d=new Date(day+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
// Hub invokes this after each authoritative mutation (and when the account
// polls), never after optimistic client edits. Upgrade, new account, new
// scope, or dataset epoch establishes a baseline instead of flooding users.
export function reconcileAlerts(previous,{account,records,epoch,day,invalidOwnerIds=[]}){
 const scope=alertScope(account),old=previous?.epoch===epoch&&previous.scope===scope&&previous.tasks&&Array.isArray(previous.feed)?previous:null;
 const invalid=new Set(invalidOwnerIds),ids=accountWorkspaceIds(account);
 const current={},newEvents=[];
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
  if(!old)continue;
  const was=old.tasks[r.id];
  const add=(type,value)=>newEvents.push({eventId:randomId(),id:r.id,type,value,day,read:false});
  if(ownership&&ownership!==was?.ownership)add("assigned",ownership);
  if(was?.blocked&&!blocked&&ready&&r.links.length)add("unblocked",dependencies);
  if(due&&(due!==was?.due||r.due!==was?.dueDate))add(due,r.due);
 }
 // Keep still-relevant prior events in insertion order (not task-ID order);
 // retire old assignment, unblock, or deadline events when circumstances change.
 const feed=(old?.feed||[]).filter(e=>{
  const task=current[e.id];
  return task&&(e.type==="assigned"&&task.ownership&&e.value===task.ownership||e.type==="unblocked"&&task.ready&&e.value===task.dependencies||e.type===task.due&&e.value===task.dueDate);
 });
 for(const e of newEvents)if(!feed.some(prev=>prev.id===e.id&&prev.type===e.type&&prev.value===e.value))feed.push(e);
 return {epoch,scope,tasks:current,feed:feed.slice(-500)};
}
export function alertsFor(state,account,epoch){return state?.epoch===epoch&&state.scope===alertScope(account)&&Array.isArray(state.feed)?state.feed:[];}
// Read acknowledgements are monotonic for a single immutable event ID. An
// obsolete event ID, even if the same task generates a later event, is ignored.
export function acknowledgeAlerts(state,ids){
 const selected=new Set(ids);return {...state,feed:state.feed.map(e=>selected.has(e.eventId)?{...e,read:true}:e)};
}
export function validAlertSnapshot(value){
 return value&&typeof value.epoch==="string"&&typeof value.scope==="string"&&Array.isArray(value.feed)&&value.feed.length<=500&&value.feed.every(e=>e&&typeof e.eventId==="string"&&/^[a-f0-9-]{36}$/.test(e.eventId)&&typeof e.id==="string"&&["assigned","unblocked","due-soon","overdue"].includes(e.type)&&typeof e.day==="string"&&typeof e.read==="boolean")&&new Set(value.feed.map(e=>e.eventId)).size===value.feed.length;
}
