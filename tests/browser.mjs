/* SPDX-License-Identifier: GPL-3.0-only */
// Real HTTP server and browser entrypoint; fictional test accounts only.
import assert from "node:assert/strict";
import {chromium} from "playwright";
import {Store} from "../server/store.js";
import {makeServer} from "../server/index.js";
const password="fictional-test-pass-123";
const store=new Store(":memory:",{adminPassword:password,demo:true});
const admin=store.authenticate("coach",password).account;
store.createAccount(admin,{username:"cad-demo",password,role:"lead",workspaceId:"ws-cad"});
assert.equal(store.operate(admin,{opId:"test-before-reset",recordId:"old-demo",baseRev:0,epoch:store.epoch(),action:"create",fields:{kind:"task",title:"Old demo to replace",seasonId:"season-demo",workspaceId:"ws-cad",acceptance:"Fictional"}}).ok,true);
const server=makeServer(store);
await new Promise((resolve,reject)=>{server.on("error",reject);server.listen(0,"127.0.0.1",resolve);});
const origin="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({headless:true});
const errors=[];
async function login(context,user){
 const page=await context.newPage();page.on("pageerror",e=>errors.push(e.message));
 await page.goto(origin);await page.getByLabel("Local account").fill(user);await page.getByLabel("Password",{exact:true}).fill(password);
 await page.getByRole("button",{name:"Sign in",exact:true}).click();await page.locator("#status").getByText(/Hub confirmed/).waitFor();return page;
}
const nav=(p,name)=>p.locator("#nav").getByRole("button",{name,exact:true});
async function settled(p){await p.waitForFunction(()=>document.querySelector("#status").textContent.includes("Hub confirmed")&&document.querySelector("#status").textContent.includes("0 queued"));}
async function clickRecord(p,title){await p.locator("#content").getByRole("button",{name:new RegExp("^"+title)}).first().click();await p.locator("#modal[open]").waitFor();}
async function fit(p,width){assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),width+"px layout overflow");}
async function snap(p,name){if(process.env.SCREENSHOT_DIR)await p.screenshot({path:process.env.SCREENSHOT_DIR+"/"+name+".png",fullPage:true});}
try{
 const desktop=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true});const p=await login(desktop,"coach");
 await fit(p,1440);assert.deepEqual(await p.locator("#nav button").allTextContents(),["Board","My Work","Timeline","Flow","Settings"]);
 assert.equal(await p.locator(".beta2-board .column").count(),5);await p.getByText("Next up",{exact:true}).waitFor();
 await p.getByLabel("Project",{exact:true}).selectOption("demo-event");assert.equal(await p.locator(".beta2-board").getByRole("button",{name:/Finish bracket drawing/}).count(),0);
 await p.getByLabel("Project",{exact:true}).selectOption("");
 // Destructive reset never happens merely from upgrading or visiting Settings.
 await nav(p,"Settings").click();assert.ok(store.get("old-demo"));assert.equal(await p.getByRole("button",{name:"Reset to Beta 3 sample data",exact:true}).isDisabled(),true);
 const oldEpoch=store.epoch(),download=p.waitForEvent("download");await p.getByRole("button",{name:"Export current data before reset",exact:true}).click();assert.equal((await download).suggestedFilename(),"JiggaPlan-before-Beta3-reset.json");
 await p.getByLabel("I saved the backup and want to replace the fictional demo",{exact:true}).check();await p.getByLabel("Reset confirmation").fill("RESET SAMPLE DATA");
 await p.getByRole("button",{name:"Reset to Beta 3 sample data",exact:true}).click();await settled(p);assert.notEqual(store.epoch(),oldEpoch);assert.equal(store.get("old-demo"),null);assert.ok(store.account("cad-demo"));await snap(p,"desktop-board");
 // Student preview is top-bar read-only, Board and Timeline show same workspace.
 const phone=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});const m=await login(phone,"coach");await fit(m,390);
 await m.getByLabel("Preview Student View").selectOption("ws-cad");await m.locator("#status").getByText(/Student view preview/).waitFor();
 assert.deepEqual(await m.locator("#nav button").allTextContents(),["Board","My Work","Timeline","Flow"]);
 assert.equal(await m.locator(".beta2-board").getByRole("button",{name:/Make practice bracket/}).count(),0);
 await clickRecord(m,"Finish bracket drawing");const previewPanel=m.getByRole("region",{name:"Task dependencies"});await previewPanel.getByText("Sketch practice bracket",{exact:true}).waitFor();await previewPanel.getByText("Done · not blocking",{exact:true}).waitFor();await previewPanel.getByText("Make practice bracket",{exact:true}).waitFor();await previewPanel.getByText("Mechanical",{exact:true}).waitFor();await previewPanel.getByText(/Waiting on this task/).waitFor();await snap(m,"phone-dependency-preview");await previewPanel.getByRole("button",{name:/Make practice bracket/}).click();assert.equal(await m.locator("#modal").getByRole("button",{name:"Edit",exact:true}).count(),0);await m.getByRole("region",{name:"Task dependencies"}).getByRole("button",{name:/Finish bracket drawing/}).click();assert.equal(await m.locator("#modal").getByRole("checkbox").first().isDisabled(),true);
 assert.equal(await m.locator("#modal").getByRole("button",{name:"Complete task",exact:true}).count(),0);await m.getByRole("button",{name:"Close dialog"}).click();
 await snap(m,"phone-student-preview");await nav(m,"Timeline").click();assert.ok(await m.getByRole("button",{name:"Finish bracket drawing",exact:true}).count()>0);
 assert.equal(await m.getByRole("button",{name:"Make practice bracket",exact:true}).count(),0);await m.getByRole("button",{name:"Return to Admin"}).click();await fit(m,390);
 await nav(p,"Timeline").click();await p.getByText("Season timeline",{exact:true}).waitFor();assert.ok(await p.getByText(/→ Finish bracket drawing/).count()>0);await snap(p,"desktop-timeline");
 // Actual student role and direct checklist -> Done, downstream unlocked.
 const tablet=await browser.newContext({viewport:{width:1280,height:800},hasTouch:true});const t=await login(tablet,"cad-demo");await fit(t,1280);
 assert.deepEqual(await t.locator("#nav button").allTextContents(),["Board","My Work","Timeline","Flow"]);assert.equal(await t.getByLabel("Workspace",{exact:true}).inputValue(),"ws-cad");assert.equal(await t.locator(".beta2-board").getByRole("button",{name:/^Make practice bracket/}).count(),0);
 await clickRecord(t,"Finish bracket drawing");const links=t.getByRole("region",{name:"Task dependencies"});await links.getByText("Done · not blocking",{exact:true}).waitFor();await links.getByText("Make practice bracket",{exact:true}).waitFor();await snap(t,"tablet-holding-up");await links.getByRole("button",{name:/Make practice bracket/}).click();assert.equal(await t.locator("#modal").getByRole("button",{name:"Edit",exact:true}).count(),0);await t.getByRole("region",{name:"Task dependencies"}).getByRole("button",{name:/Finish bracket drawing/}).click();await t.locator("#modal").getByRole("checkbox",{name:"Check revision"}).check();await settled(t);
 await t.locator("#modal").getByRole("button",{name:"Complete task",exact:true}).click();await settled(t);
 assert.equal(store.get("b3-drawing").status,"approved");await t.getByRole("region",{name:"Task dependencies"}).getByText("Next tasks · 1",{exact:true}).waitFor();await t.getByRole("region",{name:"Task dependencies"}).getByText("Prerequisites done · Ready",{exact:true}).waitFor();await snap(t,"tablet-next-tasks");await t.getByRole("button",{name:"Close dialog"}).click();
 assert.equal(await t.locator('[data-column="Done"]').getByRole("button",{name:/Finish bracket drawing/}).count(),1);await snap(t,"tablet-student-board");
 await nav(t,"Timeline").click();assert.ok(await t.getByRole("button",{name:"Finish bracket drawing",exact:true}).count()>0);await nav(t,"Board").click();
 // Offline edit persists reload; concurrent authoritative edit conflicts, never overwritten.
 await clickRecord(t,"Sketch practice bracket");await t.locator("#modal").getByRole("button",{name:"Edit",exact:true}).click();await t.getByLabel("What done looks like",{exact:true}).fill("Offline fictional change");
 await t.evaluate(()=>navigator.serviceWorker.ready);await tablet.setOffline(true);
 await t.getByRole("button",{name:"Save changes",exact:true}).click();await t.locator("#status").getByText(/1 queued/).waitFor();await t.reload();await t.locator("#status").getByText(/1 queued/).waitFor();await clickRecord(t,"Finish bracket drawing");await t.getByRole("region",{name:"Task dependencies"}).getByText(/Waiting for sync \/ conflict review/).waitFor();await t.getByRole("button",{name:"Close dialog"}).click();
 await nav(p,"Board").click();await clickRecord(p,"Sketch practice bracket");await p.locator("#modal").getByRole("button",{name:"Edit",exact:true}).click();
 await p.getByLabel("What done looks like",{exact:true}).fill("Concurrent fictional authoritative change");await p.getByRole("button",{name:"Save changes",exact:true}).click();await settled(p);
 await tablet.setOffline(false);await t.waitForFunction(()=>!document.getElementById("sync-now").disabled);await t.getByRole("button",{name:"Sync now",exact:true}).click();await t.locator("#status").getByText(/1 conflicts/).waitFor();await t.waitForFunction(()=>document.documentElement.dataset.syncCondition==="error");assert.ok((await t.locator("#status").textContent()).includes("Sync error: review conflicts"));
 assert.equal(store.get("b3-sketch").acceptance,"Concurrent fictional authoritative change");await t.getByRole("button",{name:"Review conflict",exact:true}).click();await t.getByRole("button",{name:"Discard stale operation",exact:true}).click();await t.waitForFunction(()=>document.documentElement.dataset.syncCondition==="normal");assert.equal(store.get("b3-sketch").acceptance,"Concurrent fictional authoritative change");
 assert.deepEqual(errors,[]);
 console.log("PASS Beta4 bidirectional dependency workflow: compact navigation, project filter, explicit backup/reset, preview read-only, role-scoped timeline, lead checklist/completion, cached offline queue/concurrent conflict; desktop, phone and Fire HD10 viewports");
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));store.close();}
