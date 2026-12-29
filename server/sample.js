/* SPDX-License-Identifier: GPL-3.0-only */
// All these examples are fictional; there are no real parts, measurements or students.
export const roles=[["strategy","Strategy / Scouting"],["cad","CAD"],["mechanical","Mechanical"],["electrical","Electrical"],["programming","Programming"],["business","Business"],["fundraising","Fundraising"],["marketing","Marketing / Outreach"]];
const base=(id,kind,title,fields={})=>({id,kind,title,seasonId:"season-demo",workspaceId:"",projectId:"",...fields});
export function fictionalSample(today=new Date()){
 const date=offset=>{const d=new Date(today);d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10);};
 const season=base("season-demo","season","Practice season",{seasonId:""});
 const ws=roles.map(([id,title])=>base("ws-"+id,"workspace",title));
 const projects=[base("demo-build","project","Practice robot"),base("demo-event","project","Pit & outreach")];
 function task(id,title,workspace,project,start,duration,acceptance,items=[],extra={}){
  return base("b3-"+id,"task",title,{workspaceId:"ws-"+workspace,projectId:"demo-"+project,startDate:date(start),due:date(start+duration-1),durationDays:duration,acceptance,checklist:items.map((text,i)=>({text,done:extra.seedStatus==="approved"||extra.seedStatus==="in-progress"&&i===0})),...extra});
 }
 return [season,...ws,...projects,
  task("brief","Agree practice robot goal","strategy","build",-3,1,"Team agrees a fictional practice goal.",["Choose goal"],{seedStatus:"approved"}),
  task("sketch","Sketch practice bracket","cad","build",-2,2,"Sketch dimensions are clear.",["Draw outline","Check dimensions"],{seedStatus:"approved"}),
  task("drawing","Finish bracket drawing","cad","build",0,2,"Drawing includes dimensions and revision.",["Add dimensions","Check revision"],{seedStatus:"in-progress",links:["b3-sketch"]}),
  task("cut","Make practice bracket","mechanical","build",2,2,"Mock part matches drawing.",["Find practice material","Check drawing"],{links:["b3-drawing"]}),
  task("fit","Check bracket fit","mechanical","build",4,1,"Record fictional fit-check result.",["Check fit","Write result"],{links:["b3-cut"],requiresReview:true}),
  task("wiring","Draw wiring layout","electrical","build",0,2,"Mock wiring plan documented.",["Label connections","Review layout"],{seedStatus:"in-progress"}),
  task("software","Plan drive test","programming","build",0,2,"Describe a fictional test plan.",["List test steps","List pass criteria"]),
  task("bench","Prepare practice bench","electrical","build",2,2,"Practice bench is ready.",["Check training equipment"],{links:["b3-wiring"]}),
  task("check","Review practice test results","programming","build",5,1,"Mentor reviews prepared practice notes.",["Record mock observations"],{links:["b3-fit","b3-software","b3-bench"],requiresReview:true,milestone:true}),
  task("pit","Make pit packing list","strategy","event",0,2,"Create practice inventory list.",["List equipment","List spares"]),
  task("budget","Draft practice budget","business","event",-2,2,"Mock budget totals checked.",["List fictional costs"],{seedStatus:"approved"}),
  task("goal","Plan mock fundraiser","fundraising","event",0,2,"Outline a fictional campaign.",["Write goal","List activities"],{links:["b3-budget"]}),
  task("poster","Design mock team poster","marketing","event",0,3,"Poster draft ready for review.",["Choose layout","Add team artwork"]),
  task("review","Review outreach plan","marketing","event",3,1,"Mentor reviews fictional outreach materials.",["Check poster and campaign"],{links:["b3-goal","b3-poster"],requiresReview:true}),
  task("pit-review","Approve practice pit list","strategy","event",-1,1,"Review fictional checklist.",["Review list"],{seedStatus:"submitted",requiresReview:true,checklist:[{text:"Review list",done:true}]})
 ];
}
