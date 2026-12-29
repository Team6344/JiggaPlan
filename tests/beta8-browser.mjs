/* SPDX-License-Identifier: GPL-3.0-only */
// Private plan only provided via environment; no team plan data in repository.
import assert from "node:assert/strict";import {readFileSync} from "node:fs";import {chromium} from "playwright";import {Store} from "../server/store.js";import {makeServer} from "../server/index.js";
const pass="fictional-browser-pass",store=new Store(":memory:",{adminPassword:pass,demo:true}),admin=store.authenticate("coach",pass).account;
store.restore(admin,JSON.parse(readFileSync(process.env.PLAN_TEST_BACKUP)),"REPLACE TEST DATA");
const tasks=store.records().filter(r=>r.kind==="task"),target=tasks.find(r=>r.links.some(id=>store.get(id).workspaceId!==r.workspaceId)&&r.title.length>10),scope=target.workspaceId;assert.equal(tasks.length,96);
store.createAccount(admin,{username:"scope-test",password:pass,role:"lead",workspaceId:scope});
const server=makeServer(store);await new Promise(r=>server.listen(0,"127.0.0.1",r));const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function login(viewport,user){const ctx=await browser.newContext({viewport,hasTouch:viewport.width<=1280});const p=await ctx.newPage();const errors=[];p.on("pageerror",e=>errors.push(e.message));await p.goto("http://127.0.0.1:"+server.address().port);await p.getByLabel("Local account").fill(user);await p.getByLabel("Password",{exact:true}).fill(pass);await p.getByRole("button",{name:"Sign in",exact:true}).click();await p.locator("#status").getByText(/Hub confirmed/).waitFor();return{ctx,p,errors};}
try{
 for(const viewport of [{width:1280,height:800},{width:800,height:1280},{width:390,height:844},{width:1440,height:900}]){
 const {ctx,p,errors}=await login(viewport,"coach");
 const chromeHeight=await p.locator("#content").evaluate(el=>Math.round(el.getBoundingClientRect().top));assert.ok(chromeHeight<(viewport.width===390?390:280));console.log("header sections",await p.locator(".brand,.syncbar,nav,#shell>.warning,#filters").evaluateAll(xs=>xs.map(x=>[x.className,x.getBoundingClientRect().height])));console.log("viewport",viewport.width,viewport.height,"content starts",chromeHeight);
 const search=p.getByLabel("Search task names");await search.fill(target.title.toUpperCase());await delay(180);assert.equal(await p.locator(".board .record").count(),1);assert.equal(await p.locator(".board .record strong").textContent(),target.title);
 await p.getByRole("button",{name:"Timeline",exact:true}).click();assert.equal(await p.locator(".timeline-continuous tbody tr").count(),1);
 await p.getByRole("button",{name:"Flow",exact:true}).click();assert.equal(await p.locator(".flow-card:not(.flow-context)").count(),1);assert.ok(await p.locator(".flow-context").count()>0);
 const card=p.locator('[data-flow-id="'+target.id+'"]');assert.ok(await card.evaluate(el=>el.getBoundingClientRect().width>=260&&el.getBoundingClientRect().width<=270));await card.getByRole("button",{name:"Focus",exact:true}).click();await p.getByRole("button",{name:"Fullscreen",exact:true}).click();
 const full=await p.locator(".flow-full").boundingBox();assert.ok(full.width>=viewport.width-2&&full.height>=viewport.height-2);assert.equal(await p.locator(".located-task").count(),1);
 await card.getByRole("button",{name:"Open",exact:true}).click();await p.getByRole("button",{name:"Show on Board",exact:true}).click();assert.equal(await p.locator(".flow-full").count(),0);assert.equal(await p.locator(".board .located-task strong").textContent(),target.title);
 await p.locator(".board .located-task").click();await p.getByRole("button",{name:"Show in Flow",exact:true}).click();assert.equal(await p.locator(".flow-card.located-task strong").textContent(),target.title);
 await p.getByRole("button",{name:"Fullscreen",exact:true}).click();await p.keyboard.press("Escape");assert.equal(await p.locator(".flow-full").count(),0);assert.equal(await p.locator(".flow-card.located-task strong").textContent(),target.title);
 await p.getByRole("button",{name:"Clear",exact:true}).click();assert.equal(await p.locator(".flow-card:not(.flow-context)").count(),96);
 await p.getByRole("button",{name:"Board",exact:true}).click();assert.equal(await p.locator(".board .record").count(),96);
 await search.fill("No-match-zzzx");await delay(180);assert.equal(await p.locator(".board .record").count(),0);assert.deepEqual(errors,[]);await ctx.close();
 }
 const {ctx,p,errors}=await login({width:1280,height:800},"scope-test");
 const search=p.getByLabel("Search task names");await search.fill(target.title);await delay(180);await p.getByRole("button",{name:"Flow",exact:true}).click();
 const external=target.links.map(id=>store.get(id)).find(r=>r.workspaceId!==scope);await p.locator('[data-flow-id="'+external.id+'"]').getByRole("button",{name:"Open",exact:true}).click();
 assert.equal(await p.getByRole("button",{name:"Show on Board",exact:true}).isEnabled(),false);assert.equal(await p.getByRole("button",{name:"Edit",exact:true}).count(),0);await p.getByRole("button",{name:"Show in Flow",exact:true}).click();
 assert.equal(await p.locator(".flow-card.located-task strong").textContent(),external.title);assert.ok((await p.locator(".flow-card:not(.flow-context)").evaluateAll(els=>els.map(el=>el.dataset.flowId))).every(id=>store.get(id).workspaceId===scope));assert.equal(await search.inputValue(),target.title);
 await p.getByRole("button",{name:"Board",exact:true}).click();await search.fill(external.title);await delay(180);assert.equal(await p.locator(".board .record").count(),0);await p.getByRole("button",{name:"Flow",exact:true}).click();assert.equal(await p.locator(".flow-card").count(),0);assert.deepEqual(errors,[]);await ctx.close();
 // Existing calendar warning, tested with simulated local date and actual milestone.
 const dated=await login({width:1280,height:800},"coach"),milestone=tasks.find(r=>r.due==="2027-03-05");assert.ok(milestone);
 await dated.p.clock.setFixedTime(new Date("2027-03-03T12:00:00Z"));await dated.p.getByLabel("Search task names").fill(milestone.title);await delay(180);
 assert.ok((await dated.p.locator('[data-record-id="'+milestone.id+'"]').getAttribute("class")).includes("due-soon"));
 await dated.p.clock.setFixedTime(new Date("2027-03-06T12:00:00Z"));await dated.p.getByRole("button",{name:"Timeline",exact:true}).click();assert.equal(await dated.p.locator(".timeline-continuous tbody th.due-over").count(),1);
 await dated.p.getByRole("button",{name:"Flow",exact:true}).click();assert.ok((await dated.p.locator('[data-flow-id="'+milestone.id+'"]').getAttribute("class")).includes("due-over"));await dated.ctx.close();
 console.log("PASS Beta8 private dataset search, compact layout, fullscreen, navigation, and scoped context across four viewports");
}finally{await browser.close();server.close();}
