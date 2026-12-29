/* SPDX-License-Identifier: GPL-3.0-only */
// Deterministic real browser/Hub integration: inspect every MutationObserver
// batch and animation frame, not just the final DOM.
import assert from "node:assert/strict";
import {chromium} from "playwright";
import {pathToFileURL} from "node:url";
const baseline=process.env.BETA5_REPRO==="1";
const source=baseline?process.env.BETA5_SOURCE:null;
const {Store}=await import(source?pathToFileURL(source+"/server/store.js").href:"../server/store.js");
const {makeServer}=await import(source?pathToFileURL(source+"/server/index.js").href:"../server/index.js");
const password="fictional-sync-test-pass";
const store=new Store(":memory:",{adminPassword:password,demo:true});
const admin=store.authenticate("coach",password).account;
store.createAccount(admin,{username:"single-sync",password,role:"lead",workspaceId:"ws-cad"});
store.createAccount(admin,{username:"tech-sync",password,role:"lead",viewId:"technical-student-lead"});
store.createAccount(admin,{username:"direct-sync",password,role:"lead",workspaceIds:["ws-cad","ws-programming"]});
const server=makeServer(store);await new Promise((a,b)=>{server.on("error",b);server.listen(0,"127.0.0.1",a);});
const origin="http://127.0.0.1:"+server.address().port,browser=await chromium.launch({headless:true});
const errors=[],delay=ms=>new Promise(r=>setTimeout(r,ms));
async function login(viewport,user){
 const ctx=await browser.newContext({viewport,hasTouch:viewport.width<=1280,isMobile:viewport.width<500});const p=await ctx.newPage();p.on("pageerror",e=>errors.push(e.message));
 await p.goto(origin);await p.getByLabel("Local account").fill(user);await p.getByLabel("Password",{exact:true}).fill(password);await p.getByRole("button",{name:"Sign in",exact:true}).click();await confirmed(p);return{ctx,p};
}
async function confirmed(p){await p.locator("#status").getByText(/Hub confirmed/).waitFor();await p.getByRole("button",{name:"Sync now",exact:true}).waitFor();}
async function names(p){return p.locator(".board .record strong").allTextContents();}
async function observe(p,allowed){
 await p.evaluate(list=>{
  const content=document.getElementById("content"), initialBoard=content.querySelector(".board"),initialCard=initialBoard?.querySelector(".record");let frames=0,mutations=0,outside=[],empty=0,changed=0,stopped=false;
  function check(){const cards=[...content.querySelectorAll(".board .record strong")].map(n=>n.textContent);const bad=cards.filter(n=>!list.includes(n));if(bad.length)outside.push(bad.join(", "));if(!cards.length)empty++;if(content.querySelector(".board")!==initialBoard)changed++;}
  const mo=new MutationObserver(()=>{mutations++;check();});mo.observe(content,{childList:true,subtree:true});
  function frame(){if(stopped)return;frames++;check();requestAnimationFrame(frame);}requestAnimationFrame(frame);
  window.finishSyncObservation=()=>{stopped=true;mo.disconnect();return{frames,mutations,outside,empty,changed,sameBoard:content.querySelector(".board")===initialBoard,sameCard:content.querySelector(".board .record")===initialCard};};
 },allowed);
}
async function finish(p){return p.evaluate(()=>window.finishSyncObservation());}
async function sync(p){await p.getByRole("button",{name:"Sync now",exact:true}).click();await confirmed(p);}
async function delayed(p,pattern,ms){await p.route(pattern,async route=>{await delay(ms);await route.continue();});}
function check(result,{same=false,allowEmpty=false}={}){
 assert.ok(result.frames>3,"observer did not cover intermediate frames");
 assert.deepEqual(result.outside,[],"out-of-filter tasks appeared during sync");
 if(!allowEmpty)assert.equal(result.empty,0,"board briefly became empty");
 if(same){assert.equal(result.changed,0,"routine no-op sync replaced board");assert.equal(result.sameCard,true);assert.equal(result.mutations,0);}
}
try{
 const {p,ctx}=await login({width:1280,height:800},"tech-sync");
 await p.getByLabel("Project",{exact:true}).selectOption("demo-event");
 const allowed=await names(p);assert.ok(allowed.length>=2);assert.ok(!allowed.includes("Finish bracket drawing"));
 // Simulate two legitimate delta pages: edits move all current scoped project
 // records out, then a later page restores them. The final state is the same
 // display set; Beta5 cleared the project filter during the intermediate page.
 const affected=store.records().filter(r=>r.kind==="task"&&allowed.includes(r.title)),cursor=store.cursor(),epoch=store.epoch();
 let pageNumber=0;
 await p.route("**/api/pull?**",async route=>{
  pageNumber++;await delay(150);
  const records=pageNumber===1?affected.map(r=>({...r,projectId:"demo-build",rev:r.rev+1})):pageNumber===2?affected.map(r=>({...r,rev:r.rev+2})):[];
  await route.fulfill({json:{epoch,full:false,records,cursor:cursor+Math.min(pageNumber,2)*affected.length,more:pageNumber===1}});
 });
 await delayed(p,"**/api/me",110);if(process.env.SCREENSHOT_DIR&&!baseline)await p.screenshot({path:process.env.SCREENSHOT_DIR+"/scope-before-sync.png"});
 await observe(p,allowed);await p.getByRole("button",{name:"Sync now",exact:true}).click();
 if(process.env.SCREENSHOT_DIR&&!baseline){await p.locator("#status").getByText(/Syncing/).waitFor();await p.screenshot({path:process.env.SCREENSHOT_DIR+"/scope-during-sync.png"});}
 await confirmed(p);const partial=await finish(p);if(process.env.SCREENSHOT_DIR&&!baseline)await p.screenshot({path:process.env.SCREENSHOT_DIR+"/scope-after-sync.png"});
 if(baseline){assert.ok(partial.outside.length>0,"Beta5 flash was not reproduced");console.log("REPRO Beta5: "+partial.outside.length+" frame/DOM observations showed out-of-project records; first="+partial.outside[0]);}else{
 check(partial);assert.deepEqual((await names(p)).sort(),allowed.sort());assert.equal(await p.getByLabel("Project",{exact:true}).inputValue(),"demo-event");
 await ctx.close();
 // No-op sync leaves actual DOM nodes, card focus and filter intact.
 const single=await login({width:1280,height:800},"single-sync");await delayed(single.p,"**/api/pull?**",150);await delayed(single.p,"**/api/me",100);
 const card=single.p.locator(".board .record").first();await card.focus();const allowedSingle=await names(single.p);await observe(single.p,allowedSingle);await sync(single.p);const noOp=await finish(single.p);check(noOp,{same:true});
 assert.equal(await single.p.getByLabel("Workspace",{exact:true}).inputValue(),"ws-cad");
 await single.ctx.close();
 // Admin named/group, direct account, and singleton workspace previews across
 // desktop/phone: metadata requests can be delayed without widening the view.
 const phone=await login({width:390,height:844},"coach");
 await delayed(phone.p,"**/api/pull?**",120);await delayed(phone.p,"**/api/me",100);await delayed(phone.p,"**/api/views",180);await delayed(phone.p,"**/api/accounts",210);
 for(const scope of ["view:technical-student-lead","account:direct-sync","ws-cad"]){
  await phone.p.getByLabel("Preview Student View").selectOption(scope);const permitted=await names(phone.p);assert.ok(permitted.length>0&&!permitted.includes("Draft practice budget"));await observe(phone.p,permitted);await sync(phone.p);check(await finish(phone.p),{same:true});await phone.p.getByRole("button",{name:"Return to Admin"}).click();
 }
 await phone.ctx.close();
 // Real revocation during pull (after first /me). Final /me must apply current
 // scope before the final display commit. Keep explicitly selected revoked
 // workspace filter rather than fall back to all assigned workspaces.
 const rev=await login({width:1440,height:900},"tech-sync");await rev.p.getByLabel("Workspace",{exact:true}).selectOption("ws-mechanical");
 const mechanical=await names(rev.p);assert.ok(mechanical.length>0);let revoked=false;
 await rev.p.route("**/api/pull?**",async route=>{if(!revoked){revoked=true;const old=store.getView("technical-student-lead");store.saveView(admin,{id:old.id,name:old.name,workspaceIds:old.workspaceIds.filter(w=>w!=="ws-mechanical")});}await delay(150);await route.continue();});
 await delayed(rev.p,"**/api/me",100);await observe(rev.p,mechanical);await sync(rev.p);check(await finish(rev.p),{allowEmpty:true});assert.equal(await rev.p.getByLabel("Workspace",{exact:true}).inputValue(),"ws-mechanical");assert.deepEqual(await names(rev.p),[]);
 await rev.ctx.close();
 // A failed network pull changes freshness honestly, not the selected scope.
 const failure=await login({width:1280,height:800},"single-sync");const permitted=await names(failure.p);
 await failure.p.route("**/api/pull?**",async route=>{await delay(180);await route.abort("failed");});await observe(failure.p,permitted);
 await failure.p.getByRole("button",{name:"Sync now",exact:true}).click();await failure.p.locator("#status").getByText(/Offline \/ Hub unavailable/).waitFor();check(await finish(failure.p));assert.equal(await failure.p.getByLabel("Workspace",{exact:true}).inputValue(),"ws-cad");
 await failure.p.unroute("**/api/pull?**");await observe(failure.p,permitted);await sync(failure.p);check(await finish(failure.p));// Real offline queued mutation; keep filter and all existing cards while ACK is in flight.
 const oldTitle="Sketch practice bracket",newTitle="Sketch practice bracket updated";
 await failure.p.locator(".board .record").filter({hasText:oldTitle}).click();await failure.p.locator("#modal").getByRole("button",{name:"Edit",exact:true}).click();await failure.p.getByLabel("Task name",{exact:true}).fill(newTitle);
 await failure.ctx.setOffline(true);await failure.p.getByRole("button",{name:"Save changes",exact:true}).click();await failure.p.locator("#status").getByText(/1 queued/).waitFor();
 await delayed(failure.p,"**/api/op",200);await observe(failure.p,[...permitted,newTitle]);await failure.ctx.setOffline(false);await confirmed(failure.p);check(await finish(failure.p));assert.ok((await names(failure.p)).includes(newTitle));assert.equal(store.get("b3-sketch").title,newTitle);await failure.ctx.close();
 // Revocation known on initial /me is applied before a deliberately slow pull.
 const early=await login({width:1440,height:900},"single-sync");const priorNames=await names(early.p);
 store.editAccount(admin,{username:"single-sync",role:"lead",workspaceId:"ws-programming"});
 let entered=false,release,markEntered;const gate=new Promise(r=>release=r),enteredGate=new Promise(r=>markEntered=r);
 await early.p.route("**/api/pull?**",async route=>{if(!entered){entered=true;markEntered();await gate;}await route.continue();});
 await observe(early.p,priorNames);await early.p.getByRole("button",{name:"Sync now",exact:true}).click();
 await early.p.waitForFunction(()=>document.querySelectorAll(".board .record").length===0);await Promise.race([enteredGate,new Promise((_,reject)=>setTimeout(()=>reject(Error("pull never started")),3000))]);assert.ok(entered);assert.equal(await early.p.getByLabel("Workspace",{exact:true}).inputValue(),"ws-cad");release();await confirmed(early.p);check(await finish(early.p),{allowEmpty:true});assert.deepEqual(await names(early.p),[]);await early.ctx.close();
 assert.deepEqual(errors,[]);console.log("PASS Beta6 intermediate DOM/frame observations: delayed multipage explicit project, no-op node identity, named/direct/single admin previews, early and mid-sync revocation, network failure/recovery, queued edit ACK across desktop/phone/Fire viewports");}
}finally{await browser.close();await new Promise(r=>server.close(r));store.close();}
