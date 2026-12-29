/* SPDX-License-Identifier: GPL-3.0-only */
// Model the native WebView URL gate with real APK assets, not the Hub's
// static-file server (which historically hid a missing Android allowlist entry).
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {createRequire} from "node:module";
import {Store} from "../server/store.js";
import {makeServer} from "../server/index.js";
const require=createRequire(import.meta.url);
const {chromium}=require("playwright");
const HOST="http://appassets.androidplatform.net";
const source=root=>readFileSync(new URL("android/src/org/team6344/jiggaplan/MainActivity.java",root),"utf8");
const paths=root=>new Set([...source(root).match(/ASSETS\s*=\s*new HashSet<>\(Arrays\.asList\(([\s\S]*?)\)\)/)[1].matchAll(/"([^"]+)"/g)].map(m=>m[1]));
const prior=new URL("../../v11/",import.meta.url),current=new URL("../",import.meta.url);
const oldApk=process.env.PLAN_BROKEN_APK,newApk=process.env.PLAN_FIXED_APK;
assert.ok(oldApk&&newApk,"Specify old and fixed APK paths");
const oldAssets=new Map(),newAssets=new Map();
function fromApk(apk,cache,path){if(!cache.has(path))cache.set(path,execFileSync("unzip",["-p",apk,"assets/www/"+path]));return cache.get(path);}
const fixedAllowed=paths(current),priorAllowed=paths(prior),oldAllowed=new Set([...fixedAllowed].filter(f=>!["alerts.js","assets/icon-192.png","assets/icon-512.png","assets/icon-maskable-512.png"].includes(f)));
const mime=f=>f.endsWith(".js")?"text/javascript":f.endsWith(".css")?"text/css":f.endsWith(".png")?"image/png":f.endsWith(".webmanifest")?"application/manifest+json":f.endsWith(".txt")?"text/plain":"text/html";
const password="fictional-android-boot-test",store=new Store(":memory:",{adminPassword:password,demo:true}),server=makeServer(store);
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const origin="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox"]});
try{
 const context=await browser.newContext({viewport:{width:1280,height:800},hasTouch:true}),page=await context.newPage(),errors=[],blocked=[];
 page.on("pageerror",e=>errors.push(e.message));
 let mode="prior";
 await context.route(HOST+"/**",async route=>{
    const f=new URL(route.request().url()).pathname.slice(1)||"index.html";
    const allowed=mode==="prior"?priorAllowed:mode==="broken"?oldAllowed:fixedAllowed;
    if(!allowed.has(f)){blocked.push(f);return route.fulfill({status:404,contentType:"text/plain",body:""});}
    const body=mode==="prior"?readFileSync(new URL(f==="license.txt"?"LICENSE":f==="notice.txt"?"NOTICE.md":"web/"+f,prior)):mode==="broken"?fromApk(oldApk,oldAssets,f):fromApk(newApk,newAssets,f);
    return route.fulfill({status:200,contentType:mime(f),body});
 });
 // Browser private-network rules differ from native WebView. Forward only the
 // test Hub's own API, preserving origin and authorization headers.
 let offline=false;
 await context.route(origin+"/api/**",async route=>{
  if(offline)return route.abort("failed");
  const request=route.request(),headers=await request.allHeaders();
  const response=await fetch(request.url(),{method:request.method(),headers:{origin:HOST,...(headers.authorization?{authorization:headers.authorization}:{}),...(headers["content-type"]?{"content-type":headers["content-type"]}:{})},...(request.postData()?{body:request.postData()}:{})});
  return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())});
 });
 const settled=()=>page.waitForFunction(()=>document.querySelector("#status")?.textContent.includes("Hub confirmed"));
 await page.goto(HOST+"/");await page.getByLabel("Hub address").fill(origin);await page.getByLabel("Local account").fill("coach");await page.getByLabel("Password",{exact:true}).fill(password);await page.getByRole("button",{name:"Sign in",exact:true}).click();await settled();
 const key=await page.evaluate(()=>JSON.parse(localStorage.getItem("jiggaplan.active.v1")).key),before=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
 assert.ok(before.token);assert.ok(before.records.length);console.log("PASS signed-in Beta 11.1 native-origin session");
 mode="broken";blocked.length=0;await page.reload();await page.waitForTimeout(500);
 assert.ok(blocked.includes("alerts.js"));assert.equal(await page.locator("#shell").isVisible(),false);assert.equal(await page.locator("#login").isVisible(),false);
 console.log("REPRODUCED original Beta 12: alerts.js rejected, login and shell hidden");
 mode="fixed";blocked.length=0;offline=true;await page.reload();await page.locator("#shell").waitFor({state:"visible"});await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("Offline"));
 const after=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
 assert.equal(after.token,before.token);assert.deepEqual(after.records,before.records);assert.deepEqual(after.queue,before.queue);assert.deepEqual(blocked,[]);assert.deepEqual(errors,[]);
 console.log("PASS corrected APK native-origin upgrade opens cached board offline without clearing session or data");
 offline=false;await page.locator("#sync-now").click();await settled();await page.getByRole("button",{name:"Alerts",exact:true}).click();await page.getByText("No new alerts.",{exact:false}).waitFor();
 console.log("PASS corrected APK synchronizes with unchanged Beta 12 Hub and opens Alerts");
 const fresh=await browser.newContext({viewport:{width:800,height:1280},hasTouch:true}),p=await fresh.newPage();
 await fresh.route(HOST+"/**",async route=>{const f=new URL(route.request().url()).pathname.slice(1)||"index.html";return fixedAllowed.has(f)?route.fulfill({status:200,contentType:mime(f),body:fromApk(newApk,newAssets,f)}):route.fulfill({status:404,body:""});});
 await p.goto(HOST+"/");await p.getByRole("heading",{name:"Connect to your local Hub"}).waitFor();await p.getByLabel("Hub address").waitFor();console.log("PASS corrected APK cold startup renders login on portrait tablet");
}finally{await browser.close();await new Promise(r=>server.close(r));store.close();}
