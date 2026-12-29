/* SPDX-License-Identifier: GPL-3.0-only */
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {Store} from "../server/store.js";
import {makeServer} from "../server/index.js";
const require=createRequire(import.meta.url),{chromium}=require("playwright");
const root=mkdtempSync(join(tmpdir(),"plan-file-ui-")),pw="fictional-storage-test-ui",store=new Store(join(root,"jiggaplan.sqlite"),{adminPassword:pw,demo:true});
const admin=store.authenticate("coach",pw).account;
store.createAccount(admin,{username:"student-ui",role:"student",workspaceId:"ws-cad",password:pw});
store.createAccount(admin,{username:"mentor-ui",role:"coach",password:pw});
const server=makeServer(store);await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:["--no-sandbox"]});
const errors=[];
async function login(user,viewport){const ctx=await browser.newContext({viewport,hasTouch:viewport.width<=1280}),p=await ctx.newPage();p.on("pageerror",e=>errors.push(e.message));await p.goto(origin);await p.getByLabel("Local account").fill(user);await p.getByLabel("Password",{exact:true}).fill(pw);await p.getByRole("button",{name:"Sign in",exact:true}).click();await p.waitForFunction(()=>document.querySelector("#status")?.textContent.includes("Hub confirmed"));return p;}
try{
 const p=await login("coach",{width:1280,height:800});await p.getByRole("button",{name:"Settings",exact:true}).click();
 const heading=p.getByRole("heading",{name:"Attachment storage",exact:true});
 await heading.waitFor();const panel=p.locator("section.panel").filter({has:heading});
 await panel.getByText(/0 MiB used of 1,024 MiB/).waitFor();
 const file=panel.getByLabel("Maximum file size (MiB)"),total=panel.getByLabel("Total attachment quota (MiB)");
 assert.equal(await file.inputValue(),"10");assert.equal(await total.inputValue(),"1024");
 await file.fill("20");await total.fill("10");await panel.getByRole("button",{name:"Save attachment limits"}).click();
 await panel.getByText(/at least that amount/).waitFor();assert.equal(await file.isEnabled(),true);
 await file.fill("2");await total.fill("20");await panel.getByRole("button",{name:"Save attachment limits"}).click();
 await panel.getByText("Attachment storage limits saved.").waitFor();
 writeFileSync(join(root,"attachments","fixture.bin"),Buffer.alloc(2*1024*1024),{mode:0o600});
 await panel.getByRole("button",{name:"Refresh attachment storage"}).click();await panel.getByText(/2 MiB used of 20 MiB/).waitFor();
 assert.equal(await panel.locator('input[type="file"]').count(),0);
 await p.reload();await p.waitForFunction(()=>document.querySelector("#status")?.textContent.includes("Hub confirmed"));
 await p.getByRole("button",{name:"Settings",exact:true}).click();await panel.getByText(/2 MiB used of 20 MiB/).waitFor();assert.equal(await total.inputValue(),"20");
 const coach=await login("mentor-ui",{width:390,height:844});await coach.getByRole("button",{name:"Planning",exact:true}).click();
 assert.equal(await coach.getByRole("heading",{name:"Attachment storage",exact:true}).count(),0);
 const student=await login("student-ui",{width:800,height:1280});
 assert.equal(await student.getByRole("button",{name:"Settings",exact:true}).count(),0);
 assert.deepEqual(errors,[]);
 console.log("PASS Admin attachment storage UI: defaults, rejected invalid limits, save, usage refresh, reload persistence, no quota-panel upload controls, Coach/Student exclusion");
}finally{await browser.close();await new Promise(r=>server.close(r));store.close();rmSync(root,{recursive:true,force:true});}
