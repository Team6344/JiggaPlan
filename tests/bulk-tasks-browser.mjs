/* SPDX-License-Identifier: GPL-3.0-only */
// Run with CHROMIUM_PATH and PLAN_TEST_BACKUP pointing at the synthetic 96-task planning backup.
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
import {Store} from "../server/store.js";
import {makeServer} from "../server/index.js";
const {chromium}=createRequire(import.meta.url)("playwright");
const password="fictional-bulk-browser-password", store=new Store(":memory:",{adminPassword:password,demo:true}),admin=store.authenticate("coach",password).account;
store.restore(admin,JSON.parse(readFileSync(process.env.PLAN_TEST_BACKUP)),"REPLACE TEST DATA");
assert.equal(store.records().filter(r=>r.kind==="task").length,96);
const mentor=store.createAccount(admin,{username:"coach-one",role:"coach",password});
const student=store.createAccount(admin,{username:"cad-group",role:"student",workspaceId:"ws-cad",password});
const server=makeServer(store);await new Promise(r=>server.listen(0,"127.0.0.1",r));
const origin="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
async function login(username,viewport){
 const ctx=await browser.newContext({viewport,hasTouch:viewport.width<=1280}),p=await ctx.newPage(),errors=[];
 p.on("pageerror",e=>errors.push(e.message));
 await p.goto(origin);await p.getByLabel("Local account").fill(username);await p.getByLabel("Password",{exact:true}).fill(password);await p.getByRole("button",{name:"Sign in",exact:true}).click();await p.waitForFunction(()=>document.querySelector("#status")?.textContent.includes("Hub confirmed"));return {ctx,p,errors};
}
try{
 const c=await login(mentor.username,{width:1440,height:900}),s=await login(student.username,{width:1280,height:800});
 assert.equal(await s.p.getByRole("button",{name:"Bulk edit tasks",exact:true}).count(),0);
 await c.p.getByLabel("Workspace",{exact:true}).selectOption("ws-cad");await c.p.getByLabel("Project",{exact:true}).selectOption("p27-design");
 const tasks=store.records().filter(r=>r.kind==="task"&&r.workspaceId==="ws-cad"&&r.projectId==="p27-design"),before=store.records();
 assert.ok(tasks.length>1);
 await c.p.getByRole("button",{name:"Bulk edit tasks",exact:true}).click();
 assert.equal(await c.p.getByRole("group",{name:"Select visible tasks"}).getByRole("checkbox").count(),tasks.length);
 await c.p.getByRole("button",{name:"Select all visible"}).click();
 await c.p.getByLabel("Bulk due date change").selectOption("shift");
 await c.p.getByLabel("Bulk due date shift").fill("2");
 await c.p.getByLabel("Bulk assignment").selectOption("account:cad-group");
 await c.p.getByLabel("Bulk project").selectOption("id:p27-build");
 await c.p.getByRole("button",{name:"Review selected changes"}).click();
 await c.p.getByRole("heading",{name:"Review bulk task changes"}).waitFor();
 assert.equal(await c.p.locator(".bulk-review-row").count(),tasks.length);
 assert.deepEqual(store.records(),before); // review has no write side effects
 await c.p.getByRole("button",{name:"Apply bulk changes"}).click();
 await c.p.getByText("Bulk edit confirmed: "+tasks.length+" of "+tasks.length+" tasks updated.").waitFor();
 for(const r of before){const a=store.get(r.id);if(tasks.some(t=>t.id===r.id)){assert.equal(a.rev,r.rev+1);assert.equal(a.projectId,"p27-build");assert.equal(a.owner.username,"cad-group");assert.deepEqual(a.links,r.links);}else assert.deepEqual(a,r);}
 await s.p.locator("#sync-now").click();await s.p.waitForFunction(()=>document.querySelector("#status")?.textContent.includes("Hub confirmed"));
 await s.p.getByRole("button",{name:/Alerts \(/}).waitFor();
 // New optimistic action is rejected in an atomic batch when any chosen rev is stale.
 await c.p.getByLabel("Project",{exact:true}).selectOption("p27-build");
 await c.p.getByRole("button",{name:"Bulk edit tasks",exact:true}).click();
 await c.p.getByRole("button",{name:"Select all visible"}).click();
 await c.p.getByLabel("Bulk due date change").selectOption("clear");
 await c.p.getByRole("button",{name:"Review selected changes"}).click();
 await c.p.getByRole("heading",{name:"Review bulk task changes"}).waitFor();
 const stale=tasks[0],latest=store.get(stale.id);
 const op=store.operate(admin,{opId:"browser-race",epoch:store.epoch(),recordId:stale.id,baseRev:latest.rev,action:"evidence",fields:{evidenceRefs:[{type:"drawing",label:"Fictional",reference:"drawing-1",revision:"A"}]}});assert.equal(op.ok,true);
 const afterRace=store.records();
 await c.p.getByRole("button",{name:"Apply bulk changes"}).click();
 await c.p.getByText(/Batch refused: A selected task changed/).waitFor();
 assert.deepEqual(store.records(),afterRace);
 assert.deepEqual(c.errors,[]);assert.deepEqual(s.errors,[]);
 console.log("PASS actual 96-task browser workflow: Coach filtered multi-select, date shift, eligible assignment, project edit, review before write, same-account alerts, stale atomic refusal, student UI unchanged.");
}finally{await browser.close();await new Promise(r=>server.close(r));store.close();}
