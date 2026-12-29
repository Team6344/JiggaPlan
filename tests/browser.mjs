/* SPDX-License-Identifier: GPL-3.0-only */
// Actual local HTTP Hub and bundled browser UI, with fictional data.
import assert from "node:assert/strict";
import {chromium} from "playwright";
import {Store} from "../server/store.js";
import {makeServer} from "../server/index.js";
const password="fictional-test-pass-123";
const store=new Store(":memory:",{adminPassword:password,demo:true});
const admin=store.authenticate("coach",password).account;
const initial={kind:"task",title:"Fictional ready CAD task",seasonId:store.get("t-design").seasonId,workspaceId:"ws-cad",projectId:store.get("t-design").projectId,acceptance:"Training mock checklist completed",checklist:[{text:"Mock checkbox",done:false}],startDate:"2027-01-02",durationDays:2,resourceName:"CAD workstation"};
assert.equal(store.operate(admin,{opId:"browser-seed-ordinary",recordId:"browser-ordinary",baseRev:0,epoch:store.epoch(),action:"create",fields:initial}).ok,true);
const server=makeServer(store);
await new Promise((resolve,reject)=>{server.on("error",reject);server.listen(0,"127.0.0.1",resolve);});
const origin="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({headless:true});
const errors=[];
async function login(context,user){
 const page=await context.newPage();page.on("pageerror",e=>errors.push(e.message));
 await page.goto(origin);
 await page.getByLabel("Local account").fill(user);
 await page.getByLabel("Password",{exact:true}).fill(password);
 await page.getByRole("button",{name:"Sign in",exact:true}).click();
 await page.locator("#status").getByText(/Hub confirmed/).waitFor();
 return page;
}
const nav=(page,name)=>page.locator("#nav").getByRole("button",{name,exact:true});
async function settled(page){await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("Hub confirmed")&&document.querySelector("#status").textContent.includes("0 queued"));}
async function clickRecord(page,title){await page.locator("#content").getByRole("button",{name:new RegExp(title)}).first().click();await page.locator("#modal[open]").waitFor();}
async function assertFit(page,width){assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),width+"px layout overflow");}
try{
 const desktop=await browser.newContext({viewport:{width:1440,height:900}});
 const p=await login(desktop,"coach");await assertFit(p,1440);
 await nav(p,"Decisions").click();await clickRecord(p,"Choose practice bracket concept");
 await p.locator("#modal").getByRole("button",{name:"Submit for review",exact:true}).click();await settled(p);
 await clickRecord(p,"Choose practice bracket concept");await p.locator("#modal").getByRole("button",{name:"Approve",exact:true}).click();await settled(p);
 assert.equal(store.get("d-concept").status,"approved");
 // Real Admin workspace on a mobile viewport, including account creation.
 const phone=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 const m=await login(phone,"coach");await assertFit(m,390);await nav(m,"Admin").click();await assertFit(m,390);
 await m.getByLabel("Fictional alias").fill("cad-demo");await m.locator("#content").getByLabel("Password",{exact:true}).fill(password);
 await m.getByLabel("Assigned workspace for lead").selectOption("ws-cad");
 await m.getByRole("button",{name:"Create local account",exact:true}).click();
 await m.locator("#banner").getByText("Account created on Hub",{exact:true}).waitFor();assert.equal(store.account("cad-demo").role,"lead");
 await m.getByLabel("Preview Student View").selectOption("ws-cad");
 await m.locator("#status").getByText(/Student view preview/).waitFor();
 assert.equal(await m.locator("#nav").getByRole("button",{name:"Timeline",exact:true}).count(),0);
 await clickRecord(m,"Fictional ready CAD task");
 assert.equal(await m.locator("#modal").getByRole("button",{name:"Start task",exact:true}).count(),0);
 assert.equal(await m.locator("#modal").getByRole("checkbox").isDisabled(),true);
 await m.getByRole("button",{name:"Close dialog"}).click();if(process.env.SCREENSHOT_DIR)await m.screenshot({path:process.env.SCREENSHOT_DIR+"/student-preview-phone.png"});await m.getByRole("button",{name:"Return to Admin"}).click();
 await nav(p,"Timeline").click();await p.getByText("Season timeline",{exact:true}).waitFor();assert.ok(await p.getByText(/Resource overlap:/).count()>0);if(process.env.SCREENSHOT_DIR)await p.screenshot({path:process.env.SCREENSHOT_DIR+"/mentor-timeline.png"});
 // Offline tablet queue survives reload; another client edits the same record.
 const tablet=await browser.newContext({viewport:{width:1280,height:800},hasTouch:true});
 let t=await login(tablet,"cad-demo");await assertFit(t,1280);
 await nav(t,"Task board").click();
 assert.equal(await t.locator('[data-column="Ready"]').getByRole("button",{name:/Fictional ready CAD task/}).count(),1);
 await clickRecord(t,"Fictional ready CAD task");
 await t.locator("#modal").getByRole("button",{name:"Start task",exact:true}).click();await settled(t);
 await t.locator("#modal").getByRole("button",{name:"Complete task",exact:true}).waitFor();
 assert.equal(await t.locator("#modal").getByRole("button",{name:"Complete task",exact:true}).isDisabled(),true);
 await t.locator("#modal").getByRole("checkbox",{name:"Mock checkbox"}).check();await settled(t);
 await t.locator("#modal").getByRole("button",{name:"Complete task",exact:true}).click();await settled(t);
 assert.equal(store.get("browser-ordinary").status,"approved");await t.getByRole("button",{name:"Close dialog"}).click();
 assert.equal(await t.locator('[data-column="Done"]').getByRole("button",{name:/Fictional ready CAD task/}).count(),1);
 if(process.env.SCREENSHOT_DIR)await t.screenshot({path:process.env.SCREENSHOT_DIR+"/student-kanban-tablet.png"});
 await clickRecord(t,"CAD: prepare rev A drawing");
 assert.equal(await t.locator("#modal").getByRole("button",{name:"Approve",exact:true}).count(),0);
 await t.locator("#modal").getByRole("button",{name:"Edit",exact:true}).click();
 await t.getByLabel("Details",{exact:true}).fill("Fictional offline CAD edit");
 await t.evaluate(()=>navigator.serviceWorker.ready);
 await tablet.setOffline(true);
 await t.getByRole("button",{name:"Queue changes",exact:true}).click();
 await t.locator("#status").getByText(/1 queued/).waitFor();
 await t.reload();await t.locator("#status").getByText(/1 queued/).waitFor();
 // Concurrent authoritative edit via desktop UI.
 await nav(p,"Task board").click();await clickRecord(p,"CAD: prepare rev A drawing");
 await p.locator("#modal").getByRole("button",{name:"Edit",exact:true}).click();
 await p.getByLabel("Details",{exact:true}).fill("Fictional concurrent mentor edit");
 await p.getByRole("button",{name:"Queue changes",exact:true}).click();await settled(p);
 assert.equal(store.get("t-design").details,"Fictional concurrent mentor edit");
 await tablet.setOffline(false);
 await t.waitForFunction(()=>!document.getElementById("sync-now").disabled);
 await t.getByRole("button",{name:"Sync now",exact:true}).click();
 await t.locator("#status").getByText(/1 conflicts/).waitFor();
 assert.equal(store.get("t-design").details,"Fictional concurrent mentor edit");
 await t.getByRole("button",{name:"Review conflict",exact:true}).click();await t.locator("#modal").getByRole("button",{name:"Discard stale operation",exact:true}).click();
 await t.locator("#modal").getByRole("button",{name:"Close dialog",exact:true}).click();
 assert.ok(await t.locator("#status").innerText().then(x=>x.includes("0 conflicts")));
 await nav(p,"Gates").click();await clickRecord(p,"Practice part release");
 assert.ok(await p.locator("#modal").getByText(/Await completed/).count()>0);
 await p.locator("#modal").getByRole("button",{name:"Close dialog",exact:true}).click();
 assert.deepEqual(errors,[]);
 console.log("PASS actual HTTP desktop, iPhone viewport Admin student preview, Fire HD10 viewport student Kanban start/check/complete, resource timeline overlap, cached offline reload, explicit conflicting edit, server sign-off and release gate");
 // Screenshot only fictional sample data.
 if(process.env.SCREENSHOT_DIR){await p.screenshot({path:process.env.SCREENSHOT_DIR+"/desktop.png"});await m.screenshot({path:process.env.SCREENSHOT_DIR+"/mobile-admin.png"});await t.screenshot({path:process.env.SCREENSHOT_DIR+"/tablet.png"});}
 await Promise.all([desktop.close(),phone.close(),tablet.close()]);
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));store.close();}
