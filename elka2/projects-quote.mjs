// A local provisional printable data view, never a final offer, supplier order,
// installed-room price or production package. No DOM, network, storage or time.
import {validate,estimate,interiorFor,hasUnquotedOptions} from './model.mjs';
import {pieceDisplayLabel} from './voice.mjs';

const categories=['unquotedFronts','unquotedLighting','unquotedTableProfiles','unquotedSectionalHands','unquotedUpholsteryProfiles','unquotedGlazingProfiles','unquotedShelfPositions','unquotedDoorHinges','unquotedHandleSystems','unquotedRailPositions','unquotedShelfThicknesses'];
const money=n=>Math.round(n*100)/100;
const validBudget=n=>typeof n==='number'&&Number.isFinite(n)&&n>0&&n<=1000000;
const copy=x=>structuredClone(x);
// Canonical key ordering matches the AI revision representation, without its
// AI-specific 64 KB proposal cap: a valid 250-piece local project can be quoted.
function localRevision(value){
 if(value===null||typeof value!=='object')return JSON.stringify(value);
 if(Array.isArray(value))return '['+value.map(localRevision).join(',')+']';
 return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+localRevision(value[k])).join(',')+'}';
}
function displayRevision(revision){
 // A compact non-security display aid only. The full canonical string remains
 // the exact binding; this checksum is not an approval/authentication token.
 let n=2166136261;
 for(let i=0;i<revision.length;i++)n=Math.imul(n^revision.charCodeAt(i),16777619);
 return 'REF-'+(n>>>0).toString(16).padStart(8,'0').toUpperCase();
}
function furnishingExclusions(project){
 const rows=[];
 for(const p of project.pieces){
  let reason=null;
  if(p.type==='bed')reason='ILLUSTRATED_BEDDING_NOT_SEPARATELY_QUOTED';
  else if(['tv','media-wall'].includes(p.type))reason='SCREEN_SUPPLY_EXCLUDED';
  else if(project.kind==='office'&&p.type==='desk')reason='ILLUSTRATIVE_DESK_ACCESSORIES_EXCLUDED';
  else if(project.kind==='office'&&p.type==='chair')reason='ERGONOMIC_TASK_CHAIR_REVIEW_REQUIRED';
  else if(project.kind==='office'&&p.type==='shelving'&&interiorFor(p)?.front==='open')reason='ILLUSTRATIVE_BOOKS_EXCLUDED';
  if(reason)rows.push({id:p.id,type:p.type,reason});
 }
 return rows;
}
export function buildProjectsQuote(project,budget=null){
 const errors=validate(project);
 if(errors.length)throw new Error('A valid editable project is required');
 if(budget!==null&&!validBudget(budget))throw new Error('Invalid budget target');
 const q=estimate(project),revision=localRevision(project);
 const exclusions=copy(q.excludedItems),unquotedOptions=categories.flatMap(k=>copy(q[k]??[]));
 const furnishing=furnishingExclusions(project);
 const scopeIncomplete=!!(exclusions.length||hasUnquotedOptions(q)||furnishing.length);
 const pieces=new Map(project.pieces.map(p=>[p.id,p]));
 const lines=q.items.map(item=>{
  const p=pieces.get(item.id);
  return {id:p.id,type:p.type,label:pieceDisplayLabel(p,'en'),labelAr:pieceDisplayLabel(p,'ar'),quantity:1,
   dimensions:{w:p.w,d:p.d,h:p.h},finish:p.finish,
   ...(p.shelfHeightsMm?.length?{shelfHeightsMm:copy(p.shelfHeightsMm)}:{}),...(p.doorHinge==='right'?{doorHinge:'right'}:{}),...(p.handleSystem==='push-to-open'?{handleSystem:'push-to-open'}:{}),...(Object.hasOwn(p,'railHeightMm')?{railHeightMm:p.railHeightMm}:{}),...(p.shelfThicknessMm&&p.shelfThicknessMm!==18?{shelfThicknessMm:p.shelfThicknessMm}:{}),
   amount:item.amount,priceStatus:item.priceStatus??'provisional',
   excludedItems:exclusions.filter(x=>x.id===p.id),
   unquotedOptions:unquotedOptions.filter(x=>x.id===p.id),
   furnishingExclusions:furnishing.filter(x=>x.id===p.id)};
 });
 const delta=budget===null?null:money(q.total-budget);
 return {
  schema:'elka2-provisional-quotation/1',status:'PROVISIONAL_NOT_AN_OFFER',
  projectId:project.id,projectName:project.name,kind:project.kind,room:copy(project.room),
  revision,revisionLabel:displayRevision(revision),
  lines,currency:q.currency,total:q.total,provisional:true,rulesVersion:q.rulesVersion,
  excludedItems:exclusions,unquotedOptions,furnishingExclusions:furnishing,scopeIncomplete,
  budget:{targetJOD:budget,
   pricedScopeStatus:delta===null?'not-set':delta>0?'over':'within',
   fullStatus:delta===null?'not-set':delta>0?'over-priced-reference':'unknown',
   gapJOD:delta===null?null:Math.max(0,delta),remainingJOD:delta===null?null:Math.max(0,-delta)},
  note:q.note,manufacturingStatus:'PRELIMINARY_NOT_FOR_PRODUCTION'
 };
}
