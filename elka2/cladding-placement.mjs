// Wall-only exact placement assistance. No center placement on a floor or
// hidden fallback to another wall on tap. Canonical model verifies final contact.
import {roomWallRuns} from './room-footprint.mjs';
import {bounds,applyEdit} from './model.mjs';
const rotationFor=run=>run.nz===1?0:run.nx===1?90:run.nz===-1?180:270;
const axisFor=run=>run.dx===1?'x':'z';
function at(run,spec,start,id){
 if(start<0||start+spec.w>run.widthMm)return null;
 const rotation=rotationFor(run),x=run.x+(run.dx?start:run.nx<0?-spec.d:0),z=run.z+(run.dz?start:run.nz<0?-spec.d:0);
 return {...spec,id,type:spec.type,x,z,y:spec.type==='floating-media'?spec.y:0,rotation};
}
function checked(project,p){if(!p)return null;try{return {piece:p,nextProject:applyEdit(project,{op:'add',piece:p})}}catch{return null;}}
export function proposeCladdingTap(project,spec,id,x,z,{fixedRotation=false}={}){
 if(!['wall-cladding','floating-media'].includes(spec?.type)||![x,z].every(Number.isFinite))return null;
 // Resolve the actual nearest wall first. A shorter or incompatible nearest
 // wall must not silently redirect the tap onto a neighbouring run.
 const candidates=roomWallRuns(project.room).map(run=>{
  const axis=axisFor(run),along=(axis==='x'?x:z)-run[axis],distance=Math.abs(axis==='x'?z-run.z:x-run.x);return {run,along,distance};
 }).filter(r=>r.along>=0&&r.along<=r.run.widthMm&&r.distance<=200).sort((a,b)=>a.distance-b.distance);
 // Real plan clicks are quantized to screen pixels. Do not resolve a
 // near tie (under 20 mm) to an arbitrary wall at a corner.
 if(!candidates.length||candidates[1]&&Math.abs(candidates[1].distance-candidates[0].distance)<20)return null;
 const {run,along}=candidates[0];
 if(run.widthMm<spec.w||(fixedRotation&&rotationFor(run)!==spec.rotation))return null;
 // A tap near an unambiguous wall end means flush to that measured end,
 // not an impossible centered footprint extending beyond the same run.
 const start=Math.max(0,Math.min(run.widthMm-spec.w,Math.round(along-spec.w/2)));
 return checked(project,at(run,spec,start,id));
}
export function proposeQuickCladding(project,spec,id,{fixedRotation=false}={}){
 if(!['wall-cladding','floating-media'].includes(spec?.type))return null;
 for(const run of roomWallRuns(project.room)){
  if(run.widthMm<spec.w||(fixedRotation&&rotationFor(run)!==spec.rotation))continue;
  const axis=axisFor(run),size=axis==='x'?'w':'d',origin=run[axis],starts=new Set([0,run.widthMm-spec.w]);
  for(const p of [...project.pieces.map(bounds),...(project.room.columns??[])]){starts.add(p[axis]+p[size]-origin);starts.add(p[axis]-origin-spec.w);}
  for(const f of project.room.features??[]){if(f.wall===run.id){starts.add(f.offsetMm-run.offsetMm+f.widthMm);starts.add(f.offsetMm-run.offsetMm-spec.w);}}
  for(let d=0;d<=run.widthMm-spec.w;d+=300)starts.add(d);
  for(const start of [...starts].filter(x=>Number.isInteger(x)&&x>=0&&x+spec.w<=run.widthMm).sort((a,b)=>a-b).slice(0,150)){const result=checked(project,at(run,spec,start,id));if(result)return result;}
 }
 return null;
}
