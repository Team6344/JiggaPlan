/* SPDX-License-Identifier: GPL-3.0-only */
// Real browser and model of packaged WebView asset origin/native SAF bridge.
// Physical Android picker and filesystem remain a manual verification.
import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {Store} from "../server/store.js";
import {makeServer} from "../server/index.js";
const {chromium}=createRequire(import.meta.url)("playwright"),password="fictional-attachment-ui-password",host="http://appassets.androidplatform.net",root=mkdtempSync(join(tmpdir(),"plan-attach-ui-"));
const store=new Store(join(root,"jiggaplan.sqlite"),{adminPassword:password,demo:true}),admin=store.authenticate("coach",password).account;
store.createAccount(admin,{username:"cad-student",role:"student",workspaceId:"ws-cad",password});
store.createAccount(admin,{username:"mech-student",role:"student",workspaceId:"ws-mechanical",password});
const server=makeServer(store);await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:["--no-sandbox"]});
const assetSource=readFileSync(new URL("../android/src/org/team6344/jiggaplan/MainActivity.java",import.meta.url),"utf8"),allowed=new Set([...assetSource.match(/ASSETS\s*=\s*new HashSet<>\(Arrays\.asList\(([\s\S]*?)\)\)/)[1].matchAll(/"([^"]+)"/g)].map(m=>m[1]));
const mime=f=>f.endsWith(".js")?"text/javascript":f.endsWith(".css")?"text/css":f.endsWith(".png")?"image/png":f.endsWith(".webmanifest")?"application/manifest+json":f.endsWith(".txt")?"text/plain":"text/html";
async function session(username,native=false){
 const ctx=await browser.newContext({acceptDownloads:true,viewport:native?{width:1280,height:800}:{width:1440,height:900},hasTouch:native}),p=await ctx.newPage(),errors=[],state={offline:false};p.on("pageerror",e=>errors.push(e.message));
 if(native){
  await ctx.addInitScript(()=>{window.captured=[];window.JiggaPlanNative={beginBinarySave(name,size){window.captured=[];window.saveInfo={name,size};setTimeout(()=>window.dispatchEvent(new Event("jiggaplan-binary-ready")),10);return true;},saveBinaryChunk(s){window.captured.push(...Array.from(atob(s),v=>v.charCodeAt(0)));return true;},finishBinarySave(){window.saved=true;return window.captured.length===window.saveInfo.size;},abortBinarySave(){window.aborted=true;}};});
  await ctx.route(host+"/**",async route=>{
   const f=new URL(route.request().url()).pathname.slice(1)||"index.html";if(!allowed.has(f))return route.fulfill({status:404,body:""});
   const body=(process.env.PLAN_APK?execFileSync("unzip",["-p",process.env.PLAN_APK,"assets/www/"+f]):readFileSync(new URL(f==="license.txt"?"../LICENSE":f==="notice.txt"?"../NOTICE.md":"../web/"+f,import.meta.url)));
   return route.fulfill({status:200,contentType:mime(f),body});
  });
  await ctx.route(origin+"/api/**",async route=>{
   if(state.offline)return route.abort("failed");
   const req=route.request(),headers=await req.allHeaders(),payload=req.postDataBuffer(),response=await fetch(req.url(),{method:req.method(),headers:{origin:host,...(headers.authorization?{authorization:headers.authorization}:{}),...(headers["content-type"]?{"content-type":headers["content-type"]}:{})},...(payload?{body:payload}:{})});
   return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())});
  });
 }
 await p.goto(native?host+"/":origin);if(native)await p.getByLabel("Hub address").fill(origin);
 await p.getByLabel("Local account").fill(username);await p.getByLabel("Password",{exact:true}).fill(password);await p.getByRole("button",{name:"Sign in",exact:true}).click();
 const result={p,ctx,errors,state};await settled(result);return result;
}
const settled=async ({p})=>p.waitForFunction(()=>document.querySelector("#status").textContent.includes("Hub confirmed")&&!document.querySelector("#sync-now").disabled);
const sync=async s=>{await s.p.locator("#sync-now").click();await settled(s);};
const open=async s=>{await s.p.getByText("Finish bracket drawing",{exact:true}).first().click();await s.p.getByRole("button",{name:"Task attachments",exact:true}).click();};
const close=async s=>s.p.getByRole("button",{name:"Close dialog"}).click();
const bytes=Buffer.from("fictional proof file content\n");
try{
 const desktop=await session("cad-student"),native=await session("cad-student",true),other=await session("mech-student");
 await open(desktop);await desktop.p.getByText("No uploaded files.").waitFor();
 await desktop.p.getByLabel("Choose attachment file").setInputFiles({name:"Drawing notes.txt",mimeType:"text/plain",buffer:bytes});
 await desktop.p.getByRole("button",{name:"Upload selected file"}).click();
 await desktop.p.getByRole("button",{name:"Task attachments",exact:true}).waitFor();await desktop.p.getByRole("button",{name:"Task attachments",exact:true}).click();
 await desktop.p.getByText("Drawing notes.txt",{exact:true}).waitFor();
 const pending=desktop.p.waitForEvent("download");await desktop.p.getByRole("button",{name:"Download Drawing notes.txt"}).click();
 assert.deepEqual(readFileSync(await(await pending).path()),bytes);
 await sync(native);await open(native);
 await native.p.getByText("Drawing notes.txt",{exact:true}).waitFor();
 await native.p.getByRole("button",{name:"Download Drawing notes.txt"}).click();
 await native.p.waitForFunction(()=>window.saved===true);assert.deepEqual(Buffer.from(await native.p.evaluate(()=>window.captured)),bytes);
 assert.equal(await native.p.evaluate(()=>JSON.stringify(localStorage).includes("fictional proof file content")),false);
 await native.p.getByLabel("Choose attachment file").setInputFiles({name:"Native notes.txt",mimeType:"text/plain",buffer:bytes});
 await native.p.getByRole("button",{name:"Upload selected file"}).click();
 await native.p.getByRole("button",{name:"Task attachments",exact:true}).waitFor();await native.p.getByRole("button",{name:"Task attachments",exact:true}).click();
 await native.p.getByText("Native notes.txt",{exact:true}).waitFor();
 native.state.offline=true;await native.p.getByRole("button",{name:"Download Drawing notes.txt"}).click();await native.p.getByText(/Failed to fetch|NetworkError|Connect and synchronize|Load failed/i).waitFor();assert.equal(await native.p.evaluate(()=>window.aborted),true);
 assert.equal(await other.p.getByText("Finish bracket drawing",{exact:true}).count(),0);
 await close(desktop);await sync(desktop);await open(desktop);await desktop.p.getByRole("button",{name:"Remove Drawing notes.txt"}).click({trial:true});
 desktop.p.once("dialog",d=>d.accept());await desktop.p.getByRole("button",{name:"Remove Drawing notes.txt"}).click();
 await desktop.p.getByRole("button",{name:"Task attachments",exact:true}).waitFor();await desktop.p.getByRole("button",{name:"Task attachments",exact:true}).click();await desktop.p.getByText("Native notes.txt",{exact:true}).waitFor();assert.equal(await desktop.p.getByText("Drawing notes.txt",{exact:true}).count(),0);
 for(const s of [desktop,native,other])assert.deepEqual(s.errors,[]);
 console.log("PASS real browser upload/download/remove and modeled Android-origin authenticated upload/download via bounded SAF bridge; offline transfer abort; no file bytes in sync cache; scope isolation");
}finally{await browser.close();await new Promise(r=>server.close(r));store.close();rmSync(root,{recursive:true,force:true});}
