// Deterministic placement evidence, not a provider, installation or code check.
import {bounds,worktopFor} from './model.mjs';
import {roomUtilityPosition,featureZone,featureWorldSpan} from './room-features.mjs';
const prepTypes=new Set(['base','drawer','island']);
const landingTargetMm=600; // ELKA concept comparison target, not a regulatory minimum.
function run(p){
 const t=worktopFor(p);if(!t)return null;
 const b=bounds(p),vertical=p.rotation===90||p.rotation===270;
 return {key:JSON.stringify([p.rotation,vertical?b.x:b.z,vertical?b.w:b.d,p.y??0,p.h,t.material,t.thicknessMm]),
  start:vertical?b.z:b.x,end:vertical?b.z+b.d:b.x+b.w,vertical};
}
const gap=(a,b)=>Math.round(Math.hypot(Math.max(0,a.x-b.x-b.w,b.x-a.x-a.w),Math.max(0,a.z-b.z-b.d,b.z-a.z-a.d)));
const utilityTypes={water:['sink'],drain:['sink','dishwasher'],electrical:['dishwasher','fridge','hob-base','oven-tower'],ventilation:['hob-base']};
// A measured window immediately behind a cooktop envelope is not a verified
// heat/operation-safe placement. Conservative geometric projection only.
export function cooktopWindowAdjacency(pieces,room){
 const rows=[];
 for(const f of room.features??[]){if(f.type!=='window')continue;const z=featureZone(room,f,100),span=featureWorldSpan(room,f);if(!z||!span)continue;
  for(const p of pieces.filter(x=>x.type==='hob-base')){const b=bounds(p),x=Math.min(b.x+b.w,z.x+z.w)-Math.max(b.x,z.x),d=Math.min(b.z+b.d,z.z+z.d)-Math.max(b.z,z.z);
   if(x>0&&d>0)rows.push({hobId:p.id,windowId:f.id,overlapMm:span.run.dx?x:d});
  }
 }
 return rows;
}
export function kitchenPlacementReview(pieces,room){
 const prep=pieces.filter(p=>prepTypes.has(p.type)).map(run).filter(Boolean);
 const landings=pieces.filter(p=>['sink','hob-base'].includes(p.type)).map(p=>{
  const r=run(p);if(!r)return null;
  // Merge exact touching/overlapping preparation intervals only on the
  // same aligned slab. Cuts and unpriced appliance envelopes interrupt runs.
  const merged=[];
  for(const q of prep.filter(x=>x.key===r.key).sort((a,b)=>a.start-b.start)){const m=merged.at(-1);if(m&&q.start<=m.end)m.end=Math.max(m.end,q.end);else merged.push({...q});}
  const lo=merged.find(q=>q.end===r.start),hi=merged.find(q=>q.start===r.end);
  return {pieceId:p.id,type:p.type,ends:[r.vertical?'north':'west',r.vertical?'south':'east'],adjacentPrepMm:[lo?lo.end-lo.start:0,hi?hi.end-hi.start:0],targetMm:landingTargetMm};
 }).filter(Boolean);
 const sinks=pieces.filter(p=>p.type==='sink'),dishwashers=pieces.filter(p=>p.type==='dishwasher');
 const dishwasherGaps=dishwashers.map(p=>{const b=bounds(p),nearest=sinks.map(s=>({sinkId:s.id,gapMm:gap(b,bounds(s))})).sort((a,b)=>a.gapMm-b.gapMm)[0];return {dishwasherId:p.id,...(nearest??{sinkId:null,gapMm:null})};});
 const utilities=(room.utilities??[]).map(u=>{
  const pos=roomUtilityPosition(room,u),nearest=pieces.filter(p=>utilityTypes[u.type]?.includes(p.type)).map(p=>({pieceId:p.id,pieceType:p.type,horizontalGapMm:gap(bounds(p),{x:pos.x,z:pos.z,w:0,d:0})})).sort((a,b)=>a.horizontalGapMm-b.horizontalGapMm)[0];
  return {markerId:u.id,type:u.type,wall:u.wall,heightMm:u.heightMm,...(nearest??{pieceId:null,pieceType:null,horizontalGapMm:null})};
 });
 return {landings,dishwasherGaps,utilities,targetMm:landingTargetMm,serviceConnectionsVerified:false,connectedRouteVerified:false};
}
// Compact anonymous aggregate for candidate comparisons. Raw site/component
// IDs never enter provider context and optional detail stays bounded.
export function kitchenPlacementSummary(pieces,room){
 const r=kitchenPlacementReview(pieces,room),rows=type=>r.landings.filter(x=>x.type===type);
 const group=type=>{const x=rows(type);return x.length?{zoneCount:x.length,minimumAdjacentPrepMm:Math.min(...x.flatMap(y=>y.adjacentPrepMm)),zonesWithBothTargetEnds:x.filter(y=>y.adjacentPrepMm.every(n=>n>=r.targetMm)).length}:null;};
 return {targetMm:r.targetMm,sink:group('sink'),hob:group('hob-base'),dishwasherNearestSinkGapMm:r.dishwasherGaps.some(x=>x.gapMm!==null)?Math.min(...r.dishwasherGaps.filter(x=>x.gapMm!==null).map(x=>x.gapMm)):null,
  ...(r.utilities.length?{measuredMarkerCount:r.utilities.length,markerTypes:r.utilities.slice(0,24).map(({type,pieceType,horizontalGapMm})=>[type,pieceType,horizontalGapMm])}:{}),...(room.features?.some(x=>x.type==='window')?{cooktopWindowAdjacencyCount:cooktopWindowAdjacency(pieces,room).length,windowHeatOperationVerified:false}:{}),serviceConnectionsVerified:false};
}
