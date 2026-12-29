/* SPDX-License-Identifier: GPL-3.0-only */
// Actual shared UI from desktop browser and simulated Android WebView origin;
// requests use the real local Hub API. Requires Playwright and Chromium.
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {Store} from "../server/store.js";
import {makeServer} from "../server/index.js";
const {chromium}=createRequire(import.meta.url)("playwright"),password="fictional-alert-ui-password",host="http://appassets.androidplatform.net";
const store=new Store(":memory:",{adminPassword:password,demo:true}),admin=store.authenticate("coach",password).account;
store.createAccount(admin,{username:"cad-group",role:"student",workspaceId:"ws-cad",password});
store.createAccount(admin,{username:"mech-group",role:"student",workspaceId:"ws-mechanical",password});
const server=makeServer(store);await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:["--no-sandbox"]});
let n=0;
const op=(recordId,action,fields)=>{const result=store.operate(admin,{opId:"ui-alert-"+(++n),recordId,baseRev:store.get(recordId)?.rev||0,action,fields,epoch:store.epoch()});assert.equal(result.ok,true,result.error);};
function newAssignment(id,title){
 op(id,"create",{kind:"task",title,seasonId:"season-demo",workspaceId:"ws-cad",projectId:"demo-build",acceptance:"Test only",ownershipChoice:"unassigned"});
 op(id,"assign",{owner:{type:"workspace",workspaceId:"ws-cad"}});
}
const assetSource=readFileSync(new URL("../android/src/org/team6344/jiggaplan/MainActivity.java",import.meta.url),"utf8"),allowed=new Set([...assetSource.match(/ASSETS\s*=\s*new HashSet<>\(Arrays\.asList\(([\s\S]*?)\)\)/)[1].matchAll(/"([^"]+)"/g)].map(m=>m[1]));
const mime=f=>f.endsWith(".js")?"text/javascript":f.endsWith(".css")?"text/css":f.endsWith(".png")?"image/png":f.endsWith(".webmanifest")?"application/manifest+json":f.endsWith(".txt")?"text/plain":"text/html";
async function session(username,native=false){
 const ctx=await browser.newContext({viewport:native?{width:1280,height:800}:{width:1440,height:900},hasTouch:native}),p=await ctx.newPage(),errors=[],state={offline:false};
 p.on("pageerror",e=>errors.push(e.message));
 if(native){
  await ctx.route(host+"/**",async route=>{
   const f=new URL(route.request().url()).pathname.slice(1)||"index.html";if(!allowed.has(f))return route.fulfill({status:404,body:""});
   const body=process.env.PLAN_APK?execFileSync("unzip",["-p",process.env.PLAN_APK,"assets/www/"+f]):readFileSync(new URL(f==="license.txt"?"../LICENSE":f==="notice.txt"?"../NOTICE.md":"../web/"+f,import.meta.url));
   return route.fulfill({status:200,contentType:mime(f),body});
  });
  // Simulate Android network gate on the test Hub only; desktop private-network
  // restrictions differ from the actual WebView. Preserve auth and Origin.
  await ctx.route(origin+"/api/**",async route=>{
   if(state.offline)return route.abort("failed");
   const req=route.request(),headers=await req.allHeaders(),response=await fetch(req.url(),{method:req.method(),headers:{origin:host,...(headers.authorization?{authorization:headers.authorization}:{}),...(headers["content-type"]?{"content-type":headers["content-type"]}:{})},...(req.postData()?{body:req.postData()}:{})});
   return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())});
  });
 }
 await p.goto(native?host+"/":origin);if(native)await p.getByLabel("Hub address").fill(origin);
 await p.getByLabel("Local account").fill(username);await p.getByLabel("Password",{exact:true}).fill(password);await p.getByRole("button",{name:"Sign in",exact:true}).click();
 const result={ctx,p,errors,state};await settled(result);return result;
}
const settled=async ({p})=>{await p.waitForFunction(()=>document.querySelector("#status").textContent.includes("Hub confirmed")&&!document.querySelector("#sync-now").disabled);};
async function sync(s){await s.p.locator("#sync-now").click();await settled(s);}
async function count(s,n){await s.p.waitForFunction(n=>document.querySelector("#alerts-button").textContent===(n?"Alerts ("+n+")":"Alerts"),n);}
async function close(s){await s.p.getByRole("button",{name:"Close dialog"}).click();}
try{
 // Browser sees a new assignment. Tablet signs in for the first time after
 // this event, proving notifications are not derived from per-device history.
 const desktop=await session("cad-group"),other=await session("mech-group");
 newAssignment("cross-alert","Fictional shared notification");await sync(desktop);await count(desktop,1);
 const tablet=await session("cad-group",true);await count(tablet,1);
 await sync(other);await count(other,0);
 await tablet.p.locator("#alerts-button").click();await tablet.p.getByText("Fictional shared notification",{exact:true}).last().waitFor();
 tablet.state.offline=true;await tablet.p.getByRole("button",{name:"Mark read",exact:true}).click();await count(tablet,0);await tablet.p.waitForFunction(()=>document.querySelector("#status").textContent.includes("Offline"));
 // Reopen the simulated WebView while offline; queued read remains durable.
 await tablet.p.reload();await tablet.p.locator("#shell").waitFor({state:"visible"});await count(tablet,0);
 await sync(desktop);await count(desktop,1);
 tablet.state.offline=false;await sync(tablet);await sync(desktop);await count(desktop,0);
 newAssignment("cross2","Fictional later notification");await sync(desktop);await count(desktop,1);await sync(tablet);await count(tablet,1);
 await desktop.p.locator("#alerts-button").click();await desktop.p.getByRole("button",{name:"Mark all read"}).click();await settled(desktop);await count(desktop,0);await close(desktop);
 await sync(tablet);await count(tablet,0);
 // New sign-in on a third device sees both shared read acknowledgements.
 const fresh=await session("cad-group",true);await count(fresh,0);await fresh.p.locator("#alerts-button").click();for(const title of ["Fictional shared notification","Fictional later notification"]){const row=fresh.p.locator(".alert-row").filter({hasText:title});assert.equal(await row.getByRole("button",{name:"Open task",exact:true}).count(),1);}await close(fresh);
 // Revoked scope hides all prior alerts after sync, including the open modal.
 store.editAccount(admin,{username:"cad-group",role:"student",workspaceId:"ws-mechanical"});await sync(tablet);await count(tablet,0);
 await tablet.p.locator("#alerts-button").click();await tablet.p.getByText("No new alerts.",{exact:false}).waitFor();
 for(const s of [desktop,tablet,fresh,other])assert.deepEqual(s.errors,[]);
 console.log("PASS desktop + simulated Android asset gate; fresh device receives shared alert; offline read survives reload and syncs; read-all, third device, other account, scope revocation");
}finally{await browser.close();await new Promise(r=>server.close(r));store.close();}
