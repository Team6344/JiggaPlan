/* SPDX-License-Identifier: GPL-3.0-only */
// Private plan supplied via environment, never included in public source.
import assert from "node:assert/strict";import {readFileSync} from "node:fs";import {chromium} from "playwright";import {Store} from "../server/store.js";import {makeServer} from "../server/index.js";
const pass="fictional-browser-pass",store=new Store(":memory:",{adminPassword:pass,demo:true}),admin=store.authenticate("coach",pass).account;
store.restore(admin,JSON.parse(readFileSync(process.env.PLAN_TEST_BACKUP)),"REPLACE TEST DATA");const tasks=store.records().filter(r=>r.kind==="task");assert.equal(tasks.length,96);const server=makeServer(store);await new Promise(r=>server.listen(0,"127.0.0.1",r));const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
function contrast(rgb1,rgb2){const lum=a=>a.map(n=>{n/=255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4;}).reduce((sum,n,i)=>sum+n*[.2126,.7152,.0722][i],0);const a=lum(rgb1),b=lum(rgb2);return(Math.max(a,b)+.05)/(Math.min(a,b)+.05);}
async function colorMap(p,selector){const entries=await p.locator(selector).evaluateAll(els=>els.map(x=>[x.dataset.workspaceId,getComputedStyle(x).getPropertyValue("--workspace-color").trim()]));return new Map(entries);}
const waitState=(p,s)=>p.waitForFunction(s=>document.documentElement.dataset.syncCondition===s,s);
const sync=p=>p.getByRole("button",{name:"Sync now",exact:true}).click();
try{
 for(const viewport of [{width:1280,height:800},{width:800,height:1280},{width:390,height:844},{width:1440,height:900}]){
 const ctx=await browser.newContext({viewport,hasTouch:true,isMobile:viewport.width===390});const p=await ctx.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));await p.goto("http://127.0.0.1:"+server.address().port);await p.getByLabel("Local account").fill("coach");await p.getByLabel("Password",{exact:true}).fill(pass);await p.getByRole("button",{name:"Sign in",exact:true}).click();await p.locator("#status").getByText(/Hub confirmed/).waitFor();await waitState(p,"normal");
 const board=await colorMap(p,".board .record[data-workspace-id]");assert.equal(board.size,8);assert.equal(new Set(board.values()).size,8);await p.getByRole("button",{name:"Timeline",exact:true}).click();assert.deepEqual(await colorMap(p,".timeline-continuous tbody th[data-workspace-id]"),board);
 await p.getByRole("button",{name:"Flow",exact:true}).click();assert.deepEqual(await colorMap(p,".flow-card"),board);
 const dims=await p.locator(".flow-card").evaluateAll(els=>els.map(e=>{const b=e.getBoundingClientRect(),title=e.querySelector("strong"),r=e.querySelector(".row").getBoundingClientRect(),style=getComputedStyle(e);return {w:b.width,h:b.height,x:b.x,y:b.y,buttonBottom:r.bottom,bottom:b.bottom,text:getComputedStyle(title).color,bg:style.backgroundColor,font:getComputedStyle(title).fontSize,label:e.querySelector(".workspace-label")?.textContent,button:getComputedStyle(e.querySelector("button")).minHeight};}));
 assert.ok(dims.every(d=>d.w===264&&d.h<=195&&d.buttonBottom<=d.bottom&&parseFloat(d.font)>=19&&parseFloat(d.button)>=44&&d.label));assert.ok(dims.every(d=>contrast(d.text.match(/\d+/g).slice(0,3).map(Number),d.bg.match(/\d+/g).slice(0,3).map(Number))>=4.5));
 for(let i=0;i<dims.length;i++)for(let j=i+1;j<dims.length;j++){const a=dims[i],b=dims[j];assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,"flow card overlap");}
 console.log("Flow",viewport.width,viewport.height,"8 workspace accents, width",dims[0].w,"height range",Math.min(...dims.map(d=>d.h)),Math.max(...dims.map(d=>d.h)),"mean",Math.round(dims.reduce((a,d)=>a+d.h,0)/dims.length));
 if(process.env.PRIVATE_SCREENSHOT_DIR&&viewport.width===1280)await p.screenshot({path:process.env.PRIVATE_SCREENSHOT_DIR+"/flow-private.png"});
 await p.getByRole("button",{name:"Fullscreen",exact:true}).click();await ctx.setOffline(true);await waitState(p,"offline");assert.equal(await p.locator("#flow-sync-indicator").textContent(),"Offline");assert.ok(await p.evaluate(()=>getComputedStyle(document.body,"::after").boxShadow.includes("255, 155, 53")));
 await p.locator(".flow-card").first().getByRole("button",{name:"Open",exact:true}).click();assert.equal(await p.locator("#modal-sync-indicator").textContent(),"Offline");assert.ok(await p.locator("dialog").evaluate(el=>getComputedStyle(el,"::backdrop").boxShadow.includes("255, 155, 53")));await p.getByRole("button",{name:"Close dialog"}).click();
 await p.route("**/api/me",route=>route.fulfill({status:500,json:{error:"test Hub error"}}));await ctx.setOffline(false);await waitState(p,"error");assert.ok(await p.locator("#flow-sync-indicator").textContent().then(t=>t.includes("Sync error")));assert.ok(await p.evaluate(()=>getComputedStyle(document.body,"::after").boxShadow.includes("255, 77, 99")));
 await p.unroute("**/api/me");await p.getByRole("button",{name:"Exit fullscreen",exact:true}).click();await sync(p);await waitState(p,"normal");assert.equal(await p.evaluate(()=>getComputedStyle(document.body,"::after").content),"none");
 await p.route("**/api/pull?**",route=>route.fulfill({status:200,body:"not-json"}));await sync(p);await waitState(p,"error");await p.unroute("**/api/pull?**");await sync(p);await waitState(p,"normal");
 await p.route("**/api/pull?**",route=>route.abort("failed"));await sync(p);await waitState(p,"offline");await p.unroute("**/api/pull?**");await sync(p);await waitState(p,"normal");
 // Held ordinary poll remains normal; after auth denial it becomes red and fails closed.
 let release;const held=new Promise(r=>release=r);await p.route("**/api/me",async route=>{await held;await route.continue();});await sync(p);await delay(100);assert.equal(await p.evaluate(()=>document.documentElement.dataset.syncCondition),"normal");release();await p.locator("#status").getByText(/Hub confirmed/).waitFor();await p.unroute("**/api/me");
 await p.route("**/api/me",route=>route.fulfill({status:403,json:{error:"test revoked"}}));await sync(p);await waitState(p,"error");assert.equal(await p.locator(".flow-card,.board .record").count(),0);assert.deepEqual(errors,[]);await ctx.close();
 }
 console.log("PASS compact adaptive Flow, consistent workspace accents, contrast and red/orange recovery in normal/fullscreen/modal across four viewports");
}finally{await browser.close();server.close();}
