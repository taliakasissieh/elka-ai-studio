import { bounds, validate, estimate, hasUnquotedOptions } from './model.mjs';
import {featureZone} from './room-features.mjs';
import {cabinetOperationClearance,cabinetOperationPlan} from './cabinet-operation.mjs';
export const REVIEW_THRESHOLDS=Object.freeze({islandAisleMm:900,islandComfortMm:1000,ceilingGapMm:50,upperGapMm:450,bedSideMm:600,bedFootMm:600,wardrobeAccessMm:800,seatingAccessMm:400,livingStorageAccessMm:800,livingConsoleAccessMm:600});
const overlap1=(a,n,b,m)=>a<b+m&&b<a+n;
const overlapXZ=(a,b)=>overlap1(a.x,a.w,b.x,b.w)&&overlap1(a.z,a.d,b.z,b.d);
const elevation=p=>p.y??(p.type==='wall'?1450:0);
const isInt=(v,min=0)=>Number.isInteger(v)&&v>=min;
const frontSide={0:'south',90:'east',180:'north',270:'west'},leftSide={0:'west',90:'south',180:'east',270:'north'},rightSide={0:'east',90:'north',180:'west',270:'south'};
// Project a local footprint subset into world coordinates; right-angle rotations are exact.
function bedAccessFootprint(p){const b=bounds(p),head=Math.ceil(p.d*.35);switch(p.rotation){case 90:return {...b,x:b.x+head,w:b.w-head};case 180:return {...b,d:b.d-head};case 270:return {...b,w:b.w-head};default:return {...b,z:b.z+head,d:b.d-head};}}
const directions={north:['north','الشمال'],south:['south','الجنوب'],west:['west','الغرب'],east:['east','الشرق']};
function distances(b,r,others){const out={north:{mm:b.z,nearestId:'wall'},south:{mm:r.d-b.z-b.d,nearestId:'wall'},west:{mm:b.x,nearestId:'wall'},east:{mm:r.w-b.x-b.w,nearestId:'wall'}};const take=(k,n,id)=>{if(n>=0&&n<out[k].mm)out[k]={mm:n,nearestId:id}};for(const o of others){if(overlap1(b.x,b.w,o.x,o.w)){take('north',b.z-o.z-o.d,o.id);take('south',o.z-b.z-b.d,o.id)}if(overlap1(b.z,b.d,o.z,o.d)){take('west',b.x-o.x-o.w,o.id);take('east',o.x-b.x-b.w,o.id)}}return out;}
// Optional measured zones review only; not saved in the current strict room model.
export function reviewProject(project,budget,site={}){
 const checks=[],clearances=[];const add=(severity,code,detail,detailAr,extra={})=>checks.push({severity,code,detail,detailAr,...extra});
 const limitations=['Rectangular concept room only. Measured window and door geometry can be checked; confirm dimensions, door swings, services, structural supports and local regulations onsite.','Clearance targets are advisory concept-design heuristics, not local building codes or hardware clearance guarantees.','Demonstration prices and preliminary carcass envelopes are not approved quotations or production instructions.'];
 const counts=()=>({errors:checks.filter(x=>x.severity==='error').length,warnings:checks.filter(x=>x.severity==='warning').length,info:checks.filter(x=>x.severity==='info').length});
 const errors=validate(project);if(errors.length){for(const detail of errors)add('error','INVALID_MODEL',detail,'هندسة المشروع غير صالحة: '+detail);return {checks,counts:counts(),clearances,estimate:null,limitations,provisional:true};}
 const room=project.room,pieces=project.pieces,zones=[],raw=site?.obstacles;
 if(raw!==undefined&&(!Array.isArray(raw)||raw.length>100))add('warning','INVALID_SITE_DATA','Review obstacle list is invalid; no obstacle zones were accepted.','قائمة العوائق الميدانية غير صالحة؛ لم تُعتمد مناطق عوائق.');
 else if(Array.isArray(raw))for(const [i,o] of raw.entries()){if(!o||![o.x,o.z,o.y??0].every(v=>isInt(v))||![o.w,o.d,o.h].every(v=>isInt(v,1))||o.x+o.w>room.w||o.z+o.d>room.d||(o.y??0)+o.h>room.h){add('warning','INVALID_SITE_ZONE','Obstacle zone '+(i+1)+' is outside the room or invalid.','منطقة العائق '+(i+1)+' خارج الغرفة أو غير صالحة.');continue;}zones.push({physical:true,id:'site-'+(i+1),x:o.x,z:o.z,w:o.w,d:o.d,y:o.y??0,h:o.h});}
 if(room.features?.length){
  const n=room.features.length;
  add('info','MEASURED_OPENINGS',n+' measured opening(s) checked against current furniture; door access zone reserved, swing, frame/glazing and structural details require site review. Opening supply is not quoted.',n+' فتحة مقاسة تم التحقق من عدم تعارضها مع الأثاث؛ تم حجز مساحة الدخول، وتحتاج حركة الباب والإطارات والزجاج والتفاصيل الإنشائية إلى مراجعة ميدانية. توريد الفتحات غير مسعّر.');
  for(const f of room.features.filter(f=>f.type==='door'))zones.push({...featureZone(room,f,Math.min(f.widthMm,900)),id:f.id,y:0,h:f.heightMm,reservedDoor:true});
 }
 for(const p of pieces){const b=bounds(p),y=elevation(p);
 for(const o of zones)if(overlapXZ(b,o)&&overlap1(y,p.h,o.y,o.h))add('error','SITE_ZONE_COLLISION',p.id+' overlaps measured reserved zone '+o.id+'.',p.id+' يتداخل مع منطقة العائق المقاسة '+o.id+'.',{pieceId:p.id,nearestId:o.id});
 const gap=room.h-y-p.h;if(gap<REVIEW_THRESHOLDS.ceilingGapMm&&(p.type==='wall'||p.type==='tall'||p.type==='wardrobe'||p.type==='shelving'))add('warning','CEILING_GAP',p.id+' has only '+gap+' mm to the ceiling; verify scribing and installation tolerance.',p.id+' لديه فراغ '+gap+' ملم فقط للسقف؛ تحقق من سماحية التركيب.',{pieceId:p.id,valueMm:gap,thresholdMm:REVIEW_THRESHOLDS.ceilingGapMm});
 if(p.type==='wall'){const beneath=pieces.filter(q=>q.id!==p.id&&elevation(q)+q.h<=y&&overlapXZ(b,bounds(q)));if(beneath.length){const gap=Math.min(...beneath.map(q=>y-elevation(q)-q.h));if(gap<REVIEW_THRESHOLDS.upperGapMm)add('warning','UPPER_WORKSPACE_GAP',p.id+' has only '+gap+' mm above the nearest underlying furniture; check intended use.',p.id+' لديه فراغ '+gap+' ملم فوق الأثاث تحته؛ تحقق من الاستخدام.',{pieceId:p.id,valueMm:gap,thresholdMm:REVIEW_THRESHOLDS.upperGapMm});}}
 // Actual furniture access checks after any manual or AI edit. These are advisory
 // straight-line clearances, not a certification of a connected accessible path.
 const livingStorage=project.kind==='living'&&['media-wall','tv','display','sideboard','console'].includes(p.type);
 if(['bed','wardrobe','sofa','sectional','lounge-chair'].includes(p.type)||livingStorage){
  const others=pieces.filter(q=>q.id!==p.id&&elevation(q)<1100&&elevation(q)+q.h>0).map(q=>({...bounds(q),id:q.id})).concat(zones.filter(q=>q.physical===true&&q.y<1100&&q.y+q.h>0));
  const whole=distances(b,room,others);
  const check=(direction,near,threshold,code,label,labelAr)=>{
   const {mm,nearestId}=near;clearances.push({pieceId:p.id,direction,mm,nearestId,code});
   const short=mm<threshold;
   // Report only actual shortfalls in the visible review; successful measurements
   // remain in the exported review data without flooding the editor with text.
   if(short)add('warning',code,p.id+' '+label+': '+mm+' mm — below '+threshold+' mm concept access target. Review circulation and furniture operation.',p.id+' '+labelAr+': '+mm+' ملم — أقل من هدف الخلوص التصوري '+threshold+' ملم. تحقق من الحركة وتشغيل الأثاث.',{pieceId:p.id,direction,valueMm:mm,thresholdMm:threshold,nearestId});
  };
  if(p.type==='bed'){
   const sides=distances(bedAccessFootprint(p),room,others);
   const left=leftSide[p.rotation],right=rightSide[p.rotation],front=frontSide[p.rotation];
   check(left,sides[left],REVIEW_THRESHOLDS.bedSideMm,'BED_SIDE_ACCESS','left side of sleeping area','الجانب الأيسر من منطقة النوم');
   check(right,sides[right],REVIEW_THRESHOLDS.bedSideMm,'BED_SIDE_ACCESS','right side of sleeping area','الجانب الأيمن من منطقة النوم');
   check(front,whole[front],REVIEW_THRESHOLDS.bedFootMm,'BED_FOOT_ACCESS','foot of bed','ممر أمام السرير');
  }else if(p.type==='wardrobe'){
   const direction=frontSide[p.rotation];
   check(direction,whole[direction],REVIEW_THRESHOLDS.wardrobeAccessMm,'WARDROBE_FRONT_ACCESS','front access','الخلوص أمام الخزانة');
  }else if(livingStorage){
   const direction=frontSide[p.rotation],threshold=p.type==='console'?REVIEW_THRESHOLDS.livingConsoleAccessMm:REVIEW_THRESHOLDS.livingStorageAccessMm;
   check(direction,whole[direction],threshold,'STORAGE_FRONT_ACCESS','front access to media/storage furniture','الخلوص أمام وحدة التلفاز أو التخزين');
  }else{
   const direction=frontSide[p.rotation];
   check(direction,whole[direction],REVIEW_THRESHOLDS.seatingAccessMm,'SEATING_FRONT_ACCESS','front access','الخلوص أمام المقعد');
  }
 }
 // Check the same full illustrative opening state as the cabinet viewer.
 // Group multiple leaves on the same obstruction so the review stays readable.
 const opPlan=cabinetOperationPlan(p),operationWarnings=opPlan.doorMode==='sliding'?opPlan.doors.flatMap(leaf=>cabinetOperationClearance(project,p.id,{door:1,drawer:0,doorParts:[leaf.part]}).warnings):cabinetOperationClearance(project,p.id,{door:1,drawer:1}).warnings;
 const grouped=new Map();
 for(const w of operationWarnings){const key=w.code+'|'+w.targetId;if(!grouped.has(key))grouped.set(key,{warning:w,parts:[]});grouped.get(key).parts.push(w.part);}
 for(const {warning:w,parts} of grouped.values())add('warning',w.code,p.id+' — '+w.detail,p.id+' — '+w.detailAr,{pieceId:p.id,nearestId:w.targetId,parts:[...new Set(parts)],targetType:w.targetType,approximate:true});
 if(p.type==='island'){const others=pieces.filter(q=>q.id!==p.id&&overlap1(y,p.h,elevation(q),q.h)).map(q=>({...bounds(q),id:q.id})).concat(zones.filter(q=>q.physical===true&&overlap1(y,p.h,q.y,q.h)));const d=distances(b,room,others);for(const [direction,{mm,nearestId}] of Object.entries(d)){clearances.push({pieceId:p.id,direction,mm,nearestId});const short=mm<REVIEW_THRESHOLDS.islandAisleMm,comfort=mm<REVIEW_THRESHOLDS.islandComfortMm;add(short?'warning':'info','ISLAND_CLEARANCE',p.id+' '+directions[direction][0]+': '+mm+' mm to nearest wall/component'+(short?' — below 900 mm concept aisle target.':comfort?' — check comfort for multiple users.':' — meets 1000 mm closed-furniture concept target; operation checked separately.'),p.id+' '+directions[direction][1]+': '+mm+' ملم إلى أقرب جدار أو وحدة'+(short?' — أقل من هدف الممر التصوري 900 ملم.':comfort?' — تحقق من راحة الاستخدام المتعدد.':' — يحقق هدف الخلوص التصوري 1000 ملم والأثاث مغلق؛ الحركة مفحوصة بصورة منفصلة.'),{pieceId:p.id,direction,valueMm:mm,thresholdMm:REVIEW_THRESHOLDS.islandAisleMm,nearestId});}
  // A valid doorway reserve is unobstructed floor, not an extra wall. Report
  // its residual buffer separately rather than subtracting it twice from the aisle.
  const reserved=zones.filter(q=>q.reservedDoor&&overlap1(y,p.h,q.y,q.h));
  if(reserved.length)for(const [direction,{mm,nearestId}] of Object.entries(distances(b,room,reserved)))if(reserved.some(q=>q.id===nearestId)){
   add('info','DOOR_RESERVE_BUFFER',p.id+' '+direction+': '+mm+' mm to edge of reserved doorway zone '+nearestId+' (not aisle width; doorway reserve is already clear).',p.id+' '+directions[direction][1]+': '+mm+' ملم حتى حافة منطقة المدخل المحجوزة '+nearestId+' (ليس عرض الممر؛ منطقة الدخول خالية بالفعل).',{pieceId:p.id,direction,valueMm:mm,nearestId});
  }
 }
 }
 const q=estimate(project);const bedding=pieces.some(p=>p.type==='bed'),screens=pieces.some(p=>['tv','media-wall'].includes(p.type));if(bedding)add('info','BEDDING_NOT_QUOTED','Illustrated bedding is staging only, not a separately quoted product.','أغطية السرير المعروضة للتوضيح فقط وليست منتجات مسعّرة منفصلة.');if(screens)add('info','SCREEN_SUPPLY_EXCLUDED','Television screen supply is excluded; any screen shown in styled presentation is illustrative, not editable furniture or manufacturing data.','توريد الشاشة مستثنى؛ أي شاشة تظهر في العرض المنسّق توضيحية وليست أثاثاً قابلاً للتعديل أو بيانات تصنيع.');if(q.excludedItems?.length)add('warning','EXCLUDED_APPLIANCES','Appliance supply is not included; the estimate and any budget comparison cover priced furniture only.','توريد الأجهزة غير مشمول؛ التقدير ومقارنة الميزانية يشملان الأثاث المسعّر فقط.');
 const unquoted=hasUnquotedOptions(q);if(q.unquotedFronts?.length)add('warning','UNQUOTED_SLIDING_FRONTS','Sliding track, mechanism and front finish/mirror surcharge require a separate supplier quote. The baseline reference estimate is incomplete; factory mirror/track safety and hardware must be verified.','تتطلب تكلفة مسار السحب والآلية وتشطيب الدرف أو المرايا عرض سعر منفصلاً من المورد. التقدير المرجعي غير مكتمل؛ يلزم التحقق من سلامة المرايا والمسار والإكسسوارات لدى المصنع.');
 if(q.unquotedLighting?.length)add('warning','UNQUOTED_CABINET_LIGHTING','Requested vertical cabinet lighting is illustrative; LED, driver, wiring, supplier installation and electrical/factory verification are unquoted. The priced reference is incomplete.','إضاءة الخزائن العمودية المطلوبة توضيحية؛ إضاءة LED والمشغّل والأسلاك والتركيب والتحقق الكهربائي والمصنعي غير مسعّرة. المرجع السعري غير مكتمل.');
 if(Number.isFinite(budget)&&budget>0){const delta=Math.round((q.total-budget)*100)/100;
 if(unquoted){add('warning',delta>0?'BUDGET_OVER':'BUDGET_INCOMPLETE','Baseline priced reference '+q.total+' JOD; target '+budget+' JOD. '+(delta>0?'Already above target by '+delta+' JOD before unquoted charges.':q.unquotedLighting?.length?'Total budget compliance cannot be confirmed until unquoted lighting and other options are priced.':'Total budget compliance cannot be confirmed until sliding/front surcharges are quoted.'),'المرجع السعري '+q.total+' د.أ؛ الميزانية '+budget+' د.أ. '+(delta>0?'يتجاوز الميزانية بالفعل بـ '+delta+' د.أ قبل التكاليف غير المسعّرة.':q.unquotedLighting?.length?'لا يمكن تأكيد توافق الإجمالي مع الميزانية حتى تسعير الإضاءة والخيارات غير المسعّرة.':'لا يمكن تأكيد توافق الإجمالي مع الميزانية حتى تسعير تكاليف السحب والدرف.'),{estimateJOD:q.total,targetJOD:budget,gapJOD:Math.max(0,delta),completePrice:false});}
 else add(delta>0?'warning':'info',delta>0?'BUDGET_OVER':'BUDGET_WITHIN','Demonstration estimate '+q.total+' JOD; target '+budget+' JOD'+(delta>0?' — '+delta+' JOD above target.':bedding||screens?' — priced furniture scope within target; full furnished room is not quoted.':' — within target.'),'التقدير التجريبي '+q.total+' د.أ؛ الميزانية '+budget+' د.أ'+(delta>0?' — أعلى من الهدف بـ '+delta+' د.أ.':bedding||screens?' — الأثاث المسعّر ضمن الهدف؛ محتويات الغرفة غير مسعّرة بالكامل.':' — ضمن الهدف.'),{estimateJOD:q.total,targetJOD:budget,gapJOD:Math.max(0,delta)});
 }
 add('info','UNVERIFIED_SITE','Concept review only: confirm site openings, door swings, services, measurements and local requirements before installation.','مراجعة تصورية فقط: تحقق ميدانياً من الفتحات وحركة الأبواب والخدمات والقياسات والمتطلبات المحلية قبل التركيب.');
 add('info','PRELIMINARY_MANUFACTURING','No factory or native Cabinet Vision approval; price and panel information are preliminary.','لا يوجد اعتماد مصنع أو تحقق من استيراد Cabinet Vision الأصلي؛ الأسعار والألواح أولية.');
 return {checks,counts:counts(),clearances,estimate:q,limitations,provisional:true};
}
