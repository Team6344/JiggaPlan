/* SPDX-License-Identifier: GPL-3.0-only */
// Private dataset supplied at runtime, not included in public source.
import assert from "node:assert/strict";import {readFileSync} from "node:fs";import {chromium} from "playwright";import {Store} from "../server/store.js";import {makeServer} from "../server/index.js";
const pass="fictional-owner-password",store=new Store(":memory:",{adminPassword:pass,demo:true}),admin=store.authenticate("coach",pass).account;
store.restore(admin,JSON.parse(readFileSync(process.env.PLAN_TEST_BACKUP)),"REPLACE TEST DATA");const tasks=store.records().filter(r=>r.kind==="task");assert.equal(tasks.length,96);assert.equal(tasks.filter(r=>r.owner).length,0);
const personTask=tasks.find(r=>r.status==="draft"&&r.links.length===0),ws=personTask.workspaceId,teamTask=tasks.find(r=>r.id!==personTask.id&&r.workspaceId===ws&&r.status==="draft"),outside=tasks.find(r=>r.workspaceId!==ws);
const person=store.createAccount(admin,{username:"test-owner",role:"lead",workspaceId:ws,password:pass});
store.createAccount(admin,{username:"test-peer",role:"lead",workspaceId:ws,password:pass});store.createAccount(admin,{username:"test-outside",role:"lead",workspaceId:outside.workspaceId,password:pass});
const server=makeServer(store);await new Promise(r=>server.listen(0,"127.0.0.1",r));const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
async function login(viewport,username){const ctx=await browser.newContext({viewport,hasTouch:viewport.width<=1280});const p=await ctx.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));await p.goto("http://127.0.0.1:"+server.address().port);await p.getByLabel("Local account").fill(username);await p.getByLabel("Password",{exact:true}).fill(pass);await p.getByRole("button",{name:"Sign in",exact:true}).click();await settled(p);return{ctx,p,errors};}
async function settled(p){await p.waitForFunction(()=>document.querySelector("#status").textContent.includes("Hub confirmed")&&document.querySelector("#status").textContent.includes("0 queued"));}
const card=(p,id)=>p.locator(".board [data-record-id="+JSON.stringify(id)+"]");
async function assign(p,id,val){await card(p,id).click();await p.getByLabel("Assign task owner",{exact:true}).selectOption(val);await p.getByRole("button",{name:"Save assignment",exact:true}).click();await settled(p);await p.getByRole("button",{name:"Close dialog"}).click();}
try{
 const a=await login({width:1280,height:800},"coach");
 await a.p.getByRole("button",{name:"My Work",exact:true}).click();assert.ok((await a.p.locator(".progress-summary").first().textContent()).includes(" / 96 confirmed done"));await a.p.getByRole("button",{name:"Board",exact:true}).click();
 await assign(a.p,personTask.id,"account:"+person.username);await assign(a.p,teamTask.id,"workspace");assert.equal(store.get(personTask.id).owner.username,person.username);assert.equal(store.get(teamTask.id).owner.type,"workspace");assert.equal(store.records().filter(r=>r.owner).length,2);
 await a.p.getByLabel("Preview Student View").selectOption(ws);await a.p.getByRole("button",{name:"My Work",exact:true}).click();assert.ok(await a.p.getByText(/no individual account selected/).count());assert.equal(await a.p.locator('.my-work-group').first().locator('[data-record-id='+JSON.stringify(personTask.id)+']').count(),0);
 assert.ok(await a.p.locator('.my-work-group').first().locator('[data-record-id='+JSON.stringify(teamTask.id)+']').count()||await a.p.locator('.my-work-group').nth(1).locator('[data-record-id='+JSON.stringify(teamTask.id)+']').count());
 await a.p.getByRole("button",{name:"Board",exact:true}).click();await card(a.p,personTask.id).click();assert.equal(await a.p.getByLabel("Assign task owner",{exact:true}).count(),0);await a.p.getByRole("button",{name:"Close dialog"}).click();await a.ctx.close();
 for(const viewport of [{width:1280,height:800},{width:800,height:1280},{width:390,height:844},{width:1440,height:900}]){
  const {ctx,p,errors}=await login(viewport,person.username);assert.equal(await card(p,outside.id).count(),0);assert.ok((await card(p,personTask.id).textContent()).includes(person.username));
  await card(p,personTask.id).click();const options=await p.getByLabel("Assign task owner",{exact:true}).locator("option").allTextContents();assert.ok(options.includes("test-peer"));assert.ok(!options.includes("test-outside")&&!options.includes("coach"));await p.getByRole("button",{name:"Close dialog"}).click();
  await p.getByRole("button",{name:"My Work",exact:true}).click();assert.equal(await p.locator(".my-work-group").first().locator("[data-record-id="+JSON.stringify(personTask.id)+"]").count(),1);const total=tasks.filter(r=>r.workspaceId===ws&&!r.isIdea).length;assert.ok((await p.locator(".progress-summary").first().textContent()).includes(" / "+total+" confirmed done"));
  assert.ok(await p.getByText("By workspace",{exact:true}).count());assert.ok(await p.getByText("By project",{exact:true}).count());
  assert.ok((await p.locator(".my-work-group .record").evaluateAll(els=>els.map(e=>e.dataset.recordId))).every(id=>store.get(id).workspaceId===ws));assert.deepEqual(errors,[]);await ctx.close();
 }
 // Offline assignment is pending, never promoted to actual owner; target scope changes before reconnect.
 const s=await login({width:1280,height:800},person.username);await card(s.p,personTask.id).click();await s.ctx.setOffline(true);await s.p.getByLabel("Assign task owner",{exact:true}).selectOption("account:test-peer");await s.p.getByRole("button",{name:"Save assignment",exact:true}).click();await s.p.locator("#status").getByText(/1 queued/).waitFor();assert.equal(store.get(personTask.id).owner.username,person.username);
 store.editAccount(admin,{username:"test-peer",role:"lead",workspaceId:outside.workspaceId});await s.ctx.setOffline(false);await s.p.waitForFunction(()=>document.documentElement.dataset.syncCondition==="error");assert.equal(store.get(personTask.id).owner.username,person.username);assert.ok((await s.p.locator("#status").textContent()).includes("1 conflicts"));await s.ctx.close();
 // Revocation of current owner leaves recorded assignment for explicit review.
 store.editAccount(admin,{username:person.username,role:"lead",workspaceId:outside.workspaceId});const reviewer=await login({width:1280,height:800},"coach");assert.ok((await card(reviewer.p,personTask.id).textContent()).includes("review ownership"));assert.equal(store.get(personTask.id).owner.username,person.username);await reviewer.ctx.close();
 // Progress only counts authoritative valid Done. A cached approval is not newly confirmed.
 const fixtureId="fictional-progress-test",epoch=store.epoch();let seq=0;
 const op=(action,fields={},basis)=>store.operate(admin,{opId:"progress-op-"+(++seq),recordId:fixtureId,baseRev:store.get(fixtureId)?.rev||0,epoch,action,fields,reviewBasis:basis});
 assert.equal(op("create",{kind:"task",title:"Fictional progress verification",workspaceId:ws,seasonId:personTask.seasonId,projectId:personTask.projectId,acceptance:"Fictional test only"}).ok,true);
 assert.equal(op("start").ok,true);assert.equal(op("complete",{},{}).ok,true);
 const progress=await login({width:1280,height:800},"coach");await progress.p.getByRole("button",{name:"My Work",exact:true}).click();assert.ok((await progress.p.locator(".progress-summary").first().textContent()).includes("1 / 97 confirmed done"));
 await progress.ctx.setOffline(true);await progress.p.waitForFunction(()=>document.documentElement.dataset.syncCondition==="offline");assert.ok((await progress.p.locator(".progress-summary").first().textContent()).includes("0 / 97 confirmed done"));assert.ok((await progress.p.locator(".progress-summary").first().textContent()).includes("verify after sync"));await progress.ctx.close();
 console.log("PASS Beta11 real private-plan assignments, no automatic ownership, four viewport My Work, scoped eligible aliases, generic preview and offline rejection/revocation");
}finally{await browser.close();server.close();}
