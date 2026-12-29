/* SPDX-License-Identifier: GPL-3.0-only */
// Portable, planning-only season structure. The template has its own aliases;
// no account IDs, historical records, private attachment bytes or approval state.
import {randomUUID} from "node:crypto";
export const TEMPLATE_FORMAT="jiggaplan-season-template-v1";
export const TEMPLATE_MAX_BYTES=5*1024*1024;
const anchorTypes=new Set(["kickoff","competition"]);
const dayMs=86400000, maxOffset=3660;
const keys=["id","kind","title","seasonId","workspaceId","projectId","details","priority","acceptance","checklist","links","traceIds","recipientId","requiresReview","isIdea","phase","startOffset","dueOffset","durationDays","milestone","resourceName"];
function exactKeys(value,expected,fail){
 if(!value||typeof value!=="object"||Array.isArray(value)||Object.keys(value).length!==expected.length||expected.some(k=>!Object.hasOwn(value,k)))fail("Invalid season template fields; only planning structure is accepted");
}
function dayNumber(value,fail){
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))fail("Use a valid YYYY-MM-DD anchor or task date");
 const ms=Date.parse(value+"T00:00:00Z"),year=Number(value.slice(0,4));
 if(year<1900||year>2199||!Number.isFinite(ms)||new Date(ms).toISOString().slice(0,10)!==value)fail("Use a valid date from 1900 to 2199");
 return ms/dayMs;
}
function offset(value,anchor,fail){
 if(value==="")return null;
 const n=dayNumber(value,fail)-anchor;
 if(!Number.isSafeInteger(n)||Math.abs(n)>maxOffset)fail("Task dates must be within ten years of the chosen anchor");
 return n;
}
function shifted(value,anchor,fail){
 if(value===null)return "";
 if(!Number.isSafeInteger(value)||Math.abs(value)>maxOffset)fail("Invalid template day offset (maximum ten years)");
 const result=new Date((anchor+value)*dayMs).toISOString().slice(0,10);
 dayNumber(result,fail);return result;
}
function validateAnchor(type,date,fail){
 if(!anchorTypes.has(type))fail("Choose kickoff or competition as the date anchor");
 return dayNumber(date,fail);
}
function validateSize(value,fail){if(Buffer.byteLength(JSON.stringify(value),"utf8")>TEMPLATE_MAX_BYTES)fail("Season template exceeds 5 MiB",413);}
function localId(value,fail){if(typeof value!=="string"||!/^r[1-9]\d{0,3}$/.test(value))fail("Invalid template record alias");return value;}
function aliasOptional(value,fail){return value===""?"":localId(value,fail);}
function normalizeTemplateRow(raw,newAnchor,{fail,normalizeFields}){
 exactKeys(raw,keys,fail);
 if(!Array.isArray(raw.checklist)||raw.checklist.some(c=>!c||typeof c!=="object"||Array.isArray(c)||Object.keys(c).length!==1||typeof c.text!=="string"))fail("Template checklist contains progress or invalid entries");
 if(!Array.isArray(raw.links)||!Array.isArray(raw.traceIds))fail("Invalid template references");
 for(const ref of [...raw.links,...raw.traceIds])localId(ref,fail);
 if(typeof raw.requiresReview!=="boolean"||typeof raw.isIdea!=="boolean"||typeof raw.milestone!=="boolean")fail("Invalid template planning flags");
 return {...normalizeFields({
  id:localId(raw.id,fail),kind:raw.kind,title:raw.title,seasonId:aliasOptional(raw.seasonId,fail),workspaceId:aliasOptional(raw.workspaceId,fail),projectId:aliasOptional(raw.projectId,fail),details:raw.details,priority:raw.priority,acceptance:raw.acceptance,checklist:raw.checklist.map(c=>({text:c.text,done:false})),
  links:raw.links,traceIds:raw.traceIds,recipientId:aliasOptional(raw.recipientId,fail),requiresReview:raw.requiresReview,isIdea:raw.isIdea,phase:raw.phase,startDate:shifted(raw.startOffset,newAnchor,fail),due:shifted(raw.dueOffset,newAnchor,fail),durationDays:raw.durationDays,milestone:raw.milestone,resourceName:raw.resourceName
 }),status:"draft",rev:1,approvalBasis:{}};
}
export function exportSeasonTemplate(records,input,helpers){
 const {fail}=helpers;exactKeys(input,["seasonId","anchorType","anchorDate"],fail);const {seasonId,anchorType,anchorDate}=input;
 const anchor=validateAnchor(anchorType,anchorDate,fail),season=records.find(r=>r.id===seasonId&&r.kind==="season"&&r.status!=="archived");
 if(!season)fail("Choose an active season",404);
 const selected=[season,...records.filter(r=>r.kind!=="season"&&r.seasonId===season.id&&r.status!=="archived")],aliases=new Map(selected.map((r,i)=>[r.id,"r"+(i+1)]));
 function map(value){if(!value)return "";const key=aliases.get(value);if(!key)fail("An active record refers to a record outside this season or archived; resolve the reference before exporting",409);return key;}
 const rows=selected.map(r=>({
  id:map(r.id),kind:r.kind,title:r.title,seasonId:map(r.seasonId),workspaceId:map(r.workspaceId),projectId:map(r.projectId),details:r.details,
  priority:r.priority,acceptance:r.acceptance,checklist:r.checklist.map(c=>({text:c.text})),links:r.links.map(map),traceIds:r.traceIds.map(map),recipientId:map(r.recipientId),
  requiresReview:r.requiresReview===true,isIdea:r.isIdea===true,phase:r.phase,startOffset:offset(r.startDate,anchor,fail),dueOffset:offset(r.due,anchor,fail),durationDays:r.durationDays,milestone:r.milestone===true,resourceName:r.resourceName
 }));
 const template={format:TEMPLATE_FORMAT,anchor:{type:anchorType,date:anchorDate},records:rows};
 validateSize(template,fail);
 // Check export is itself valid, including legacy records and dependencies.
 stageSeasonTemplate({template,title:season.title,anchorDate},helpers);
 return template;
}
export function stageSeasonTemplate(input,helpers){
 const {fail,validateRef}=helpers;if(!input||typeof input!=="object"||Array.isArray(input))fail("Invalid season template request");const {template,title,anchorDate}=input;
 exactKeys(template,["format","anchor","records"],fail);if(template.format!==TEMPLATE_FORMAT)fail("Unsupported season template version");
 exactKeys(template.anchor,["type","date"],fail);validateAnchor(template.anchor.type,template.anchor.date,fail);
 const anchor=validateAnchor(template.anchor.type,anchorDate,fail);
 if(typeof title!=="string"||!title.trim()||title.length>160)fail("Enter a new season title (1–160 characters)");
 if(!Array.isArray(template.records)||!template.records.length||template.records.length>2000)fail("Template must contain 1–2000 records");
 validateSize(template,fail);
 const rows=template.records.map(raw=>normalizeTemplateRow(raw,anchor,helpers));
 const season=rows.find(r=>r.kind==="season");
 if(!season||rows.filter(r=>r.kind==="season").length!==1||new Set(rows.map(r=>r.id)).size!==rows.length)fail("Template requires one season and unique aliases");
 const sourceTitle=season.title;season.title=title.trim();
 for(const row of rows){
  if(row!==season&&row.seasonId!==season.id)fail("Every record must belong to the template season");
  validateRef(row,rows);
 }
 const dates=rows.flatMap(r=>[r.startDate,r.due]).filter(Boolean).sort();
 const counts={records:rows.length,workspaces:rows.filter(r=>r.kind==="workspace").length,projects:rows.filter(r=>r.kind==="project").length,tasks:rows.filter(r=>r.kind==="task").length,other:rows.filter(r=>!["season","workspace","project","task"].includes(r.kind)).length};
 const preview={title:season.title,sourceTitle,anchorType:template.anchor.type,sourceAnchor:template.anchor.date,newAnchor:anchorDate,dayShift:anchor-dayNumber(template.anchor.date,fail),firstDate:dates[0]||"",lastDate:dates.at(-1)||"",...counts};
 return {rows,preview};
}
export function materializeSeasonTemplate(staged,helpers){
 const {validateRef}=helpers,ids=new Map(staged.rows.map(r=>[r.id,randomUUID()])),map=id=>id?ids.get(id):"",stamp=new Date().toISOString();
 const records=staged.rows.map(r=>({...r,id:map(r.id),seasonId:map(r.seasonId),workspaceId:map(r.workspaceId),projectId:map(r.projectId),recipientId:map(r.recipientId),links:r.links.map(map),traceIds:r.traceIds.map(map),updated:stamp}));
 for(const r of records)validateRef(r,records);
 return records;
}
