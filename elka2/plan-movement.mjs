// Pure plan movement preview. Coordinates are the canonical lower-left
// rotated footprint in whole millimetres. No edits, history, provider calls,
// or guessed geometry: single moves use applyEdit; groups validate one final model.
import {bounds,applyEdit,validate} from './model.mjs';
import {roomWallRuns} from './room-footprint.mjs';

const finite=Number.isFinite,integer=Number.isInteger,cmp=(a,b)=>a<b?-1:a>b?1:0;
const level=p=>p.y??(p.type==='wall'?1450:0);
const overlapHeight=(a,b)=>level(a)<level(b)+b.h&&level(b)<level(a)+a.h;
const gap=(a,len,b,other)=>Math.max(0,b-a-len,a-b-other);
const gridValue=(v,grid)=>Math.round(grid>1?Math.round(v/grid)*grid:v);
const empty=()=>({x:null,z:null});
const label=snap=>[snap.x?.label,snap.z?.label].filter(Boolean).join(' · ')||null;
const wall=(axis,side,valueMm)=>({type:'wall',edge:side,axis,valueMm,label:side[0].toUpperCase()+side.slice(1)+' wall'});
const adjacent=(axis,edge,valueMm,targetId)=>({type:'adjacent',edge,axis,valueMm,targetId,label:'Adjacent edge · '+targetId});
function nearest(candidates,raw,threshold){
 const available=candidates.filter(c=>finite(c.valueMm)&&Math.abs(c.valueMm-raw)<=threshold);
 available.sort((a,b)=>Math.abs(a.valueMm-raw)-Math.abs(b.valueMm-raw)||(a.type==='wall'?0:1)-(b.type==='wall'?0:1)||cmp(String(a.targetId??''),String(b.targetId??''))||a.valueMm-b.valueMm||cmp(a.edge,b.edge));
 return available[0]??null;
}
function result(valid,x,z,options){
 const {rawX,rawZ,nextProject=null,reason=null,snap=empty(),changed=false,snapRejectedReason=null}=options;
 return {valid,x,z,nextProject:valid?nextProject:null,reason:valid?null:reason,snapLabel:label(snap),snap,rawX,rawZ,changed:!!(valid&&changed),snapRejectedReason};
}

/**
 * Resolve an intended plan location. A raw footprint outside the room is
 * invalid unless explicit edge snapping is enabled and that exact boundary
 * is within tolerance. No generic clamp or search for a different position.
 *
 * Optional alignment considers only physically neighboring, vertically
 * overlapping pieces. The closest exact wall/edge on each axis is tried
 * together. If it would cause a model validation error, a valid original
 * grid intent is retained (never an arbitrary alternate location).
 */
