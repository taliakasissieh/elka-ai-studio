// Named local model snapshots, separate from the project shelf and history.
// Explicit save only; restoring is a caller-owned, ordinary canonical transaction.
import {validate} from './model.mjs';
export const MAX_CHECKPOINTS=12;
const PREFIX='elka2.revision-checkpoints.v1.',SCHEMA='elka2-revision-checkpoints/1';
const validId=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(v);
const copy=v=>structuredClone(v);
const fail=code=>Object.assign(new Error(code),{code});
export function checkpointName(input){
 if(typeof input!=='string')return null;
 const name=input.trim();
 if(!name||name.length>60||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(name))return null;
 return name;
}
const nameKey=v=>v.normalize('NFKC').toLowerCase();
export function sameCheckpointProject(a,b){
 if(Object.is(a,b))return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
 const ka=Object.keys(a),kb=Object.keys(b);return ka.length===kb.length&&ka.every(k=>Object.hasOwn(b,k)&&sameCheckpointProject(a[k],b[k]));
}
export function createRevisionCheckpointStore(storage,{now=()=>Date.now(),createId=()=>globalThis.crypto?.randomUUID?.()||'checkpoint-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10)}={}){
 const key=id=>{if(!validId(id))throw fail('INVALID_PROJECT');return PREFIX+id;};
 function read(projectId){
  const k=key(projectId);if(!storage||typeof storage.getItem!=='function')throw fail('STORAGE_UNAVAILABLE');
  let raw;try{raw=storage.getItem(k);}catch{throw fail('STORAGE_UNAVAILABLE');}
  if(raw==null)return [];
  let data;try{data=JSON.parse(raw);}catch{throw fail('INVALID_STORAGE');}
  if(!data||data.schema!==SCHEMA||data.projectId!==projectId||!Array.isArray(data.records)||data.records.length>MAX_CHECKPOINTS)throw fail('INVALID_STORAGE');
  const ids=new Set(),names=new Set();
  for(const row of data.records){
   if(!row||!validId(row.id)||ids.has(row.id)||!checkpointName(row.name)||checkpointName(row.name)!==row.name||names.has(nameKey(row.name))||!Number.isSafeInteger(row.savedAt)||row.savedAt<0||!Number.isFinite(new Date(row.savedAt).getTime())||row.project?.id!==projectId||validate(row.project).length)throw fail('INVALID_STORAGE');
   ids.add(row.id);names.add(nameKey(row.name));
  }
  return data.records;
 }
 function list(projectId){return copy(read(projectId)).sort((a,b)=>b.savedAt-a.savedAt||a.id.localeCompare(b.id));}
 // Discover retained snapshots only under this feature's exact storage key
 // prefix. Do not read unrelated browser data or expose raw storage keys.
 function listDetached(excludedIds=[]){
  if(!Array.isArray(excludedIds)||excludedIds.some(id=>!validId(id)))throw fail('INVALID_PROJECT');
  if(!storage||typeof storage.key!=='function'||typeof storage.getItem!=='function')throw fail('STORAGE_UNAVAILABLE');
  const excluded=new Set(excludedIds),records=[],seen=new Set();let unreadable=0;
  try{
   for(let i=0;i<storage.length;i++){
    const k=storage.key(i);if(typeof k!=='string'||!k.startsWith(PREFIX))continue;
    const id=k.slice(PREFIX.length);if(!validId(id)||excluded.has(id)||seen.has(id))continue;
    seen.add(id);try{records.push(...list(id));}catch(e){if(e?.code==='STORAGE_UNAVAILABLE')throw e;unreadable++;}
   }
  }catch{throw fail('STORAGE_UNAVAILABLE');}
  records.sort((a,b)=>b.savedAt-a.savedAt||a.project.name.localeCompare(b.project.name)||a.id.localeCompare(b.id));
  return {records,unreadable};
 }
 function save(project,name){
  if(!project||!validId(project.id)||validate(project).length)throw fail('INVALID_PROJECT');
  const clean=checkpointName(name);if(!clean)throw fail('INVALID_NAME');
  const records=read(project.id);
  if(records.some(r=>nameKey(r.name)===nameKey(clean)))throw fail('DUPLICATE_NAME');
  if(records.length>=MAX_CHECKPOINTS)throw fail('FULL');
  const id=createId(),savedAt=now();
  if(!validId(id)||records.some(r=>r.id===id)||!Number.isSafeInteger(savedAt)||savedAt<0||!Number.isFinite(new Date(savedAt).getTime()))throw fail('INVALID_RECORD');
  const record={id,name:clean,savedAt,project:copy(project)};
  if(!storage||typeof storage.setItem!=='function')throw fail('STORAGE_UNAVAILABLE');
  try{storage.setItem(key(project.id),JSON.stringify({schema:SCHEMA,projectId:project.id,records:[...records,record]}));}
  catch{throw fail('STORAGE_WRITE_FAILED');}
  return copy(record);
 }
 function load(projectId,checkpointId){
  if(!validId(checkpointId))throw fail('NOT_FOUND');
  const record=read(projectId).find(r=>r.id===checkpointId);if(!record)throw fail('NOT_FOUND');return copy(record);
 }
 // Remove only the explicitly observed record; keep every other current
 // checkpoint, even if another tab has added one since the list was shown.
 function remove(projectId,observed){
  if(!observed||!validId(observed.id)||observed.project?.id!==projectId)throw fail('CHECKPOINT_CHANGED');
  const records=read(projectId),record=records.find(r=>r.id===observed.id);
  if(!record||!sameCheckpointProject(record,observed))throw fail('CHECKPOINT_CHANGED');
  if(!storage||typeof storage.setItem!=='function')throw fail('STORAGE_UNAVAILABLE');
  try{storage.setItem(key(projectId),JSON.stringify({schema:SCHEMA,projectId,records:records.filter(r=>r.id!==record.id)}));}
  catch{throw fail('STORAGE_WRITE_FAILED');}
  return true;
 }
 return Object.freeze({list,save,load,listDetached,remove});
}
