/* SPDX-License-Identifier: GPL-3.0-only */
export const roles = [
  ["strategy","Strategy / Scouting"],["cad","CAD"],["mechanical","Mechanical"],
  ["electrical","Electrical"],["programming","Programming"],["business","Business"],
  ["fundraising","Fundraising"],["marketing","Marketing / Awards / Outreach"]
];
const base=(id,kind,title,fields={})=>({id,kind,title,seasonId:"season-demo",workspaceId:"",projectId:"",details:"",due:"",priority:"Should",acceptance:"",checklist:[],links:[],blocker:"",revisionLabel:"",phase:"before",recipientId:"",status:"draft",rev:1,approvalBasis:{},...fields});
export function fictionalSample(){
 const season=base("season-demo","season","2027 practice season",{seasonId:"",details:"Fictional training records only; not an actual competition plan."});
 const workspaces=roles.map(([id,title])=>base("ws-"+id,"workspace",title));
 const projects=[
  base("p-fabrication","project","CAD → fabrication → inspection",{workspaceId:"ws-cad",details:"Fictional drawing-to-part workflow"}),
  base("p-sponsor","project","Fictional sponsorship campaign",{workspaceId:"ws-fundraising",details:"No real sponsors or contact information"}),
  base("p-event","project","Competition readiness rehearsal",{workspaceId:"ws-strategy",details:"Practice only; official event requirements take precedence"})];
 const r= (id,kind,title,workspaceId,projectId,fields={})=>base(id,kind,title,{workspaceId,projectId,...fields});
 const p="p-fabrication";
 return [season,...workspaces,...projects,
  r("r-drawing","requirement","Part meets released drawing tolerance","ws-cad",p,{priority:"Must",acceptance:"Drawing specifies nominal dimensions and allowable tolerance.",details:"Practice bracket: nominal 20 mm ± 0.5 mm."}),
  r("d-concept","decision","Choose practice bracket concept","ws-cad",p,{details:"Trade-off: flat bracket vs folded bracket. Compare fabrication effort, mass and inspection access.",acceptance:"Document options, evidence and rationale."}),
  r("t-design","task","CAD: prepare rev A drawing","ws-cad",p,{priority:"Must",revisionLabel:"A",due:"2027-01-04",startDate:"2027-01-02",durationDays:3,requiresReview:true,resourceName:"CAD workstation",acceptance:"Dimensioned drawing, tolerance and material specified.",checklist:[{text:"Check dimension callouts",done:false},{text:"Verify drawing revision",done:false}],links:["d-concept"]}),
  r("h-drawing","handoff","Release drawing A to fabrication","ws-cad",p,{receipt:"",recipientId:"ws-mechanical",priority:"Must",revisionLabel:"A",acceptance:"Fabrication receives approved drawing revision.",links:["t-design","r-drawing"]}),
  r("t-build","task","Fabricate practice bracket","ws-mechanical",p,{priority:"Must",revisionLabel:"A",startDate:"2027-01-05",durationDays:2,resourceName:"Practice fabrication station",acceptance:"Fabricated part matches approved drawing.",links:["h-drawing"],checklist:[{text:"Check material",done:false},{text:"Build to approved revision",done:false}]}),
  r("t-inspect","test","Inspect practice bracket independently","ws-mechanical",p,{priority:"Must",revisionLabel:"A",acceptance:"Record actual measured dimensions and result in evidence.",links:["t-build","r-drawing"],details:"Example only: no actual part or measurement."}),
  r("h-correct","handoff","Inspection correction to CAD / build","ws-mechanical",p,{recipientId:"ws-cad",revisionLabel:"A",acceptance:"Describe deviation and correction needed; re-review revised drawing.",details:"If fictional measurement fails, use Return for correction rather than approving."}),
  r("g-release","gate","Practice part release","ws-cad",p,{priority:"Must",startDate:"2027-01-09",durationDays:1,milestone:true,acceptance:"Mentor approves the drawing, build and independent inspection evidence.",links:["h-drawing","t-build","t-inspect"]}),
  r("t-sponsor","task","Draft fictional campaign goal","ws-fundraising","p-sponsor",{priority:"Should",startDate:"2027-01-02",durationDays:2,acceptance:"Practice campaign draft has goal, cost estimate and mentor review.",checklist:[{text:"Write mock funding goal",done:false},{text:"Review fictional benefits",done:false}]}),
  r("h-marketing","handoff","Campaign mock artwork brief","ws-fundraising","p-sponsor",{recipientId:"ws-marketing",acceptance:"Deliver approved mock brief without actual contacts.",links:["t-sponsor"]}),
  r("q-ready","requirement","Practice competition readiness","ws-strategy","p-event",{priority:"Must",acceptance:"Document travel-free mock pit readiness, manual backup and role assignments."}),
  r("t-electrical","task","Mock electrical readiness checklist","ws-electrical","p-event",{acceptance:"Demonstrate inspection steps on training material.",checklist:[{text:"Prepare mock checklist",done:false}]}),
  r("t-code","task","Mock software readiness checklist","ws-programming","p-event",{acceptance:"Review test evidence, no executable robot guidance.",checklist:[{text:"Review plan",done:false}]}),
  r("g-event","gate","Competition readiness rehearsal","ws-strategy","p-event",{priority:"Must",acceptance:"Coach validates fictional rehearsal; actual event rules take precedence.",links:["q-ready","t-electrical","t-code"]}),
  r("meeting-before","meeting","Before meeting: prepare","ws-business","p-event",{phase:"before",acceptance:"Set agenda, priorities, blockers and materials."}),
  r("meeting-during","meeting","During meeting: update board","ws-business","p-event",{phase:"during",acceptance:"Record work progress, actions and decisions."}),
  r("meeting-after","meeting","After meeting: handoffs and review","ws-business","p-event",{phase:"after",acceptance:"Capture approved tasks, outstanding blockers and next steps."})
 ];
}
