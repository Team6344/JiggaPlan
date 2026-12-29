/* SPDX-License-Identifier: GPL-3.0-only */
// Private dataset supplied at runtime, never committed to source.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {chromium} from "playwright";
import {Store} from "../server/store.js";
import {makeServer} from "../server/index.js";
const pass="fictional-browser-pass",store=new Store(":memory:",{adminPassword:pass,demo:true}),admin=store.authenticate("coach",pass).account;
store.restore(admin,JSON.parse(readFileSync(process.env.PLAN_TEST_BACKUP)),"REPLACE TEST DATA");
const tasks=store.records().filter(r=>r.kind==="task");assert.equal(tasks.length,96);
const server=makeServer(store);await new Promise(r=>server.listen(0,"127.0.0.1",r));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox"]});
try{for(const viewport of [{width:1280,height:800},{width:390,height:844},{width:1440,height:900}]){
 const context=await browser.newContext({viewport,hasTouch:viewport.width<=1280});const page=await context.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.message));await page.goto("http://127.0.0.1:"+server.address().port);await page.getByLabel("Local account").fill("coach");await page.getByLabel("Password",{exact:true}).fill(pass);await page.getByRole("button",{name:"Sign in",exact:true}).click();await page.locator("#status").getByText(/Hub confirmed/).waitFor();
 await page.getByRole("button",{name:"Timeline",exact:true}).click();const scroll=page.locator(".timeline-scroll");assert.ok(await scroll.evaluate(e=>e.scrollWidth>e.clientWidth));await scroll.evaluate(e=>e.scrollLeft=600);assert.ok(await scroll.evaluate(e=>e.scrollLeft>0));assert.equal(await page.locator(".timeline-continuous tbody th").first().evaluate(e=>getComputedStyle(e).position),"sticky");
 await page.getByRole("button",{name:"Today",exact:true}).click();await page.getByRole("button",{name:"Weeks",exact:true}).click();await page.getByRole("button",{name:"Flow",exact:true}).click();assert.equal(await page.locator(".flow-card").count(),96);assert.ok(await page.locator(".flow-edges path").count()>=148);await page.getByRole("button",{name:"Focus",exact:true}).first().click();assert.ok(await page.locator(".flow-card").count()<96);await page.getByRole("button",{name:"All tasks",exact:true}).click();await page.getByRole("button",{name:"Fit",exact:true}).click();
 await page.getByRole("button",{name:"Board",exact:true}).click();const target=tasks.find(r=>r.checklist.length>=2&&r.status==="draft");await page.locator('[data-record-id="'+target.id+'"]').click();const check=page.locator(".task-check input");const started=performance.now();await check.nth(0).check();await check.nth(1).check();await check.nth(0).uncheck();assert.equal(await check.nth(0).isChecked(),false);assert.equal(await check.nth(1).isChecked(),true);console.log(viewport.width,"rapid checks elapsed",Math.round(performance.now()-started),"ms");
 await page.waitForTimeout(1500);assert.equal(store.get(target.id).checklist[0].done,false);assert.equal(store.get(target.id).checklist[1].done,true);assert.deepEqual(errors,[]);await context.close();
 }}finally{await browser.close();server.close();}
