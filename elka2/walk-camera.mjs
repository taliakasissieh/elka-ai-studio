// View-only first-person navigation in canonical world millimetres. Conservative
// square camera clearance, not a collision/accessibility or building survey.
import {bounds} from './model.mjs';
import {roomColumnZones} from './room-features.mjs';
import {roomNotchRect,roomFloorRectangles} from './room-footprint.mjs';
export const WALK_EYE_MM=1550,WALK_MARGIN_MM=220,WALK_HEAD_MM=1750;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v)),finite=Number.isFinite;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
function usableRoom(room){return room&&[room.w,room.d,room.h].every(finite)&&room.w>2*WALK_MARGIN_MM&&room.d>2*WALK_MARGIN_MM&&room.h>=WALK_HEAD_MM;}
export function walkObstacles(project,extraObstacles=[]){
 const room=project?.room;if(!usableRoom(room))return [];
 const notch=roomNotchRect(room);
 const all=[...(project.pieces||[]).map(p=>({...bounds(p),y:p.y??(p.type==='wall'?1450:0),h:p.h})),...roomColumnZones(room),...extraObstacles,...(notch?[{...notch,y:0,h:room.h,notchBoundary:true}]:[])];
 return all.filter(b=>[b.x,b.z,b.w,b.d,b.y,b.h].every(finite)&&b.w>0&&b.d>0&&b.h>0&&b.y<WALK_HEAD_MM&&b.y+b.h>0).map(b=>({x:b.x-WALK_MARGIN_MM,z:b.z-WALK_MARGIN_MM,w:b.w+2*WALK_MARGIN_MM,d:b.d+2*WALK_MARGIN_MM,...(b.notchBoundary?{notchBoundary:true}:{})}));
}
const inside=(r,x,z)=>x>=WALK_MARGIN_MM&&z>=WALK_MARGIN_MM&&x<=r.w-WALK_MARGIN_MM&&z<=r.d-WALK_MARGIN_MM;
const occupied=(o,x,z)=>x>=o.x&&x<=o.x+o.w&&z>=o.z&&z<=o.z+o.d;
const clear=(r,obs,x,z)=>inside(r,x,z)&&!obs.some(o=>occupied(o,x,z));
export function walkPoseValid(project,pose,{extraObstacles=[]}={}){
 const room=project?.room;
 return usableRoom(room)&&pose&&[pose.x,pose.y,pose.z,pose.yaw,pose.pitch].every(finite)&&pose.y===WALK_EYE_MM&&pose.pitch>=-.75&&pose.pitch<=.60&&clear(room,walkObstacles(project,extraObstacles),pose.x,pose.z)===true||false;
}
export function initialWalkPose(project,{extraObstacles=[]}={}){
 const r=project?.room;if(!usableRoom(r))return null;
 const obstacles=walkObstacles(project,extraObstacles),pieces=project.pieces||[],target=pieces.length?{x:(Math.min(...pieces.map(p=>bounds(p).x))+Math.max(...pieces.map(p=>{const b=bounds(p);return b.x+b.w;})))/2,z:(Math.min(...pieces.map(p=>bounds(p).z))+Math.max(...pieces.map(p=>{const b=bounds(p);return b.z+b.d;})))/2}:{x:r.w/2,z:r.d/2};
 const notch=roomNotchRect(r);if(notch&&occupied(notch,target.x,target.z)){const a=roomFloorRectangles(r).sort((a,b)=>b.w*b.d-a.w*a.d)[0];target.x=a.x+a.w/2;target.z=a.z+a.d/2;}
 const want=clamp(Math.hypot(r.w,r.d)*.40,1600,3200);
 let best=null;
 // Fixed 25x25 candidates including wall-margin edges, bounded CPU. Failure is
 // conservative and honest: never invent an out-of-room/inside-cabinet fallback.
 for(let xi=0;xi<25;xi++)for(let zi=0;zi<25;zi++){
  const x=WALK_MARGIN_MM+(r.w-2*WALK_MARGIN_MM)*xi/24,z=WALK_MARGIN_MM+(r.d-2*WALK_MARGIN_MM)*zi/24;
  if(!clear(r,obstacles,x,z))continue;
  const wall=Math.min(x,z,r.w-x,r.d-z),furniture=obstacles.reduce((m,b)=>Math.min(m,Math.hypot(Math.max(b.x-x,0,x-b.x-b.w),Math.max(b.z-z,0,z-b.z-b.d))),Infinity);
  const distance=Math.hypot(target.x-x,target.z-z),score=-Math.abs(distance-want)+Math.min(900,furniture)*1.5+Math.min(550,wall)*.4;
  if(!best||score>best.score)best={x,z,score};
 }
 if(!best)return null;
 return {x:best.x,y:WALK_EYE_MM,z:best.z,yaw:Math.atan2(target.x-best.x,target.z-best.z),pitch:-.12};
}
// Slab intersection of a complete segment against a conservative rectangle.
// Includes any crossing even if both endpoints are clear.
function segmentEntry(x,z,dx,dz,o){
 let a=0,b=1;
 for(const [p,v,lo,hi] of [[x,dx,o.x,o.x+o.w],[z,dz,o.z,o.z+o.d]]){
  if(Math.abs(v)<1e-9){if(p<lo||p>hi)return Infinity;continue;}
  let t0=(lo-p)/v,t1=(hi-p)/v;if(t0>t1)[t0,t1]=[t1,t0];
  a=Math.max(a,t0);b=Math.min(b,t1);if(a>b)return Infinity;
 }
 return a<=1&&b>=0?a:Infinity;
}
export function moveWalkPose(project,pose,{forwardMm=0,strafeMm=0,yawDelta=0,pitchDelta=0,extraObstacles=[]}={}){
 const unchanged=(reason)=>({pose:pose?{...pose}:null,blocked:true,reason,changed:false});
 if(![forwardMm,strafeMm,yawDelta,pitchDelta].every(finite)||Math.hypot(forwardMm,strafeMm)>1000||Math.abs(yawDelta)>Math.PI||Math.abs(pitchDelta)>Math.PI)return unchanged('invalid-motion');
 if(!walkPoseValid(project,pose,{extraObstacles}))return unchanged('no-clear-position');
 const r=project.room,obs=walkObstacles(project,extraObstacles),yaw=wrap(pose.yaw+yawDelta),pitch=clamp(pose.pitch+pitchDelta,-.75,.60);
 // Facing +Z, screen-right is -X; cross(forward,worldUp) matches renderer.
 const dx=Math.sin(yaw)*forwardMm-Math.cos(yaw)*strafeMm,dz=Math.cos(yaw)*forwardMm+Math.sin(yaw)*strafeMm,length=Math.hypot(dx,dz);
 let t=1,reason=null;
 if(length>1e-9){
  const wall=[dx>0?(r.w-WALK_MARGIN_MM-pose.x)/dx:dx<0?(WALK_MARGIN_MM-pose.x)/dx:Infinity,dz>0?(r.d-WALK_MARGIN_MM-pose.z)/dz:dz<0?(WALK_MARGIN_MM-pose.z)/dz:Infinity];
  const limit=Math.min(...wall);if(limit<1){t=Math.max(0,limit);reason='wall-boundary';}
  for(const o of obs){const hit=segmentEntry(pose.x,pose.z,dx,dz,o);if(hit<=t){t=Math.max(0,hit-1/length);reason=o.notchBoundary?'wall-boundary':'obstacle';}}
 }
 const next={x:pose.x+dx*t,y:WALK_EYE_MM,z:pose.z+dz*t,yaw,pitch};
 // Floating-point boundary roundoff must not land inside a wall or obstacle.
 if(!walkPoseValid(project,next,{extraObstacles})){next.x=pose.x;next.z=pose.z;reason??='obstacle';}
 return {pose:next,blocked:reason!==null,reason,changed:Object.keys(next).some(k=>next[k]!==pose[k])};
}
