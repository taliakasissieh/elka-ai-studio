// Measured architectural openings. Millimetres, x starts on west, z starts on north.
// Doors are open apertures; swing, lintels, structural and local-code checks need site review.
export const WALLS=Object.freeze(['north','south','west','east']);
const fields=['id','type','wall','offsetMm','widthMm','sillMm','heightMm'];
const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const plain=o=>!!o&&typeof o==='object'&&!Array.isArray(o)&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null);
const overlap=(a,w,b,v)=>a<b+v&&b<a+w;
const length=(room,wall)=>['north','south'].includes(wall)?room.w:room.d;
export function featureZone(room,f,depth=100){
 const dep=Math.min(depth,['north','south'].includes(f.wall)?room.d:room.w),a=f.offsetMm,b=f.widthMm;
 return f.wall==='north'?{x:a,z:0,w:b,d:dep}:f.wall==='south'?{x:a,z:room.d-dep,w:b,d:dep}:f.wall==='west'?{x:0,z:a,w:dep,d:b}:{x:room.w-dep,z:a,w:dep,d:b};
}
export function validateRoomFeatures(room,pieces=[]){
 if(!Object.hasOwn(room,'features'))return [];
 if(!Array.isArray(room.features)||room.features.length>24)return ['Room openings must be a list of at most 24 measured features'];
 const errors=[],ids=new Set(),good=[];
 for(const f of room.features){
  if(!plain(f)||Object.keys(f).length!==fields.length||!fields.every(k=>Object.hasOwn(f,k))||typeof f.id!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(f.id)||ids.has(f.id)||!['window','door'].includes(f.type)||!WALLS.includes(f.wall)){errors.push('Invalid or duplicate room opening');continue;}
  ids.add(f.id);
  const max=length(room,f.wall),door=f.type==='door';
  if(!int(f.offsetMm,0,max)||!int(f.widthMm,door?500:300,door?2500:6000)||!int(f.sillMm,0,room.h)||!int(f.heightMm,door?1900:300,room.h)||f.offsetMm+f.widthMm>max||f.sillMm+f.heightMm>room.h||(door&&f.sillMm!==0)){errors.push(f.id+': opening dimensions exceed wall or are invalid');continue;}
  good.push(f);
 }
 for(let i=0;i<good.length;i++)for(let j=0;j<i;j++){const a=good[i],b=good[j];if(a.wall===b.wall&&overlap(a.offsetMm,a.widthMm,b.offsetMm,b.widthMm)&&overlap(a.sillMm,a.heightMm,b.sillMm,b.heightMm))errors.push(a.id+' overlaps room opening '+b.id);}
 for(const f of good){
  const b=featureZone(room,f,f.type==='door'?Math.min(f.widthMm,900):100);
  for(const p of pieces){if(!p||![p.x,p.z,p.w,p.d,p.h].every(Number.isInteger)||![0,90,180,270].includes(p.rotation))continue;
   const turned=p.rotation===90||p.rotation===270,w=turned?p.d:p.w,d=turned?p.w:p.d,y=p.y??(p.type==='wall'?1450:0);
   if(overlap(p.x,w,b.x,b.w)&&overlap(p.z,d,b.z,b.d)&&overlap(y,p.h,f.sillMm,f.heightMm))errors.push((p.id||'Component')+' blocks measured '+f.type+' '+f.id);
  }
 }
 return errors;
}
// Partition by measured opening edges; retain only solid cells. Merge adjacent
// horizontal cells per vertical row, preserving exact cutout area without holes in walls.
export function wallSegments(room,wall){
 const w=length(room,wall),h=room.h,openings=(room.features??[]).filter(f=>f.wall===wall);
 if(!openings.length)return [{offsetMm:0,widthMm:w,yMm:0,heightMm:h}];
 const xs=[...new Set([0,w,...openings.flatMap(f=>[f.offsetMm,f.offsetMm+f.widthMm])])].sort((a,b)=>a-b);
 const ys=[...new Set([0,h,...openings.flatMap(f=>[f.sillMm,f.sillMm+f.heightMm])])].sort((a,b)=>a-b);
 const out=[];
 for(let j=0;j<ys.length-1;j++){let start=null;for(let i=0;i<xs.length-1;i++){
  const x=xs[i],y=ys[j],solid=!openings.some(f=>x>=f.offsetMm&&x<f.offsetMm+f.widthMm&&y>=f.sillMm&&y<f.sillMm+f.heightMm);
  if(solid&&start===null)start=x;
  if(start!==null&&(!solid||i===xs.length-2)){const end=solid?xs[i+1]:x;out.push({offsetMm:start,widthMm:end-start,yMm:y,heightMm:ys[j+1]-y});start=null;}
 }}
 return out;
}
