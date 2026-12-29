/* SPDX-License-Identifier: GPL-3.0-only */
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {Store} from "../server/store.js";
import {makeServer} from "../server/index.js";
const {chromium}=createRequire(import.meta.url)("playwright"),adminPassword="fictional-password-admin",p8="12345678",p8new="87654321",p12="123456789012";
const store=new Store(":memory:",{adminPassword,demo:true}),admin=store.authenticate("coach",adminPassword).account,server=makeServer(store);
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const origin="http://127.0.0.1:"+server.address().port,browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
try{
 const ctx=await browser.newContext({viewport:{width:1280,height:800},hasTouch:true}),p=await ctx.newPage(),errors=[];
 p.on("pageerror",e=>errors.push(e.message));
 await p.goto(origin);await p.getByLabel("Local account").fill("coach");await p.getByLabel("Password",{exact:true}).fill(adminPassword);await p.getByRole("button",{name:"Sign in",exact:true}).click();await p.waitForFunction(()=>document.querySelector("#status").textContent.includes("Hub confirmed"));
 await p.getByRole("button",{name:"Settings",exact:true}).click();
 const modal=p.locator("#modal"),row=name=>p.locator("#content .row.panel").filter({has:p.getByText(name,{exact:true})});
 async function create(template,alias){
  await p.getByRole("button",{name:"+ New account",exact:true}).click();await modal.getByLabel("Standard account template").selectOption(template);
  await modal.getByLabel("Local account alias").fill(alias);
  assert.equal(await modal.getByLabel("Password",{exact:true}).getAttribute("minlength"),"8");
  await modal.getByLabel("Password",{exact:true}).fill(p8);await modal.getByRole("button",{name:"Create local account"}).click();await row(alias).waitFor();
 }
 await create("ws-cad","short-student");await create("coach","short-coach");
 assert.equal(store.authenticate("short-student",p8).account.role,"lead");assert.equal(store.authenticate("short-coach",p8).account.role,"mentor");
 const old=store.authenticate("short-student",p8).token;
 await row("short-student").getByRole("button",{name:"Reset password",exact:true}).click();
 assert.equal(await modal.getByLabel("Replacement password").getAttribute("minlength"),"8");
 await modal.getByLabel("Replacement password").fill(p8new);await modal.getByRole("button",{name:"Reset password",exact:true}).click();
 await p.getByText("Password reset. Existing sessions revoked.").waitFor();assert.throws(()=>store.session(old),/Sign in/);assert.equal(store.authenticate("short-student",p8new).account.role,"lead");
 const prior=store.authenticate("short-student",p8new).token;
 await row("short-student").getByRole("button",{name:"Edit account",exact:true}).click();
 assert.equal(await modal.getByLabel("Password",{exact:true}).isVisible(),false);
 await modal.getByLabel("Account type").selectOption("admin");
 assert.equal(await modal.getByLabel("Password",{exact:true}).isVisible(),true);
 assert.equal(await modal.getByLabel("Password",{exact:true}).getAttribute("minlength"),"12");
 await modal.getByLabel("Password",{exact:true}).fill(p8);await modal.getByRole("button",{name:"Save account",exact:true}).click();
 await p.getByText("Use a password of 12–128 characters").waitFor();assert.equal(store.account("short-student").role,"lead");assert.equal(store.session(prior).role,"lead");
 await modal.getByLabel("Password",{exact:true}).fill(p12);await modal.getByRole("button",{name:"Save account",exact:true}).click();
 await row("short-student").getByText("Admin",{exact:true}).waitFor();assert.throws(()=>store.session(prior),/Sign in/);assert.equal(store.authenticate("short-student",p12).account.role,"admin");
 assert.deepEqual(errors,[]);
 console.log("PASS Admin UI student/coach 8-character creation, reset session revocation, Admin promotion password input and minimum enforcement.");
}finally{await browser.close();await new Promise(r=>server.close(r));store.close();}
