import {roomWallRuns,roomNotchRect} from './room-footprint.mjs';
// Measured architectural openings. Millimetres, x starts on west, z starts on north.
// Doors are open apertures; swing, lintels, structural and local-code checks need site review.
export const WALLS=Object.freeze(['north','south','west','east']);
export const OPENING_WALLS=Object.freeze([...WALLS,'notch-horizontal','notch-vertical']);
export function openingWallRun(room,wall){
 if(!room||!OPENING_WALLS.includes(wall)||![room.w,room.d,room.h].every(Number.isFinite))return null;
 if(!WALLS.includes(wall)&&!roomNotchRect(room))return null;
 return roomWallRuns(room).find(r=>r.id===wall)??null;
}
// Outer offsets retain the historical global wall axis. Return offsets start
// at the minimum x/z of the actual return run. All outputs are world mm.
export function featureWorldSpan(room,f){
 const run=openingWallRun(room,f?.wall);if(!run||![f.offsetMm,f.widthMm,f.sillMm,f.heightMm].every(Number.isFinite)||f.widthMm<=0)return null;
 const a=f.offsetMm-run.offsetMm;if(a<0||a+f.widthMm>run.widthMm)return null;
 const start={x:run.x+run.dx*a,z:run.z+run.dz*a},end={x:start.x+run.dx*f.widthMm,z:start.z+run.dz*f.widthMm};
 return {run,start,end,center:{x:(start.x+end.x)/2,z:(start.z+end.z)/2,y:f.sillMm+f.heightMm/2}};
}
const fields=['id','type','wall','offsetMm','widthMm','sillMm','heightMm'];
const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const plain=o=>!!o&&typeof o==='object'&&!Array.isArray(o)&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null);
const overlap=(a,w,b,v)=>a<b+v&&b<a+w;
const length=(room,wall)=>['north','south'].includes(wall)?room.w:room.d;
export function featureZone(room,f,depth=100){
 // Preserve historical exterior return values; validated inner features use
 // the true boundary normal and never reserve the omitted notch floor.
 if(WALLS.includes(f?.wall)){
  const dep=Math.min(depth,['north','south'].includes(f.wall)?room.d:room.w),a=f.offsetMm,b=f.widthMm;
  return f.wall==='north'?{x:a,z:0,w:b,d:dep}:f.wall==='south'?{x:a,z:room.d-dep,w:b,d:dep}:f.wall==='west'?{x:0,z:a,w:dep,d:b}:{x:room.w-dep,z:a,w:dep,d:b};
 }
 const span=featureWorldSpan(room,f);if(!span||!Number.isFinite(depth)||depth<=0)return null;
 const {run,start,end}=span,available=run.nx>0?room.w-start.x:run.nx<0?start.x:run.nz>0?room.d-start.z:start.z,dep=Math.min(depth,available);
 const far={x:end.x+run.nx*dep,z:end.z+run.nz*dep};
 return {x:Math.min(start.x,far.x),z:Math.min(start.z,far.z),w:Math.abs(far.x-start.x),d:Math.abs(far.z-start.z)};
}
export function validateRoomFeatures(room,pieces=[]){
 if(!Object.hasOwn(room,'features'))return [];
 if(!Array.isArray(room.features)||room.features.length>24)return ['Room openings must be a list of at most 24 measured features'];
 const errors=[],ids=new Set(),good=[];
 for(const f of room.features){
  if(!plain(f)||Object.keys(f).length!==fields.length||!fields.every(k=>Object.hasOwn(f,k))||typeof f.id!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(f.id)||ids.has(f.id)||!['window','door'].includes(f.type)||!OPENING_WALLS.includes(f.wall)||(!WALLS.includes(f.wall)&&pieces.some(p=>p?.id===f.id))){errors.push('Invalid or duplicate room opening');continue;}
  ids.add(f.id);
  const run=openingWallRun(room,f.wall),inner=!WALLS.includes(f.wall),max=inner?run?.widthMm??-1:length(room,f.wall),door=f.type==='door';
  if(inner&&!run){errors.push(f.id+': return opening requires a valid measured notch wall');continue;}
  if(!int(f.offsetMm,0,max)||!int(f.widthMm,door?500:300,door?2500:6000)||!int(f.sillMm,0,room.h)||!int(f.heightMm,door?1900:300,room.h)||f.offsetMm+f.widthMm>max||f.sillMm+f.heightMm>room.h||(door&&f.sillMm!==0)){errors.push(f.id+': opening dimensions exceed wall or are invalid');continue;}
  good.push(f);
 }
 for(let i=0;i<good.length;i++)for(let j=0;j<i;j++){const a=good[i],b=good[j];if(a.wall===b.wall&&overlap(a.offsetMm,a.widthMm,b.offsetMm,b.widthMm)&&overlap(a.sillMm,a.heightMm,b.sillMm,b.heightMm))errors.push(a.id+' overlaps room opening '+b.id);}
 for(const f of good){
  const b=featureZone(room,f,f.type==='door'?Math.min(f.widthMm,900):100);if(!b)continue;
  for(const p of pieces){if(!p||![p.x,p.z,p.w,p.d,p.h].every(Number.isInteger)||![0,90,180,270].includes(p.rotation))continue;
   const turned=p.rotation===90||p.rotation===270,w=turned?p.d:p.w,d=turned?p.w:p.d,y=p.y??(p.type==='wall'?1450:0);
   if(overlap(p.x,w,b.x,b.w)&&overlap(p.z,d,b.z,b.d)&&overlap(y,p.h,f.sillMm,f.heightMm))errors.push((p.id||'Component')+' blocks measured '+f.type+' '+f.id);
  }
 }
 return errors;
}
// Optional measured full-height columns. These are existing site obstructions,
// not furniture, supplied structural products, or a verified structural design.
const columnFields=['id','x','z','w','d'],safeId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(id);
const rectOverlap=(a,b)=>overlap(a.x,a.w,b.x,b.w)&&overlap(a.z,a.d,b.z,b.d);
export function validateRoomColumns(room,pieces=[]){
 if(!room||!Object.hasOwn(room,'columns'))return [];
 if(!Array.isArray(room.columns)||room.columns.length>12)return ['Room columns must be a list of at most 12 measured columns'];
 if(!Number.isInteger(room.w)||!Number.isInteger(room.d)||!Number.isInteger(room.h))return ['Invalid room dimensions for measured columns'];
 const errors=[],ids=new Set((Array.isArray(room.features)?room.features:[]).map(f=>f?.id).filter(safeId)),good=[];
 for(const c of room.columns){
  if(!plain(c)||Object.keys(c).length!==columnFields.length||!columnFields.every(k=>Object.hasOwn(c,k))||!safeId(c.id)||ids.has(c.id)||pieces.some(p=>p?.id===c.id)){errors.push('Invalid or duplicate room column');continue;}
  ids.add(c.id);
  if(!int(c.x,0,room.w)||!int(c.z,0,room.d)||!int(c.w,100,3000)||!int(c.d,100,3000)||c.x+c.w>room.w||c.z+c.d>room.d){errors.push(c.id+': column dimensions exceed room or are invalid');continue;}
  good.push(c);
 }
 for(let i=0;i<good.length;i++)for(let j=0;j<i;j++)if(rectOverlap(good[i],good[j]))errors.push(good[i].id+' overlaps measured column '+good[j].id);
 const openings=(Array.isArray(room.features)?room.features:[]).filter(f=>f&&['door','window'].includes(f.type)&&OPENING_WALLS.includes(f.wall)&&Number.isInteger(f.offsetMm)&&Number.isInteger(f.widthMm)&&f.widthMm>0);
 for(const c of good){
  for(const f of openings){const zone=featureZone(room,f,f.type==='door'?Math.min(f.widthMm,900):100);if(zone&&rectOverlap(c,zone))errors.push(c.id+' overlaps measured '+f.type+' reserve '+f.id);}
  for(const p of pieces){
   if(!p||![p.x,p.z,p.w,p.d].every(Number.isInteger)||![0,90,180,270].includes(p.rotation))continue;
   const turned=p.rotation===90||p.rotation===270,b={x:p.x,z:p.z,w:turned?p.d:p.w,d:turned?p.w:p.d};
   if(rectOverlap(c,b))errors.push((p.id||'Component')+' overlaps measured column '+c.id);
  }
 }
 return errors;
}
export function roomColumnZones(room){
 return (Array.isArray(room?.columns)?room.columns:[]).map(c=>({...c,y:0,h:room.h,physical:true}));
}
// Partition by measured opening edges; retain only solid cells. Merge adjacent
// horizontal cells per vertical row, preserving exact cutout area without holes in walls.
export function wallSegments(room,wall){
 const run=openingWallRun(room,wall);if(!run)return [];const start=run.offsetMm,w=start+run.widthMm,h=room.h,openings=(room.features??[]).filter(f=>f.wall===wall);
 if(!openings.length)return [{offsetMm:start,widthMm:w-start,yMm:0,heightMm:h}];
 const xs=[...new Set([start,w,...openings.flatMap(f=>[f.offsetMm,f.offsetMm+f.widthMm])])].sort((a,b)=>a-b);
 const ys=[...new Set([0,h,...openings.flatMap(f=>[f.sillMm,f.sillMm+f.heightMm])])].sort((a,b)=>a-b);
 const out=[];
 for(let j=0;j<ys.length-1;j++){let start=null;for(let i=0;i<xs.length-1;i++){
  const x=xs[i],y=ys[j],solid=!openings.some(f=>x>=f.offsetMm&&x<f.offsetMm+f.widthMm&&y>=f.sillMm&&y<f.sillMm+f.heightMm);
  if(solid&&start===null)start=x;
  if(start!==null&&(!solid||i===xs.length-2)){const end=solid?xs[i+1]:x;out.push({offsetMm:start,widthMm:end-start,yMm:y,heightMm:ys[j+1]-y});start=null;}
 }}
 return out;
}

