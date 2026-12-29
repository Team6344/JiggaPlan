/* SPDX-License-Identifier: GPL-3.0-only */
// Real screenshots from a throwaway local Hub; date/project labels are fictionalized.
// CHROMIUM_PATH=/path/chrome-headless-shell PLAN_TEST_BACKUP=/path/proposed-backup.json node --experimental-sqlite tests/release-screenshots.mjs
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {mkdtempSync,readFileSync,rmSync,mkdirSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {Store} from "../server/store.js";
import {makeServer} from "../server/index.js";
const {chromium}=createRequire(import.meta.url)("playwright");
const password="fictional-screenshot-only-passphrase",root=mkdtempSync(join(tmpdir(),"jiggaplan-screens-"));
const output=process.env.SCREENSHOT_DIR||"docs/screenshots";mkdirSync(output,{recursive:true});
const store=new Store(join(root,"jiggaplan.sqlite"),{adminPassword:password,bootstrapUsername:"admin-demo",demo:true,alertDay:()=>"2027-01-16"});
const admin=store.authenticate("admin-demo",password).account;
const original=readFileSync(process.env.PLAN_TEST_BACKUP,"utf8");
const fictional=JSON.parse(original.replaceAll("2027 BIOCORE — proposed season plan","2027 fictional practice season").replaceAll("BIOCORE","practice game").replaceAll("Jackson","District A").replaceAll("Oakland University","District B").replaceAll("Oakland","District B"));
store.restore(admin,fictional,"REPLACE TEST DATA");
assert.equal(store.records().filter(r=>r.kind==="task").length,96);
let seq=0;
function op(id,action,fields={},actor=admin){const task=store.get(id);const result=store.operate(actor,{opId:"screens-"+(++seq),epoch:store.epoch(),recordId:id,baseRev:task.rev,action,fields,reviewBasis:Object.fromEntries(task.links.map(k=>[k,store.get(k).rev]))});assert.equal(result.ok,true,id+" "+action+": "+result.error);return result;}
for(const r of store.records().filter(r=>r.kind==="task"&&r.id!=="t27-c02"&&r.id!=="t27-c04"))op(r.id,"assign",{owner:{type:"workspace",workspaceId:r.workspaceId}});
function start(id){op(id,"start");}
function checks(id,n){for(let i=0;i<n;i++)op(id,"checklist",{checklistIndex:i,checked:true});}
function finish(id,approve=true){start(id);checks(id,store.get(id).checklist.length);if(store.get(id).requiresReview){op(id,"submit");if(approve)op(id,"approve");}else op(id,"complete");}
for(const id of ["t27-s01","t27-s02","t27-s03","t27-c01","t27-m01","t27-e01","t27-p01"])finish(id);
finish("t27-b01",false);
start("t27-c02");checks("t27-c02",1);
start("t27-m02");checks("t27-m02",2);
const coach=store.createAccount(admin,{username:"coach-demo",role:"coach",password});
const cad=store.createAccount(admin,{username:"cad-group",role:"student",workspaceIds:["ws-cad"],password});
const tech=store.createAccount(admin,{username:"technical-lead",role:"student",workspaceIds:["ws-cad","ws-mechanical","ws-electrical","ws-strategy","ws-programming"],password});
const biz=store.createAccount(admin,{username:"business-lead",role:"student",workspaceIds:["ws-business","ws-fundraising","ws-marketing"],password});
op("t27-c02","assign",{owner:{type:"account",workspaceId:"ws-cad",username:cad.username}});
op("t27-c04","assign",{owner:{type:"workspace",workspaceId:"ws-cad"}});
const server=makeServer(store);await new Promise(r=>server.listen(0,"127.0.0.1",r));
const origin="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
const errors=[];
async function login(username,viewport){
 const ctx=await browser.newContext({viewport,deviceScaleFactor:1,hasTouch:viewport.width<=1280,acceptDownloads:true});
 const p=await ctx.newPage();p.on("pageerror",e=>errors.push(username+": "+e.message));
 await p.clock.setFixedTime(new Date("2027-01-16T14:20:00Z"));
 await p.goto(origin);await p.getByLabel("Local account").fill(username);await p.getByLabel("Password",{exact:true}).fill(password);
 await p.getByRole("button",{name:"Sign in",exact:true}).click();await settled(p);return{ctx,p};
}
async function settled(p){await p.waitForFunction(()=>document.querySelector("#status")?.textContent.includes("Hub confirmed")&&!document.querySelector("#sync-now").disabled);}
async function sync(p){await p.locator("#sync-now").click();await settled(p);}
async function top(p){await p.evaluate(()=>window.scrollTo(0,0));}
async function snap(p,name){await p.waitForTimeout(180);await p.screenshot({path:join(output,name+".png"),animations:"disabled",fullPage:false});console.log("SCREEN",name);}
async function nav(p,name){await p.getByRole("button",{name,exact:true}).click();await top(p);}
async function close(p){await p.getByRole("button",{name:"Close dialog"}).click();}
async function task(p,id){await p.locator('.board [data-record-id="'+id+'"]').click();await p.locator("#modal").waitFor();}
async function scope(p,w,project){await p.getByLabel("Workspace",{exact:true}).selectOption(w);await p.getByLabel("Project",{exact:true}).selectOption(project);await top(p);}
async function scrollPanel(p,heading){const loc=p.getByRole("heading",{name:heading,exact:true});await loc.waitFor();await loc.evaluate(e=>e.scrollIntoView({block:"start"}));}
async function captureOffline(){
 const {p:s,ctx:sc}=await login(cad.username,{width:1280,height:800});await scope(s,"ws-cad","p27-design");await sc.setOffline(true);await s.waitForFunction(()=>document.documentElement.dataset.syncCondition==="offline");await task(s,"t27-c02");await s.getByRole("checkbox",{name:"Compare constraints"}).check();await s.waitForFunction(()=>document.querySelector("#status").textContent.includes("1 queued"));await close(s);await top(s);await snap(s,"17-offline-queued-edit");await sc.setOffline(false);
}
try{
 if(process.env.SCREENSHOT_ONLY==="offline"){await captureOffline();}
 else {
 // An actual wide coach board filtered to kickoff and robot design.
 const {p:c}=await login(coach.username,{width:1440,height:960});
 await scope(c,"","p27-design");await snap(c,"01-coach-board");
 const {p:s,ctx:sc}=await login(cad.username,{width:1280,height:800});await scope(s,"ws-cad","p27-design");await snap(s,"02-cad-student-board");
 await nav(s,"Flow");await s.locator('[data-flow-id="t27-c02"]').getByRole("button",{name:"Focus",exact:true}).click();await s.getByRole("button",{name:"Fullscreen",exact:true}).click();await s.getByRole("button",{name:"Fit",exact:true}).click();await snap(s,"03-student-dependency-flow");await s.getByRole("button",{name:"Exit fullscreen",exact:true}).click();
 await nav(s,"Timeline");await s.getByLabel("Timeline start").fill("2027-01-09");await s.getByLabel("Timeline end").fill("2027-02-07");await s.getByRole("button",{name:"Apply dates"}).click();await top(s);await snap(s,"04-cad-timeline");
 const {p:portrait,ctx:pc}=await login(cad.username,{width:800,height:1280});await scope(portrait,"ws-cad","p27-design");await task(portrait,"t27-c02");await snap(portrait,"05-student-checklist");await close(portrait);
 await nav(portrait,"My Work");await snap(portrait,"06-student-my-work");
 await portrait.getByRole("button",{name:/^Alerts/}).click();await portrait.getByText("Newly assigned",{exact:true}).first().waitFor();await snap(portrait,"07-shared-alerts");await close(portrait);
 await nav(portrait,"Board");await task(portrait,"t27-c02");await portrait.getByRole("button",{name:"Task attachments",exact:true}).click();await portrait.getByText("No uploaded files.").waitFor();await portrait.getByLabel("Choose attachment file").setInputFiles({name:"Practice layout notes.txt",mimeType:"text/plain",buffer:Buffer.from("Fictional layout notes for the training screenshot.\n")});await portrait.getByRole("button",{name:"Upload selected file"}).click();await portrait.getByRole("button",{name:"Task attachments",exact:true}).waitFor();await portrait.getByRole("button",{name:"Task attachments",exact:true}).click();await portrait.getByText("Practice layout notes.txt",{exact:true}).waitFor();await snap(portrait,"08-task-attachments");await close(portrait);
 const {p:t}=await login(tech.username,{width:1280,height:800});await scope(t,"","p27-design");await snap(t,"09-technical-student-view");
 const {p:b}=await login(biz.username,{width:390,height:844});await scope(b,"","p27-operations");await nav(b,"My Work");await snap(b,"10-business-student-phone");
 const {p:r}=await login(coach.username,{width:800,height:1280});await scope(r,"ws-business","p27-operations");await task(r,"t27-b01");await r.getByRole("button",{name:"Approve",exact:true}).waitFor();await r.getByRole("button",{name:"Approve",exact:true}).scrollIntoViewIfNeeded();await snap(r,"11-coach-review");await close(r);
 await sync(c);await scope(c,"ws-cad","p27-design");await c.getByRole("button",{name:"Bulk edit tasks",exact:true}).click();await c.getByRole("button",{name:"Select all visible"}).click();await c.getByLabel("Bulk due date change").selectOption("shift");await c.getByLabel("Bulk due date shift").fill("2");await c.getByRole("button",{name:"Review selected changes"}).click();await c.getByRole("heading",{name:"Review bulk task changes"}).waitFor();await snap(c,"12-coach-bulk-preview");await close(c);
 await nav(r,"Planning");await r.getByLabel("Source anchor date").fill("2027-01-09");const dl=r.waitForEvent("download");await r.getByRole("button",{name:"Export season template"}).click();const downloaded=await dl;const bytes=readFileSync(await downloaded.path());await r.getByLabel("Season template file").setInputFiles({name:"practice-season-template.json",mimeType:"application/json",buffer:bytes});await r.getByLabel("New season title").fill("2028 fictional practice season");await r.getByLabel("New anchor date").fill("2028-01-15");await r.getByRole("button",{name:"Preview new season"}).click();await r.getByText("96 tasks",{exact:false}).last().waitFor();await scrollPanel(r,"Season templates");await snap(r,"13-coach-season-template");
 const {p:a}=await login(admin.username,{width:1440,height:1000});await nav(a,"Settings");await a.getByText("cad-group",{exact:true}).waitFor();await scrollPanel(a,"Local accounts");await snap(a,"14-admin-accounts");
 await a.locator(".row.panel").filter({has:a.getByText("technical-lead",{exact:true})}).getByRole("button",{name:"Edit account",exact:true}).click();await a.getByRole("heading",{name:"Edit account"}).waitFor();await snap(a,"15-admin-role-scope");await close(a);
 await scrollPanel(a,"Attachment storage");await a.getByRole("button",{name:"Refresh attachment storage"}).waitFor();await snap(a,"16-admin-attachment-storage");
 await captureOffline();
 }
 assert.deepEqual(errors,[]);
 console.log("PASS genuine release screenshots using local Hub, 96 fictional tasks, roles and workflows.");
}finally{await browser.close();await new Promise(r=>server.close(r));store.close();rmSync(root,{recursive:true,force:true});}
