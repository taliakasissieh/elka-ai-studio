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
 function list(){
  requireStorage();const found=new Map();
  for(let i=0;i<storage.length;i++){const k=storage.key(i);if(typeof k!=='string'||!k.startsWith(PREFIX))continue;
   const record=parse(storage.getItem(k));try{const data=snapshot(record?.data,false);if(k!==PREFIX+data.project.id)continue;found.set(data.project.id,{id:data.project.id,savedAt:Number.isFinite(record.savedAt)?record.savedAt:0,data});}catch{}
  }
  const prior=getLegacy(false);if(prior&&!found.has(prior.project.id))found.set(prior.project.id,{id:prior.project.id,savedAt:0,data:prior});
  return [...found.values()].sort((a,b)=>b.savedAt-a.savedAt||a.id.localeCompare(b.id));
 }
 function save(data){
  requireStorage();const next=snapshot(data),records=list(),id=next.project.id;
  if(records.length>=MAX_PROJECTS&&!records.some(x=>x.id===id))throw Error('Project shelf is full; export a project before creating another saved room');
  // Save legacy-only snapshots before replacing quick resume. If quota is
  // insufficient, stop without overwriting the sole copy of a different room.
  const prior=getLegacy();if(prior&&prior.project.id!==id&&!storage.getItem(PREFIX+prior.project.id)){
   storage.setItem(PREFIX+prior.project.id,JSON.stringify({savedAt:0,data:prior}));
  }
  const at=Date.now();storage.setItem(PREFIX+id,JSON.stringify({savedAt:at,data:next}));
  let quickResume=true;try{storage.setItem(LEGACY_PROJECT_KEY,JSON.stringify(next))}catch{quickResume=false}
  return {data:next,savedAt:at,quickResume};
 }
 function load(id){requireStorage();if(typeof id==='string'){const r=list().find(x=>x.id===id);if(!r)throw Error('No valid saved project');return snapshot(r.data);}
  // Preserve the previous single-slot resume workflow; if its compatibility
  // write failed, the newer shelf record still survives and can be opened.
  const records=list();if(records.length)return snapshot(records[0].data);throw Error('No valid saved project');}
 function duplicate(id,newId,suffix){
  const data=load(id);if(typeof suffix!=='string'||!suffix.trim())throw Error('Invalid duplicate label');
  const source=data.project;const p={...source,id:newId,name:(source.name+suffix).slice(0,100)};if(validate(p).length||p.id===source.id)throw Error('Invalid duplicate project');
  return {project:p,history:[],future:[],...(data.budget?{budget:data.budget}:{})};
 }
 return Object.freeze({list,save,load,duplicate});
}
