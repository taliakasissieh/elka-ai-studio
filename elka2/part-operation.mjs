// Exact rendered cabinet leaf/front/body picking and an explicit view-only
// selected operation. No model edit, hardware certification or auto opening.
import {validate} from './model.mjs';
import {cabinetOperationPlan} from './cabinet-operation.mjs';
import {checkCabinetOperationChange} from './batch-operation.mjs';
const copy=x=>structuredClone(x);
const detached=o=>Object.assign(Object.create(null),copy(o??{}));
const fraction=n=>Number.isFinite(n)?Math.max(0,Math.min(1,n)):0;

export function resolveOperablePart(piece,partId){
 if(!piece||typeof partId!=='string')return null;
 const plan=cabinetOperationPlan(piece);
 const door=plan.doors.find(d=>d.part===partId);
 if(door)return {pieceId:piece.id,type:piece.type,kind:'door',part:door.part,mechanism:plan.doorMode};
 const drawer=plan.drawers.find(d=>d.part===partId||d.frontPart===partId);
 if(drawer)return {pieceId:piece.id,type:piece.type,kind:'drawer',part:drawer.part,frontPart:drawer.frontPart,mechanism:'translate'};
 return null;
}
function actualActive(piece,state,kind){
 const plan=cabinetOperationPlan(piece,state);
 return (kind==='door'?plan.doors:plan.drawers).filter(p=>Object.hasOwn(plan.transforms,p.part)).map(p=>p.part);
}

export function planPickedCabinetOperation(project,{operations={},pieceId,partId,action}={}){
 if(validate(project).length)throw Error('Valid editable project required');
 if(!['open','close'].includes(action))throw Error('Unsupported picked operation');
 const prior=detached(operations),next=detached(operations),piece=project.pieces.find(p=>p.id===pieceId);
 const part=resolveOperablePart(piece,partId),current=next[pieceId]??{door:0,drawer:0};
 function result(ok,reason,extra={}){
  const state=copy(next[pieceId]??{door:0,drawer:0});
  return {operations:next,changed:JSON.stringify(next)!==JSON.stringify(prior),ok,reason,part,state,warnings:[],fraction:part?fraction(state[part.kind]):0,...extra};
 }
 if(!part)return result(false,'UNSUPPORTED_PART');
 const key=part.kind,partsKey=key+'Parts',active=actualActive(piece,current,key),isOpen=active.includes(part.part);
 if(action==='close'){
  if(!isOpen)return result(true,'ALREADY_CLOSED',{fraction:0});
  const remaining=active.filter(id=>id!==part.part);
  const candidate={door:0,drawer:0,...current,[key]:remaining.length?fraction(current[key]):0,[partsKey]:remaining};
  // Explicit closing removes only the selected view pose. Closing an
  // existing unsafe preview remains available (no certified animation).
  if(fraction(candidate.door)||fraction(candidate.drawer))next[pieceId]=candidate;
  else delete next[pieceId];
  return result(true,'CLOSED',{fraction:0});
 }
 if(isOpen)return result(true,'ALREADY_OPEN');
 if(part.mechanism==='sliding'&&active.length)return result(false,'SLIDING_OTHER_LEAF_OPEN',{targetId:pieceId,targetPart:active[0]});
 // The underlying model has one shared fraction for each operation kind.
 // Use the actual existing fraction instead of silently opening prior parts
 // further or closing any selected part. A new isolated part opens fully.
 const requested=active.length?fraction(current[key]):1;
 const candidate={door:0,drawer:0,...current,[key]:requested,[partsKey]:[...active,part.part]};
 const checked=checkCabinetOperationChange(project,pieceId,prior,candidate,[part.part]);
 if(!checked.ok){
  if(checked.warnings.length)return result(false,'STATIC_CLEARANCE',{warnings:checked.warnings,targetId:checked.warnings[0].targetId??null});
  return result(false,'POSSIBLE_BATCH_SWEEP',{targetId:checked.targetId,targetPart:checked.targetPart});
 }
 next[pieceId]=candidate;
 return result(true,requested<1?'OPENED_AT_EXISTING_FRACTION':'OPENED',{fraction:requested});
}
