/* SPDX-License-Identifier: GPL-3.0-only */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";
import { Store,StoreError } from "./store.js";
import { AttachmentStorage } from "./attachment-storage.js";
import { TaskAttachments } from "./task-attachments.js";
const root=fileURLToPath(new URL("../web/",import.meta.url));
const files={"/":"index.html","/index.html":"index.html","/app.js":"app.js","/alerts.js":"alerts.js","/sync.js":"sync.js","/model.js":"model.js","/styles.css":"styles.css","/manifest.webmanifest":"manifest.webmanifest","/sw.js":"sw.js","/assets/yale-jiggawattz.png":"assets/yale-jiggawattz.png","/assets/icon-192.png":"assets/icon-192.png","/assets/icon-512.png":"assets/icon-512.png","/assets/icon-maskable-512.png":"assets/icon-maskable-512.png","/license.txt":"../LICENSE","/notice.txt":"../NOTICE.md"};
const mime={".html":"text/html; charset=UTF-8",".js":"text/javascript; charset=UTF-8",".css":"text/css; charset=UTF-8",".webmanifest":"application/manifest+json",".png":"image/png",".txt":"text/plain; charset=UTF-8",".md":"text/plain; charset=UTF-8"};
const originNative="http://appassets.androidplatform.net";
const originNativeSecure="https://appassets.androidplatform.net";
// Authenticated JSON actions may wait on an upload before they enter a Store
// transaction. Revalidate the session after the body has fully arrived.
const bodyLimits=new Map([
 ["/api/alerts",64*1024],["/api/op",64*1024],["/api/bulk-tasks",64*1024],
 ["/api/accounts",64*1024],["/api/accounts/edit",64*1024],["/api/attachment-storage",64*1024],
 ["/api/views",64*1024],["/api/views/delete",64*1024],["/api/accounts/password",64*1024],
 ["/api/accounts/disable",64*1024],["/api/templates/export",64*1024],
 ["/api/templates/preview",6*1024*1024],["/api/templates/create",6*1024*1024],
 ["/api/reset-sample",64*1024],["/api/restore",25*1024*1024]
]);
function hostAllowed(value,extra=[]){
 if(!value)return false;
 let hostname;try{hostname=new URL("http://"+value).hostname.toLowerCase();}catch{return false;}
 if(extra.includes(hostname)||hostname==="localhost"||hostname==="[::1]")return true;
 const p=hostname.split(".").map(Number);
 return p.length===4&&p.every(n=>Number.isInteger(n)&&n>=0&&n<256)&&(p[0]===127||p[0]===10||p[0]===192&&p[1]===168||p[0]===172&&p[1]>=16&&p[1]<=31);
}
async function readJson(req,max=64*1024){
 const chunks=[];let n=0;for await(const c of req){n+=c.length;if(n>max)throw new StoreError("Request too large",413);chunks.push(c);}
 try{const data=JSON.parse(Buffer.concat(chunks).toString("utf8"));if(!data||typeof data!=="object"||Array.isArray(data))throw Error();return data;}catch{throw new StoreError("Invalid JSON",400);}
}
const json=(res,status,data)=>{res.writeHead(status,{"Content-Type":"application/json; charset=UTF-8","Cache-Control":"no-store"});res.end(JSON.stringify(data));};
export function makeServer(store,{hosts=[]}={}){
 const failed=new Map(),attachmentStorage=new AttachmentStorage(store),taskAttachments=new TaskAttachments(store,attachmentStorage);
 const server=createServer(async(req,res)=>{
  res.setHeader("X-Content-Type-Options","nosniff");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("X-Frame-Options","DENY");
  if(!hostAllowed(req.headers.host,hosts))return json(res,400,{error:"Hub host not authorized; add trusted hostname to JIGGAPLAN_ALLOWED_HOSTS"});
  let url;try{url=new URL(req.url,"http://localhost");}catch{return json(res,400,{error:"Invalid path"});}
  const path=url.pathname,method=req.method;
  if(path==="/health")return json(res,200,{status:"ok",version:"0.0.1-beta.15"});
  if(path.startsWith("/api/")){
   const supplied=req.headers.origin;
   const native=supplied===originNative||supplied===originNativeSecure;
   // Browser same-origin may be HTTPS behind a reverse proxy; compare actual host.
   let same=false;try{same=!!supplied&&new URL(supplied).host===req.headers.host;}catch{}
   if(supplied&&!native&&!same)return json(res,403,{error:"Origin not permitted"});
   if(native){res.setHeader("Access-Control-Allow-Origin",supplied);res.setHeader("Vary","Origin");res.setHeader("Access-Control-Allow-Headers","Authorization, Content-Type");res.setHeader("Access-Control-Allow-Methods","GET, POST, OPTIONS");}
   if(method==="OPTIONS")return res.writeHead(native||same?204:403).end();
   const token=(req.headers.authorization||"").replace(/^Bearer /,"");
   try{
    if(path==="/api/login"&&method==="POST"){
     const b=await readJson(req),key=(req.socket.remoteAddress||"")+":"+String(b.username||"").slice(0,40),time=Date.now(),old=failed.get(key);
     if(old&&time-old.at<60000&&old.n>=8)throw new StoreError("Too many tries; wait a minute",429);
     if(failed.size>1000)failed.clear();
     try{const data=store.authenticate(b.username,b.password);failed.delete(key);return json(res,200,data);}
     catch(e){failed.set(key,old&&time-old.at<60000?{at:old.at,n:old.n+1}:{at:time,n:1});throw e;}
    }
    let actor=store.session(token),body;
    if(method==="POST"&&bodyLimits.has(path)){
     if(path==="/api/attachment-storage")attachmentStorage.admin(actor);
     body=await readJson(req,bodyLimits.get(path));
     actor=store.session(token);
    }
    if(path==="/api/logout"&&method==="POST"){store.logout(token);return json(res,200,{ok:true});}
    if(path==="/api/me"&&method==="GET")return json(res,200,{account:actor,epoch:store.epoch(),ownership:{...store.ownership(actor),attachments:1}});
    if(path==="/api/alerts"&&method==="GET")return json(res,200,store.alerts(actor));
    if(path==="/api/alerts"&&method==="POST")return json(res,200,store.alerts(actor,body));
    if(path==="/api/pull"&&method==="GET")return json(res,200,store.pull(Number(url.searchParams.get("after")||0),url.searchParams.get("epoch")));
    if(path==="/api/op"&&method==="POST"){const result=store.operate(actor,body);return json(res,200,result);}
    if(path==="/api/bulk-tasks"&&method==="POST")return json(res,200,store.bulkTasks(actor,body));
    if(path==="/api/history"&&method==="GET")return json(res,200,{events:store.history(url.searchParams.get("id"))});
    if(path==="/api/accounts"&&method==="GET")return json(res,200,{accounts:store.listAccounts(actor)});
    if(path==="/api/accounts"&&method==="POST")return json(res,201,{account:store.createAccount(actor,body)});
    if(path==="/api/accounts/edit"&&method==="POST")return json(res,200,{account:store.editAccount(actor,body)});
    if(path.startsWith("/api/task-attachments")){
     const q=url.searchParams,context={recordId:q.get("recordId"),epoch:q.get("epoch"),rev:Number(q.get("rev"))};
     if(path==="/api/task-attachments"&&method==="GET")return json(res,200,taskAttachments.list(token,context));
     if(path==="/api/task-attachments"&&method==="POST"){
      const size=Number(q.get("size")),wire=req.headers["content-length"];
      if(wire!==undefined&&Number(wire)!==size)throw new StoreError("Content length does not match declared size",400);
      if(req.headers["content-type"]!=="application/octet-stream")throw new StoreError("Use a binary attachment request",415);
      return json(res,201,await taskAttachments.upload(token,context,{name:q.get("name"),size},req));
     }
     if(path==="/api/task-attachments/download"&&method==="GET"){
      const {file,stream}=taskAttachments.download(token,context,q.get("id"));
      res.writeHead(200,{"Content-Type":"application/octet-stream","Content-Disposition":'attachment; filename="'+file.name+'"',"Content-Length":file.size,"Cache-Control":"no-store"});
      stream.on("error",()=>res.destroy());res.on("close",()=>stream.destroy());stream.pipe(res);return;
     }
     if(path==="/api/task-attachments/remove"&&method==="POST")return json(res,200,taskAttachments.remove(token,context,q.get("id")));
    }
    if(path==="/api/attachment-storage"&&method==="GET")return json(res,200,attachmentStorage.status(actor));
    if(path==="/api/attachment-storage"&&method==="POST"){attachmentStorage.admin(actor);return json(res,200,attachmentStorage.update(actor,body));}
    if(path==="/api/audit"&&method==="GET")return json(res,200,store.userAudit(actor,{user:url.searchParams.get("user")||"",offset:Number(url.searchParams.get("offset")||0)}));
    if(path==="/api/views"&&method==="GET")return json(res,200,{views:store.listViews(actor)});
    if(path==="/api/views"&&method==="POST")return json(res,200,{view:store.saveView(actor,body)});
    if(path==="/api/views/delete"&&method==="POST"){store.deleteView(actor,(body).id);return json(res,200,{ok:true});}
    if(path==="/api/accounts/password"&&method==="POST")return json(res,200,store.resetPassword(actor,body));
    if(path==="/api/accounts/disable"&&method==="POST"){store.disableAccount(actor,(body).username);return json(res,200,{ok:true});}
    if(path==="/api/templates/export"&&method==="POST")return json(res,200,store.exportSeasonTemplate(actor,body));
    if(path==="/api/templates/preview"&&method==="POST")return json(res,200,store.previewSeasonTemplate(actor,body));
    if(path==="/api/templates/create"&&method==="POST")return json(res,201,store.createSeasonTemplate(actor,body));
    if(path==="/api/export"&&method==="GET")return json(res,200,store.export(actor));
    if(path==="/api/reset-sample"&&method==="POST")return json(res,200,store.resetSample(actor,body));
    if(path==="/api/restore"&&method==="POST"){const b=body;return json(res,200,store.restore(actor,b.backup,b.confirm));}
    return json(res,404,{error:"Unknown API endpoint"});
   }catch(e){const status=e instanceof StoreError?e.status:500;return json(res,status,{error:status===500?"Hub could not complete request":e.message});}
  }
  if(method!=="GET"&&method!=="HEAD")return json(res,405,{error:"Method not allowed"});
  const file=files[path];if(!file)return json(res,404,{error:"Not found"});
  try{
   const b=await readFile(join(root,file));const suffix=file.slice(file.lastIndexOf("."));
   res.setHeader("Content-Security-Policy","default-src 'self'; img-src 'self' data:; font-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
   res.writeHead(200,{"Content-Type":mime[suffix]||"application/octet-stream","Cache-Control":"no-cache"});res.end(method==="HEAD"?undefined:b);
  }catch{return json(res,404,{error:"Asset unavailable"});}
 });
 server.requestTimeout=30000;server.headersTimeout=10000;server.keepAliveTimeout=10000;
 return server;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const db=process.env.JIGGAPLAN_DB||"./data/jiggaplan.sqlite";
 try{
  const store=new Store(db,{bootstrapUsername:"admin",adminPassword:process.env.JIGGAPLAN_ADMIN_PASSWORD,demo:process.env.JIGGAPLAN_DEMO==="1"});
  const hosts=(process.env.JIGGAPLAN_ALLOWED_HOSTS||"").split(",").map(x=>x.trim().toLowerCase()).filter(Boolean);
  const server=makeServer(store,{hosts});server.listen(Number(process.env.PORT||8787),process.env.HOST||"0.0.0.0",()=>console.log("JiggaPlan Hub ready. Local test data only."));
  function close(){server.close(()=>{store.close();process.exit(0);});setTimeout(()=>process.exit(1),5000).unref();}
  process.on("SIGTERM",close);process.on("SIGINT",close);
 }catch(e){console.error("JiggaPlan Hub initialization failed:",e.message);process.exit(1);}
}
