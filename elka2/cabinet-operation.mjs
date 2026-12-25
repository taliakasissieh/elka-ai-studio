// Concept view-only cabinet operation. Derived exclusively from the canonical interior plan.
// Hinge axes and drawer travel are illustrative; no manufacturing/hardware safety certification.
import {interiorPlan,bounds} from './model.mjs';
const fraction=n=>Number.isFinite(n)?Math.max(0,Math.min(1,n)):0;
const selected=(parts,part)=>parts===undefined||Array.isArray(parts)&&parts.includes(part);
const note='Illustrative 90° hinge motion and up to 75% of actual drawer depth; verify real hinges, runners, front clearances and hardware with factory staff.';
const noteAr='حركة مفصلية توضيحية حتى ٩٠° وسحب حتى ٧٥٪ من عمق الدرج الفعلي؛ يجب مراجعة المفصلات والسكك والخلوص مع المصنع.';
export function cabinetOperationPlan(piece,state={}){
 const p=interiorPlan(piece),doors=[],drawers=[],transforms={};
 if(!p||p.issues.length)return {supported:false,doors,drawers,transforms,note,noteAr};
 const leaf=p.boxes.filter(b=>/^door-\d+$/.test(b.part)).sort((a,b)=>a.x-b.x);
 for(let i=0;i<leaf.length;i++){
  const b=leaf[i],hinge=i%2?'right':'left',dir=hinge==='left'?-1:1;
  const d={part:b.part,hinge,pivotX:b.x+dir*b.w/2,pivotZ:b.z+b.d/2,maxAngleRadians:dir*Math.PI/2};
  doors.push(d);
  const amount=selected(state?.doorParts,b.part)?fraction(state?.door):0;
  if(amount)transforms[b.part]={kind:'rotate',pivotX:d.pivotX,pivotZ:d.pivotZ,angleRadians:d.maxAngleRadians*amount};
 }
 for(const b of p.boxes.filter(b=>/^drawer-\d+$/.test(b.part))){
  const frontPart=b.part.replace('drawer-','drawer-front-'),maxExtensionMm=b.d*.75;
  drawers.push({part:b.part,frontPart,maxExtensionMm});
  const amount=selected(state?.drawerParts,b.part)?fraction(state?.drawer):0;
  if(amount){const t={kind:'translate',dz:maxExtensionMm*amount};transforms[b.part]={...t};transforms[frontPart]={...t};}
 }
 return {supported:doors.length+drawers.length>0,doors,drawers,transforms,note,noteAr};
}
const overlap=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.z<b.z+b.d&&b.z<a.z+a.d;
function sweptBounds(piece,box,t){
 const b=bounds(piece),cx=piece.x+b.w/2,cz=piece.z+b.d/2,rot=piece.rotation*Math.PI/180,ca=Math.cos(rot),sa=Math.sin(rot);
 let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
 const add=(x,z)=>{const X=cx+x*ca+z*sa,Z=cz-x*sa+z*ca;x0=Math.min(x0,X);x1=Math.max(x1,X);z0=Math.min(z0,Z);z1=Math.max(z1,Z)};
 const steps=t.kind==='rotate'?Math.max(1,Math.ceil(Math.abs(t.angleRadians)/(Math.PI/36))):1;
 let pad=0;
 for(const x of [box.x-box.w/2,box.x+box.w/2])for(const z of [box.z-box.d/2,box.z+box.d/2]){
  if(t.kind==='rotate'){
   const dx=x-t.pivotX,dz=z-t.pivotZ;
   // Every intermediate point lies within arc length to its nearest sampled point.
   pad=Math.max(pad,Math.hypot(dx,dz)*Math.abs(t.angleRadians)/steps/2);
   for(let i=0;i<=steps;i++){const a=t.angleRadians*i/steps;add(t.pivotX+dx*Math.cos(a)+dz*Math.sin(a),t.pivotZ-dx*Math.sin(a)+dz*Math.cos(a));}
  }else{add(x,z);add(x,z+t.dz);}
 }
 return {x:x0-pad,z:z0-pad,w:x1-x0+2*pad,d:z1-z0+2*pad};
}
export function cabinetOperationClearance(project,pieceId,state={}){
 const piece=project?.pieces?.find(p=>p.id===pieceId),plan=cabinetOperationPlan(piece,state),warnings=[];
 if(!piece||!plan.supported)return {...plan,warnings,approximate:true};
 const ip=interiorPlan(piece),Y=piece.y??(piece.type==='wall'?1450:0),seen=new Set();
 function warning(code,part,targetId=null){
  const key=code+'|'+part+'|'+targetId;if(seen.has(key))return;seen.add(key);
  warnings.push({code,part,targetId,severity:'warning',detail:code==='POSSIBLE_ROOM_SWEEP'?'Moving front or drawer may cross room boundaries.':'Moving front or drawer may meet '+targetId+'.',detailAr:code==='POSSIBLE_ROOM_SWEEP'?'قد تتجاوز حركة الدرفة أو الدرج حدود الغرفة.':'قد تصطدم حركة الدرفة أو الدرج بالعنصر '+targetId+'.'});
 }
 for(const box of ip.boxes){
  const t=plan.transforms[box.part];if(!t)continue;
  const a=sweptBounds(piece,box,t),part=box.part.replace(/^drawer-front-/,'drawer-'),lo=Y+box.y-box.h/2,hi=Y+box.y+box.h/2;
  if(a.x<-.001||a.z<-.001||a.x+a.w>project.room.w+.001||a.z+a.d>project.room.d+.001)warning('POSSIBLE_ROOM_SWEEP',part);
  for(const other of project.pieces){
   if(other.id===pieceId)continue;const y=other.y??(other.type==='wall'?1450:0);
   if(lo<y+other.h&&y<hi&&overlap(a,bounds(other)))warning('POSSIBLE_NEIGHBOR_SWEEP',part,other.id);
  }
 }
 return {...plan,warnings,approximate:true};
}
