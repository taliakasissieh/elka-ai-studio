// View-only conservative batch inspection. Existing single-part operation
// checks remain authoritative for room/neighbor/opening/column obstacles.
// A second conservative swept-box check prevents simultaneous moving-part
// interference; unresolved broad-phase overlaps are skipped, not certified.
import {validate,bounds,interiorPlan,deskConceptPlan,consoleConceptPlan,vanityConceptPlan} from './model.mjs';
import {cabinetOperationPlan,cabinetOperationClearance} from './cabinet-operation.mjs';
export const BATCH_OPEN_LIMIT=20;
const EPS=1e-6;
const copy=x=>structuredClone(x);
const obj=o=>Object.assign(Object.create(null),copy(o??{}));
const overlap=(a,b)=>a.x<b.x+b.w-EPS&&b.x<a.x+a.w-EPS&&a.z<b.z+b.d-EPS&&b.z<a.z+a.d-EPS&&a.y<b.y+b.h-EPS&&b.y<a.y+a.h-EPS;
const groupPart=(p,part)=>p.drawers.find(d=>d.frontPart===part)?.part??part;
const assembly=p=>interiorPlan(p)??deskConceptPlan(p)??consoleConceptPlan(p)??vanityConceptPlan(p);
function frame(p){
 const b=bounds(p),i=p.rotation/90,a=[1,0,-1,0][i],s=[0,1,0,-1][i],cx=b.x+b.w/2,cz=b.z+b.d/2;
 return {angle:i*Math.PI/2,world:(x,z)=>[cx+x*a+z*s,cz-x*s+z*a]};
}
function sweptBox(p,box,t){
 const f=frame(p),corners=[[box.x-box.w/2,box.z-box.d/2],[box.x+box.w/2,box.z-box.d/2],[box.x+box.w/2,box.z+box.d/2],[box.x-box.w/2,box.z+box.d/2]];
 let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
 const add=([x,z])=>{x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);};
 for(const [x,z] of corners){
  add(f.world(x,z));
  if(t.kind==='translate'){add(f.world(x,z+t.dz));continue;}
  if(t.kind==='slide'){add(f.world(x+t.dx,z));continue;}
  // Exact cardinal world pivot and all analytical extrema of a corner's
  // yaw arc, not a sparse angle sample.
  const [px,pz]=f.world(t.pivotX,t.pivotZ),dx=x-t.pivotX,dz=z-t.pivotZ,finish=f.angle+t.angleRadians;
  const lo=Math.min(f.angle,finish),hi=Math.max(f.angle,finish);
  const at=a=>add([px+dx*Math.cos(a)+dz*Math.sin(a),pz-dx*Math.sin(a)+dz*Math.cos(a)]);
  at(finish);
  for(const phase of [Math.atan2(dz,dx),Math.atan2(-dx,dz)]){
   for(let k=Math.ceil((lo-phase)/Math.PI);phase+k*Math.PI<=hi+EPS;k++)at(phase+k*Math.PI);
  }
 }
 const y=(p.y??(p.type==='wall'?1450:0))+box.y-box.h/2;
 return {x:x0,z:z0,w:x1-x0,d:z1-z0,y,h:box.h};
}
function sweeps(piece,state){
 const plan=cabinetOperationPlan(piece,state),shape=assembly(piece);
 if(!shape||!plan.supported)return [];
 return shape.boxes.flatMap(box=>{
  const t=plan.transforms[box.part];
  return t?[{id:piece.id,part:groupPart(plan,box.part),box:sweptBox(piece,box,t)}]:[];
 });
}
function activeParts(plan,kind){
 const parts=kind==='doors'?plan.doors:plan.drawers;
 return parts.filter(p=>Object.hasOwn(plan.transforms,p.part)).map(p=>p.part);
}
// Reuse the identical analytical swept-box and existing static clearance
// checks for explicit picked-part operation, not a second approximation.
function checkChange(project,piece,candidate,changedParts,byId){
 const id=piece.id,staticResult=cabinetOperationClearance(project,id,candidate);
 const warnings=staticResult.warnings.filter(w=>changedParts.includes(w.part));
 if(warnings.length)return {ok:false,warnings,conflict:null};
 const all=sweeps(piece,candidate),moving=all.filter(s=>changedParts.includes(s.part));
 let conflict=null;
 for(const a of moving){
  // Ignore a logical drawer's own front/body; all other moving parts,
  // including on the same cabinet, are conservative swept-box comparisons.
  for(const b of all)if(a.part!==b.part&&overlap(a.box,b.box)){conflict=b;break;}
  if(conflict)break;
  for(const [other,boxes] of byId){
   if(other===id)continue;
   conflict=boxes.find(b=>overlap(a.box,b.box))??null;
   if(conflict)break;
  }
  if(conflict)break;
 }
 return {ok:!conflict,warnings,conflict,all};
}
export function checkCabinetOperationChange(project,pieceId,operations,candidate,changedParts){
 if(validate(project).length)throw Error('Valid editable project required');
 const piece=project.pieces.find(p=>p.id===pieceId);
 if(!piece)throw Error('Unknown component ID');
 const byId=new Map(project.pieces.map(p=>[p.id,sweeps(p,operations?.[p.id])]));
 const {ok,warnings,conflict}=checkChange(project,piece,candidate,changedParts,byId);
 return {ok,warnings,...(conflict?{targetId:conflict.id,targetPart:conflict.part}:{})};
}
function finishResult(next,prior,opened,skipped,unsupported,already,closedPieces=0){
 const count=a=>new Set(a.map(x=>x.id)).size,parts=a=>a.reduce((n,x)=>n+x.parts.length,0);
 return {operations:next,changed:JSON.stringify(next)!==JSON.stringify(prior),opened,skipped,unsupported,already,
  summary:{openedPieces:count(opened),openedParts:parts(opened),skippedPieces:count(skipped),skippedParts:parts(skipped),unsupportedPieces:unsupported.length,alreadyPieces:count(already),alreadyParts:parts(already),closedPieces}};
}
export function planBatchCabinetOperations(project,{operations={},kind}={}){
 if(validate(project).length)throw Error('Valid editable project required');
 if(!['doors','drawers','close'].includes(kind))throw Error('Unsupported batch operation');
 const prior=obj(operations),next=obj(operations),opened=[],skipped=[],unsupported=[],already=[];
 if(kind==='close'){
  const closedPieces=project.pieces.filter(p=>Object.keys(cabinetOperationPlan(p,prior[p.id]).transforms).length).length;
  return finishResult(Object.create(null),prior,opened,skipped,unsupported,already,closedPieces);
 }
 const key=kind==='doors'?'door':'drawer',partsKey=key+'Parts';
 // Cache conservative envelopes for existing active operations, so each
 // accepted part is compared to all already-present and accepted motions.
 const byId=new Map(project.pieces.map(p=>[p.id,sweeps(p,next[p.id])]));
 for(const piece of project.pieces){
  const id=piece.id,type=piece.type,base={id,type},cap=cabinetOperationPlan(piece);
  const options=(kind==='doors'?cap.doors:cap.drawers).map(p=>p.part);
  if(!options.length){unsupported.push(base);continue;}
  const initial=next[id]??{},initialActive=activeParts(cabinetOperationPlan(piece,initial),kind);
  const slide=kind==='doors'&&cap.doorMode==='sliding';
  const desired=slide?[initialActive[0]??options[0]]:options;
  if(slide){const notChosen=options.filter(p=>!desired.includes(p));if(notChosen.length)skipped.push({...base,reason:'SLIDING_ONE_LEAF',parts:notChosen});}
  const wasFull=initial[key]===1;
  const oldAlready=wasFull?initialActive:[];
  if(oldAlready.length)already.push({...base,parts:oldAlready});
  // Keep one interaction bounded on tablets. Existing full operations and
  // blocked pieces do not consume this explicit new-piece display limit.
  if(opened.length>=BATCH_OPEN_LIMIT){const remaining=desired.filter(p=>!oldAlready.includes(p));if(remaining.length)skipped.push({...base,reason:'BATCH_LIMIT',parts:remaining});continue;}
  const marked=new Set(oldAlready),accepted=[];
  for(const part of desired){
   if(marked.has(part))continue;
   const current=next[id]??{},currentPlan=cabinetOperationPlan(piece,current),currentActive=activeParts(currentPlan,kind);
   const selected=[...new Set([...currentActive,part])].filter(p=>options.includes(p));
   const candidate={door:current.door??0,drawer:current.drawer??0,...current,[key]:1,[partsKey]:selected};
   const changedParts=current[key]===1?[part]:selected;
   const {warnings,conflict,all}=checkChange(project,piece,candidate,changedParts,byId);
   if(warnings.length){
    skipped.push({...base,parts:[part],reason:warnings.some(w=>w.part!==part)?'SHARED_FRACTION':'STATIC_CLEARANCE',warnings,targetId:warnings[0].targetId??null});
    continue;
   }
   if(conflict){
    skipped.push({...base,parts:[part],reason:'POSSIBLE_BATCH_SWEEP',targetId:conflict.id,targetPart:conflict.part});
    continue;
   }
   next[id]=candidate;byId.set(id,all);
   // Opening a shared fractional state safely expands previously selected
   // parts; count each exactly once rather than pretending it was untouched.
   for(const changed of changedParts)if(!marked.has(changed)){accepted.push(changed);marked.add(changed);}
  }
  if(accepted.length)opened.push({...base,parts:accepted});
 }
 return finishResult(next,prior,opened,skipped,unsupported,already);
}
