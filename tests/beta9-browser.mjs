/* SPDX-License-Identifier: GPL-3.0-only */
// Private 96-task plan supplied only at runtime; this file contains no team data.
import assert from "node:assert/strict";import {readFileSync} from "node:fs";import {chromium} from "playwright";import {Store} from "../server/store.js";import {makeServer} from "../server/index.js";
const pass="fictional-browser-pass",store=new Store(":memory:",{adminPassword:pass,demo:true}),admin=store.authenticate("coach",pass).account;
store.restore(admin,JSON.parse(readFileSync(process.env.PLAN_TEST_BACKUP)),"REPLACE TEST DATA");
const tasks=store.records().filter(r=>r.kind==="task");assert.equal(tasks.length,96);const server=makeServer(store);await new Promise(r=>server.listen(0,"127.0.0.1",r));const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
try{
 for(const viewport of [{width:1280,height:800},{width:800,height:1280},{width:390,height:844},{width:1440,height:900}]){
 const ctx=await browser.newContext({viewport,hasTouch:true,isMobile:viewport.width===390});const p=await ctx.newPage(),errs=[];p.on("pageerror",e=>errs.push(e.message));await p.goto("http://127.0.0.1:"+server.address().port);await p.getByLabel("Local account").fill("coach");await p.getByLabel("Password",{exact:true}).fill(pass);await p.getByRole("button",{name:"Sign in",exact:true}).click();await p.locator("#status").getByText(/Hub confirmed/).waitFor();
 const chrome=await p.evaluate(()=>({header:document.querySelector(".brand").getBoundingClientRect().height,content:document.querySelector("#content").getBoundingClientRect().top,inside:document.querySelector("#sync-now").closest(".brand")!==null,label:getComputedStyle(document.querySelector("#filters label")).fontSize,record:getComputedStyle(document.querySelector(".record strong")).fontSize}));assert.ok(chrome.inside);assert.ok(parseFloat(chrome.label)>=13&&parseFloat(chrome.record)>=18);console.log("Header",viewport.width,viewport.height,chrome);
 await p.getByRole("button",{name:"Flow",exact:true}).click();await p.getByRole("button",{name:"Fullscreen",exact:true}).click();
 const flow=p.locator(".flow-scroll"),canvas=p.locator(".flow-canvas");assert.ok(await flow.evaluate(el=>el.clientHeight>=innerHeight-70));assert.equal(await p.locator(".flow-card").count(),96);
 await p.getByRole("button",{name:"Fit",exact:true}).click();
 const fitMetrics=async()=>await flow.evaluate(el=>{const c=el.querySelector(".flow-space"),b=c.getBoundingClientRect();return {w:el.clientWidth,h:el.clientHeight,cw:b.width,ch:b.height,x:el.scrollLeft,y:el.scrollTop};});
 const m=await fitMetrics();assert.ok(m.cw<=m.w+1&&m.ch<=m.h+1&&m.x===0&&m.y===0,JSON.stringify(m));
 await p.getByRole("button",{name:"100%",exact:true}).click();await flow.evaluate(el=>{el.scrollLeft=Math.min(180,el.scrollWidth-el.clientWidth);el.scrollTop=Math.min(120,el.scrollHeight-el.clientHeight);});
 // Real Chromium touch input routed through browser pointer events. Gesture midpoint is fixed.
 const b=await flow.boundingBox(),x=b.x+b.width*.5,y=b.y+b.height*.5;
 const cdp=await ctx.newCDPSession(p),state=async()=>await flow.evaluate(el=>{const a=el.querySelector(".flow-canvas");return{zoom:new DOMMatrix(getComputedStyle(a).transform).a,left:el.scrollLeft,top:el.scrollTop};});
 const before=await state();
 await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:x-35,y,id:1},{x:x+35,y,id:2}]});
 await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x-58,y,id:1},{x:x+58,y,id:2}]});await delay(100);
 const during=await state();await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});assert.ok(during.zoom>before.zoom*1.4,JSON.stringify({before,during}));assert.ok(Math.abs((before.left+b.width*.5)/before.zoom-(during.left+b.width*.5)/during.zoom)<6);assert.ok(Math.abs((before.top+b.height*.5)/before.zoom-(during.top+b.height*.5)/during.zoom)<6);
 assert.equal(await p.locator("#modal").evaluate(el=>el.open),false);
 // Single touch drag pans, not task activation.
 const initial=await state();await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y,id:3}]});await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x-65,y:y-55,id:3}]});await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});const pan=await state();assert.ok(pan.left>initial.left+40&&pan.top>initial.top+30,JSON.stringify({initial,pan}));
 await p.getByRole("button",{name:"Exit fullscreen",exact:true}).click();const beforeSync=await state();await p.getByRole("button",{name:"Sync now",exact:true}).click();await p.locator("#status").getByText(/Hub confirmed/).waitFor();const afterSync=await state();assert.ok(Math.abs(afterSync.zoom-pan.zoom)<.01);assert.deepEqual(afterSync,beforeSync);
 // Focus then fit: both axes, after leaving focus then fit full, normal and fullscreen.
 await p.getByRole("button",{name:"100%",exact:true}).click();const complex=tasks.slice().sort((a,b)=>(b.links.length+tasks.filter(t=>t.links.includes(b.id)).length)-(a.links.length+tasks.filter(t=>t.links.includes(a.id)).length))[0];await p.locator("[data-flow-id=\""+complex.id+"\"]").getByRole("button",{name:"Focus",exact:true}).click();assert.ok(await p.locator(".flow-card").count()<96);await p.getByRole("button",{name:"Fit",exact:true}).click();let f=await fitMetrics();assert.ok(f.cw<=f.w+1&&f.ch<=f.h+1&&f.x===0&&f.y===0,JSON.stringify(f));await p.getByRole("button",{name:"Fullscreen",exact:true}).click();await p.getByRole("button",{name:"Fit",exact:true}).click();f=await fitMetrics();assert.ok(f.cw<=f.w+1&&f.ch<=f.h+1);
 await p.getByRole("button",{name:"All tasks",exact:true}).click();await p.getByRole("button",{name:"Fit",exact:true}).click();f=await fitMetrics();assert.ok(f.cw<=f.w+1&&f.ch<=f.h+1&&await p.locator(".flow-card").count()===96);
 assert.deepEqual(errs,[]);console.log("PASS pinch, pan, fit focus/all/fullscreen and zoom retained on sync",viewport.width,viewport.height);await ctx.close();
 }
}finally{await browser.close();server.close();}