export function proposePlanMove(project,id,rawX,rawZ,{gridMm=10,snapEdges=true,snapThresholdMm=35}={}){
 const raw={rawX,rawZ},fail=(x,z,reason,snap=empty())=>result(false,x,z,{...raw,reason,snap});
 if(!finite(rawX)||!finite(rawZ))return fail(null,null,'Invalid plan coordinates');
 if(!integer(gridMm)||gridMm<0||gridMm>1000||typeof snapEdges!=='boolean'||!finite(snapThresholdMm)||snapThresholdMm<0||snapThresholdMm>250)return fail(Math.round(rawX),Math.round(rawZ),'Invalid movement settings');
 const piece=Array.isArray(project?.pieces)?project.pieces.find(p=>p?.id===id):null,room=project?.room;
 if(!piece)return fail(Math.round(rawX),Math.round(rawZ),'Unknown component ID');
 if(!room||!integer(room.w)||!integer(room.d))return fail(Math.round(rawX),Math.round(rawZ),'Invalid room dimensions');
 const current=bounds(piece),maxX=room.w-current.w,maxZ=room.d-current.d;
 if(![current.w,current.d,maxX,maxZ].every(integer)||current.w<=0||current.d<=0||maxX<0||maxZ<0)return fail(Math.round(rawX),Math.round(rawZ),'Component footprint exceeds room boundaries');

 const xWalls=[wall('x','west',0),wall('x','east',maxX)],zWalls=[wall('z','north',0),wall('z','south',maxZ)];
 const outsideX=rawX<0||rawX>maxX,outsideZ=rawZ<0||rawZ>maxZ;
 const requiredX=outsideX&&snapEdges?nearest(xWalls,rawX,snapThresholdMm):null,requiredZ=outsideZ&&snapEdges?nearest(zWalls,rawZ,snapThresholdMm):null;
 // Even a rounding operation must not hide a genuinely out-of-room raw
 // intent. A deliberate nearby wall snap is the sole exception.
 if((outsideX&&!requiredX)||(outsideZ&&!requiredZ))return fail(Math.round(rawX),Math.round(rawZ),'Component footprint exceeds room boundaries');

 const baseSnap={x:requiredX,z:requiredZ},baseX=requiredX?.valueMm??gridValue(rawX,gridMm),baseZ=requiredZ?.valueMm??gridValue(rawZ,gridMm);
 const xCandidates=[...xWalls],zCandidates=[...zWalls];
 if(snapEdges)for(const other of project.pieces){
  if(!other||other.id===id||!overlapHeight(piece,other))continue;
  const b=bounds(other);
  // A near perpendicular overlap/gap is required: do not align with a
  // distant room object simply because one coordinate happens to match.
  if(gap(rawZ,current.d,b.z,b.d)<=snapThresholdMm){
   xCandidates.push(adjacent('x','touch-left',b.x+b.w,other.id),adjacent('x','touch-right',b.x-current.w,other.id),adjacent('x','align-left',b.x,other.id),adjacent('x','align-right',b.x+b.w-current.w,other.id));
  }
  if(gap(rawX,current.w,b.x,b.w)<=snapThresholdMm){
   zCandidates.push(adjacent('z','touch-north',b.z+b.d,other.id),adjacent('z','touch-south',b.z-current.d,other.id),adjacent('z','align-north',b.z,other.id),adjacent('z','align-south',b.z+b.d-current.d,other.id));
  }
 }
 // If already inside the room, don't propose an edge outside the measured
 // footprint (for instance aligning a larger piece with another's end).
 const xSnap=requiredX??(snapEdges?nearest(xCandidates.filter(c=>c.valueMm>=0&&c.valueMm<=maxX),rawX,snapThresholdMm):null);
 const zSnap=requiredZ??(snapEdges?nearest(zCandidates.filter(c=>c.valueMm>=0&&c.valueMm<=maxZ),rawZ,snapThresholdMm):null);
 const snap={x:xSnap,z:zSnap},x=xSnap?.valueMm??baseX,z=zSnap?.valueMm??baseZ;
 const attempt=(ax,az)=>{try{return {nextProject:applyEdit(project,{op:'update',id,patch:{x:ax,z:az}}),reason:null};}catch(error){return {nextProject:null,reason:error instanceof Error?error.message:String(error)};}};
 const accept=(ax,az,nextProject,snap,snapRejectedReason=null)=>result(true,ax,az,{...raw,nextProject,snap,snapRejectedReason,changed:ax!==current.x||az!==current.z});
 const preferred=attempt(x,z);
 if(preferred.nextProject)return accept(x,z,preferred.nextProject,snap);
 if(x!==baseX||z!==baseZ){const base=attempt(baseX,baseZ);if(base.nextProject)return accept(baseX,baseZ,base.nextProject,baseSnap,preferred.reason);}
 return fail(x,z,preferred.reason,snap);
}

/**
 * Preview one exact physical wall offset in canonical whole millimetres.
 * The perpendicular coordinate and every non-location field are preserved.
 * Unlike drag snapping, there is no alternate candidate, rounding or clamp.
 */
export function proposeWallAlignment(project,id,wall,gapMm=0){
 const fail=(reason,x=null,z=null)=>({...result(false,x,z,{rawX:x,rawZ:z,reason}),wall,gapMm});
 if(!['north','south','west','east','notch-horizontal','notch-vertical'].includes(wall))return fail('Invalid wall');
 if(!integer(gapMm)||gapMm<0||gapMm>1000)return fail('Invalid wall gap (0–1000 mm, whole millimetres)');
 const piece=Array.isArray(project?.pieces)?project.pieces.find(p=>p?.id===id):null,room=project?.room;
 if(!piece)return fail('Unknown component ID');
 if(!room||!integer(room.w)||!integer(room.d)||room.w<=0||room.d<=0)return fail('Invalid room dimensions');
 const b=bounds(piece);
 if(![b.x,b.z,b.w,b.d].every(integer)||b.w<=0||b.d<=0)return fail('Invalid component footprint');
 const run=roomWallRuns(room).find(r=>r.id===wall);
 if(!run)return fail('Selected measured wall run is unavailable');
 const horizontal=run.dx===1,along=horizontal?b.x:b.z,span=horizontal?b.w:b.d,start=horizontal?run.x:run.z;
 let x=b.x,z=b.z;
 if(horizontal)z=run.nz>0?run.z+gapMm:run.z-b.d-gapMm;
 else x=run.nx>0?run.x+gapMm:run.x-b.w-gapMm;
 // A gross bounding-room axis is not a measured wall where a corner is
 // missing. Full perpendicular span must correspond to this actual run.
 // Never redirect to a different run or change the preserved coordinate.
 if(along<start||along+span>start+run.widthMm)return fail('Footprint extends beyond selected measured wall run',x,z);
 return {...proposePlanMove(project,id,x,z,{gridMm:1,snapEdges:false}),wall,gapMm};
}

