/* SPDX-License-Identifier: GPL-3.0-only */
// Uses the real Hub HTTP entry and same bundled UI under desktop and native
// Android asset-gate origins. Physical Android document picker still pending.
import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import {Store} from "../server/store.js";
import {makeServer} from "../server/index.js";
import {fictionalSample} from "../server/sample.js";
const {chromium}=createRequire(import.meta.url)("playwright"),password="fictional-season-ui-password",HOST="http://appassets.androidplatform.net";
const base=fictionalSample(new Date("2027-01-09T12:00:00Z")),task=base.find(r=>r.id==="b3-software");
const store=new Store(":memory:",{adminPassword:password,demo:true,sampleProvider:()=>[...base,...Array.from({length:96-base.filter(r=>r.kind==="task").length},(_,i)=>({...task,id:"ui-task-"+i,title:"Fictional task "+i,links:i?["ui-task-"+(i-1)]:["b3-sketch"]}))]});
const admin=store.authenticate("coach",password).account;
if(process.env.PLAN_TEST_BACKUP)store.restore(admin,JSON.parse(readFileSync(process.env.PLAN_TEST_BACKUP,"utf8")),"REPLACE TEST DATA");
const coach=store.createAccount(admin,{username:"shop-coach",role:"coach",password}),student=store.createAccount(admin,{username:"cad-group",role:"student",workspaceId:"ws-cad",password}),old=store.records(),season=old.find(r=>r.kind==="season");
const server=makeServer(store);await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:["--no-sandbox"]});
const source=readFileSync(new URL("../android/src/org/team6344/jiggaplan/MainActivity.java",import.meta.url),"utf8"),allowed=new Set([...source.match(/ASSETS\s*=\s*new HashSet<>\(Arrays\.asList\(([\s\S]*?)\)\)/)[1].matchAll(/"([^"]+)"/g)].map(m=>m[1]));
const mime=f=>f.endsWith(".js")?"text/javascript":f.endsWith(".css")?"text/css":f.endsWith(".png")?"image/png":f.endsWith(".webmanifest")?"application/manifest+json":f.endsWith(".txt")?"text/plain":"text/html";
async function session(user,native=false){
 const ctx=await browser.newContext({viewport:native?{width:1280,height:800}:{width:1440,height:900},hasTouch:native,acceptDownloads:true}),p=await ctx.newPage(),errors=[];
 p.on("pageerror",e=>errors.push(e.message));if(native){
  await ctx.route(HOST+"/**",async route=>{const f=new URL(route.request().url()).pathname.slice(1)||"index.html";if(!allowed.has(f))return route.fulfill({status:404,body:""});return route.fulfill({status:200,contentType:mime(f),body:(process.env.PLAN_APK?execFileSync("unzip",["-p",process.env.PLAN_APK,"assets/www/"+f]):readFileSync(new URL(f==="license.txt"?"../LICENSE":f==="notice.txt"?"../NOTICE.md":"../web/"+f,import.meta.url)))});});
  await ctx.route(origin+"/api/**",async route=>{const req=route.request(),headers=await req.allHeaders(),response=await fetch(req.url(),{method:req.method(),headers:{origin:HOST,...(headers.authorization?{authorization:headers.authorization}:{}),...(headers["content-type"]?{"content-type":headers["content-type"]}:{})},...(req.postData()?{body:req.postData()}:{})});return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())});});
 }
 await p.goto(native?HOST+"/":origin);if(native)await p.getByLabel("Hub address").fill(origin);
 await p.getByLabel("Local account").fill(user);await p.getByLabel("Password",{exact:true}).fill(password);await p.getByRole("button",{name:"Sign in",exact:true}).click();
 await settled(p);return {ctx,p,errors};
}
const settled=p=>p.waitForFunction(()=>document.querySelector("#status").textContent.includes("Hub confirmed")&&!document.querySelector("#sync-now").disabled);
try{
 const desk=await session(coach.username),tablet=await session(coach.username,true),group=await session(student.username,true);
 await desk.p.getByRole("button",{name:"Planning",exact:true}).click();
 await desk.p.getByRole("heading",{name:"Season templates",exact:true}).waitFor();
 await desk.p.getByLabel("Source season",{exact:true}).selectOption(season.id);await desk.p.getByLabel("Source anchor date").fill("2027-01-09");
 const downloaded=desk.p.waitForEvent("download");await desk.p.getByRole("button",{name:"Export season template"}).click();
 const file=await downloaded;assert.equal(file.suggestedFilename(),"JiggaPlan-season-template.json");const bytes=readFileSync(await file.path()),template=JSON.parse(bytes);
 assert.equal(template.records.filter(r=>r.kind==="task").length,96);
 await tablet.p.getByRole("button",{name:"Planning",exact:true}).click();
 await tablet.p.getByLabel("Season template file").setInputFiles({name:"season-template.json",mimeType:"application/json",buffer:bytes});
 await tablet.p.getByLabel("New season title").fill("2028 fictional practice season");await tablet.p.getByLabel("New anchor date").fill("2028-01-15");
 await tablet.p.getByRole("button",{name:"Preview new season"}).click();
 await tablet.p.getByText("96 tasks",{exact:false}).last().waitFor();
 const create=tablet.p.getByRole("button",{name:"Create new season",exact:true});assert.equal(await create.isDisabled(),true);
 assert.equal(store.records().length,old.length);
 // Modifying a field invalidates the preview, requiring a new Hub preview.
 await tablet.p.getByLabel("New season title").fill("2028 revised fictional season");assert.equal(await create.count(),0);
 await tablet.p.getByRole("button",{name:"Preview new season"}).click();await create.waitFor();
 await tablet.p.getByLabel("Confirm creation of a new season").check();await create.click();
 await settled(tablet.p);await tablet.p.getByText("Created 2028 revised fictional season on the Hub.",{exact:false}).waitFor();
 const created=store.records().find(r=>r.kind==="season"&&r.title==="2028 revised fictional season");assert.ok(created);
 await tablet.p.getByLabel("Season",{exact:true}).waitFor();assert.equal(await tablet.p.getByLabel("Season",{exact:true}).inputValue(),created.id);
 assert.equal(store.records().filter(r=>r.kind==="task"&&r.seasonId===created.id).length,96);
 assert.deepEqual(old,old.map(r=>store.get(r.id)));assert.deepEqual(store.account(student.username),student);
 // Student still sees only its old workspace/season and no template UI.
 await group.p.locator("#sync-now").click();await settled(group.p);
 assert.equal(await group.p.getByRole("button",{name:"Planning",exact:true}).count(),0);
 assert.equal(await group.p.getByRole("button",{name:"Settings",exact:true}).count(),0);
 assert.equal(await group.p.getByLabel("Season",{exact:true}).count(),0);
 assert.equal(await group.p.locator(".board [data-record-id]").count(),old.filter(r=>r.kind==="task"&&r.workspaceId==="ws-cad"&&!r.isIdea).length);
 // Admin Settings also exposes the same panel, source and new season choices.
 const a=await session("coach");await a.p.getByRole("button",{name:"Settings",exact:true}).click();
 await a.p.getByRole("heading",{name:"Season templates",exact:true}).waitFor();await a.p.getByLabel("Source season",{exact:true}).selectOption(created.id);
 for(const s of [desk,tablet,group,a])assert.deepEqual(s.errors,[]);
 console.log("PASS actual desktop export, Android-origin import/preview invalidation/confirm, 96 fresh tasks and selected new board, existing records and student scope preserved, Admin panel");
}finally{await browser.close();await new Promise(r=>server.close(r));store.close();}
