// Measured wall cabinet mounting geometry only. A rear edge on a wall run is
// not proof of structural backing, anchors, fasteners, site tolerances or installation.
import {bounds,worktopFor} from './model.mjs';
import {roomWallRuns} from './room-footprint.mjs';
const floor=p=>p.y??(p.type==='wall'?1450:0);
const rear={0:'north',90:'west',180:'south',270:'east'};
const overlap=(a,b)=>Math.max(0,Math.min(a[1],b[1])-Math.max(a[0],b[0]));
const footprintOverlap=(a,b)=>overlap([a.x,a.x+a.w],[b.x,b.x+b.w])&&overlap([a.z,a.z+a.d],[b.z,b.z+b.d]);
export function wallMountingDimensions(room,piece,pieces=[]){
 if(!room||!['wall','floating-media'].includes(piece?.type)||!Object.hasOwn(rear,piece.rotation))return null;
 const b=bounds(piece),y=floor(piece),side=rear[piece.rotation],horizontal=side==='north'||side==='south',span=horizontal?[b.x,b.x+b.w]:[b.z,b.z+b.d],coordinate=side==='north'?b.z:side==='south'?b.z+b.d:side==='west'?b.x:b.x+b.w;
 // Runs have exact inward normals; only the actual local rear face qualifies.
 const candidates=roomWallRuns(room).filter(r=>r.wall===side).map(r=>{
  const line=horizontal?r.z:r.x,start=horizontal?r.x:r.z,gap=(coordinate-line)*(horizontal?r.nz:r.nx);
  return {wallRunId:r.id,wall:r.wall,gapMm:gap,overlapMm:overlap(span,[start,start+r.widthMm])};
 }).filter(r=>r.gapMm>=0&&r.overlapMm>0).sort((a,b)=>a.gapMm-b.gapMm||b.overlapMm-a.overlapMm||a.wallRunId.localeCompare(b.wallRunId));
 const contact=candidates.filter(r=>r.gapMm===0),contactMm=Math.min(piece.w,contact.reduce((n,r)=>n+r.overlapMm,0));
 const under=pieces.filter(q=>q.id!==piece.id&&floor(q)+q.h<=y&&footprintOverlap(b,bounds(q))).map(q=>({id:q.id,type:q.type,topMm:floor(q)+q.h,gapMm:y-floor(q)-q.h,worktop:!!worktopFor(q)})).sort((a,b)=>a.gapMm-b.gapMm||a.id.localeCompare(b.id));
 const worktops=under.filter(q=>q.worktop);
 return {pieceId:piece.id,rearSide:side,lowerMm:y,upperMm:y+piece.h,ceilingGapMm:room.h-y-piece.h,minLowerMm:piece.type==='floating-media'?150:1,maxLowerMm:room.h-piece.h,rearWidthMm:piece.w,contactMm,status:contactMm===piece.w?'rear-edge-aligned':contactMm?'partial-rear-edge':'detached',contactRuns:contact.map(r=>r.wallRunId),nearestRearRun:candidates[0]??null,nearestBelow:under[0]??null,nearestWorktop:worktops[0]??null,structuralApproval:false,installationQuoted:false};
}