/**
 * Preview an exact edge alignment or adjacency to a stationary component.
 * Both footprints are measured in world axes after their existing rotations.
 * "align-*" matches an edge (gap must be zero); a physical direction places
 * the moving footprint outside that edge with the requested exact gap.
 * The other coordinate remains unchanged; this is never an automatic search.
 */
export function proposePieceAlignment(project,movingId,referenceId,relation,gapMm=0){
 const context={movingId,referenceId,relation,gapMm},fail=(reason,x=null,z=null)=>({...result(false,x,z,{rawX:x,rawZ:z,reason}),...context});
 const align=['align-west','align-east','align-north','align-south'].includes(relation);
 if(!align&&!['west','east','north','south'].includes(relation))return fail('Invalid component alignment relation');
 if(!integer(gapMm)||gapMm<0||gapMm>1000)return fail('Invalid component gap (0–1000 mm, whole millimetres)');
 if(align&&gapMm!==0)return fail('Matching edges requires a zero gap');
 if(movingId===referenceId)return fail('Cannot align a component to itself');
 const pieces=project?.pieces,room=project?.room;
 if(!Array.isArray(pieces))return fail('Unknown moving component ID');
 const moving=pieces.find(p=>p?.id===movingId),reference=pieces.find(p=>p?.id===referenceId);
 if(!moving)return fail('Unknown moving component ID');
 if(!reference)return fail('Unknown reference component ID');
 if(!room||!integer(room.w)||!integer(room.d)||room.w<=0||room.d<=0)return fail('Invalid room dimensions');
 const m=bounds(moving),r=bounds(reference),good=b=>[b.x,b.z,b.w,b.d].every(integer)&&b.w>0&&b.d>0;
 if(!good(m)||!good(r))return fail('Invalid component footprint');
 let x=m.x,z=m.z;
 switch(relation){
  case 'align-west':x=r.x;break;
  case 'align-east':x=r.x+r.w-m.w;break;
  case 'align-north':z=r.z;break;
  case 'align-south':z=r.z+r.d-m.d;break;
  case 'west':x=r.x-m.w-gapMm;break;
  case 'east':x=r.x+r.w+gapMm;break;
  case 'north':z=r.z-m.d-gapMm;break;
  case 'south':z=r.z+r.d+gapMm;break;
 }
 return {...proposePlanMove(project,movingId,x,z,{gridMm:1,snapEdges:false}),...context};
}

/**
 * Translate 2–20 selected components as one rigid group in whole world mm.
 * The original project and a single simultaneous final clone are validated;
 * sequential updates would wrongly reject moves into a peer's old position.
 * No rounding, clamping, snapping or alternative search is permitted.
 */
export function proposeGroupMove(project,ids,dx,dz){
 const fail=(reason,moves=[])=>({valid:false,changed:false,reason,moves,nextProject:null,dx,dz});
 if(!integer(dx)||!integer(dz)||Math.abs(dx)>20000||Math.abs(dz)>20000)return fail('Invalid group movement (−20000–20000 mm, whole millimetres)');
 if(!Array.isArray(ids)||ids.length<2||ids.length>20)return fail('Select 2–20 distinct components');
 const requested=Array.from(ids);
 if(requested.some(id=>typeof id!=='string')||new Set(requested).size!==requested.length)return fail('Select 2–20 distinct components');
 try{
  const originalIssues=validate(project);
  if(originalIssues.length)return fail(originalIssues.join('; '));
  const index=new Map(project.pieces.map(p=>[p.id,p]));
  if(requested.some(id=>!index.has(id)))return fail('Unknown component ID in group');
  const moves=requested.map(id=>{const p=index.get(id);return {id,oldX:p.x,oldZ:p.z,x:p.x+dx,z:p.z+dz};});
  const nextProject=structuredClone(project),relocated=new Map(moves.map(m=>[m.id,m]));
  for(const p of nextProject.pieces){const move=relocated.get(p.id);if(move){p.x=move.x;p.z=move.z;}}
  const issues=validate(nextProject);
  if(issues.length)return fail(issues.join('; '),moves);
  return {valid:true,changed:dx!==0||dz!==0,reason:null,moves,nextProject,dx,dz};
 }catch(error){return fail(error instanceof Error?error.message:String(error));}
}
