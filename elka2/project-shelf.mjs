// Local-only project shelf. The old single-slot key remains compatible; nothing
// is transmitted and saved project geometry always uses the canonical validator.
import {validate} from './model.mjs';
export const LEGACY_PROJECT_KEY='elka2.project.v1';
const PREFIX='elka2.saved-project.v1.',MAX_PROJECTS=20;
const validBudget=x=>typeof x==='number'&&Number.isFinite(x)&&x>0&&x<=1000000;
const copy=x=>structuredClone(x);
function snapshot(data,checkHistory=true){
 if(!data||typeof data!=='object'||!data.project||validate(data.project).length)throw Error('Invalid project snapshot');
 const p=copy(data.project),revisions=xs=>Array.isArray(xs)?(checkHistory?xs.filter(x=>x?.id===p.id&&!validate(x).length).slice(-60).map(copy):xs.slice(-60)):[];
 return {project:p,history:revisions(data.history),future:revisions(data.future),...(validBudget(data.budget)?{budget:data.budget}:{})};
}
const parse=s=>{try{return JSON.parse(s??'null')}catch{return null}};
export function createProjectShelf(storage){
 const requireStorage=()=>{if(!storage||typeof storage.getItem!=='function')throw Error('Local storage unavailable');};
 const getLegacy=(checkHistory=true)=>{try{const prior=parse(storage.getItem(LEGACY_PROJECT_KEY));return prior?snapshot(prior,checkHistory):null}catch{return null}};
 // This is an exact saved snapshot comparison, not an authorization token
 // or a cross-tab atomic lock. It ignores metadata-only clock/order changes.
 const conflict=()=>Object.assign(Error('The saved copy changed since it was opened'),{code:'SAVED_COPY_CHANGED'});
 const tokenOf=data=>data==null?null:JSON.stringify(data);
 function currentToken(id){
  const raw=storage.getItem(PREFIX+id);
  if(raw!==null){try{const data=snapshot(parse(raw)?.data,false);if(data.project.id!==id)throw Error('Invalid saved ID');return tokenOf(data);}catch{throw conflict();}}
  const prior=getLegacy(false);return prior?.project.id===id?tokenOf(prior):null;
 }
 function checkExpected(id,expected){
  if(expected!==undefined&&((expected!==null&&typeof expected!=='string')||currentToken(id)!==expected))throw conflict();
 }
 function list(){
  requireStorage();const found=new Map();
  for(let i=0;i<storage.length;i++){const k=storage.key(i);if(typeof k!=='string'||!k.startsWith(PREFIX))continue;
   const record=parse(storage.getItem(k));try{const data=snapshot(record?.data,false);if(k!==PREFIX+data.project.id)continue;found.set(data.project.id,{id:data.project.id,savedAt:Number.isFinite(record.savedAt)?record.savedAt:0,saveOrder:Number.isSafeInteger(record.saveOrder)&&record.saveOrder>0?record.saveOrder:0,data});}catch{}
  }
  const prior=getLegacy(false);if(prior&&!found.has(prior.project.id))found.set(prior.project.id,{id:prior.project.id,savedAt:0,saveOrder:0,data:prior});
  return [...found.values()].sort((a,b)=>b.saveOrder-a.saveOrder||b.savedAt-a.savedAt||Number(b.id===prior?.project.id)-Number(a.id===prior?.project.id)||a.id.localeCompare(b.id));
 }
 function save(data,{expectedToken}={}){
  requireStorage();const next=snapshot(data),records=list(),id=next.project.id;
  checkExpected(id,expectedToken);
  if(records.length>=MAX_PROJECTS&&!records.some(x=>x.id===id))throw Object.assign(Error('Project shelf is full; export a copy and remove a saved project before creating another saved room'),{code:'SHELF_FULL'});
  // Save legacy-only snapshots before replacing quick resume. If quota is
  // insufficient, stop without overwriting the sole copy of a different room.
  const prior=getLegacy();if(prior&&prior.project.id!==id&&!storage.getItem(PREFIX+prior.project.id)){
   storage.setItem(PREFIX+prior.project.id,JSON.stringify({savedAt:0,data:prior}));
  }
  // Real wall time is for display only. A persisted logical sequence makes
  // rapid successive saves deterministic, even with identical/rollback clocks
  // or a denied compatibility quick-resume write. Existing records order by time.
  const at=Date.now(),saveOrder=Math.max(0,...records.map(r=>r.saveOrder||0))+1;
  if(!Number.isSafeInteger(saveOrder))throw Error('Invalid local save sequence');
  checkExpected(id,expectedToken);
  storage.setItem(PREFIX+id,JSON.stringify({savedAt:at,saveOrder,data:next}));
  let quickResume=true;try{storage.setItem(LEGACY_PROJECT_KEY,JSON.stringify(next))}catch{quickResume=false}
  return {data:next,savedAt:at,quickResume,token:tokenOf(next)};
 }
 function loadWithToken(id){
  requireStorage();const records=list(),r=typeof id==='string'?records.find(x=>x.id===id):records[0];
  if(!r)throw Error('No valid saved project');
  return {data:snapshot(r.data),token:tokenOf(r.data)};
 }
 function load(id){return loadWithToken(id).data;}
 function duplicate(id,newId,suffix){
  const data=load(id);if(typeof suffix!=='string'||!suffix.trim())throw Error('Invalid duplicate label');
  const source=data.project;const p={...source,id:newId,name:(source.name+suffix).slice(0,100)};if(validate(p).length||p.id===source.id)throw Error('Invalid duplicate project');
  return {project:p,history:[],future:[],...(data.budget?{budget:data.budget}:{})};
 }
 // Delete only the explicitly selected saved copy. Remove its stale quick
 // resume first: if the authoritative shelf removal fails, that design is
 // still recoverable in Projects. Never clear other saves or named checkpoints.
 function remove(id,{expectedToken}={}){
  requireStorage();
  if(typeof id!=='string')throw Error('No valid saved project');
  checkExpected(id,expectedToken);
  if(!list().some(x=>x.id===id))throw Error('No valid saved project');
  const key=PREFIX+id,hadShelf=storage.getItem(key)!==null;
  if(typeof storage.removeItem!=='function')throw Error('Local storage removal unavailable');
  if(getLegacy(false)?.project.id===id){
   storage.removeItem(LEGACY_PROJECT_KEY);
   if(storage.getItem(LEGACY_PROJECT_KEY)!==null)throw Error('Quick resume removal failed');
  }
  if(storage.getItem(key)!==null){
   // A newly written shelf copy must never be removed as part of deleting an
   // older legacy-only copy, or a changed authoritative record after cleanup.
   if(expectedToken!==undefined){if(!hadShelf)throw conflict();checkExpected(id,expectedToken);}
   storage.removeItem(key);
   if(storage.getItem(key)!==null)throw Error('Saved project removal failed');
  }
  return true;
 }
 // Check an exact identity, including malformed matching shelf records.
 // A corrupt/conflicting record must not be treated as an unused ID.
 function hasIdentity(id){requireStorage();return currentToken(id)!==null;}
 return Object.freeze({list,save,load,loadWithToken,duplicate,remove,hasIdentity});
}
