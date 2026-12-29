/* SPDX-License-Identifier: GPL-3.0-only */
import { KINDS,WORK,PRIORITIES,byId,canApprove,canEdit,effectiveStatus,validApproval,readiness,sortByDue,randomId,startReasons,needsReview,boardStatus,scheduleEnd,scheduleWarnings,dependencyState,dependencyGraph,accountWorkspaceIds } from "./model.js";
import { SyncEngine,HubError,apiFactory,hubUrl,stateKey } from "./sync.js";
const $=id=>document.getElementById(id);
const native=location.hostname==="appassets.androidplatform.net";
const pointer="jiggaplan.active.v1";
let engine=null,request=null,account=null,view="task",filters={season:"",workspace:"",project:""},statusMessage="Offline cache · connect to Hub",lastSync="",busy=false,modalContext="",hubConfirmed=false,boardSort="due",timelineOffset=0,timelineMode="days",previewWorkspace="",savedAdminFilters=null,customViews=[],previewAccounts=[],uiState=null,renderKey="",authInvalid=false;
let timelineFrom="",timelineTo="",timelineJump="",flowFocus="",flowZoom=1,checkTimer=null,graphCache=new Map();
let syncCondition="normal";
let taskSearch="",flowFull=false,flowJump="",boardJump="",flowHighlight="",searchTimer=null;
const labelMap={task:"Board",mywork:"My Work",timeline:"Timeline",flow:"Flow",admin:"Settings"};
const kindLabel={season:"Season",workspace:"Workspace / subteam",project:"Project",task:"Task",requirement:"Requirement",decision:"Concept decision",handoff:"Handoff",test:"Inspection / test evidence",gate:"Engineering gate",meeting:"Meeting"};
const make=(tag,attrs={},...children)=>{let node=document.createElement(tag);for(const [k,v]of Object.entries(attrs)){if(v===null||v===undefined)continue;if(k==="class")node.className=v;else if(k==="style")node.style.cssText=v;else if(k==="text")node.textContent=v;else if(k.startsWith("on"))node.addEventListener(k.slice(2),v);else if(k==="disabled"||k==="hidden"||k==="checked"||k==="selected"){node[k]=!!v;}else node.setAttribute(k,String(v));}for(const c of children.flat()){if(c===null||c===undefined)continue;node.append(c instanceof Node?c:document.createTextNode(String(c)));}return node;};
const btn=(text,fn,cls="",disabled=false)=>make("button",{type:"button",class:cls,disabled,onclick:fn},text);
const box=(title,...children)=>make("section",{class:"panel"},make("h3",{},title),...children);
const title=id=>byId(uiState?.records||[],id)?.title||id||"None";
const say=message=>{$("banner").textContent=message||"";};
const choose=(values,current,attrs={})=>{const s=make("select",attrs);for(const [value,text]of values)s.append(make("option",{value,selected:value===current},text));return s;};
const field=(label,input)=>make("label",{},label,input);
const chip=(v,c="")=>make("span",{class:"chip "+c},v);
const text=(s)=>make("p",{},s||"—");
const metadata=r=>[kindLabel[r.kind],r.workspaceId?title(r.workspaceId):"",r.projectId?title(r.projectId):""].filter(Boolean).join(" · ");
function download(name,data){
 const content=JSON.stringify(data,null,2);
 if(native&&window.JiggaPlanNative?.saveText){window.JiggaPlanNative.saveText(name,content);return;}
 const url=URL.createObjectURL(new Blob([content],{type:"application/json"})),a=make("a",{href:url,download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function openModal(titleText,body,context=""){
 $("modal-title").textContent=titleText;$("modal-body").replaceChildren(body);modalContext=context;
 if(!$("modal").open){if(typeof $("modal").showModal==="function")$("modal").showModal();else $("modal").setAttribute("open","");}
}
function closeModal(){if(typeof $("modal").close==="function")$("modal").close();else $("modal").removeAttribute("open");modalContext="";}
$("close-modal").addEventListener("click",()=>{closeModal();render();});
$("modal").addEventListener("cancel",()=>{modalContext="";});
function showLogin(pref={},message=""){
 syncCondition="normal";delete document.documentElement.dataset.syncCondition;$("login").hidden=false;$("shell").hidden=true;$("syncbar").hidden=true;$("login").replaceChildren();
 let stored;try{stored=JSON.parse(localStorage.getItem(pointer));}catch{}
 const form=make("form"),hub=make("input",{id:"hub-url",type:"url",placeholder:"http://192.168.1.10:8787",autocomplete:"url",required:native,value:pref.hub||stored?.hub||""});
 const user=make("input",{id:"username",required:true,autocomplete:"username",value:pref.username||stored?.username||"admin"});
 const pass=make("input",{id:"password",type:"password",required:true,autocomplete:"current-password"});
 form.append(make("h2",{},"Connect to your local Hub"),text("Sign in once on each device. After a successful sync, work can be cached and queued offline."),make("p",{class:"warning"},"Home Lab only. Use fictional aliases and sample data; do not enter actual student information. HTTP is for a trusted test LAN only."),
  native?field("Hub address",hub):make("p",{class:"small"},"Browser uses this Hub's origin. Trusted HTTPS is needed for offline shell caching."),
  field("Local account",user),field("Password",pass),make("button",{type:"submit",class:"primary"},"Sign in"));
 form.addEventListener("submit",async e=>{
  e.preventDefault();say("");let origin;
  try{origin=hubUrl(hub.value,native);}catch(e){say(e.message);return;}
  const submit=form.querySelector("button");submit.disabled=true;
  try{
   const api=apiFactory(origin,()=>null),data=await api("/api/login","POST",{username:user.value.trim().toLowerCase(),password:pass.value});pass.value="";
   connect(origin,data.account.username,{token:data.token,account:data.account});
   await syncNow();
  }catch(e){say(e.message);}
  finally{submit.disabled=false;}
 });
 if(message)form.append(make("p",{class:"warning"},message));
 $("login").append(form);
}
function sameScope(a,b){return a?.username===b?.username&&a?.role===b?.role&&JSON.stringify([...accountWorkspaceIds(a)].sort())===JSON.stringify([...accountWorkspaceIds(b)].sort());}
function combinePending(snapshot,live){
 const merge=(left,right,key)=>[...new Map([...left,...right].map(x=>[key(x),x])).values()];
 return {...snapshot,queue:merge(snapshot.queue,live.queue,x=>x.opId),conflicts:merge(snapshot.conflicts,live.conflicts,x=>x.op.opId)};
}
function connect(hub,username,initial={}){
 previewWorkspace="";savedAdminFilters=null;customViews=[];previewAccounts=[];graphCache.clear();taskSearch="";flowFocus="";flowFull=false;flowHighlight="";uiState=null;renderKey="";authInvalid=false;hubConfirmed=false;syncCondition=navigator.onLine===false?"offline":"normal";
 const key=stateKey(hub,username);
 let current;const api=apiFactory(hub,()=>current?.state.token);request=api;
 current=new SyncEngine({storage:localStorage,key,initial:{hub,username,...initial},request:api,notify:(source)=>{
  if(engine!==current)return;const next=current.state.account,changed=account&&next&&!sameScope(account,next);
  account=next;
  if(changed){if(uiState)uiState={...uiState,ownership:current.state.ownership};closeModal();if(next.role!=="admin"){previewWorkspace="";if(view==="admin"&&next.role==="lead")view="task";}}
  // Pull pages/ACKs remain durable but do not publish a partial view. Local edits
  // stay visibly pending; changed account authority is applied to the old snapshot now.
  if(!busy&&["local","checklist"].includes(source))uiState={...(uiState||current.state),queue:current.state.queue,conflicts:current.state.conflicts};
  else if(busy&&["local","checklist"].includes(source))uiState=combinePending(uiState||current.state,current.state);
  if(source==="checklist"&&!changed){graphCache.clear();renderStatus();return;}
  if(changed||source==="local"||!busy)render();else renderStatus();
 }});
 engine=current;account=current.state.account;uiState=current.state;localStorage.setItem(pointer,JSON.stringify({hub,username,key}));
 $("login").hidden=true;$("shell").hidden=false;$("syncbar").hidden=false;view="task";filters={season:"",workspace:account?.role==="lead"&&accountWorkspaceIds(account).length===1?accountWorkspaceIds(account)[0]:"",project:""};statusMessage="Cached workspace · sync to verify";render();
}
async function syncNow(){
 if(!engine||busy||authInvalid)return;
 const current=engine,api=request;busy=true;statusMessage=hubConfirmed?"Syncing · showing last confirmed data":"Connecting · pending operations stay local";renderStatus();
 try{
  const ok=await current.sync();if(engine!==current)return;
  if(ok){
   if(account?.role==="admin"){
    try{const [v,a]=await Promise.all([api("/api/views"),api("/api/accounts")]);if(engine!==current)return;if(!Array.isArray(v?.views)||!Array.isArray(a?.accounts))throw new HubError("Invalid Hub view/account response",502);customViews=v.views;previewAccounts=a.accounts;}
    catch(e){if(e.status===401||e.status===403)throw e;/* Keep last verified preview metadata, never replace scope with global. */throw e;}
   }
   // One atomic presentation commit after all pages/ACKs; no-op renders are skipped.
   uiState=current.state;hubConfirmed=navigator.onLine!==false;syncCondition=hubConfirmed?"normal":"offline";lastSync=new Date().toLocaleTimeString();statusMessage=hubConfirmed?"Hub confirmed · "+lastSync:"Offline / Hub unavailable · edits retained";say("");
  }
 }catch(e){
  if(engine!==current)return;hubConfirmed=false;uiState={...combinePending(uiState||current.state,current.state),ownership:current.state.ownership};
  if(e.status===401||e.status===403){syncCondition="error";authInvalid=true;try{current.save(s=>{s.alerts=null;s.alertReadQueue=[];},"alerts");}catch{}closeModal();statusMessage="Access needs verification · sign in again";}
  else if(e instanceof HubError&&e.status===0){syncCondition="offline";statusMessage="Offline / Hub unavailable · edits retained";}
  else{syncCondition="error";statusMessage="Sync error · edits retained";}
  say(e.message);
 }finally{if(engine===current){busy=false;render();if(modalContext==="alerts"&&!authInvalid)showAlerts();}}
}
$("sync-now").addEventListener("click",syncNow);
$("lock").addEventListener("click",async()=>{
 if(!engine)return;
 clearTimeout(checkTimer);const s=engine.state;const message=s.queue.length?"Queued edits remain saved for this account. Sign in with the same account to recover them.": "Sign in again to continue.";
 try{if(s.token)await request("/api/logout","POST");}catch{}
 try{engine.save(x=>{x.token="";});}catch{say("Could not safely save session state.");return;}
 engine=null;account=null;request=null;uiState=null;renderKey="";busy=false;authInvalid=false;flowFull=false;document.body.classList.remove("flow-full-open");clearTimeout(searchTimer);closeModal();showLogin({hub:s.hub,username:s.username},message);
});
function records(){return uiState?.records||[];}
function active(kind){return records().filter(r=>r.kind===kind&&r.status!=="archived");}
function viewOf(key){return key?.startsWith("view:")?customViews.find(v=>v.id===key.slice(5)):null;}
function previewAccount(key){return key?.startsWith("account:")?previewAccounts.find(a=>a.username===key.slice(8)&&a.role==="lead"&&a.active):null;}
function scopeIds(){if(authInvalid||!account||!["lead","mentor","admin"].includes(account.role))return [];if(account?.role==="lead")return accountWorkspaceIds(account);if(previewWorkspace)return previewWorkspace.startsWith("view:")?(viewOf(previewWorkspace)?.workspaceIds||[]):previewWorkspace.startsWith("account:")?accountWorkspaceIds(previewAccount(previewWorkspace)):[previewWorkspace];return null;}
function scopeTitle(){if(previewWorkspace)return viewOf(previewWorkspace)?.name||previewAccount(previewWorkspace)?.username||title(previewWorkspace);return account?.viewName||title(account?.workspaceId);}
function roleName(a){return a.role==="admin"?"Admin":a.role==="mentor"?"Coach":"Student";}
function scopedRecord(r){const scope=scopeIds();return scope===null||scope.includes(r.workspaceId)||scope.includes(r.id);}
function matchesSearch(r){return !taskSearch.trim()||r.title.toLocaleLowerCase().includes(taskSearch.trim().toLocaleLowerCase());}
function filtered(r){return scopedRecord(r)&&r.status!=="archived"&&(!filters.season||r.seasonId===filters.season||r.id===filters.season)&&(!filters.workspace||r.workspaceId===filters.workspace||r.recipientId===filters.workspace||r.id===filters.workspace)&&(!filters.project||r.projectId===filters.project||r.id===filters.project);}
function pending(r){return uiState?.queue.find(x=>x.recordId===r.id);}
function conflicts(r){return uiState?.conflicts.filter(x=>x.op.recordId===r.id)||[];}
function hasPendingDependency(r,seen=new Set()){
 if(!r||seen.has(r.id))return false;seen.add(r.id);
 return !!pending(r)||conflicts(r).length>0||r.links?.some(id=>hasPendingDependency(byId(records(),id),seen));
}
function graphFor(r){if(graphCache.has(r.id))return graphCache.get(r.id);const g=dependencyGraph(r,records(),{confirmed:hubConfirmed,uncertain:hasPendingDependency});graphCache.set(r.id,g);return g;}
function dependencyLabel(entry){
 return {complete:"Done · not blocking",incomplete:"Not done",pending:"Waiting for sync / conflict review",unverified:"Last confirmed done · verify on sync",missing:"Missing record · cannot verify",archived:"Archived · cannot satisfy prerequisite"}[entry.state]||"Not done";
}
function dependentStatus(entry){
 if(entry.state==="complete")return "Done";
 if(entry.state==="pending"||entry.state==="unverified")return dependencyLabel(entry);
 return boardStatus(entry.record,records());
}
function dependencyPanel(r){
 const g=graphFor(r),confirmed=g.current==="complete",known=hubConfirmed&&g.current==="incomplete";
 const wrapper=make("section",{class:"dependency-panel","aria-label":"Task dependencies"});
 const upstream=make("section",{class:"dep-section","aria-label":"Waiting on"},make("h3",{},"Waiting on "+(g.waiting.length?"· "+g.waiting.length:"· none")));
 function row(entry,note){
  const target=entry.record,workspace=target?title(target.workspaceId):"Unknown workspace";
  return make("button",{type:"button",class:"dep-link "+(entry.state==="complete"?"dep-clear":"dep-wait"),disabled:!target||target.status==="archived",onclick:()=>detail(entry.id)},make("span",{class:"dep-name"},target?.title||entry.id),make("span",{class:"dep-workspace"},workspace),make("span",{class:"dep-note"},note));
 }
 for(const entry of [...g.waiting,...g.upstream.filter(x=>x.state==="complete")])upstream.append(row(entry,dependencyLabel(entry)));
 if(!g.upstream.length)upstream.append(make("p",{class:"small"},"No prerequisites."));
 const downstream=make("section",{class:"dep-section","aria-label":confirmed?"Next tasks":"Holding up"},make("h3",{},confirmed?"Next tasks"+(g.downstream.length?" · "+g.downstream.length:""):known?"Holding up"+(g.holding.length?" · "+g.holding.length:" · none"):"Potentially holding up"+(g.holding.length?" · "+g.holding.length:" · none")));
 const children=confirmed?g.downstream:g.holding;
 for(const entry of children){
  const others=entry.otherWaiting.map(x=>x.record?.title||x.id);
  const extra=startReasons(entry.record,records()).filter(x=>!x.startsWith("Waiting for:"));
  let note;
  if(entry.state==="complete")note="Done";
  else if(!hubConfirmed||entry.state==="pending"||entry.state==="unverified"||g.current==="pending"||g.current==="unverified"){
   note="Verify after sync";
   if(others.length)note+=" · Also waiting on "+others.join(", ");
  }else if(confirmed){
   note=others.length?"Still waiting on "+others.join(", "):extra.length?"Prerequisites done · "+extra.join("; "):"Prerequisites done · "+dependentStatus(entry);
  }else note="Waiting on this task"+(others.length?" · Also waiting on "+others.join(", "):extra.length?" · "+extra.join("; "):" · No other prerequisite");
  downstream.append(row(entry,note));
 }
 if(!children.length)downstream.append(make("p",{class:"small"},confirmed?"No directly linked next tasks.":"No directly linked unfinished tasks."));
 if(!hubConfirmed||g.current==="pending")wrapper.append(make("p",{class:"dep-caution small"},"Status is not confirmed by the Hub. Dependencies may have changed."));
 wrapper.append(upstream,downstream);return wrapper;
}
function displayStatus(r){
 const actual=effectiveStatus(r,records());
 if(pending(r))return "queued";
 if(actual==="approved"&&hasPendingDependency(r))return "needs-review";
 if(actual==="approved"&&!hubConfirmed)return "cached-approved";
 return actual;
}
function visible(kind){
 const list=records().filter(r=>r.kind===kind&&filtered(r));
 for(const op of (uiState?.queue||[]))if(op.action==="create"&&op.fields.kind===kind&&!byId(list,op.recordId)&&filtered({...op.fields,id:op.recordId,status:"draft"}))list.push({...op.fields,id:op.recordId,rev:0,status:"draft",approvalBasis:{}});
 return list.sort(boardSort==="title"?(a,b)=>a.title.localeCompare(b.title):boardSort==="workspace"?(a,b)=>title(a.workspaceId).localeCompare(title(b.workspaceId))||sortByDue(a,b):sortByDue);
}
function markAlertsRead(ids){
 try{engine.markAlertsRead(ids);renderStatus();if(modalContext==="alerts")showAlerts();if(!busy)syncNow();}
 catch{say("Could not save alert read state on this device.");}
}
function currentAlerts(){return !authInvalid&&!previewWorkspace&&account&&uiState?.ownership?.hubAlerts===1&&uiState.epoch===engine?.state.epoch?engine.visibleAlerts().filter(e=>{const r=byId(records(),e.id);return r&&scopedRecord(r);}):[];}
const alertLabels={"assigned":"Newly assigned","unblocked":"Newly unblocked","due-soon":"Due within 3 days","overdue":"Overdue"};
function showAlerts(){
 if(authInvalid||previewWorkspace)return;
 const list=currentAlerts(),body=make("div",{},text(hubConfirmed?"Confirmed Hub alerts · shared read status for this account.":"Last confirmed Hub alerts · offline/unverified; read acknowledgements sync when connected."));
 if(!list.length)body.append(text("No new alerts. Current deadlines and work remain visible on your Board."));
 if(list.some(e=>!e.read))body.append(btn("Mark all read",()=>markAlertsRead(list.filter(e=>!e.read).map(e=>e.eventId))));
 for(const event of [...list].reverse()){
  const r=byId(records(),event.id);if(!r||!scopedRecord(r))continue;
  body.append(make("div",{class:"panel alert-row"},chip(alertLabels[event.type],event.type==="overdue"?"due-over":event.type==="due-soon"?"due-soon":""),make("strong",{},r.title),text(title(r.workspaceId)+" · "+event.day),btn(event.read?"Open task":"Open & mark read",()=>{if(!event.read)markAlertsRead([event.eventId]);detail(r.id);}),event.read?null:btn("Mark read",()=>markAlertsRead([event.eventId]))));
 }
 openModal("Alerts",body,"alerts");
}
$("alerts-button").addEventListener("click",showAlerts);
function renderStatus(){
 if(!engine||!account)return;
 const s=engine.state,preview=account.role==="admin"&&!!previewWorkspace;
 const alertButton=$("alerts-button"),count=currentAlerts().filter(e=>!e.read).length;alertButton.hidden=authInvalid||preview||uiState?.ownership?.hubAlerts!==1;const alertLabel="Alerts"+(count?" ("+count+")":"");if(alertButton.textContent!==alertLabel)alertButton.textContent=alertLabel;
 const status=account.username+" · "+(preview?"Student view preview · read only":roleName(account)+(account.role==="lead"?" · "+scopeTitle():""));
 const condition=authInvalid||syncCondition==="error"||s.conflicts.length?"error":syncCondition;document.documentElement.dataset.syncCondition=condition;
 const message=(s.conflicts.length&&statusMessage.startsWith("Hub confirmed")?"Hub confirmed records only":statusMessage)+(s.conflicts.length?" · Sync error: review conflicts":"")+" · "+s.queue.length+" queued · "+s.conflicts.length+" conflicts";
 const short=condition==="error"?"Sync error"+(syncCondition==="offline"?" · Offline":""):condition==="offline"?"Offline":"";for(const id of ["flow-sync-indicator","modal-sync-indicator"]){const node=$(id);if(node){node.textContent=short;node.hidden=!short;}}
 if($("status").textContent!==status+message)$("status").replaceChildren(make("strong",{},status),make("div",{class:"small"},message));
 $("sync-now").disabled=busy||!s.token||authInvalid;$("sync-now").textContent=busy?"Syncing…":"Sync now";
 $("lock").textContent=s.token&&!authInvalid?"Sign out":"Sign in again";
}
function render(){
 if(!engine||!account||!uiState)return;
 renderStatus();
 const s=uiState,preview=account.role==="admin"&&!!previewWorkspace;
 // Preserve explicit filters even if a delta, role edit or workspace removal
 // leaves no matching options. Choosing "All" is always an explicit user action.
 const seasons=active("season");if(seasons.length===1&&!filters.season)filters.season=seasons[0].id;
 const key=JSON.stringify([s.records,s.queue,s.conflicts,s.epoch,s.ownership,account.role,accountWorkspaceIds(account),account.viewName,view,filters,taskSearch,flowFull,flowHighlight,boardSort,timelineOffset,timelineMode,timelineFrom,timelineTo,flowFocus,localDay(),previewWorkspace,customViews,previewAccounts,hubConfirmed,authInvalid]);
 if(key===renderKey)return;renderKey=key;graphCache.clear();document.body.classList.toggle("flow-full-open",view==="flow"&&flowFull&&!authInvalid);
 const oldScroll={x:window.scrollX,y:window.scrollY,board:$("content").querySelector(".board")?.scrollLeft||0,timeline:$("content").querySelector(".timeline-scroll")?.scrollLeft||0,flowX:$("content").querySelector(".flow-scroll")?.scrollLeft||0,flowY:$("content").querySelector(".flow-scroll")?.scrollTop||0};
 const focused=document.activeElement,caret=focused?.id==="task-search"?[focused.selectionStart,focused.selectionEnd]:null,focusedId=focused?.getAttribute("data-record-id"),focusedLabel=focused?.getAttribute("aria-label");
 function restorePosition(){
  const board=$("content").querySelector(".board"),timeline=$("content").querySelector(".timeline-scroll");
  if(board)board.scrollLeft=oldScroll.board;if(timeline){timeline.scrollLeft=timelineJump?Number(timeline.dataset.jump||0):oldScroll.timeline;timelineJump="";}
  if(focusedId||focusedLabel){const target=[...document.querySelectorAll("[data-record-id],[aria-label]")].find(x=>focusedId?x.getAttribute("data-record-id")===focusedId:x.getAttribute("aria-label")===focusedLabel);if(target&&!target.disabled)target.focus({preventScroll:true});}
  const flowScroll=$("content").querySelector(".flow-scroll");if(flowScroll){flowScroll.scrollLeft=oldScroll.flowX;flowScroll.scrollTop=oldScroll.flowY;}
  window.scrollTo(oldScroll.x,oldScroll.y);
  if(caret){const search=$("task-search");if(search){search.focus({preventScroll:true});search.setSelectionRange(...caret);}}
  const jump=flowJump||boardJump;if(jump){const selector=flowJump?"[data-flow-id]":"[data-record-id]",key=flowJump?"flowId":"recordId",target=[...$("content").querySelectorAll(selector)].find(el=>el.dataset[key]===jump);if(target){target.classList.add("located-task");target.scrollIntoView({block:"center",inline:"center"});if(boardJump)target.focus({preventScroll:true});}flowJump="";boardJump="";}
 }
 if(authInvalid){$("nav").replaceChildren();$("filters").replaceChildren();$("preview-bar").replaceChildren();$("content").replaceChildren(text("Access could not be verified. Sign in again to restore your assigned view. Saved edits remain on this device."));return;}
 const openDep=$("modal")?.querySelector(".dependency-panel"),openRecord=modalContext&&byId(records(),modalContext);if(openDep&&openRecord)openDep.replaceWith(dependencyPanel(openRecord));const openOwner=$("modal")?.querySelector(".owner-panel");if(openOwner&&openRecord)openOwner.replaceWith(ownershipPanel(openRecord));
 try{
 const nav=$("nav");nav.replaceChildren();
 for(const [v,name]of Object.entries(labelMap)){if(v==="admin"&&(account.role==="lead"||preview))continue;nav.append(btn(v==="admin"&&account.role==="mentor"?"Planning":name,()=>{view=v;if(v!=="flow")flowFull=false;render();},view===v?"active":""));}
 const fs=$("filters");fs.replaceChildren();
 const previewBar=$("preview-bar");previewBar.replaceChildren();
 if(account.role==="admin"){
  if(preview)previewBar.append(btn("Return to Admin",()=>{previewWorkspace="";flowFocus="";flowHighlight="";filters=savedAdminFilters||{season:"",workspace:"",project:""};savedAdminFilters=null;view="task";render();},"primary"));
  else{const select=choose([["","Preview student view"],...customViews.map(v=>["view:"+v.id,v.name]),...previewAccounts.filter(a=>a.role==="lead"&&a.active&&!a.viewId&&a.workspaceIds.length>1).map(a=>["account:"+a.username,"Student: "+a.username]),...active("workspace").map(w=>[w.id,w.title])],"",{"aria-label":"Preview Student View"});select.addEventListener("change",()=>{if(!select.value)return;savedAdminFilters={...filters};previewWorkspace=select.value;flowFocus="";flowHighlight="";filters={season:byId(records(),previewWorkspace)?.seasonId||"",workspace:previewWorkspace.startsWith("view:")||previewWorkspace.startsWith("account:")?"":previewWorkspace,project:""};view="task";render();});previewBar.append(select);}
 }
 if(preview)fs.append(make("p",{class:"warning"},"Read-only student preview · "+scopeTitle()));

 const scope=scopeIds(),ws=active("workspace").filter(r=>(!filters.season||r.seasonId===filters.season)&&(scope===null||scope.includes(r.id))),ps=active("project").filter(r=>(!filters.season||r.seasonId===filters.season)&&(scope===null||records().some(w=>WORK.includes(w.kind)&&w.status!=="archived"&&w.projectId===r.id&&scope.includes(w.workspaceId))));
 for(const [name,key,items]of [["Season","season",seasons],["Workspace","workspace",ws],["Project","project",ps]]){
  if(key==="season"&&seasons.length===1&&filters.season===seasons[0].id)continue;
  const options=[["",key==="workspace"&&scope!==null?"All assigned workspaces":"All "+name.toLowerCase()+"s"],...items.map(x=>[x.id,x.title])];
  if(filters[key]&&!items.some(x=>x.id===filters[key]))options.push([filters[key],title(filters[key])+" (unavailable in this view)"]);
  const select=choose(options,filters[key],{"aria-label":name});
  select.addEventListener("change",()=>{filters[key]=select.value;if(key==="season"){filters.workspace=scope?.length===1?scope[0]:"";filters.project="";}timelineOffset=0;flowFocus="";flowHighlight="";render();});fs.append(field(name,select));
 }
 const search=make("input",{type:"text",id:"task-search",value:taskSearch,placeholder:"Search task names","aria-label":"Search task names",autocomplete:"off"});
 search.addEventListener("input",()=>{taskSearch=search.value;flowFocus="";flowHighlight="";clearTimeout(searchTimer);searchTimer=setTimeout(render,100);});
 fs.append(make("div",{class:"search-field"},field("Task search",search),btn("Clear",()=>{clearTimeout(searchTimer);taskSearch="";flowFocus="";flowHighlight="";render();$("task-search")?.focus();},"clear-search",!taskSearch)));
 fs.hidden=view==="admin";
 const content=$("content");content.replaceChildren();
 if(s.conflicts.length&&!preview)content.append(conflictsPanel());
 if(s.queue.length&&!preview)content.append(box("Queued on this device",text("Edits are saved locally, not yet accepted by the Hub. Approval remains pending until the Hub confirms."),...s.queue.map(q=>make("div",{class:"row"},chip(q.action,"pending"),make("span",{},q.fields?.title||title(q.recordId)),btn("Details",()=>queueDetail(q))))));
 if(view==="dashboard"){content.append(dashboard());return;}
 if(view==="admin"&&!preview&&account.role!=="lead"){content.append(adminPage());return;}
 if(view==="mywork"){content.append(myWork());return;}
 if(view==="timeline"){content.append(timeline());return;}
 if(view==="flow"){content.append(flow());return;}
 const kind="task";
 const top=make("div",{class:"row board-toolbar"},make("h2",{},(labelMap[kind]||kindLabel[kind])),btn("+ New "+kindLabel[kind],()=>editor(null,kind),"primary",!engine.state.epoch||!!previewWorkspace||account.role==="lead"&&!accountWorkspaceIds(account).length));
 content.append(top);
 const list=visible(kind).filter(matchesSearch);
 if(kind==="task"){
  const sort=choose([["due","Due date"],["title","Title"],["workspace","Workspace"]],boardSort,{"aria-label":"Sort tasks"});
  sort.addEventListener("change",()=>{boardSort=sort.value;render();});
  top.append(field("Sort tasks",sort));if(taskSearch.trim())top.append(chip(list.length+" matches"));
  const group=["Waiting","Ready","In progress","Review","Done"];
  const actual=r=>{const g=graphFor(r);if(!r.isIdea&&(g.current==="pending"||g.current==="unverified"||g.waiting.length&&["Ready","In progress","Done"].includes(boardStatus(r,records()))))return "Waiting";return boardStatus(r,records());};
  const next=list.filter(r=>["Ready","In progress"].includes(actual(r))&&!r.isIdea).sort((a,b)=>(actual(a)==="In progress"?0:1)-(actual(b)==="In progress"?0:1)||sortByDue(a,b));
  if(next.length)content.append(make("section",{class:"next-task"},make("div",{},make("strong",{},"Next up"),make("p",{},next[0].title+" · "+title(next[0].workspaceId))),btn("Open task",()=>detail(next[0].id),"primary")));
  else if(!list.length)content.append(make("p",{class:"small"},"No matching tasks. Clear search or change filters."));
  const board=make("div",{class:"board beta2-board"});for(const name of group){const rows=list.filter(r=>actual(r)===name);const column=make("section",{class:"column","data-column":name},make("h3",{},name+" · "+rows.length));for(const r of rows)column.append(recordCard(r));if(!rows.length)column.append(make("p",{class:"small"},"No work"));board.append(column);}content.append(board);
  const ideas=list.filter(r=>r.isIdea);if(ideas.length)content.append(make("details",{class:"panel"},make("summary",{},"Optional ideas ("+ideas.length+")"),...ideas.map(recordCard)));

 }else if(kind==="meeting"){
  for(const phase of ["before","during","after"]){const items=list.filter(r=>r.phase===phase);content.append(box(phase+" meeting",...items.map(recordCard),items.length?null:text("No items"))); }
 }else{const panel=make("div",{class:"grid"});for(const r of list)panel.append(recordCard(r));content.append(panel,list.length?null:text("No matching records."));}
 }finally{restorePosition();}
}

const workspacePalette=["#79c6ff","#f2b36c","#89e0a3","#e4a7ff","#6ee4dc","#f7e477","#ff9fbe","#b9b4ff","#a5d5a4","#f1c1a8","#8bdfef","#c7d2e8"];
function workspaceColor(id){const ids=records().filter(r=>r.kind==="workspace").map(r=>r.id).sort();const index=ids.indexOf(id);return index<0?"#a8b4cb":workspacePalette[index%workspacePalette.length];}
function workspaceAttrs(r){return {"data-workspace-id":r.workspaceId||"",style:"--workspace-color:"+workspaceColor(r.workspaceId)};}
function workspaceLabel(r){return make("span",{class:"workspace-label"},make("span",{class:"workspace-dot","aria-hidden":"true"}),title(r.workspaceId));}
function ownershipInfo(){return uiState?.ownership?.version===1?uiState.ownership:null;}
function ownershipState(r){
 const o=r.owner;if(!o)return "unassigned";if(o.type==="review"||o.workspaceId!==r.workspaceId||ownershipInfo()?.invalidOwnerIds.includes(r.id))return "review";
 if(!ownershipInfo())return "unknown";
 return o.type==="workspace"?"workspace":o.type==="account"?"account":"review";
}
function ownerLabel(r){
 const state=ownershipState(r);if(state==="unassigned")return "Unassigned";
 if(state==="review")return "Unassigned · review ownership";
 if(!scopedRecord(r))return "Assigned · other workspace";
 if(state==="unknown")return "Assignment unverified";
 return (state==="workspace"?"Workspace team":r.owner.username)+(hubConfirmed?"":" · cached");
}
function ownerBadge(r){const state=ownershipState(r),q=pending(r);return chip(q?.action==="assign"?"Assignment pending":ownerLabel(r),"owner-chip "+(state==="unassigned"||state==="review"?"owner-unassigned":""));}
function metricStatus(r){
 const graph=graphFor(r),status=boardStatus(r,records());
 if(graph.current==="pending"||graph.current==="unverified"||graph.waiting.length&&["Ready","In progress","Done"].includes(status))return "Waiting";
 return status==="Done"&&!hubConfirmed?"Waiting":status;
}
function progressSummary(items,name){
 const counts={"Waiting":0,"Ready":0,"In progress":0,"Review":0,"Done":0};
 let due=0,unassigned=0,verify=0;for(const r of items){const state=metricStatus(r);counts[state]=(counts[state]||0)+1;if(dueWarning(r).label)due++;if(["unassigned","review"].includes(ownershipState(r)))unassigned++;if(hasPendingDependency(r)||!hubConfirmed&&validApproval(r,records()))verify++;}
 return make("div",{class:"progress-summary"},make("strong",{},name),make("p",{class:"small"},counts.Done+" / "+items.length+" confirmed done · "+counts.Ready+" ready · "+counts["In progress"]+" in progress · "+counts.Waiting+" waiting · "+counts.Review+" review"),make("progress",{max:Math.max(1,items.length),value:counts.Done,"aria-label":name+" confirmed progress"}),make("p",{class:"small"},due+" due soon / overdue · "+unassigned+" unassigned"+(verify?" · "+verify+" verify after sync":"")));
}
function myWork(){
 const items=visible("task").filter(r=>!r.isIdea&&r.rev>0&&matchesSearch(r)),info=ownershipInfo(),person=previewWorkspace?previewAccount(previewWorkspace):account,workspaceMember=previewWorkspace?true:account.role==="lead";
 const wrap=make("section",{class:"my-work"},make("h2",{},"My Work"));
 if(!info)wrap.append(make("p",{class:"warning"},"Task ownership requires the Beta 11 Hub. Upgrade the Hub and sync to enable assignments."));
 else{
  wrap.append(make("p",{class:"small"},previewWorkspace&&!person?"Workspace preview · team assignments and unassigned tasks; no individual account selected.":(person?.role==="lead"?"Group account: ":"Signed-in work: ")+person?.username+(previewWorkspace?" · read-only preview":person?.role==="lead"?" · shared group activity, not individual attribution":"")));
  const mine=items.filter(r=>metricStatus(r)!=="Done"&&(ownershipState(r)==="account"&&person&&r.owner.username===person.username||ownershipState(r)==="workspace"&&workspaceMember));
  wrap.append(make("p",{class:"small"},(person?"Assigned directly to this account: "+mine.filter(r=>ownershipState(r)==="account").length+" · ":"")+"Workspace Team: "+mine.filter(r=>ownershipState(r)==="workspace").length));
  const due=mine.filter(r=>dueWarning(r).label),unassigned=items.filter(r=>["unassigned","review"].includes(ownershipState(r))&&metricStatus(r)!=="Done");
  const row=(name,list,open=false)=>{const node=make("details",{class:"panel my-work-group"},make("summary",{},name+" · "+list.length),...list.map(recordCard));node.open=open;return node;};
  wrap.append(row("Ready and in progress",mine.filter(r=>["Ready","In progress"].includes(metricStatus(r))),true),row("Waiting / review",mine.filter(r=>["Waiting","Review"].includes(metricStatus(r)))),row("Due soon / overdue",due),row("Unassigned / review ownership",unassigned));
 }
 wrap.append(make("h3",{},"Progress in current view"),progressSummary(items,"All committed tasks"));
 for(const [label,key]of [["By workspace","workspaceId"],["By project","projectId"]]){const groups=new Map();for(const r of items){const k=r[key]||"";if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}wrap.append(make("details",{class:"panel progress-groups"},make("summary",{},label),...[...groups].sort((a,b)=>title(a[0]).localeCompare(title(b[0]))).map(([id,values])=>progressSummary(values,id?title(id):"No project"))));}
 if(!hubConfirmed)wrap.append(make("p",{class:"warning"},"Offline or unverified: confirmed progress may change after sync. No cached approval counted as newly confirmed done."));
 return wrap;
}
function ownershipPanel(r){
 const wrap=make("section",{class:"owner-panel"},make("h3",{},"Task ownership"),ownerBadge(r));
 if(!ownershipInfo()){wrap.append(text("Upgrade the Hub to Beta 11 and sync before assigning tasks."));return wrap;}
 if(previewWorkspace||!scopedRecord(r)||!canEdit(account,r)||pending(r)||conflicts(r).length||r.isIdea||["approved","submitted","archived"].includes(r.status))return wrap;
 const eligible=ownershipInfo().eligibleByWorkspace[r.workspaceId]||[],current=ownershipState(r),value=current==="account"?"account:"+r.owner.username:current==="workspace"?"workspace":"";
 const choices=[["","Unassigned"],["workspace","Workspace team (student role)"],...eligible.map(alias=>["account:"+alias,alias])];
 if(value&&!choices.some(x=>x[0]===value))choices.push([value,"Current assignment · not editable by this account"]);
 const select=choose(choices,value,{"aria-label":"Assign task owner"});
 wrap.append(make("div",{class:"row"},field("Assign task owner",select),btn("Save assignment",async()=>{try{const v=select.value,owner=!v?null:v==="workspace"?{type:"workspace",workspaceId:r.workspaceId}:{type:"account",workspaceId:r.workspaceId,username:v.slice(8)};engine.enqueue("assign",r.id,{owner},"",{baseRev:r.rev});detail(r.id);await syncNow();if(modalContext===r.id)detail(r.id);}catch(e){say(e.message);}},"primary")),make("p",{class:"small"},"Optional. Assignment does not change workspace permissions or approve work."));
 return wrap;
}
function recordCard(r){
 const q=pending(r),state=displayStatus(r),task=r.kind==="task";
 const graph=task?graphFor(r):null;
 const progress=r.checklist?.length?String(r.checklist.filter(c=>c.done).length)+"/"+r.checklist.length+" checklist":"No checklist";
 const wait=task&&boardStatus(r,records())==="Waiting"?startReasons(r,records()):[];if(task&&r.status==="approved"&&!validApproval(r,records()))wait.push("Prior completion stale; inspect and restart.");
 return make("button",{type:"button",class:"record workspace-accent "+dueWarning(r).kind,...workspaceAttrs(r),"data-record-id":r.id,"data-status":state,"data-pending":!!q,onclick:()=>{if(q&&r.rev===0){if(!previewWorkspace)queueDetail(q);return;}detail(r.id);}},make("strong",{},r.title),make("div",{},r.kind==="requirement"?chip(r.priority):null,task?(q?chip("Queued","pending"):state==="cached-approved"?chip("Last confirmed done"):null):chip(state),r.due?chip(dueWarning(r).label||"Due "+r.due,dueWarning(r).kind):null,graph&&hubConfirmed&&graph.current==="incomplete"&&graph.holding.length?chip("Blocking "+graph.holding.length,"dep-badge"):null),make("p",{class:"small"},task?workspaceLabel(r):metadata(r),task&&r.projectId?" · "+title(r.projectId):null),task?make("div",{class:"progress-label"},progress):null,task?ownerBadge(r):null,...wait.slice(0,3).map(x=>make("p",{class:"small waiting-reason"},x)),!task&&r.blocker?make("p",{class:"small"},"Blocked: "+r.blocker):null);
}
function shiftDate(day,days){const d=new Date(day+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
function localDay(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");}
function dueWarning(r){if(!r.due||r.isIdea||r.status==="archived"||validApproval(r,records()))return {kind:"",label:""};const now=localDay();return r.due<now?{kind:"due-over",label:"Overdue · "+r.due}:r.due<=shiftDate(now,3)?{kind:"due-soon",label:"Due soon · "+r.due+(r.status==="draft"?" · Not started":"")}:{kind:"",label:""};}
function workItems(){return records().filter(r=>["task","gate","handoff"].includes(r.kind)&&filtered(r)&&matchesSearch(r)&&!r.isIdea);}
function timeline(){
 const items=workItems().sort((a,b)=>title(a.workspaceId).localeCompare(title(b.workspaceId))||(a.startDate||"9999").localeCompare(b.startDate||"9999")||sortByDue(a,b));
 const today=localDay(),allDates=items.flatMap(r=>[r.startDate,scheduleEnd(r),r.due]).filter(Boolean).concat(today).sort(),start=timelineFrom||allDates[0],end=timelineTo||allDates.at(-1),step=timelineMode==="days"?1:7;
 const count=Math.floor((Date.parse(end)-Date.parse(start))/86400000/step)+1;
 const wrap=make("section",{},make("h2",{},"Season timeline"),text("Swipe horizontally to see the season. Task names stay in view."));
 const from=make("input",{type:"date",value:start,"aria-label":"Timeline start"}),to=make("input",{type:"date",value:end,"aria-label":"Timeline end"});
 const apply=()=>{if(!from.value||!to.value||from.value>to.value){say("Choose a valid date range.");return;}timelineFrom=from.value;timelineTo=to.value;timelineJump=start;render();};
 wrap.append(make("div",{class:"row"},field("Start",from),field("End",to),btn("Apply dates",apply),btn("Today",()=>{if(today<start||today>end){timelineFrom="";timelineTo="";}timelineJump=today;renderKey="";render();}),btn(timelineMode==="days"?"Weeks":"Days",()=>{timelineMode=timelineMode==="days"?"weeks":"days";timelineJump=today;render();})));
 if(count<1||count>2200){wrap.append(text("Choose a shorter range (up to 2,200 columns)."));return wrap;}
 const weeks=Array.from({length:count},(_,i)=>shiftDate(start,i*step)),width=timelineMode==="days"?48:82;
 const status=r=>pending(r)||hasPendingDependency(r)?"Queued":validApproval(r,records())&&!hubConfirmed?"Last confirmed":boardStatus(r,records());
 const table=make("table",{class:"timeline-table timeline-continuous",style:"--day-width:"+width+"px"},make("thead",{},make("tr",{},make("th",{},"Workspace / task"),...weeks.map(w=>make("th",{class:w<=today&&shiftDate(w,step-1)>=today?"today-col":""},w.slice(5))),make("th",{},"Waits for"))));
 const tb=make("tbody");for(const r of items){if(!r.startDate)continue;const finish=scheduleEnd(r),warnings=scheduleWarnings(r,records()),due=dueWarning(r);tb.append(make("tr",{},make("th",{class:"workspace-accent "+due.kind,...workspaceAttrs(r)},btn(r.title,()=>detail(r.id)),make("div",{class:"small"},workspaceLabel(r)," · "+status(r)),make("div",{class:"small"},r.startDate+" → "+finish),due.label?chip(due.label,due.kind):null),...weeks.map(w=>{const hit=r.startDate<=shiftDate(w,step-1)&&finish>=w;return make("td",{class:(hit?"timeline-bar timeline-"+status(r).replace(" ","-").toLowerCase()+" ":"")+(r.due&&r.due>=w&&r.due<=shiftDate(w,step-1)?due.kind:"")},hit&&(r.milestone||r.kind==="gate")?"◆":"");}),make("td",{},...r.links.map(id=>make("div",{class:"small"},"→ "+title(id))),...warnings.map(w=>make("div",{class:"waiting-reason"},w)))));}
 table.append(tb);wrap.append(make("div",{class:"timeline-scroll","data-jump":Math.max(0,Math.floor((Date.parse(timelineJump||today)-Date.parse(start))/86400000/step)*width)},table));
 const unscheduled=items.filter(r=>!r.startDate);wrap.append(box("Unscheduled committed work",...unscheduled.map(recordCard),unscheduled.length?null:text("All scheduled.")));return wrap;
}
function flowMap(){
 const all=records(),items=workItems(),own=new Set(items.map(r=>r.id)),map=new Map(items.map(r=>[r.id,r]));
 for(const r of items){const g=graphFor(r);for(const e of [...g.upstream,...g.downstream])if(e.record&&e.record.status!=="archived"&&e.record.seasonId===r.seasonId&&!e.record.isIdea)map.set(e.id,e.record);}
 return {all,items,own,map};
}
function flow(){
 const {all,items,own,map}=flowMap();const focused=map.get(flowFocus);
 if(focused){const keep=new Set([focused.id]);for(const e of [...graphFor(focused).upstream,...graphFor(focused).downstream])keep.add(e.id);for(const id of map.keys())if(!keep.has(id))map.delete(id);}
 const ranks=new Map(),visiting=new Set();function rank(r){if(ranks.has(r.id))return ranks.get(r.id);if(visiting.has(r.id))return 0;visiting.add(r.id);const n=Math.max(0,...r.links.filter(id=>map.has(id)).map(id=>rank(map.get(id))+1));visiting.delete(r.id);ranks.set(r.id,n);return n;}
 for(const r of map.values())rank(r);const lanes=new Map(),coords=new Map();
 const cardWidth=264,colGap=56,rowGap=18,cardNodes=new Map(),cardHeights=new Map();
 const measure=make("div",{class:"flow-measure","aria-hidden":"true"});
 for(const r of map.values()){const g=graphFor(r),status=g.current==="pending"||g.current==="unverified"?"Verify after sync":g.waiting.length?"Waiting":boardStatus(r,all),due=dueWarning(r);const card=make("article",{class:"flow-card workspace-accent "+(!own.has(r.id)?"flow-context ":"")+due.kind+(r.id===(focused?.id||flowHighlight)?" located-task":""),...workspaceAttrs(r),"data-flow-id":r.id},make("strong",{},r.title),make("div",{class:"small"},workspaceLabel(r)," · ",status),due.label?make("div",{class:"small flow-due"},due.label):null,make("div",{class:"row"},btn("Open",()=>detail(r.id)),btn("Focus",()=>{flowFocus=r.id;flowJump=r.id;flowZoom=1;render();})));cardNodes.set(r.id,card);measure.append(card);}
 document.body.append(measure);for(const [id,card]of cardNodes)cardHeights.set(id,Math.ceil(card.getBoundingClientRect().height));measure.remove();
 const ordered=[...map.values()].sort((a,b)=>rank(a)-rank(b)||sortByDue(a,b));for(let level=0;level<=Math.max(0,...ranks.values());level++){const group=ordered.filter(r=>rank(r)===level);const average=r=>{const points=r.links.map(id=>coords.get(id)?.y).filter(v=>v!==undefined);return points.length?points.reduce((a,b)=>a+b,0)/points.length:0;};group.sort((a,b)=>average(a)-average(b)||sortByDue(a,b));let y=12;for(const r of group){coords.set(r.id,{x:level*(cardWidth+colGap)+12,y});y+=cardHeights.get(r.id)+rowGap;}}
 const width=Math.max(288,...[...coords.values()].map(p=>p.x+cardWidth+12)),height=Math.max(150,...[...coords].map(([id,p])=>p.y+cardHeights.get(id)+12));
 const zoomReadout=chip(Math.round(flowZoom*100)+"%");zoomReadout.setAttribute("aria-live","polite");zoomReadout.classList.add("flow-zoom-value");
 const wrap=make("section",{class:"flow-wrap"+(flowFull?" flow-full":""),"aria-label":"Flow view"},make("div",{class:"flow-toolbar"},make("h2",{},"Dependency flow"),make("span",{id:"flow-sync-indicator",class:"sync-indicator",role:"status",hidden:document.documentElement.dataset.syncCondition==="normal"},document.documentElement.dataset.syncCondition==="error"?"Sync error":document.documentElement.dataset.syncCondition==="offline"?"Offline":""),make("div",{class:"row flow-controls"},btn("−",()=>zoomAt(flowZoom/1.2)),zoomReadout,btn("+",()=>zoomAt(flowZoom*1.2)),btn("100%",()=>zoomAt(1)),btn("Fit",fit),btn("All tasks",()=>{flowFocus="";flowHighlight="";render();}),btn(flowFull?"Exit fullscreen":"Fullscreen",()=>{flowFull=!flowFull;render();$("content").querySelector(".flow-full-toggle")?.focus({preventScroll:true});},"flow-full-toggle")),focused?make("span",{class:"flow-focus-label",title:focused.title},"Focused: "+focused.title):null),make("p",{class:"small flow-legend"},"Arrows point to dependent tasks. Dashed cards are read-only context. Drag to pan or pinch to zoom."));
 const scroll=make("div",{class:"flow-scroll","aria-label":"Dependency graph"}),space=make("div",{class:"flow-space",style:"width:"+Math.ceil(width*flowZoom)+"px;height:"+Math.ceil(height*flowZoom)+"px"}),canvas=make("div",{class:"flow-canvas",style:"width:"+width+"px;height:"+height+"px;transform:scale("+flowZoom+")"});
 const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");svg.setAttribute("width",width);svg.setAttribute("height",height);svg.setAttribute("aria-hidden","true");svg.classList.add("flow-edges");
 for(const r of map.values())for(const id of r.links){if(!coords.has(id)||!coords.has(r.id))continue;const a=coords.get(id),b=coords.get(r.id),path=document.createElementNS(ns,"path"),x=a.x+cardWidth,y=a.y+cardHeights.get(id)/2,z=b.x,t=b.y+cardHeights.get(r.id)/2;path.setAttribute("d",`M ${x} ${y} C ${x+20} ${y}, ${z-20} ${t}, ${z-7} ${t} M ${z-15} ${t-5} L ${z-7} ${t} L ${z-15} ${t+5}`);if(focused||flowHighlight){const selected=focused?.id||flowHighlight;path.setAttribute("class",id===selected||r.id===selected?"flow-edge-active":"flow-edge-muted");}svg.append(path);}
 canvas.append(svg);
 for(const r of map.values()){const {x,y}=coords.get(r.id),card=cardNodes.get(r.id);card.style.left=x+"px";card.style.top=y+"px";canvas.append(card);}
 space.append(canvas);scroll.append(space);wrap.append(scroll);if(!map.size)wrap.append(text("No matching tasks in this view."));
 // Zoom is an independent presentation update: keep card DOM, focus and sync stable.
 function applyZoom(z){flowZoom=Math.max(.025,Math.min(2.5,z));space.style.width=Math.ceil(width*flowZoom)+"px";space.style.height=Math.ceil(height*flowZoom)+"px";canvas.style.transform="scale("+flowZoom+")";zoomReadout.textContent=Math.round(flowZoom*100)+"%";}
 function zoomAt(z,x=scroll.clientWidth/2,y=scroll.clientHeight/2){const wx=(scroll.scrollLeft+x)/flowZoom,wy=(scroll.scrollTop+y)/flowZoom;applyZoom(z);scroll.scrollLeft=wx*flowZoom-x;scroll.scrollTop=wy*flowZoom-y;}
 function fit(){if(!scroll.clientWidth||!scroll.clientHeight)return;applyZoom(Math.min(1,(scroll.clientWidth-4)/width,(scroll.clientHeight-4)/height));scroll.scrollLeft=0;scroll.scrollTop=0;}
 const points=new Map();let panStart=null,pinchStart=null,moved=false,suppressUntil=0;
 function relative(p){const b=scroll.getBoundingClientRect();return{x:p.x-b.left-scroll.clientLeft,y:p.y-b.top-scroll.clientTop};}
 function pair(){const [a,b]=[...points.values()];return {mid:relative({x:(a.x+b.x)/2,y:(a.y+b.y)/2}),dist:Math.hypot(a.x-b.x,a.y-b.y)};}
 function beginPinch(){const p=pair();pinchStart={dist:Math.max(1,p.dist),zoom:flowZoom,wx:(scroll.scrollLeft+p.mid.x)/flowZoom,wy:(scroll.scrollTop+p.mid.y)/flowZoom};panStart=null;moved=true;for(const id of points.keys())try{scroll.setPointerCapture(id);}catch{}}
 scroll.addEventListener("pointerdown",e=>{
  if(e.pointerType==="mouse"&&(e.button!==0||e.target.closest(".flow-card")))return;
  if(!points.size){moved=false;suppressUntil=0;panStart={x:e.clientX,y:e.clientY,left:scroll.scrollLeft,top:scroll.scrollTop};}
  points.set(e.pointerId,{x:e.clientX,y:e.clientY});if(points.size===2)beginPinch();
 });
 scroll.addEventListener("pointermove",e=>{
  if(!points.has(e.pointerId))return;points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(points.size>=2&&pinchStart){const p=pair();applyZoom(pinchStart.zoom*p.dist/pinchStart.dist);scroll.scrollLeft=pinchStart.wx*flowZoom-p.mid.x;scroll.scrollTop=pinchStart.wy*flowZoom-p.mid.y;e.preventDefault();return;}
  if(panStart){const dx=e.clientX-panStart.x,dy=e.clientY-panStart.y;if(!moved&&Math.hypot(dx,dy)<8)return;moved=true;try{scroll.setPointerCapture(e.pointerId);}catch{}scroll.scrollLeft=panStart.left-dx;scroll.scrollTop=panStart.top-dy;e.preventDefault();}
 });
 function end(e){if(!points.has(e.pointerId))return;points.delete(e.pointerId);if(moved)suppressUntil=performance.now()+500;if(points.size>=2)beginPinch();else if(points.size===1){const p=[...points.values()][0];panStart={x:p.x,y:p.y,left:scroll.scrollLeft,top:scroll.scrollTop};pinchStart=null;}else{panStart=null;pinchStart=null;}}
 for(const name of ["pointerup","pointercancel"])scroll.addEventListener(name,end);
 scroll.addEventListener("click",e=>{if(moved&&performance.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();}},true);

 return wrap;
}
function dashboard(){
 const work=records().filter(r=>WORK.includes(r.kind)&&filtered(r)),open=work.filter(r=>displayStatus(r)!=="approved"),due=work.filter(r=>r.due&&r.due<=new Date().toISOString().slice(0,10)&&!validApproval(r,records())),blocked=work.filter(r=>r.blocker||r.kind==="gate"&&readiness(r,records()).length>0);
 const stat=(value,name)=>box(name,make("div",{class:"metric"},value));
 const wrap=make("div",{},make("h2",{},"Season dashboard"),make("div",{class:"grid"},stat(open.length,"Open work"),stat(work.length-open.length,"Hub-confirmed approved"),stat(due.length,"Due / overdue"),stat(blocked.length,"Blocked / gated")));
 const ws=active("workspace").filter(w=>!filters.season||w.seasonId===filters.season);wrap.append(box("Subteam workspaces",make("div",{class:"grid"},...ws.map(w=>btn(w.title,()=>{filters.season=w.seasonId;filters.workspace=w.id;view="task";render();})))));
 for(const [name,items]of [["Coach review queue",work.filter(r=>r.status==="submitted")],["Cross-team handoffs",work.filter(r=>r.kind==="handoff")],["Engineering gates",work.filter(r=>r.kind==="gate")],["Meeting cycle",work.filter(r=>r.kind==="meeting")]]){
  wrap.append(box(name,...items.slice(0,8).map(recordCard),items.length?null:text("Nothing queued")));
 }
 wrap.append(box("Local practice data",text("Admin and Coach can create seasons, projects and workspaces. Students can edit their own subteam's work, complete ordinary tasks or submit formal work for review, and see other workspaces. Coach/Admin approval is authoritative only after Hub acknowledgment."),btn("Task board",()=>{view="task";render();},"primary")));
 return wrap;
}
function queueDetail(q){
 const body=make("div",{},text("Operation: "+q.action),text("Expected revision "+q.baseRev),make("pre",{},JSON.stringify(q.fields,null,2)),make("p",{class:"warning"},"This may already have reached the Hub if a response was interrupted. Prefer Sync now. Discard only if you intend to abandon the saved local operation; then sync to inspect the actual Hub state."));
 const confirm=make("input",{placeholder:"Type DISCARD"});
 body.append(confirm,btn("Discard queued operation",()=>{if(confirm.value!=="DISCARD"){say("Type DISCARD");return;}engine.discardQueued(q.opId);closeModal();},"danger"));openModal("Queued operation",body);
}
function conflictsPanel(){
 return box("Conflicts / rejected operations",text("Nothing overwritten. Open the latest Hub record, compare the queued edit, then either discard it or create a new reviewed operation. No automatic rebase of approval."),
 ...engine.state.conflicts.map(c=>make("div",{class:"panel"},make("strong",{},c.op.fields?.title||title(c.op.recordId)),text(c.error),btn("Review conflict",()=>conflictDetail(c)))));
}
function conflictDetail(c){
 const current=byId(records(),c.op.recordId)||c.current;
 const body=make("div",{},text(c.error),make("h3",{},"Saved operation"),make("pre",{},JSON.stringify(c.op,null,2)),make("h3",{},"Current Hub record"),make("pre",{},JSON.stringify(current||null,null,2)),text("Discard the stale operation only after review. If work is still needed, open the current record and manually enter the desired edit or review the prerequisites again."));
 body.append(btn("Discard stale operation",()=>{engine.discardConflict(c.op.opId);closeModal();if(current)detail(current.id);},"danger"));openModal("Review conflict",body);
}
function locateTask(r,destination){
 if(!r||authInvalid||r.status==="archived")return;
 const allowed=scopedRecord(r),context=destination==="flow"&&flowMap().map.has(r.id);
 if(!allowed&&!context){say("This task belongs to another workspace. Your current access scope is unchanged.");return;}
 if(allowed&&!filtered(r)){filters={season:r.seasonId,workspace:r.workspaceId,project:r.projectId||""};}
 if(allowed&&!matchesSearch(r))taskSearch="";
 closeModal();view=destination;
 if(destination==="flow"){flowFocus=r.id;flowHighlight=r.id;flowJump=r.id;flowZoom=1;}
 else{flowFull=false;boardJump=r.id;}
 renderKey="";render();
}
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&flowFull&&!$("modal").open){flowFull=false;render();$("content").querySelector(".flow-full-toggle")?.focus({preventScroll:true});}});
function evidencePanel(r){
 const refs=r.evidenceRefs||[],panel=box("Evidence references",text("Reference metadata only · verify the actual drawing, document or photo before approval. Files are never uploaded or fetched."));
 if(!hubConfirmed)panel.append(make("p",{class:"small"},"Offline or unverified · referenced files may not be available."));
 if(r.evidence)panel.append(text("Existing evidence: "+r.evidence));
 for(const e of refs){
  const input=make("input",{value:e.reference,readonly:"readonly","aria-label":"Reference to "+e.label});
  panel.append(make("div",{class:"panel"},make("strong",{},e.label),text(e.type+" · Revision "+e.revision),input,btn("Copy / select reference",async()=>{input.select();try{await navigator.clipboard.writeText(e.reference);say("Reference copied.");}catch{say("Reference selected. Copy manually if clipboard access is unavailable.");}})));
 }
 if(!refs.length)panel.append(text("No typed references."));
 if(!previewWorkspace&&canEdit(account,r)&&!pending(r)&&!conflicts(r).length&&!["submitted","approved"].includes(r.status)&&ownershipInfo()?.readinessTools===1)panel.append(btn("Edit evidence references",()=>evidenceEditor(r)));
 return panel;
}
function evidenceEditor(r){
 const refs=JSON.parse(JSON.stringify(r.evidenceRefs||[])),rows=make("div"),body=make("div",{},text("Use plain local paths/reference IDs or HTTPS URLs without credentials, query parameters or fragments. No sensitive information. Copy references to open with your authorized document tool."));
 function draw(){
  rows.replaceChildren(...refs.map((e,i)=>{
   const type=choose([["drawing","Drawing"],["document","Document"],["photo","Photo"],["other","Other"]],e.type,{"aria-label":"Evidence type "+(i+1)});
   type.addEventListener("change",()=>e.type=type.value);
   const entry=(key,label,max)=>make("input",{value:e[key],maxlength:max,"aria-label":label+" "+(i+1),oninput:x=>e[key]=x.target.value});
   return make("div",{class:"panel"},field("Type",type),field("Label",entry("label","Evidence label",120)),field("Reference",entry("reference","Evidence reference",500)),field("Revision",entry("revision","Evidence revision",80)),btn("Remove reference",()=>{refs.splice(i,1);draw();},"danger"));
  }));
 }
 draw();body.append(rows,btn("Add reference",()=>{if(refs.length<12){refs.push({type:"drawing",label:"",reference:"",revision:""});draw();}}),btn("Save references",async()=>{try{
  if(refs.some(e=>!e.label.trim()||!e.reference.trim()||!e.revision.trim()))throw Error("Enter label, reference and revision for every reference");
  engine.enqueue("evidence",r.id,{evidenceRefs:refs},"",{baseRev:r.rev});detail(r.id);await syncNow();if(modalContext===r.id)detail(r.id);
 }catch(e){say(e.message);}},"primary"),btn("Cancel",()=>detail(r.id)));
 openModal("Edit evidence references",body);
}
function detail(id){
 const r=byId(records(),id);if(!r)return;
 const q=pending(r),cf=conflicts(r),status=effectiveStatus(r,records()),basis=Object.fromEntries(r.links.map(k=>[k,byId(records(),k)?.rev||0]));
 const body=make("div",{},make("div",{class:"row"},chip(r.kind==="task"&&!q?(hasPendingDependency(r)?"Pending verification":validApproval(r,records())&&!hubConfirmed?"Last confirmed done":boardStatus(r,records())):displayStatus(r),displayStatus(r)),r.kind==="requirement"?chip(r.priority):null,q?chip("Queued: "+q.action,"pending"):null),text(r.kind==="task"?[title(r.workspaceId),r.projectId?title(r.projectId):""].filter(Boolean).join(" · "):metadata(r)));
 if(r.kind==="task"&&r.status!=="archived"){const showBoard=scopedRecord(r),showFlow=showBoard||flowMap().map.has(r.id);body.append(make("div",{class:"row task-locations"},btn("Show on Board",()=>locateTask(r,"task"),"",!showBoard),btn("Show in Flow",()=>locateTask(r,"flow"),"",!showFlow),!showBoard?make("span",{class:"small"},"Other workspace · read-only context"):null));}
 const info=make("dl");for(const [k,v]of [["Due",r.due],["What done looks like",r.acceptance],["Blocker",r.blocker],["Resource",r.resourceName?(r.resourceName+(r.resourceReady===false?" · unavailable":" · available")):""]])if(v)info.append(make("dt",{},k),make("dd",{},v));body.append(info);
 const advanced=make("details",{class:"panel"},make("summary",{},"Details & history"),text("Revision "+r.rev),r.details?text(r.details):null,r.evidence?text("Evidence: "+r.evidence):null,r.revisionLabel?text("Release revision: "+r.revisionLabel):null,r.startDate?text(r.startDate+" → "+scheduleEnd(r)):null,r.recipientId?text("Receiving workspace: "+title(r.recipientId)):null);

 const checks=engine.state.queue.filter(o=>o.recordId===r.id&&o.action==="checklist");
 const projected=r.checklist.map((c,i)=>({...c,done:checks.filter(o=>o.fields.checklistIndex===i).at(-1)?.fields.checked??c.done}));
 if(r.kind==="task")body.append(ownershipPanel(r));
 if(r.checklist.length){
  const heading=make("h3",{},"Checklist · "+projected.filter(c=>c.done).length+"/"+r.checklist.length),note=make("p",{class:"small"},checks.length?"Saved locally · awaiting Hub":"");
  body.append(heading,note,...projected.map((c,i)=>make("label",{class:"task-check"},make("input",{type:"checkbox",checked:c.done,disabled:!!previewWorkspace||!!(q&&q.action!=="checklist")||!!cf.length||!canEdit(account,r)||["approved","submitted"].includes(r.status),onchange:e=>{try{
   const first=engine.state.queue.find(o=>o.recordId===r.id);engine.enqueue("checklist",r.id,{checklistIndex:i,checked:e.target.checked},"",{baseRev:first?.baseRev??r.rev});
   heading.textContent="Checklist · "+body.querySelectorAll(".task-check input:checked").length+"/"+r.checklist.length;note.textContent="Saved locally · awaiting Hub";
   for(const button of body.querySelectorAll(".actions button"))button.disabled=true;
   clearTimeout(checkTimer);checkTimer=setTimeout(async()=>{if(busy){checkTimer=setTimeout(async()=>{await syncNow();if(modalContext===r.id&&!busy)detail(r.id);},500);return;}await syncNow();if(modalContext===r.id&&!busy)detail(r.id);},200);
  }catch(err){say(err.message);e.target.checked=!e.target.checked;}}}),c.text)));
 }
 if(dueWarning(r).label)body.append(chip(dueWarning(r).label,dueWarning(r).kind));

 if(WORK.includes(r.kind)){body.append(dependencyPanel(r));if(scopedRecord(r)&&(ownershipInfo()?.readinessTools===1||r.evidenceRefs?.length))body.append(evidencePanel(r));}
 if(r.traceIds.length)advanced.append(make("h3",{},"Related evidence / traceability"),...r.traceIds.map(k=>btn(title(k),()=>detail(k))));
 const inverse=records().filter(x=>x.traceIds?.includes(r.id));if(inverse.length)advanced.append(make("h3",{},"Linked from"),...inverse.map(x=>btn(x.title,()=>detail(x.id))));
 if(WORK.includes(r.kind)){const reasons=readiness(r,records());if(reasons.length&&r.status==="in-progress")body.append(make("p",{class:"small"},reasons.join(" · ")));}
 const actions=make("div",{class:"actions"});
 async function act(action,reason=""){try{engine.enqueue(action,r.id,{},reason,{baseRev:r.rev,reviewBasis:basis});if(["start","complete"].includes(action)){detail(r.id);await syncNow();if(modalContext===r.id)detail(r.id);}else{closeModal();await syncNow();}}catch(e){say(e.message);}}
 if(!previewWorkspace&&!q&&!cf.length){
  if(canEdit(account,r))actions.append(btn("Edit",()=>editor(r,r.kind),"primary"));
  if(canEdit(account,r)&&r.kind==="task"&&!r.isIdea){
   if(["draft","returned","needs-review"].includes(status))actions.append(btn("Start task",()=>act("start"),"primary",startReasons(r,records()).length>0||hasPendingDependency(r)));
   if(status==="in-progress"&&!needsReview(r))actions.append(btn("Complete task",()=>act("complete"),"primary",readiness(r,records()).length>0||hasPendingDependency(r)));
   if(needsReview(r)&&["in-progress","needs-review"].includes(status))actions.append(btn("Submit for review",()=>act("submit"),"primary",readiness(r,records()).length>0||hasPendingDependency(r)));
  }else if(canEdit(account,r)&&r.kind!=="task"&&WORK.includes(r.kind)&&["draft","returned","needs-review"].includes(status))actions.append(btn("Submit for review",()=>act("submit")));
  if(canApprove(account)&&status==="submitted"&&WORK.includes(r.kind))actions.append(btn("Approve",()=>act("approve"),"primary",readiness(r,records()).length>0));
  if(canApprove(account)&&["submitted","approved","needs-review"].includes(status)&&WORK.includes(r.kind))actions.append(btn("Return for correction",()=>reasonPrompt("Return for correction",v=>act("return",v)),"danger"));
  if(canApprove(account)&&r.status!=="archived")actions.append(btn("Archive",()=>reasonPrompt("Archive record",v=>act("archive",v)),"danger"));
 }
 body.append(actions);
 if(q)body.append(text("Queued operation awaits Hub acknowledgment. No further action on this record until resolved."));
 if(cf.length&&!previewWorkspace)body.append(btn("Review unresolved conflict",()=>conflictDetail(cf[0])));
 const h=make("div",{},make("h3",{},"Revision history"),text("Load from Hub when connected."));advanced.append(h);body.append(advanced);
 openModal(r.title,body,r.id);
 async function loadHistory(){
  try{const history=await request("/api/history?id="+encodeURIComponent(r.id));if(modalContext!==r.id)return;h.replaceChildren(make("h3",{},"Revision history (latest 100)"));for(const x of history.events)h.append(make("div",{class:"history-row"},make("strong",{},"r"+x.record.rev+" · "+x.action+" · "+x.actor),text(x.stamp+" · "+x.record.status+(x.reason?" · "+x.reason:""))));}
  catch{if(modalContext===r.id)h.replaceChildren(make("h3",{},"Revision history"),text("Hub offline; current revision is cached. Reconnect to view full audit history."));}
 }
 h.append(btn("Load history",loadHistory));advanced.addEventListener("toggle",()=>{if(advanced.open)loadHistory();});
}
function reasonPrompt(name,callback){
 const input=make("textarea",{required:true,maxlength:500,placeholder:"Reason required"});
 openModal(name,make("div",{},field("Reason",input),btn(name,()=>{if(!input.value.trim()){say("Enter a reason");return;}callback(input.value.trim());},"danger")));
}
function editor(existing,kind){
 if(previewWorkspace){say("Read-only student preview. Return to Admin or sign in to a group account.");return;}
 if(!existing&&kind==="task"&&ownershipInfo()?.accountFlow!==1||account.role==="mentor"&&["season","workspace","project"].includes(kind)&&ownershipInfo()?.accountFlow!==1){say("Upgrade Hub to Beta 11.1 and sync first.");return;}
 const r=existing||{kind,seasonId:filters.season||active("season")[0]?.id||"",workspaceId:filters.workspace||(account.role==="lead"&&accountWorkspaceIds(account).length===1?accountWorkspaceIds(account)[0]:""),projectId:filters.project,priority:"Should",phase:"before",checklist:[],links:[],traceIds:[]};
 const form=make("form",{class:"form-grid"}),fields={},advanced=make("details",{class:"full panel"},make("summary",{},"Advanced options")),advForm=make("div",{class:"form-grid"});
 advanced.append(advForm);
 const advancedKeys=new Set(["durationDays","milestone","resourceName","resourceReady","isIdea","revisionLabel","details","blocker","evidence","phase"]);
 const add=(key,name,control,full=false)=>{fields[key]=control;control.setAttribute("aria-label",name);(kind==="task"&&advancedKeys.has(key)?advForm:form).append(make("div",{class:full?"full":""},field(name,control)));};
 const inp=(v,max=160)=>make("input",{value:v||"",maxlength:max});
 const area=(v,max=4096)=>make("textarea",{maxlength:max},v||"");
 add("title","Task name",inp(r.title),true);
 let season=choose([["","Choose season"],...active("season").map(x=>[x.id,x.title])],r.seasonId||"");let ws=choose([],r.workspaceId||""),project=choose([],r.projectId||""),recipient=choose([],r.recipientId||"");
 if(kind!=="season"&&(kind!=="task"||active("season").length!==1))add("seasonId","Season",season);
 if(!["season","workspace"].includes(kind))add("workspaceId","Workspace",ws);
 if(WORK.includes(kind))add("projectId","Project (optional)",project);
 if(kind==="handoff")add("recipientId","Receiving workspace",recipient);
 if(WORK.includes(kind)){
  add("due","Due date",make("input",{type:"date",value:r.due||""}));
  if(kind==="requirement")add("priority","Capability priority (Must / Should / Could)",choose(PRIORITIES.map(x=>[x,x]),r.priority||"Should"));
  if(["task","gate","handoff"].includes(kind)){
   add("startDate","Planned start",make("input",{type:"date",value:r.startDate||""}));
   add("durationDays","Duration (days)",make("input",{type:"number",min:1,max:365,value:r.durationDays||1}));
   add("milestone","Milestone",make("input",{type:"checkbox",checked:!!r.milestone}));
   add("resourceName","Shared resource (optional)",inp(r.resourceName));
   add("resourceReady","Resource available / assigned",make("input",{type:"checkbox",checked:r.resourceReady!==false}));
  }
  if(kind==="task"){
   if(!existing)add("ownershipChoice","Initial owner",choose([["workspace","Workspace Team (default)"],["unassigned","Unassigned"]],"workspace"));
   add("isIdea","Optional idea (not committed)",make("input",{type:"checkbox",checked:!!r.isIdea}));
   add("requiresReview","Coach signoff required",make("input",{type:"checkbox",checked:!!r.requiresReview,disabled:!!r.requiresReview&&!canApprove(account)}));
  }
  add("revisionLabel","Drawing / release revision",inp(r.revisionLabel,80));
  if(kind==="meeting")add("phase","Meeting phase",choose([["before","Before meeting"],["during","During meeting"],["after","After meeting"]],r.phase||"before"));
 }
 add("details",kind==="decision"?"Options, trade-offs and rationale":"Details",area(r.details),true);
 if(WORK.includes(kind)){
  add("acceptance","What done looks like",area(r.acceptance),true);
  add("blocker","Blocker (leave blank when clear)",inp(r.blocker,500),true);
  add("evidence","Evidence / test result (text or locally assigned document reference)",area(r.evidence),true);
  add("checklist","Checklist · one step per line",area((r.checklist||[]).map(c=>c.text).join("\n"),6000),true);
 }
 const prerequisites=make("div",{class:"link-picker"}),trace=make("div",{class:"link-picker"});
 if(WORK.includes(kind)){
 const dep=make("details",{class:"full panel"},make("summary",{},"Depends on other work"),prerequisites);if(r.links?.length)dep.open=true;form.append(dep);
 (kind==="task"?advForm:form).append(make("div",{class:"full"},make("h3",{},"Related records (not gating)"),trace));
 }if(kind==="task")form.append(advanced);
 const fillSelect=(s,list,current,placeholder)=>{s.replaceChildren(make("option",{value:"",selected:!current},placeholder),...list.map(x=>make("option",{value:x.id,selected:x.id===current},x.title)));};
 function updateRefs(first=false){
  const sid=season.value||r.seasonId,selectedW=first?r.workspaceId:ws.value,selectedP=first?r.projectId:project.value,selectedR=first?r.recipientId:recipient.value;
  const workspaces=active("workspace").filter(x=>x.seasonId===sid&&(account.role!=="lead"||accountWorkspaceIds(account).includes(x.id)));
  fillSelect(ws,workspaces,selectedW,"Choose workspace");
  if(account.role==="lead"&&accountWorkspaceIds(account).length===1){ws.value=accountWorkspaceIds(account)[0];ws.disabled=true;}
  fillSelect(project,active("project").filter(x=>x.seasonId===sid),selectedP,"No project");
  fillSelect(recipient,active("workspace").filter(x=>x.seasonId===sid),selectedR,"Choose recipient");
  const work=records().filter(x=>WORK.includes(x.kind)&&x.seasonId===sid&&x.id!==r.id&&x.status!=="archived");
  for(const [target,selected]of [[prerequisites,r.links||[]],[trace,r.traceIds||[]]]){
   const keep=first?selected:Array.from(target.querySelectorAll("input:checked")).map(x=>x.value);
   target.replaceChildren(...work.map(x=>make("label",{},make("input",{type:"checkbox",value:x.id,checked:keep.includes(x.id)}),x.title)));
   if(!work.length)target.append(text("No other work in this season."));
  }
 }
 season.addEventListener("change",()=>updateRefs());updateRefs(true);
 form.append(make("div",{class:"full"},make("button",{type:"submit",class:"primary"},existing?"Save changes":"Add task"),btn("Cancel",closeModal)));
 form.addEventListener("submit",e=>{
  e.preventDefault();try{
   const data={kind};
   for(const [k,c]of Object.entries(fields))if(!c.disabled)data[k]=c.type==="checkbox"?c.checked:c.type==="number"?Number(c.value):c.value;
   data.seasonId=kind==="season"?"":season.value;
   data.workspaceId=["season","workspace"].includes(kind)?"":ws.value;
   data.projectId=WORK.includes(kind)?project.value:"";data.recipientId=kind==="handoff"?recipient.value:"";
   data.links=Array.from(prerequisites.querySelectorAll("input:checked")).map(x=>x.value);
   data.traceIds=Array.from(trace.querySelectorAll("input:checked")).map(x=>x.value);
   if(kind==="task"&&data.startDate&&data.due&&(!existing||data.startDate!==existing.startDate||data.due!==existing.due)){const days=Math.round((Date.parse(data.due)-Date.parse(data.startDate))/86400000)+1;if(days<1||days>365)throw Error("Choose a due date on or after start (maximum 365 days)");data.durationDays=days;}
   data.checklist=fields.checklist?.value.split("\n").map(s=>s.trim()).filter(Boolean).map(s=>({done:(r.checklist||[]).some(c=>c.text===s&&c.done),text:s}))||[];
   if(!data.title?.trim())throw Error("Enter a title");
   engine.enqueue(existing?"edit":"create",existing?.id||randomId(),data,"",{baseRev:existing?.rev||0});closeModal();syncNow();
  }catch(e){say(e.message);}
 });
 openModal((existing?"Edit ":"New ")+kindLabel[kind],form);
}
async function loadViews(){customViews=(await request("/api/views")).views;return customViews;}
function customViewEditor(existing,onSaved){
 const name=make("input",{value:existing?.name||"",maxlength:80,"aria-label":"View name"}),list=make("div",{class:"link-picker"});
 const picked=new Set(existing?.workspaceIds||[]);
 for(const w of active("workspace"))list.append(make("label",{},make("input",{type:"checkbox",value:w.id,checked:picked.has(w.id)}),w.title));
 const body=make("div",{},field("View name",name),text("Choose the workspaces this student view can manage."),list,
 btn("Save view",async()=>{try{await request("/api/views","POST",{id:existing?.id,name:name.value.trim(),workspaceIds:[...list.querySelectorAll("input:checked")].map(x=>x.value)});await loadViews();closeModal();onSaved();render();}catch(e){say(e.message);}},"primary"),btn("Cancel",closeModal));
 openModal(existing?"Edit custom view":"New custom view",body);
}
function accountEditor(existing,onSaved){
 if(ownershipInfo()?.accountFlow!==1){say("Upgrade the Hub to Beta 11.1 and sync before account setup.");return;}
 const user=make("input",{value:existing?.username||"",placeholder:"mechanical-student",autocomplete:"off",disabled:!!existing,"aria-label":"Fictional alias"});
 const password=make("input",{type:"password",placeholder:"12 or more unique characters",autocomplete:"new-password","aria-label":"Password"});
 const type=choose([["admin","Admin"],["coach","Coach"],["student","Student"]],existing?existing.role==="admin"?"admin":existing.role==="mentor"?"coach":"student":"student",{"aria-label":"Account type"});
 const assignment=choose([["","Choose workspaces directly"],...customViews.map(v=>["view:"+v.id,v.name])],existing?.viewId?"view:"+existing.viewId:"",{"aria-label":"View preset"});
 const workspaces=make("div",{class:"link-picker account-workspaces"}),initial=new Set(existing?accountWorkspaceIds(existing):[]);
 for(const w of active("workspace"))workspaces.append(make("label",{},make("input",{type:"checkbox",value:w.id,checked:initial.has(w.id)}),w.title));
 function chosen(){return [...workspaces.querySelectorAll("input:checked")].map(x=>x.value);}
 function selectPreset(){const v=viewOf(assignment.value);if(v)for(const c of workspaces.querySelectorAll("input"))c.checked=v.workspaceIds.includes(c.value);}
 assignment.addEventListener("change",selectPreset);
 workspaces.addEventListener("change",()=>{const v=viewOf(assignment.value),ids=chosen();if(v&&(ids.length!==v.workspaceIds.length||ids.some(w=>!v.workspaceIds.includes(w))))assignment.value="";});
 const viewField=make("div",{class:"full"},field("Optional view preset",assignment),make("h3",{},"Assigned workspaces"),make("p",{class:"small"},"Choose one or more active workspaces. Group accounts are shared by a workspace; audit identifies the group alias, not individual students."),workspaces);
 const roleHelp=text("");function show(){viewField.hidden=type.value!=="student";roleHelp.textContent=type.value==="admin"?"Admin: accounts, permissions, backups, system settings and all planning.":type.value==="coach"?"Coach: manage season, workspaces, projects and all work; review and approve. No account or system administration.":"Student: manage tasks only in checked workspaces. No system settings or formal approval.";}
 type.addEventListener("change",show);show();
 const templates=[{key:"coach",name:"Coach",alias:"shop-coach",type:"coach",ids:[]},{key:"admin",name:"Admin",alias:"admin",type:"admin",ids:[]},...active("workspace").map(w=>({key:w.id,name:w.title+" Student",alias:w.title.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,31)+"-student",type:"student",ids:[w.id]}))];
 for(const [key,name,canonical]of [["technical","Technical Lead",["ws-strategy","ws-cad","ws-mechanical","ws-electrical","ws-programming"]],["business","Business Lead",["ws-business","ws-fundraising","ws-marketing"]]]){const ids=canonical.filter(id=>active("workspace").some(w=>w.id===id));if(ids.length)templates.push({key:"group:"+key,name,alias:key+"-lead",type:"student",ids});}
 const template=choose([["","Custom account"],...templates.map(t=>[t.key,t.name+(previewAccounts.some(a=>a.username===t.alias)?" · alias already exists":"")])],"",{"aria-label":"Standard account template"});
 template.addEventListener("change",()=>{const t=templates.find(x=>x.key===template.value);if(!t)return;user.value=t.alias;type.value=t.type;assignment.value="";for(const c of workspaces.querySelectorAll("input"))c.checked=t.ids.includes(c.value);password.value="";password.type="password";show();});
 const generate=btn("Generate unique password",()=>{const bytes=crypto.getRandomValues(new Uint8Array(18));password.value=Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");password.type="text";password.focus();password.select();});
 const body=make("div",{class:"form-grid"},existing?null:make("div",{class:"full"},field("Standard account template",template),text("Template preselects the alias, role and workspace checkboxes. Change the alias if it is already taken. No account is created until you save.")),field("Fictional alias",user),existing?null:make("div",{},field("Password",password),generate,make("p",{class:"small"},"Use a different password per account. Record it securely before saving.")),field("Account type",type),viewField,make("div",{class:"full small"},roleHelp),
 make("div",{class:"full"},btn(existing?"Save account":"Create local account",async()=>{try{const role=type.value,preset=viewOf(assignment.value),ids=chosen();if(role==="student"&&!ids.length)throw Error("Choose at least one workspace");await request(existing?"/api/accounts/edit":"/api/accounts","POST",{username:user.value.trim().toLowerCase(),password:password.value,role,viewId:role==="student"&&preset?preset.id:"",workspaceIds:role==="student"?ids:[]});password.value="";closeModal();say("Account saved on Hub. Sign into its assigned group tablet.");await onSaved();render();}catch(e){say(e.message);}},"primary"),btn("Cancel",closeModal)));
 openModal(existing?"Edit account":"New account",body);
}

function passwordReset(a,onSaved){
 const password=make("input",{type:"password",autocomplete:"new-password","aria-label":"Replacement password",minlength:12});
 const generate=btn("Generate unique password",()=>{password.value=Array.from(crypto.getRandomValues(new Uint8Array(18)),b=>b.toString(16).padStart(2,"0")).join("");password.type="text";password.select();});
 const body=make("div",{},text("Reset "+a.username+" to a unique password. All of this account’s sessions will be revoked. Saved work remains; sign in again to review queued edits."),field("Replacement password",password),generate,btn("Reset password",async()=>{try{if(password.value.length<12)throw Error("Use at least 12 characters");await request("/api/accounts/password","POST",{username:a.username,password:password.value});password.value="";closeModal();say("Password reset. Existing sessions revoked.");await onSaved();}catch(e){say(e.message);}},"danger"),btn("Cancel",closeModal));
 openModal("Reset local password",body);
}
function attachmentStoragePanel(){
 const MiB=1024*1024,usage=make("p",{role:"status","aria-live":"polite"},"Checking persistent Hub storage…");
 const policy=make("p",{class:"small"}),error=make("p",{class:"small",role:"alert"});
 const file=make("input",{type:"number",min:1,max:100,step:1,value:10,required:true,disabled:true}),total=make("input",{type:"number",min:1,max:16384,step:1,value:1024,required:true,disabled:true});
 const form=make("form"),save=make("button",{type:"submit",class:"primary",disabled:true},"Save attachment limits");
 let loading=false,lastAvailable=false;
 const refresh=btn("Refresh attachment storage",()=>load());
 const format=n=>n===null?"Unavailable":(n/MiB).toLocaleString(undefined,{maximumFractionDigits:2})+" MiB";
 function show(data){
  lastAvailable=data.available;
  file.value=data.maxFileMiB;total.value=data.totalMiB;
  usage.textContent=data.available?format(data.usedBytes)+" used of "+format(data.totalBytes)+" · "+format(data.remainingBytes)+" available for attachments ("+data.fileCount+" stored files; "+format(data.reservedBytes)+" reserved)":"Storage unavailable. Ask the host operator to check the persistent appdata directory and permissions.";
  policy.textContent=data.available?"Appdata free space: "+format(data.diskFreeBytes)+" · "+format(data.diskReserveBytes)+" free-space reserve. Lowering a quota never deletes existing files.":"No file admission while storage is unavailable.";
  file.disabled=total.disabled=save.disabled=!data.available;
 }
 async function load(next){
  if(loading)return;loading=true;refresh.disabled=true;save.disabled=true;file.disabled=total.disabled=true;error.textContent="";
  try{show(await request("/api/attachment-storage",next?"POST":"GET",next));if(next)error.textContent="Attachment storage limits saved.";}
  catch(e){error.textContent=e.status===404?"Upgrade the Hub to Beta 13 to configure attachment limits.":e.message;file.disabled=total.disabled=save.disabled=!(next&&lastAvailable&&(e.status===400||e.status===409));}
  finally{loading=false;refresh.disabled=false;}
 }
 form.addEventListener("submit",e=>{e.preventDefault();load({maxFileMiB:Number(file.value),totalMiB:Number(total.value)});});
 form.append(field("Maximum file size (MiB)",file),field("Total attachment quota (MiB)",total),save,refresh);
 const panel=box("Attachment storage",text("Evidence is reference-only in this beta. File upload/download remains disabled. Limits are stored on the Hub before enabling file uploads; no files are automatically downloaded or synchronized to tablets."),usage,policy,form,error);
 load();return panel;
}
function adminPage(){
 const wrap=make("div",{},make("h2",{},account.role==="mentor"?"Coach planning":"Settings"));
 const legacy=make("details",{class:"panel"},make("summary",{},"Advanced / older records"),text("Previously created requirements, decisions, handoffs, gates, evidence and meetings remain available here. Linked prerequisites are also accessible from task detail."));
 for(const kind of WORK.filter(k=>k!=="task")){const list=visible(kind).filter(matchesSearch);if(list.length)legacy.append(box(kindLabel[kind],...list.map(recordCard)));}
 const planning=()=>box("Configure season, subteams and projects",...["season","workspace","project"].map(kind=>make("section",{},make("div",{class:"row"},make("h3",{},kindLabel[kind]),btn("+ Add "+kindLabel[kind],()=>editor(null,kind),"primary",!engine.state.epoch||!!previewWorkspace)),...active(kind).map(recordCard))));
 if(account.role!=="admin"){if(ownershipInfo()?.accountFlow===1)wrap.append(planning());else wrap.append(text("Upgrade Hub to Beta 11.1 for Coach planning access."));wrap.append(legacy);return wrap;}
 const reset=make("section",{class:"panel"},make("h3",{},"Replace demo with Beta 3 sample"),text("Only for fictional test data. This permanently replaces all existing tasks and task history. Existing accounts and assigned workspaces are retained when possible. Back up first and resolve queued edits on every device."));
 let backup=null;const phrase=make("input",{placeholder:"Type RESET SAMPLE DATA","aria-label":"Reset confirmation",disabled:true});const saved=make("input",{type:"checkbox",disabled:true});const go=btn("Reset to Beta 3 sample data",async()=>{try{if(!backup||!saved.checked||phrase.value!=="RESET SAMPLE DATA")throw Error("Save backup, check confirmation and type RESET SAMPLE DATA");if(engine.state.queue.length||engine.state.conflicts.length)throw Error("Resolve this device queue and conflicts first");await request("/api/reset-sample","POST",{confirm:phrase.value,epoch:backup.epoch,cursor:backup.cursor});view="task";filters={season:"",workspace:"",project:""};say("Beta 3 sample data loaded");await syncNow();}catch(e){say(e.message);}},"danger",true);
 function enable(){go.disabled=!backup||!saved.checked||phrase.value!=="RESET SAMPLE DATA";}
 saved.addEventListener("change",enable);phrase.addEventListener("input",enable);
 reset.append(btn("Export current data before reset",async()=>{try{if(engine.state.queue.length||engine.state.conflicts.length)throw Error("Resolve this device queue and conflicts first");backup=await request("/api/export");download("JiggaPlan-before-Beta3-reset.json",backup);saved.disabled=false;phrase.disabled=false;enable();}catch(e){say(e.message);}},"primary"),field("I saved the backup and want to replace the fictional demo",saved),field("Confirmation",phrase),go);
 wrap.append(reset);

 wrap.append(planning());
 const viewsList=make("div"),accounts=make("div");
 function showViews(){
  viewsList.replaceChildren(...customViews.map(v=>make("div",{class:"row panel"},make("div",{},make("strong",{},v.name),make("p",{class:"small"},v.workspaceIds.map(title).join(" · "))),btn("Edit view",()=>customViewEditor(v,()=>{showViews();accountsLoad();})),btn("Delete view",async()=>{if(!confirm("Delete this unused view?"))return;try{await request("/api/views/delete","POST",{id:v.id});await loadViews();showViews();accountsLoad();}catch(e){say(e.message);}},"danger"))));
  if(!customViews.length)viewsList.append(text("No custom views yet."));
 }
 async function accountsLoad(){
  try{const data=await request("/api/accounts");previewAccounts=data.accounts;accounts.replaceChildren(...data.accounts.map(a=>make("div",{class:"row panel"},make("div",{},make("strong",{},a.username),make("p",{class:"small"},roleName(a)+(a.role==="lead"?" · "+(a.viewName?a.viewName+" · "+a.workspaceIds.map(title).join(", "):a.workspaceIds.map(title).join(", ")):"")+(a.active?"":" · Disabled"))),btn("Edit account",()=>accountEditor(a,accountsLoad)),a.active&&a.role!=="admin"&&ownershipInfo()?.readinessTools===1?btn("Reset password",()=>passwordReset(a,accountsLoad)):null,a.active&&a.username!==account.username?btn("Disable",()=>{if(confirm("Disable this local account?"))request("/api/accounts/disable","POST",{username:a.username}).then(accountsLoad).catch(e=>say(e.message));},"danger"):null)));}
  catch(e){accounts.replaceChildren(text(e.message));}
 }
 const viewSection=box("Custom views",text("Group selected workspaces into one reusable student view. Changes apply to every account assigned to that view."),viewsList,btn("+ New view",()=>customViewEditor(null,()=>{showViews();accountsLoad();}),"primary"));
 const accountSection=box("Local accounts",text("Choose Admin, Coach or Student. Provision standard workgroup accounts with unique passwords, then sign into each group tablet. Shared accounts produce group-level audit; coaches and admins use separate accounts. Existing accounts are not overwritten."),accounts,btn("+ New account",()=>accountEditor(null,accountsLoad),"primary"));
 wrap.insertBefore(viewSection,wrap.children[1]||null);wrap.insertBefore(accountSection,wrap.children[2]||null);
 loadViews().then(showViews).catch(e=>say(e.message));accountsLoad();
 const audit=make("details",{class:"panel"},make("summary",{},"User Audit"),text("Read-only task activity and permission changes. No passwords, tokens, attendance or personal tracking."));
 const auditFilter=choose([["","All users"]],"",{"aria-label":"Audit user"}),auditRows=make("div"),auditAccount=make("p",{class:"small"}),more=btn("Load more",()=>auditLoad(true));
 let nextOffset=null,loaded=false;
 async function auditLoad(append=false){
  try{
   const user=auditFilter.value,offset=append?nextOffset||0:0;
   const data=await request("/api/audit?user="+encodeURIComponent(user)+"&offset="+offset);
   auditFilter.replaceChildren(make("option",{value:"",selected:!user},"All users"),...data.accounts.map(a=>make("option",{value:a.username,selected:a.username===user},a.username)));
   const selected=data.accounts.find(a=>a.username===user);auditAccount.textContent=selected?roleName(selected)+(selected.role==="lead"?" · "+(selected.viewName?selected.viewName+" · ":"")+selected.workspaceIds.map(title).join(", "):""):"Select a user to inspect current account scope.";
   const rows=data.items.map(e=>make("div",{class:"audit-row"},make("strong",{},e.action+" · "+e.actor),make("p",{class:"small"},e.stamp+" · "+(e.source==="config"?"Permission / configuration":"Task activity")),make("p",{},e.summary+(e.source==="config"?" · "+e.target:""))));
   if(append)auditRows.append(...rows);else auditRows.replaceChildren(...rows);
   if(!data.items.length&&!append)auditRows.append(text("No activity yet."));
   nextOffset=data.nextOffset;more.hidden=nextOffset===null;loaded=true;
  }catch(e){say(e.message);}
 }
 more.hidden=true;auditFilter.addEventListener("change",()=>auditLoad());audit.addEventListener("toggle",()=>{if(audit.open&&!loaded)auditLoad();});
 audit.append(field("Filter by user",auditFilter),auditAccount,btn("Refresh audit",()=>auditLoad()),auditRows,more);
 wrap.insertBefore(audit,wrap.children[3]||null);

 wrap.append(attachmentStoragePanel());
 const upload=make("input",{type:"file",accept:".json,application/json"}),confirmation=make("input",{placeholder:"Type REPLACE TEST DATA"});
 wrap.append(box("Backup and restore",text("Hub backup excludes account passwords and session tokens. Restore replaces the test dataset and forces prior approvals back to review. Other devices' old queued operations become conflicts."),
  btn("Export Hub JSON",async()=>{try{download("JiggaPlan-Hub-backup.json",await request("/api/export"));}catch(e){say(e.message);}},"primary"),
  field("Restore exported JSON",upload),field("Explicit restore confirmation",confirmation),btn("Restore test dataset",async()=>{
   try{if(engine.state.queue.length)throw Error("Sync or resolve this device's queue first");if(!upload.files[0])throw Error("Choose a backup file");if(confirmation.value!=="REPLACE TEST DATA")throw Error("Type REPLACE TEST DATA");const result=await request("/api/restore","POST",{backup:JSON.parse(await upload.files[0].text()),confirm:confirmation.value});confirmation.value="";say("Hub restored; prior approvals require fresh review");await syncNow();}catch(e){say(e.message);}
  },"danger"),btn("Export local queued edits (review copy)",()=>download("JiggaPlan-local-review.json",{format:"jiggaplan-local-review-v1",records:engine.state.records,queue:engine.state.queue,conflicts:engine.state.conflicts}))));
 wrap.append(legacy);return wrap;
}
try{let p=JSON.parse(localStorage.getItem(pointer)),stored=p&&JSON.parse(localStorage.getItem(p.key));if(stored?.token&&stored.account){connect(p.hub,p.username);syncNow();}else showLogin();}catch(e){showLogin({},"Local cache could not be opened: "+e.message);}
window.addEventListener("online",()=>{if(engine)syncNow();});
window.addEventListener("offline",()=>{if(engine&&!authInvalid){syncCondition="offline";hubConfirmed=false;statusMessage="Offline / Hub unavailable · edits retained";render();}});
window.addEventListener("offline",()=>{hubConfirmed=false;statusMessage="Offline cache · approval is last confirmed only";render();if(modalContext==="alerts"&&!authInvalid)showAlerts();});
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&engine)syncNow();});
setInterval(()=>{if(!document.hidden&&engine?.state.token&&view!=="admin")syncNow();},15000);
if(!native&&"serviceWorker" in navigator&&window.isSecureContext)navigator.serviceWorker.register("/sw.js").catch(e=>say("Offline shell cache unavailable: "+e.message));
