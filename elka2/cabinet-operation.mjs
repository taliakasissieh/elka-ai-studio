import {roomNotchRect} from './room-footprint.mjs';
// Concept view-only cabinet operation. Derived from the canonical interior or shared conceptual assembly plan.
// Hinge axes and drawer travel are illustrative; no manufacturing/hardware safety certification.
import {interiorPlan,deskConceptPlan,consoleConceptPlan,vanityConceptPlan,bounds,SLIDING_FRONTS,doorHingeFor} from './model.mjs';
import {featureZone,roomColumnZones} from './room-features.mjs';
const fraction=n=>Number.isFinite(n)?Math.max(0,Math.min(1,n)):0;
const selected=(parts,part)=>parts===undefined||Array.isArray(parts)&&parts.includes(part);
const note='Illustrative 90° hinge motion and up to 75% of actual drawer depth; verify real hinges, runners, front clearances and hardware with factory staff.';
const noteAr='حركة مفصلية توضيحية حتى ٩٠° وسحب حتى ٧٥٪ من عمق الدرج الفعلي؛ يجب مراجعة المفصلات والسكك والخلوص مع المصنع.';
export function cabinetOperationPlan(piece,state={}){
 const p=interiorPlan(piece),doors=[],drawers=[],transforms={};
 const assembly=deskConceptPlan(piece)??consoleConceptPlan(piece)??vanityConceptPlan(piece);
 if(assembly&&!assembly.issues.length){
  for(const d of assembly.drawers){drawers.push({...d});const amount=selected(state?.drawerParts,d.part)?fraction(state?.drawer):0;if(amount){const t={kind:'translate',dz:d.maxExtensionMm*amount};transforms[d.part]={...t};transforms[d.frontPart]={...t};}}
  return {supported:drawers.length>0,doors,drawers,transforms,doorMode:'none',selectedDoorPart:null,conceptAssembly:true,assemblyType:piece.type,note:piece.type==='vanity'?'Vanity drawers open individually for visual inspection, up to 75% of their modeled depth. Mirror and deck remain fixed. This is a conceptual assembly, not verified runner hardware or manufacturing instructions.':piece.type==='console'?'Console drawers open individually for visual inspection, up to 75% of their modeled depth. This is a conceptual assembly, not verified runner hardware or manufacturing instructions.':'Desk drawers open individually for visual inspection, up to 75% of their modeled depth. This is a conceptual assembly, not verified runner hardware or manufacturing instructions.',noteAr:piece.type==='vanity'?'تُفتح أدراج التسريحة بشكل فردي للمعاينة حتى ٧٥٪ من عمقها التصوري؛ يبقى السطح والمرآة ثابتين. هذا نموذج تجميعي وليس مواصفات سكك معتمدة أو تعليمات تصنيع.':piece.type==='console'?'تُفتح أدراج الكونسول بشكل فردي للمعاينة حتى ٧٥٪ من عمقها التصوري؛ هذا نموذج تجميعي وليس مواصفات سكك معتمدة أو تعليمات تصنيع.':'تُفتح أدراج المكتب بشكل فردي للمعاينة حتى ٧٥٪ من عمقها التصوري؛ هذا نموذج تجميعي وليس مواصفات سكك معتمدة أو تعليمات تصنيع.'};
 }
 if(!p||p.issues.length)return {supported:false,doors,drawers,transforms,doorMode:'none',selectedDoorPart:null,note,noteAr};
 const leaf=p.boxes.filter(b=>/^door-\d+$/.test(b.part)).sort((a,b)=>a.x-b.x);
 const sliding=SLIDING_FRONTS.includes(p.config.front);let selectedDoorPart=null;
 if(sliding){
  const requested=state?.doorParts;selectedDoorPart=requested===undefined?leaf[0]?.part??null:Array.isArray(requested)?requested.find(part=>leaf.some(b=>b.part===part))??null:null;
  for(let i=0;i<leaf.length;i++){const b=leaf[i],other=leaf[1-i],maxSlideMm=other.x-b.x;doors.push({part:b.part,mechanism:'sliding',track:b.track,maxSlideMm});
   const amount=b.part===selectedDoorPart?fraction(state?.door):0;if(amount)transforms[b.part]={kind:'slide',dx:maxSlideMm*amount};}
 }else for(let i=0;i<leaf.length;i++){
  const b=leaf[i],hinge=leaf.length===1?(doorHingeFor(piece)??'left'):i%2?'right':'left',dir=hinge==='left'?-1:1;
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
 return {supported:doors.length+drawers.length>0,doors,drawers,transforms,doorMode:sliding?'sliding':doors.length?'hinged':'none',selectedDoorPart,note:sliding?'Illustrative one-leaf sliding travel on separate internal tracks; actual track, mirror thickness and hardware require factory verification.':note,noteAr:sliding?'حركة انزلاقية توضيحية لدرفة واحدة على مسارين منفصلين؛ يلزم التحقق من المسارات وسماكة المرآة والملحقات مع المصنع.':noteAr};
}
// Right-angle transforms are exact: avoid floating-point pseudo-overlaps at
// cabinet seams. A rotating panel's swept broad-phase bounds use analytical
// corner extrema, not a globally padded rectangle.
const EPS=1e-6;
const overlap=(a,b)=>a.x<b.x+b.w-EPS&&b.x<a.x+a.w-EPS&&a.z<b.z+b.d-EPS&&b.z<a.z+a.d-EPS;
function frame(piece){
 const b=bounds(piece),i=(piece.rotation??0)/90,ca=[1,0,-1,0][i],sa=[0,1,0,-1][i];
 const cx=b.x+b.w/2,cz=b.z+b.d/2;
 return {angle:i*Math.PI/2,world:(x,z)=>[cx+x*ca+z*sa,cz-x*sa+z*ca]};
}
const corners=box=>[[box.x-box.w/2,box.z-box.d/2],[box.x+box.w/2,box.z-box.d/2],[box.x+box.w/2,box.z+box.d/2],[box.x-box.w/2,box.z+box.d/2]];
function polygonAt(f,box,t,u){
 return corners(box).map(([x,z])=>{
  if(t.kind==='translate')return f.world(x,z+t.dz*u);
  if(t.kind==='slide')return f.world(x+t.dx*u,z);
  const a=t.angleRadians*u,dx=x-t.pivotX,dz=z-t.pivotZ,ca=Math.cos(a),sa=Math.sin(a);
  return f.world(t.pivotX+dx*ca+dz*sa,t.pivotZ-dx*sa+dz*ca);
 });
}
function sweptBounds(f,box,t,from=0,to=1){
 let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
 const add=([x,z])=>{x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z)};
 polygonAt(f,box,t,from).forEach(add);polygonAt(f,box,t,to).forEach(add);
 if(t.kind==='rotate'){
  const [px,pz]=f.world(t.pivotX,t.pivotZ);
  const a=f.angle+t.angleRadians*from,b=f.angle+t.angleRadians*to,lo=Math.min(a,b),hi=Math.max(a,b);
  for(const [x,z] of corners(box)){
   const dx=x-t.pivotX,dz=z-t.pivotZ;
   for(const phase of [Math.atan2(dz,dx),Math.atan2(-dx,dz)]){
    for(let k=Math.ceil((lo-phase)/Math.PI);phase+k*Math.PI<=hi+EPS;k++){
     const beta=phase+k*Math.PI;add([px+dx*Math.cos(beta)+dz*Math.sin(beta),pz-dx*Math.sin(beta)+dz*Math.cos(beta)]);
    }
   }
  }
 }
 return {x:x0,z:z0,w:x1-x0,d:z1-z0};
}
function polygonOverlaps(poly,b){
 const q=[[b.x,b.z],[b.x+b.w,b.z],[b.x+b.w,b.z+b.d],[b.x,b.z+b.d]];
 // Separating axes: world X/Z plus moving panel's two edge normals.
 const axes=[[1,0],[0,1]];
 for(let i=0;i<2;i++){const a=poly[i],v=poly[i+1],dx=v[0]-a[0],dz=v[1]-a[1],l=Math.hypot(dx,dz);axes.push([-dz/l,dx/l]);}
 return axes.every(([x,z])=>{const p1=poly.map(p=>p[0]*x+p[1]*z),p2=q.map(p=>p[0]*x+p[1]*z);
  return Math.min(Math.max(...p1),Math.max(...p2))-Math.max(Math.min(...p1),Math.min(...p2))>EPS;});
}
function sweepMayOverlap(f,box,t,target,from=0,to=1,depth=0){
 if(!overlap(sweptBounds(f,box,t,from,to),target))return false;
 // Drawer translation is axis-aligned in this cardinal room model; its swept
 // rectangle is exact. Door arc needs a narrow-phase SAT and interval pruning.
 if(t.kind==='translate'||t.kind==='slide')return true;
 const mid=(from+to)/2;
 if([from,mid,to].some(u=>polygonOverlaps(polygonAt(f,box,t,u),target)))return true;
 // At most 8 subdivisions (≤0.36° for a full swing); unresolved contact is
 // deliberately advisory, never a hardware or collision-free certification.
 if(depth>=8)return true;
 return sweepMayOverlap(f,box,t,target,from,mid,depth+1)||sweepMayOverlap(f,box,t,target,mid,to,depth+1);
}
export function cabinetOperationClearance(project,pieceId,state={}){
 const piece=project?.pieces?.find(p=>p.id===pieceId),plan=cabinetOperationPlan(piece,state),warnings=[];
 if(!piece||!plan.supported)return {...plan,warnings,approximate:true};
 const ip=interiorPlan(piece)??deskConceptPlan(piece)??consoleConceptPlan(piece)??vanityConceptPlan(piece),Y=piece.y??(piece.type==='wall'?1450:0),seen=new Map(),f=frame(piece);
 const notch=roomNotchRect(project.room),columns=roomColumnZones(project.room),openings=(project.room.features??[]).map(o=>({...featureZone(project.room,o,o.type==='door'?Math.min(o.widthMm,900):100),id:o.id,type:o.type,y:o.sillMm,h:o.heightMm}));
 // Axis-aligned conceptual assembly translations can report how much requested movement
 // remains after first contact; this permits exact worsening comparisons.
 function obstructedTravel(box,t,target=null){
  if(!plan.conceptAssembly||t.kind!=='translate')return undefined;
  const start=sweptBounds(f,box,t,0,0),[x0,z0]=f.world(0,0),[x1,z1]=f.world(0,1),dx=x1-x0,dz=z1-z0;
  const first=target?(dx>0?target.x-start.x-start.w:dx<0?start.x-target.x-target.w:dz>0?target.z-start.z-start.d:start.z-target.z-target.d):(dx>0?project.room.w-start.x-start.w:dx<0?start.x:dz>0?project.room.d-start.z-start.d:start.z);
  return Math.max(0,Math.abs(t.dz)-Math.max(0,first));
 }
 function warning(code,part,targetId=null,targetType=null,travel){
  const key=code+'|'+part+'|'+targetId;
  if(seen.has(key)){if(Number.isFinite(travel)){const row=seen.get(key);row.obstructedTravelMm=Math.max(row.obstructedTravelMm??0,travel);}return;}
  const row={code,part,targetId,...(targetType?{targetType}:{}),...(Number.isFinite(travel)?{obstructedTravelMm:travel}:{}),severity:'warning',detail:targetType==='outside-room'?'Moving front or drawer may cross the measured missing-corner boundary.':code==='POSSIBLE_ROOM_SWEEP'?'Moving front or drawer may cross room boundaries.':code==='POSSIBLE_OPENING_SWEEP'?'Moving front or drawer may enter the measured '+targetType+' clearance zone '+targetId+'.':'Moving front or drawer may meet '+targetId+'.',detailAr:targetType==='outside-room'?'قد تتجاوز حركة الدرفة أو الدرج حدود الزاوية المقاسة غير الموجودة.':code==='POSSIBLE_ROOM_SWEEP'?'قد تتجاوز حركة الدرفة أو الدرج حدود الغرفة.':code==='POSSIBLE_OPENING_SWEEP'?'قد تدخل حركة الدرفة أو الدرج في منطقة خلوص الفتحة المقاسة '+targetId+'.':'قد تصطدم حركة الدرفة أو الدرج بالعنصر '+targetId+'.'};
  seen.set(key,row);warnings.push(row);
 }
 for(const box of ip.boxes){
  const t=plan.transforms[box.part];if(!t)continue;
  const a=sweptBounds(f,box,t),part=plan.drawers.find(d=>d.frontPart===box.part)?.part??box.part,lo=Y+box.y-box.h/2,hi=Y+box.y+box.h/2;
  if(a.x<-.001||a.z<-.001||a.x+a.w>project.room.w+.001||a.z+a.d>project.room.d+.001)warning('POSSIBLE_ROOM_SWEEP',part,null,null,obstructedTravel(box,t));
  if(notch&&overlap(a,notch)&&sweepMayOverlap(f,box,t,notch))warning('POSSIBLE_ROOM_SWEEP',part,'@missing-corner','outside-room',obstructedTravel(box,t,notch));
  for(const other of project.pieces){
   if(other.id===pieceId)continue;const y=other.y??(other.type==='wall'?1450:0);
   if(lo<y+other.h&&y<hi&&overlap(a,bounds(other))&&sweepMayOverlap(f,box,t,bounds(other)))warning('POSSIBLE_NEIGHBOR_SWEEP',part,other.id,null,obstructedTravel(box,t,bounds(other)));
  }
  for(const o of columns)if(lo<o.y+o.h&&o.y<hi&&overlap(a,o)&&sweepMayOverlap(f,box,t,o))warning('POSSIBLE_NEIGHBOR_SWEEP',part,o.id,'column',obstructedTravel(box,t,o));
  for(const o of openings)if(lo<o.y+o.h&&o.y<hi&&overlap(a,o)&&sweepMayOverlap(f,box,t,o))warning('POSSIBLE_OPENING_SWEEP',part,o.id,o.type,obstructedTravel(box,t,o));
 }
 return {...plan,warnings,approximate:true};
}