// Existing measured utility reference points only. These are not confirmed
// services, circuits, pipe routes, outlet specifications or solid obstructions.
export const UTILITY_TYPES=Object.freeze(['water','drain','electrical','ventilation']);
const utilityFields=['id','type','wall','offsetMm','heightMm'];
export function roomUtilityPosition(room,u){
 return {x:u.wall==='west'?0:u.wall==='east'?room.w:u.offsetMm,
 z:u.wall==='north'?0:u.wall==='south'?room.d:u.offsetMm,y:u.heightMm};
}
export function validateRoomUtilities(room,pieces=[]){
 if(!room||!Object.hasOwn(room,'utilities'))return [];
 if(!Array.isArray(room.utilities)||room.utilities.length>24)return ['Room utilities must be a list of at most 24 measured points'];
 if(![room.w,room.d,room.h].every(Number.isInteger))return ['Invalid room dimensions for measured utilities'];
 const errors=[],ids=new Set([...(Array.isArray(room.features)?room.features:[]),...(Array.isArray(room.columns)?room.columns:[]),...pieces].map(x=>x?.id).filter(safeId)),positions=new Set();
 for(const u of room.utilities){
  if(!plain(u)||Object.keys(u).length!==utilityFields.length||!utilityFields.every(k=>Object.hasOwn(u,k))||!safeId(u.id)||ids.has(u.id)||!UTILITY_TYPES.includes(u.type)||!WALLS.includes(u.wall)){errors.push('Invalid or duplicate room utility');continue;}
  ids.add(u.id);
  if(!int(u.offsetMm,0,length(room,u.wall))||!int(u.heightMm,0,room.h)){errors.push(u.id+': utility point exceeds wall bounds or is invalid');continue;}
  const {x,y,z}=roomUtilityPosition(room,u),key=x+'|'+y+'|'+z;
  if(positions.has(key))errors.push(u.id+': coincident measured utility point');else positions.add(key);
 }
 return errors;
}
// A utility marker behind measured furniture is allowed; it is NOT a collision
// or an engineering confirmation. Opening/column conflicts are review flags.
export function roomUtilityCoverage(room,u){
 const p=roomUtilityPosition(room,u),openings=(room.features??[]).filter(f=>f.wall===u.wall&&u.offsetMm>f.offsetMm&&u.offsetMm<f.offsetMm+f.widthMm&&u.heightMm>f.sillMm&&u.heightMm<f.sillMm+f.heightMm);
 const columns=(room.columns??[]).filter(c=>p.x>=c.x&&p.x<=c.x+c.w&&p.z>=c.z&&p.z<=c.z+c.d);
 return [...openings.map(f=>({id:f.id,type:f.type})),...columns.map(c=>({id:c.id,type:'column'}))];
}
