import os,time,subprocess, tempfile, pathlib
from playwright.sync_api import sync_playwright, expect
base=pathlib.Path(os.environ['JIGGAPLAN_DOCS_WORKDIR']).resolve()
root=base/'src'; out=base/'new-screens';out.mkdir(parents=True,exist_ok=True)
serverjs=root/'doc-capture-temp.mjs'
serverjs.write_text('''import {Store} from "./server/store.js";import {makeServer} from "./server/index.js";
const p="fictional-doc-test-password";const s=new Store(":memory:",{adminPassword:p,bootstrapUsername:"admin",demo:true});const a=s.authenticate("admin",p).account;
for(const [username,role,workspaceIds] of [["shop-coach","coach",[]],["cad-student","student",["ws-cad"]],["mechanical-student","student",["ws-mechanical"]],["technical-lead","student",["ws-cad","ws-mechanical","ws-electrical","ws-programming","ws-strategy"]],["business-lead","student",["ws-business","ws-fundraising","ws-marketing"]]])s.createAccount(a,{username,role,workspaceIds,password:p});
const srv=makeServer(s);srv.listen(0,"127.0.0.1",()=>console.log(srv.address().port));''')
s=subprocess.Popen(['node','--experimental-sqlite',str(serverjs)],cwd=root,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
port=s.stdout.readline().strip()
assert port.isdigit(),s.stderr.read()
origin='http://127.0.0.1:'+port
def snap(p,name):
    p.wait_for_timeout(300);p.screenshot(path=str(out/(name+'.png'))); print("CAPTURE",name,flush=True)
def settle(p):p.wait_for_function('()=>document.querySelector("#status")?.textContent.includes("Hub confirmed") && document.querySelector("#status")?.textContent.includes("0 queued")')
def btn(p,name):return p.get_by_role("button",name=name,exact=True)
def close(p):btn(p,"Close dialog").click()
def task(p,id):p.locator('.board [data-record-id="'+id+'"]').click();p.locator("#modal[open]").wait_for()
def open_account(b,user,w,h):
    c=b.new_context(viewport={'width':w,'height':h},has_touch=w<1400,accept_downloads=True)
    p=c.new_page();p.on('pageerror',lambda e: print('PAGE ERROR',user,e,flush=True));p.goto(origin)
    p.get_by_label('Local account').fill(user);
    if user=='cad-student':snap(p,'38-sign-in')
    p.get_by_label('Password',exact=True).fill('fictional-doc-test-password');btn(p,'Sign in').click();settle(p)
    return c,p
try:
 with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],headless=True,args=['--no-sandbox'])
    ac,a=open_account(b,'admin',1440,1000);snap(a,'18-admin-board')
    btn(a,'Settings').click();a.get_by_role('heading',name='Local accounts',exact=True).scroll_into_view_if_needed();snap(a,'19-admin-accounts')
    btn(a,'+ New account').click();a.get_by_label('Standard account template').select_option('ws-electrical');snap(a,'20-new-student-account');a.locator('#modal').get_by_label('Password',exact=True).fill('fictional-electrical-training-only');btn(a,'Create local account').click();a.get_by_text('electrical-student',exact=True).wait_for();print('PASS account provisioned through UI',flush=True)
    a.get_by_role('heading',name='Custom views',exact=True).scroll_into_view_if_needed();btn(a,'+ New view').click();snap(a,'21-new-view');close(a)
    btn(a,'Board').click()
    c,p=open_account(b,'cad-student',800,1280);snap(p,'22-cad-board-portrait');task(p,'b3-drawing');snap(p,'23-drawing-in-progress')
    p.get_by_role('checkbox',name='Check revision').check();settle(p);btn(p,'Complete task').scroll_into_view_if_needed();snap(p,'24-complete-drawing');btn(p,'Complete task').click();settle(p);snap(p,'25-drawing-confirmed');close(p)
    m,q=open_account(b,'mechanical-student',1280,800);snap(q,'26-mechanical-ready');task(q,'b3-cut');btn(q,'Start task').click();settle(q);snap(q,'27-start-bracket');q.get_by_role('checkbox',name='Find practice material').check();q.get_by_role('checkbox',name='Check drawing').check();settle(q);btn(q,'Complete task').click();settle(q);close(q)
    task(q,'b3-fit');btn(q,'Start task').click();settle(q);q.get_by_role('checkbox',name='Check fit').check();q.get_by_role('checkbox',name='Write result').check();settle(q);btn(q,'Submit for review').scroll_into_view_if_needed();snap(q,'28-submit-fit');btn(q,'Submit for review').click();settle(q)
    cc,r=open_account(b,'shop-coach',800,1280);task(r,'b3-fit');btn(r,'Return for correction').scroll_into_view_if_needed();snap(r,'29-coach-review');btn(r,'Return for correction').click();r.get_by_label('Reason').fill('Practice: add clearer mock observation.');snap(r,'30-return-for-correction');btn(r,'Return for correction').click();settle(r)
    btn(q,'Sync now').click();settle(q);task(q,'b3-fit');snap(q,'31-returned');btn(q,'Start task').click();settle(q);btn(q,'Submit for review').click();settle(q);btn(r,'Sync now').click();settle(r);task(r,'b3-fit');btn(r,'Approve').click();settle(r);print('PASS corrected task approved',flush=True)
    # conflict on a separate checked prior task: edit acceptance locally while the coach edits same rev
    task(p,'b3-sketch');btn(p,'Edit').click();p.get_by_label('What done looks like',exact=True).fill('Fictional offline change');c.set_offline(True);btn(p,'Save changes').click();p.wait_for_function('()=>document.querySelector("#status")?.textContent.includes("1 queued")');snap(p,'32-offline-queued')
    task(r,'b3-sketch');btn(r,'Edit').click();r.get_by_label('What done looks like',exact=True).fill('Fictional authoritative change');btn(r,'Save changes').click();settle(r)
    c.set_offline(False);p.wait_for_function('()=>!document.querySelector("#sync-now").disabled');btn(p,'Sync now').click();p.wait_for_function('()=>document.querySelector("#status")?.textContent.includes("1 conflicts")');snap(p,'33-conflict')
    btn(p,'Review conflict').click();snap(p,'34-conflict-comparison');btn(p,'Discard stale operation').scroll_into_view_if_needed();snap(p,'35-conflict-discard');btn(p,'Discard stale operation').click();settle(p);print('PASS same-record conflict resolved without overwrite',flush=True)
    tc,t=open_account(b,'technical-lead',1280,800);snap(t,'36-technical-landscape');bc,v=open_account(b,'business-lead',390,844);btn(v,'My Work').click();snap(v,'37-phone-my-work')
    b.close()
finally:
 s.terminate();s.wait();serverjs.unlink(missing_ok=True)
