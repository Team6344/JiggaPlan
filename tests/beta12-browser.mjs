/* SPDX-License-Identifier: GPL-3.0-only */
// Exercise the actual 96-task plan in isolated sessions with synthetic test records only.
import assert from "node:assert/strict";import {readFileSync} from "node:fs";import {chromium} from "playwright";import {Store} from "../server/store.js";import {makeServer} from "../server/index.js";
const pass="fictional-readiness-test-password",store=new Store(":memory:",{adminPassword:pass,demo:true}),admin=store.authenticate("coach",pass).account;
store.restore(admin,JSON.parse(readFileSync(process.env.PLAN_TEST_BACKUP)),"REPLACE TEST DATA");const initial=store.records();assert.equal(initial.filter(r=>r.kind==="task").length,96);
const season=initial.find(r=>r.kind==="season").id;
for(const [username,role,workspaceIds] of [["cad-group","student",["ws-cad"]],["tech-group","student",["ws-cad","ws-mechanical","ws-electrical","ws-strategy","ws-programming"]],["biz-group","student",["ws-business","ws-marketing","ws-fundraising"]],["shop-coach","coach",[]]])store.createAccount(admin,{username,role,workspaceIds,password:pass});
let n=0;function op(actor,id,action,fields={},rev=store.get(id)?.rev||0){return store.operate(actor,{opId:"browser-beta12-"+(++n),recordId:id,baseRev:rev,action,fields,epoch:store.epoch(),reviewBasis:Object.fromEntries((store.get(id)?.links||[]).map(k=>[k,store.get(k).rev]))});}
for(const [id,workspaceId,title]of [["evidence-test","ws-cad","Fictional evidence test"],["other-test","ws-business","Fictional business test"]])assert.equal(op(admin,id,"create",{kind:"task",seasonId:season,workspaceId,title,acceptance:"Test only",ownershipChoice:"unassigned"}).ok,true);
const server=makeServer(store);await new Promise(r=>server.listen(0,"127.0.0.1",r));const browser=await chromium.launch({headless:true,args:["--no-sandbox"]}),origin="http://127.0.0.1:"+server.address().port;
async function login(username,viewport){const ctx=await browser.newContext({viewport,hasTouch:viewport.width<=1280}),p=await ctx.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));await p.goto(origin);await p.getByLabel("Local account").fill(username);await p.getByLabel("Password",{exact:true}).fill(pass);await p.getByRole("button",{name:"Sign in",exact:true}).click();await settled(p);return {ctx,p,errors};}
async function settled(p){await p.waitForFunction(()=>document.querySelector("#status").textContent.includes("Hub confirmed")&&document.querySelector("#status").textContent.includes("0 queued"));}
async function sync(p){await p.locator("#sync-now").click();await settled(p);}
async function open(p,id){await p.locator('.board [data-record-id="'+id+'"]').click();await p.locator("#modal").waitFor();}
async function close(p){await p.getByRole("button",{name:"Close dialog"}).click();}
async function editEvidence(p,label){await p.getByRole("button",{name:"Edit evidence references"}).click();await p.getByRole("button",{name:"Add reference"}).click();const last=await p.getByLabel(/Evidence label \d+/).count();await p.getByLabel("Evidence label "+last,{exact:true}).fill(label);await p.getByLabel("Evidence reference "+last,{exact:true}).fill("drawings/demo.pdf");await p.getByLabel("Evidence revision "+last,{exact:true}).fill("A");await p.getByRole("button",{name:"Save references"}).click();}
try{
 const [cad,tech,biz,coach]=await Promise.all([login("cad-group",{width:1280,height:800}),login("tech-group",{width:800,height:1280}),login("biz-group",{width:390,height:844}),login("shop-coach",{width:1440,height:900})]);
 for(const {p} of [cad,tech,biz,coach])assert.equal(await p.locator("#alerts-button").textContent(),"Alerts");
 assert.equal(op(admin,"evidence-test","assign",{owner:{type:"workspace",workspaceId:"ws-cad"}}).ok,true);
 for(const {p}of [cad,tech,biz,coach])await sync(p);
 for(const {p}of [cad,tech]){await p.locator("#alerts-button").click();await p.getByText("Fictional evidence test",{exact:true}).last().waitFor();await p.getByRole("button",{name:"Mark all read"}).click();await close(p);assert.equal(await p.locator("#alerts-button").textContent(),"Alerts");}
 assert.equal(await biz.p.locator("#alerts-button").textContent(),"Alerts");assert.equal(await coach.p.locator("#alerts-button").textContent(),"Alerts");
 await cad.p.reload();await settled(cad.p);assert.equal(await cad.p.locator("#alerts-button").textContent(),"Alerts");
 // Both CAD group sessions queue the same revision while offline; business queues independent work.
 for(const s of [cad,tech,biz])await s.ctx.setOffline(true);
 await open(cad.p,"evidence-test");await editEvidence(cad.p,"CAD reference");
 await open(tech.p,"evidence-test");await editEvidence(tech.p,"Competing technical reference");
 await open(biz.p,"other-test");await editEvidence(biz.p,"Business reference");
 for(const s of [cad,tech,biz]){await s.p.waitForFunction(()=>document.querySelector("#status").textContent.includes("1 queued"));assert.equal(await s.p.locator("html").getAttribute("data-sync-condition"),"offline");}
 assert.equal(store.get("evidence-test").evidenceRefs,undefined);assert.equal(store.get("other-test").evidenceRefs,undefined);
 await cad.ctx.setOffline(false);await settled(cad.p);assert.equal(store.get("evidence-test").evidenceRefs[0].label,"CAD reference");
 await biz.ctx.setOffline(false);await settled(biz.p);assert.equal(store.get("other-test").evidenceRefs[0].label,"Business reference");
 await tech.ctx.setOffline(false);await tech.p.waitForFunction(()=>document.querySelector("#status").textContent.includes("1 conflicts"));assert.equal(await tech.p.locator("html").getAttribute("data-sync-condition"),"error");assert.equal(store.get("evidence-test").evidenceRefs[0].label,"CAD reference");
 await sync(coach.p);await open(coach.p,"evidence-test");await coach.p.getByText("CAD reference",{exact:true}).waitFor();assert.equal(await coach.p.getByLabel("Reference to CAD reference").inputValue(),"drawings/demo.pdf");await close(coach.p);
 // Revoke CAD group while offline. Scope update is applied before queued write.
 await cad.ctx.setOffline(true);await close(cad.p);await open(cad.p,"evidence-test");await editEvidence(cad.p,"Revoked reference");await cad.p.waitForFunction(()=>document.querySelector("#status").textContent.includes("1 queued"));
 store.editAccount(admin,{username:"cad-group",role:"student",workspaceIds:["ws-mechanical"]});await cad.ctx.setOffline(false);await cad.p.waitForFunction(()=>document.querySelector("#status").textContent.includes("1 conflicts"));assert.equal(store.get("evidence-test").evidenceRefs.length,1);assert.equal(await cad.p.locator('.board [data-record-id="evidence-test"]').count(),0);
 // Real reset via Admin form, revokes active business session.
 const a=await login("coach",{width:1440,height:900});await a.p.getByRole("button",{name:"Settings",exact:true}).click();const row=a.p.locator(".row.panel").filter({has:a.p.getByText("biz-group",{exact:true})});await row.getByRole("button",{name:"Reset password",exact:true}).click();await a.p.getByLabel("Replacement password").fill("fictional-new-business-password");await a.p.locator("#modal").getByRole("button",{name:"Reset password",exact:true}).click();await a.p.getByText("Password reset. Existing sessions revoked.").waitFor();
 await close(biz.p);await biz.p.locator("#sync-now").click();await biz.p.getByText("Access could not be verified.",{exact:false}).waitFor();
 for(const s of [cad,tech,biz,coach,a])assert.deepEqual(s.errors,[]);
 assert.deepEqual(initial,initial.map(r=>store.get(r.id)));
 // Dataset epoch change while a client has queued evidence: no new alerts and no stale edit accepted.
 const restored=await login("shop-coach",{width:1280,height:800});await restored.ctx.setOffline(true);
 await open(restored.p,"other-test");await editEvidence(restored.p,"Stale pre-restore evidence");await restored.p.waitForFunction(()=>document.querySelector("#status").textContent.includes("1 queued"));
 const snapshot=store.export(admin);store.restore(admin,snapshot,"REPLACE TEST DATA");await restored.ctx.setOffline(false);
 await restored.p.waitForFunction(()=>document.querySelector("#status").textContent.includes("1 conflicts"));assert.equal(store.get("other-test").evidenceRefs.length,1);
 assert.equal(await restored.p.locator("#alerts-button").textContent(),"Alerts");assert.deepEqual(restored.errors,[]);
 console.log("PASS actual 96-task plan, 4 screen widths, scoped alerts/read persistence, three offline clients independent and competing evidence, Coach inspection, revocation and Admin reset; original records unchanged");
}finally{await browser.close();await new Promise(r=>server.close(r));store.close();}
