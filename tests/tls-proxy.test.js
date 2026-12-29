/* SPDX-License-Identifier: GPL-3.0-only */
// Temporary private test CA, trusted explicitly for these requests only.
// No TLS bypass or real certificates/credentials.
import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {spawnSync} from "node:child_process";
import {createServer,request as tlsRequest} from "node:https";
import {request as upstreamRequest} from "node:http";
import {Store} from "../server/store.js";
import {makeServer} from "../server/index.js";
const available=spawnSync("openssl",["version"],{stdio:"ignore"}).status===0;
const listen=s=>new Promise((resolve,reject)=>{s.on("error",reject);s.listen(0,"127.0.0.1",resolve);});
const close=s=>new Promise(resolve=>s.close(resolve));
test("trusted local HTTPS reverse proxy preserves Hub origin, login and API protection; untrusted/mismatched cert rejected",{skip:!available},async()=>{
 const dir=mkdtempSync(join(tmpdir(),"plan-tls-"));let hub,proxy,store;
 function ssl(...args){const r=spawnSync("openssl",args,{cwd:dir,encoding:"utf8"});assert.equal(r.status,0,r.stderr);}
 try{
  ssl("req","-x509","-newkey","rsa:2048","-nodes","-days","2","-keyout","ca.key","-out","ca.crt","-subj","/CN=JiggaPlan isolated test CA","-addext","basicConstraints=critical,CA:TRUE");
  ssl("req","-new","-newkey","rsa:2048","-nodes","-keyout","leaf.key","-out","leaf.csr","-subj","/CN=plan.test");
  writeFileSync(join(dir,"leaf.ext"),"basicConstraints=CA:FALSE\nsubjectAltName=DNS:plan.test\nextendedKeyUsage=serverAuth\n");
  ssl("x509","-req","-in","leaf.csr","-CA","ca.crt","-CAkey","ca.key","-CAcreateserial","-days","1","-out","leaf.crt","-extfile","leaf.ext");
  const pass="fictional-tls-password";store=new Store(":memory:",{adminPassword:pass,demo:true,bootstrapUsername:"tls-admin"});
  hub=makeServer(store,{hosts:["plan.test"]});await listen(hub);
  proxy=createServer({key:readFileSync(join(dir,"leaf.key")),cert:readFileSync(join(dir,"leaf.crt"))},(req,res)=>{
   const upstream=upstreamRequest({hostname:"127.0.0.1",port:hub.address().port,path:req.url,method:req.method,headers:req.headers},response=>{res.writeHead(response.statusCode,response.headers);response.pipe(res);});
   upstream.on("error",()=>{res.writeHead(502);res.end();});req.pipe(upstream);
  });
  await listen(proxy);
  const ca=readFileSync(join(dir,"ca.crt")),port=proxy.address().port,origin="https://plan.test:"+port;
  const call=(path,{method="GET",headers={},body,trust=true,servername="plan.test"}={})=>new Promise((resolve,reject)=>{
   const req=tlsRequest({hostname:"127.0.0.1",port,path,method,servername,ca:trust?ca:undefined,headers:{host:"plan.test:"+port,...headers}},res=>{
    const data=[];res.on("data",chunk=>data.push(chunk));res.on("end",()=>resolve({code:res.statusCode,headers:res.headers,text:Buffer.concat(data).toString("utf8")}));
   });req.on("error",reject);req.end(body?JSON.stringify(body):undefined);
  });
  await assert.rejects(call("/health",{trust:false}));await assert.rejects(call("/health",{servername:"wrong.test"}));
  assert.equal((await call("/health")).code,200);assert.equal((await call("/")).code,200);assert.equal((await call("/sw.js")).code,200);
  assert.equal((await call("/api/me")).code,401);
  const login=await call("/api/login",{method:"POST",headers:{origin,"content-type":"application/json"},body:{username:"tls-admin",password:pass}});
  assert.equal(login.code,200,login.text);const token=JSON.parse(login.text).token;
  const me=await call("/api/me",{headers:{origin,authorization:"Bearer "+token}});
  assert.equal(me.code,200);assert.equal(me.headers["cache-control"],"no-store");assert.equal(JSON.parse(me.text).account.username,"tls-admin");
  assert.equal((await call("/api/me",{headers:{origin:"https://other.test",authorization:"Bearer "+token}})).code,403);
  assert.equal((await call("/health",{headers:{host:"unknown.test"}})).code,400);
 }finally{if(proxy)await close(proxy);if(hub)await close(hub);if(store)store.close();rmSync(dir,{recursive:true,force:true});}
});
