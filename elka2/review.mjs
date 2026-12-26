import {wallMountingDimensions} from './wall-mounting.mjs';
import {roomNotchRect,roomFloorRectangles} from './room-footprint.mjs';
import { bounds, validate, estimate, hasUnquotedOptions, deskConceptPlan } from './model.mjs';
import {featureZone,roomColumnZones,roomUtilityCoverage} from './room-features.mjs';
import {cabinetOperationClearance,cabinetOperationPlan} from './cabinet-operation.mjs';
export const REVIEW_THRESHOLDS=Object.freeze({islandAisleMm:900,islandComfortMm:1000,ceilingGapMm:50,upperGapMm:450,bedSideMm:600,bedFootMm:600,wardrobeAccessMm:800,seatingAccessMm:400,livingStorageAccessMm:800,livingConsoleAccessMm:600,officeDeskAccessMm:800,officeChairRearMm:600,officeStorageAccessMm:800,officeConsoleAccessMm:600,officeDeskKneeMm:600,entryStorageAccessMm:800,entryConsoleAccessMm:600,entryBenchAccessMm:400});
export const OFFICE_ERGONOMIC_LIMITS=Object.freeze({workSurfaceMinMm:680,workSurfaceMaxMm:800,kneeWidthMinMm:600,kneeHeightMinMm:600,kneeDepthMinMm:450,seatHeightMinMm:400,seatHeightMaxMm:500,desktopSeatMinMm:230,desktopSeatMaxMm:340});
const overlap1=(a,n,b,m)=>a<b+m&&b<a+n;
const overlapXZ=(a,b)=>overlap1(a.x,a.w,b.x,b.w)&&overlap1(a.z,a.d,b.z,b.d);
const elevation=p=>p.y??(p.type==='wall'?1450:0);
const isInt=(v,min=0)=>Number.isInteger(v)&&v>=min;
const frontSide={0:'south',90:'east',180:'north',270:'west'},leftSide={0:'west',90:'south',180:'east',270:'north'},rightSide={0:'east',90:'north',180:'west',270:'south'};
// Project a local footprint subset into world coordinates; right-angle rotations are exact.
function bedAccessFootprint(p){const b=bounds(p),head=Math.ceil(p.d*.35);switch(p.rotation){case 90:return {...b,x:b.x+head,w:b.w-head};case 180:return {...b,d:b.d-head};case 270:return {...b,w:b.w-head};default:return {...b,z:b.z+head,d:b.d-head};}}
const directions={north:['north','الشمال'],south:['south','الجنوب'],west:['west','الغرب'],east:['east','الشرق']};
function distances(b,r,others){const out={north:{mm:b.z,nearestId:'wall'},south:{mm:r.d-b.z-b.d,nearestId:'wall'},west:{mm:b.x,nearestId:'wall'},east:{mm:r.w-b.x-b.w,nearestId:'wall'}};const take=(k,n,id)=>{if(n>=0&&n<out[k].mm)out[k]={mm:n,nearestId:id}};for(const o of others){if(overlap1(b.x,b.w,o.x,o.w)){take('north',b.z-o.z-o.d,o.id);take('south',o.z-b.z-b.d,o.id)}if(overlap1(b.z,b.d,o.z,o.d)){take('west',b.x-o.x-o.w,o.id);take('east',o.x-b.x-b.w,o.id)}}return out;}
// The existing editable desk geometry has an integral left pedestal and right
// support. Derive its clear conceptual knee bay from the same dimensional rules.
const deskKnee=p=>deskConceptPlan(p).knee;
function chairAtDesk(desk,chair){
 if(chair.type!=='chair'||chair.rotation!==(desk.rotation+180)%360||elevation(chair)!==elevation(desk))return null;
 const d=bounds(desk),c=bounds(chair),k=deskKnee(desk);
 let gap,start,end;
 switch(desk.rotation){
  case 90:gap=c.x-d.x-d.w;start=d.z+d.d-c.z-c.d;end=d.z+d.d-c.z;break;
  case 180:gap=d.z-c.z-c.d;start=d.x+d.w-c.x-c.w;end=d.x+d.w-c.x;break;
  case 270:gap=d.x-c.x-c.w;start=c.z-d.z;end=c.z+c.d-d.z;break;
  default:gap=c.z-d.z-d.d;start=c.x-d.x;end=c.x+c.w-d.x;
 }
 return gap>=0&&gap<=300&&start>=k.leftMm&&end<=desk.w-k.rightMm?gap:null;
}
// Optional measured zones review only; not saved in the current strict room model.
export function reviewProject(project,budget,site={}){
 const checks=[],clearances=[];const add=(severity,code,detail,detailAr,extra={})=>checks.push({severity,code,detail,detailAr,...extra});
 const limitations=['Rectangular concept room only. Measured window and door geometry can be checked; confirm dimensions, door swings, services, structural supports and local regulations onsite.','Clearance targets are advisory concept-design heuristics, not local building codes or hardware clearance guarantees.','Demonstration prices and preliminary carcass envelopes are not approved quotations or production instructions.'];
 const counts=()=>({errors:checks.filter(x=>x.severity==='error').length,warnings:checks.filter(x=>x.severity==='warning').length,info:checks.filter(x=>x.severity==='info').length});
 const errors=validate(project);if(errors.length){for(const detail of errors)add('error','INVALID_MODEL',detail,'هندسة المشروع غير صالحة: '+detail);return {checks,counts:counts(),clearances,estimate:null,limitations,provisional:true};}
 const room=project.room,pieces=project.pieces,zones=roomColumnZones(room),raw=site?.obstacles;
 if(room.utilities?.length){
  add('info','MEASURED_UTILITY_POINTS',room.utilities.length+' existing measured utility reference point(s). Markers only; actual service availability, capacity, installation and connection routes require qualified site verification. Not priced or structural geometry.',room.utilities.length+' نقطة خدمات حالية مقاسة. علامات مرجعية فقط؛ توافر الخدمات وسعتها وتركيبها ومسارات الربط تحتاج تحققاً ميدانياً مختصاً. ليست مسعّرة أو هندسة إنشائية.');
  for(const u of room.utilities)for(const covered of roomUtilityCoverage(room,u))add('warning','UTILITY_POINT_COVERED',u.id+' is located on measured '+covered.type+' '+covered.id+'. Verify the site measurement before specifying services.',u.id+' تقع على '+covered.type+' '+covered.id+' المقاس. تحقّق من قياس الموقع قبل تحديد الخدمات.',{utilityId:u.id,nearestId:covered.id,targetType:covered.type});
 }
 if(zones.length)add('info','MEASURED_COLUMNS',zones.length+' measured full-height column(s) are existing site obstructions, not quoted furniture. Verify dimensions and structural conditions onsite.',zones.length+' عمود مقاس بارتفاع الغرفة يمثل عوائق قائمة في الموقع، وليس أثاثاً مسعّراً. تحقق من الأبعاد والحالة الإنشائية ميدانياً.');
 const notch=roomNotchRect(room);
 if(notch){
  const area=roomFloorRectangles(room).reduce((sum,r)=>sum+r.w*r.d,0);
  limitations[0]='Measured missing-corner concept room only. Measured exterior and inner return openings are checked; utility markers remain exterior only. Confirm structural conditions, dimensions, services and local requirements onsite.';
  add('info','MEASURED_CORNER_NOTCH','Measured '+room.notch.corner+' missing corner '+notch.w+' × '+notch.d+' mm. Usable floor area '+(area/1e6)+' m². Not a column, supplied construction or structural approval. Measured inner return openings use local wall offsets. Doors do not establish a walkable route outside the measured footprint.','زاوية '+room.notch.corner+' مقاسة غير موجودة بمقاس '+notch.w+' × '+notch.d+' مم. مساحة الأرضية القابلة للاستخدام '+(area/1e6)+' م². ليست عموداً أو أعمال إنشاء أو اعتماداً إنشائياً. تستخدم الفتحات المقاسة على الجدران الداخلية إزاحات محلية. لا تعني الأبواب وجود مسار خارج حدود الغرفة المقاسة.',{netFloorAreaMm2:area});
  // The missing area is outside the room, not a modeled column. Use its
  // boundary only for actual directional access measurements.
  zones.push({...notch,id:'@missing-corner',y:0,h:room.h,physical:true,outsideRoom:true});
 }

 if(raw!==undefined&&(!Array.isArray(raw)||raw.length>100))add('warning','INVALID_SITE_DATA','Review obstacle list is invalid; no obstacle zones were accepted.','قائمة العوائق الميدانية غير صالحة؛ لم تُعتمد مناطق عوائق.');
 else if(Array.isArray(raw))for(const [i,o] of raw.entries()){if(!o||![o.x,o.z,o.y??0].every(v=>isInt(v))||![o.w,o.d,o.h].every(v=>isInt(v,1))||o.x+o.w>room.w||o.z+o.d>room.d||(o.y??0)+o.h>room.h){add('warning','INVALID_SITE_ZONE','Obstacle zone '+(i+1)+' is outside the room or invalid.','منطقة العائق '+(i+1)+' خارج الغرفة أو غير صالحة.');continue;}zones.push({physical:true,id:'site-'+(i+1),x:o.x,z:o.z,w:o.w,d:o.d,y:o.y??0,h:o.h});}
 if(room.features?.length){
  const n=room.features.length;
  add('info','MEASURED_OPENINGS',n+' measured opening(s) checked against current furniture; door access zone reserved, swing, frame/glazing and structural details require site review. Opening supply is not quoted.',n+' فتحة مقاسة تم التحقق من عدم تعارضها مع الأثاث؛ تم حجز مساحة الدخول، وتحتاج حركة الباب والإطارات والزجاج والتفاصيل الإنشائية إلى مراجعة ميدانية. توريد الفتحات غير مسعّر.');
  for(const f of room.features.filter(f=>f.type==='door'))zones.push({...featureZone(room,f,Math.min(f.widthMm,900)),id:f.id,y:0,h:f.heightMm,reservedDoor:true});
 }
 if(pieces.some(p=>p.type==='wall'))add('info','WALL_MOUNTING_SITE_REVIEW','Wall cabinet elevations are measured concept geometry only. Wall backing, anchors, hardware, load and installation require qualified site/supplier review; installation is unquoted.','ارتفاعات الخزائن العلوية هندسة تصورية مقاسة فقط. يلزم التحقق المختص من الجدار والمثبتات والإكسسوارات والأحمال والتركيب؛ التركيب غير مسعّر.');
 const office=project.kind==='office',deskChairs=new Map(),pairedChairs=new Map();
 if(office)for(const desk of pieces.filter(p=>p.type==='desk')){
  const candidates=pieces.map(chair=>({chair,gap:chairAtDesk(desk,chair)})).filter(c=>c.gap!==null).sort((a,b)=>a.gap-b.gap||a.chair.id.localeCompare(b.chair.id));
  const candidate=candidates.find(c=>!pairedChairs.has(c.chair.id));
  if(candidate){deskChairs.set(desk.id,candidate.chair);pairedChairs.set(candidate.chair.id,desk);}
 }
 for(const p of pieces){const b=bounds(p),y=elevation(p);
 for(const o of zones)if(overlapXZ(b,o)&&overlap1(y,p.h,o.y,o.h))add('error','SITE_ZONE_COLLISION',p.id+' overlaps measured reserved zone '+o.id+'.',p.id+' يتداخل مع منطقة العائق المقاسة '+o.id+'.',{pieceId:p.id,nearestId:o.id});
 const gap=room.h-y-p.h;if(gap<REVIEW_THRESHOLDS.ceilingGapMm&&(p.type==='wall'||p.type==='tall'||p.type==='wardrobe'||p.type==='shelving'))add('warning','CEILING_GAP',p.id+' has only '+gap+' mm to the ceiling; verify scribing and installation tolerance.',p.id+' لديه فراغ '+gap+' ملم فقط للسقف؛ تحقق من سماحية التركيب.',{pieceId:p.id,valueMm:gap,thresholdMm:REVIEW_THRESHOLDS.ceilingGapMm});
 if(p.type==='wall'){const mount=wallMountingDimensions(room,p,pieces);if(mount.status!=='rear-edge-aligned')add('warning','WALL_REAR_ALIGNMENT',p.id+' rear edge aligns with '+mount.contactMm+' of '+mount.rearWidthMm+' mm of measured wall run. Review intended mounting position; no structural approval.',p.id+' يتطابق ظهرها مع '+mount.contactMm+' من '+mount.rearWidthMm+' مم من الجدار المقاس. راجع موضع التركيب؛ لا يوجد اعتماد إنشائي.',{pieceId:p.id,valueMm:mount.contactMm,thresholdMm:mount.rearWidthMm,direction:mount.rearSide});const beneath=pieces.filter(q=>q.id!==p.id&&elevation(q)+q.h<=y&&overlapXZ(b,bounds(q)));if(beneath.length){const gap=Math.min(...beneath.map(q=>y-elevation(q)-q.h));if(gap<REVIEW_THRESHOLDS.upperGapMm)add('warning','UPPER_WORKSPACE_GAP',p.id+' has only '+gap+' mm above the nearest underlying furniture; check intended use.',p.id+' لديه فراغ '+gap+' ملم فوق الأثاث تحته؛ تحقق من الاستخدام.',{pieceId:p.id,valueMm:gap,thresholdMm:REVIEW_THRESHOLDS.upperGapMm});}}
 // Actual furniture access checks after any manual or AI edit. These are advisory
 // straight-line clearances, not a certification of a connected accessible path.
 const livingStorage=project.kind==='living'&&['media-wall','tv','display','sideboard','console'].includes(p.type);
 const officeStorage=office&&['shelving','display','sideboard','tall','dresser','console','bedside'].includes(p.type);
 const officeDesk=office&&p.type==='desk',officeChair=office&&p.type==='chair';
 const laundryAccess=project.kind==='laundry'&&['washer-space','dryer-space','sink','base','drawer','tall','shelving'].includes(p.type);
 const entry=project.kind==='entryway',entryStorage=entry&&['shelving','display','sideboard','tall','dresser','bedside'].includes(p.type),entryConsole=entry&&p.type==='console',entryBench=entry&&p.type==='bench';
 if(['bed','wardrobe','sofa','sectional','lounge-chair'].includes(p.type)||livingStorage||officeStorage||officeDesk||officeChair||entryStorage||entryConsole||entryBench||laundryAccess){
  const others=pieces.filter(q=>q.id!==p.id&&elevation(q)<1100&&elevation(q)+q.h>0).map(q=>({...bounds(q),id:q.id})).concat(zones.filter(q=>q.physical===true&&q.y<1100&&q.y+q.h>0));
  const whole=distances(b,room,others);
  const check=(direction,near,threshold,code,label,labelAr,extra={})=>{
   const {mm,nearestId}=near;clearances.push({pieceId:p.id,direction,mm,nearestId,code,...extra});
   const short=mm<threshold;
   // Report only actual shortfalls in the visible review; successful measurements
   // remain in the exported review data without flooding the editor with text.
   if(short)add('warning',code,p.id+' '+label+': '+mm+' mm — below '+threshold+' mm concept access target. Review circulation and furniture operation.',p.id+' '+labelAr+': '+mm+' ملم — أقل من هدف الخلوص التصوري '+threshold+' ملم. تحقق من الحركة وتشغيل الأثاث.',{pieceId:p.id,direction,valueMm:mm,thresholdMm:threshold,nearestId,...extra});
  };
  if(laundryAccess){const direction=frontSide[p.rotation];check(direction,whole[direction],900,'LAUNDRY_FRONT_ACCESS','laundry work front access','الخلوص أمام وحدة الغسيل');}
  else if(p.type==='bed'){
   const sides=distances(bedAccessFootprint(p),room,others);
   const left=leftSide[p.rotation],right=rightSide[p.rotation],front=frontSide[p.rotation];
   check(left,sides[left],REVIEW_THRESHOLDS.bedSideMm,'BED_SIDE_ACCESS','left side of sleeping area','الجانب الأيسر من منطقة النوم');
   check(right,sides[right],REVIEW_THRESHOLDS.bedSideMm,'BED_SIDE_ACCESS','right side of sleeping area','الجانب الأيمن من منطقة النوم');
   check(front,whole[front],REVIEW_THRESHOLDS.bedFootMm,'BED_FOOT_ACCESS','foot of bed','ممر أمام السرير');
  }else if(p.type==='wardrobe'){
   const direction=frontSide[p.rotation];
   check(direction,whole[direction],REVIEW_THRESHOLDS.wardrobeAccessMm,'WARDROBE_FRONT_ACCESS','front access','الخلوص أمام الخزانة');
  }else if(officeDesk){
   const direction=frontSide[p.rotation],chair=deskChairs.get(p.id),k=deskKnee(p),width=k.widthMm;
   if(!chair)check(direction,whole[direction],REVIEW_THRESHOLDS.officeDeskAccessMm,'OFFICE_DESK_FRONT_ACCESS','front access without aligned chair','الخلوص أمام المكتب بدون كرسي بمحاذاة مناسبة');
   else if(whole[direction].nearestId!==chair.id&&whole[direction].mm<chairAtDesk(p,chair))check(direction,whole[direction],REVIEW_THRESHOLDS.officeDeskAccessMm,'OFFICE_DESK_FRONT_ACCESS','obstruction between desk and chair','عائق بين المكتب والكرسي');
   const dimension=(direction,value,threshold,high,label,labelAr)=>{
    if(high?value>threshold:value<threshold)add('warning','OFFICE_DESK_ERGONOMICS',p.id+' '+label+': '+Math.floor(value)+' mm — review against '+threshold+' mm concept target; individual fit and construction require review.',p.id+' '+labelAr+': '+Math.floor(value)+' ملم — تحقق من الهدف التصوري '+threshold+' ملم؛ الملاءمة الفردية والتصنيع بحاجة إلى مراجعة.',{pieceId:p.id,direction,valueMm:value,thresholdMm:threshold,approximate:true});
   };
   dimension('work-surface-min',p.h,OFFICE_ERGONOMIC_LIMITS.workSurfaceMinMm,false,'work surface height','ارتفاع سطح العمل');
   dimension('work-surface-max',p.h,OFFICE_ERGONOMIC_LIMITS.workSurfaceMaxMm,true,'work surface height','ارتفاع سطح العمل');
   dimension('knee-width',width,OFFICE_ERGONOMIC_LIMITS.kneeWidthMinMm,false,'clear knee width','عرض فراغ الركبتين');
   dimension('knee-height',k.heightMm,OFFICE_ERGONOMIC_LIMITS.kneeHeightMinMm,false,'clear knee height','ارتفاع فراغ الركبتين');
   dimension('knee-depth',k.depthMm,OFFICE_ERGONOMIC_LIMITS.kneeDepthMinMm,false,'clear knee depth','عمق فراغ الركبتين');
  }else if(officeChair&&pairedChairs.has(p.id)){
   const desk=pairedChairs.get(p.id),direction=frontSide[desk.rotation],seatTop=p.h*.52,difference=desk.h-seatTop;
   check(direction,whole[direction],REVIEW_THRESHOLDS.officeChairRearMm,'OFFICE_CHAIR_REAR_ACCESS','clear floor behind desk-facing chair','مساحة الحركة خلف كرسي المكتب',{deskId:desk.id});
   const dimension=(direction,value,threshold,high,label,labelAr)=>{
    if(high?value>threshold:value<threshold)add('warning','OFFICE_CHAIR_ERGONOMICS',p.id+' '+label+': '+Math.round(value)+' mm — review against '+threshold+' mm concept target; verify individual fit.',p.id+' '+labelAr+': '+Math.round(value)+' ملم — تحقق من الهدف التصوري '+threshold+' ملم؛ تحقق من الملاءمة الفردية.',{pieceId:p.id,deskId:desk.id,direction,valueMm:value,thresholdMm:threshold,approximate:true});
   };
   dimension('seat-height-min',seatTop,OFFICE_ERGONOMIC_LIMITS.seatHeightMinMm,false,'seat height','ارتفاع المقعد');
   dimension('seat-height-max',seatTop,OFFICE_ERGONOMIC_LIMITS.seatHeightMaxMm,true,'seat height','ارتفاع المقعد');
   dimension('desktop-seat-min',difference,OFFICE_ERGONOMIC_LIMITS.desktopSeatMinMm,false,'desktop-to-seat difference','فرق ارتفاع المكتب والمقعد');
   dimension('desktop-seat-max',difference,OFFICE_ERGONOMIC_LIMITS.desktopSeatMaxMm,true,'desktop-to-seat difference','فرق ارتفاع المكتب والمقعد');
  }else if(officeStorage){
   const direction=frontSide[p.rotation],threshold=p.type==='console'?REVIEW_THRESHOLDS.officeConsoleAccessMm:REVIEW_THRESHOLDS.officeStorageAccessMm;
   check(direction,whole[direction],threshold,'OFFICE_STORAGE_FRONT_ACCESS','front access to office storage','الخلوص أمام تخزين المكتب');
  }else if(entryStorage||entryConsole||entryBench){
   const direction=frontSide[p.rotation];
   if(entryStorage)check(direction,whole[direction],REVIEW_THRESHOLDS.entryStorageAccessMm,'ENTRY_STORAGE_FRONT_ACCESS','front access to entrance storage','الخلوص أمام تخزين المدخل');
   else if(entryConsole)check(direction,whole[direction],REVIEW_THRESHOLDS.entryConsoleAccessMm,'ENTRY_CONSOLE_FRONT_ACCESS','front access to entrance console','الخلوص أمام كونسول المدخل');
   else check(direction,whole[direction],REVIEW_THRESHOLDS.entryBenchAccessMm,'ENTRY_BENCH_FRONT_ACCESS','front access to entrance bench','الخلوص أمام مقعد المدخل');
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
 if(p.type==='console'&&opPlan.conceptAssembly===true&&opPlan.drawers.length)add('info','CONSOLE_DRAWER_CONCEPT','Console drawers have separate illustrative body and front movement. Verify actual construction, runner travel, hardware and access with staff.','لأدراج الكونسول حركة منفصلة توضيحية للصندوق والواجهة. يجب التحقق من التصنيع والسحب والسكك والخلوص مع المختصين.',{pieceId:p.id,visualOnly:true});
 if(p.type==='vanity'&&opPlan.conceptAssembly===true&&opPlan.drawers.length)add('info','VANITY_DRAWER_CONCEPT','Vanity drawers have separate illustrative body and front movement; dressing surface and mirror remain fixed. Verify actual runners, joinery, mirror fixing and access with staff.','لأدراج التسريحة حركة منفصلة توضيحية للصندوق والواجهة؛ يبقى السطح والمرآة ثابتين. يجب التحقق من السكك والتجميع وتثبيت المرآة والخلوص مع المختصين.',{pieceId:p.id,visualOnly:true});
 const grouped=new Map();
 for(const w of operationWarnings){const key=w.code+'|'+w.targetId;if(!grouped.has(key))grouped.set(key,{warning:w,parts:[]});const group=grouped.get(key);group.parts.push(w.part);if(Number.isFinite(w.obstructedTravelMm))group.obstructedTravelMm=Math.max(group.obstructedTravelMm??0,w.obstructedTravelMm);}
 for(const {warning:w,parts,obstructedTravelMm} of grouped.values())add('warning',w.code,p.id+' — '+w.detail,p.id+' — '+w.detailAr,{pieceId:p.id,nearestId:w.targetId,parts:[...new Set(parts)],targetType:w.targetType,approximate:true,...(Number.isFinite(obstructedTravelMm)?{obstructedTravelMm}:{})});
 if(p.type==='island'){const others=pieces.filter(q=>q.id!==p.id&&overlap1(y,p.h,elevation(q),q.h)).map(q=>({...bounds(q),id:q.id})).concat(zones.filter(q=>q.physical===true&&overlap1(y,p.h,q.y,q.h)));const d=distances(b,room,others);for(const [direction,{mm,nearestId}] of Object.entries(d)){clearances.push({pieceId:p.id,direction,mm,nearestId});const short=mm<REVIEW_THRESHOLDS.islandAisleMm,comfort=mm<REVIEW_THRESHOLDS.islandComfortMm;add(short?'warning':'info','ISLAND_CLEARANCE',p.id+' '+directions[direction][0]+': '+mm+' mm to nearest wall/component'+(short?' — below 900 mm concept aisle target.':comfort?' — check comfort for multiple users.':' — meets 1000 mm closed-furniture concept target; operation checked separately.'),p.id+' '+directions[direction][1]+': '+mm+' ملم إلى أقرب جدار أو وحدة'+(short?' — أقل من هدف الممر التصوري 900 ملم.':comfort?' — تحقق من راحة الاستخدام المتعدد.':' — يحقق هدف الخلوص التصوري 1000 ملم والأثاث مغلق؛ الحركة مفحوصة بصورة منفصلة.'),{pieceId:p.id,direction,valueMm:mm,thresholdMm:REVIEW_THRESHOLDS.islandAisleMm,nearestId});}
  // A valid doorway reserve is unobstructed floor, not an extra wall. Report
  // its residual buffer separately rather than subtracting it twice from the aisle.
  const reserved=zones.filter(q=>q.reservedDoor&&overlap1(y,p.h,q.y,q.h));
  if(reserved.length)for(const [direction,{mm,nearestId}] of Object.entries(distances(b,room,reserved)))if(reserved.some(q=>q.id===nearestId)){
   add('info','DOOR_RESERVE_BUFFER',p.id+' '+direction+': '+mm+' mm to edge of reserved doorway zone '+nearestId+' (not aisle width; doorway reserve is already clear).',p.id+' '+directions[direction][1]+': '+mm+' ملم حتى حافة منطقة المدخل المحجوزة '+nearestId+' (ليس عرض الممر؛ منطقة الدخول خالية بالفعل).',{pieceId:p.id,direction,valueMm:mm,nearestId});
  }
 }
 }
 const laundryAppliances=pieces.filter(p=>['washer-space','dryer-space'].includes(p.type));
 if(laundryAppliances.length)add('warning','LAUNDRY_APPLIANCE_SERVICES_UNVERIFIED','Washer and dryer are editable envelope allowances only; actual appliances, door/service clearance, plumbing, drainage, electrical, ventilation and installation are excluded and require site/supplier verification.','الغسالة والنشافة حيزان قابلان للتعديل فقط؛ الأجهزة الفعلية وخلوص الأبواب والخدمات والسباكة والصرف والكهرباء والتهوية والتركيب مستثناة وتحتاج مراجعة الموقع والمورد.');
 const q=estimate(project);const bedding=pieces.some(p=>p.type==='bed'),screens=pieces.some(p=>['tv','media-wall'].includes(p.type)),officeStyling=office&&pieces.some(p=>['desk','shelving'].includes(p.type));if(officeStyling)add('info','OFFICE_STYLING_NOT_QUOTED','Any illustrated desk lamp, stationery or books are staging only; electronics, lighting supply and accessories are not priced products.','أي مصباح مكتب أو قرطاسية أو كتب معروضة للتوضيح فقط؛ الأجهزة والإضاءة والإكسسوارات ليست منتجات مسعّرة.');if(bedding)add('info','BEDDING_NOT_QUOTED','Illustrated bedding is staging only, not a separately quoted product.','أغطية السرير المعروضة للتوضيح فقط وليست منتجات مسعّرة منفصلة.');if(screens)add('info','SCREEN_SUPPLY_EXCLUDED','Television screen supply is excluded; any screen shown in styled presentation is illustrative, not editable furniture or manufacturing data.','توريد الشاشة مستثنى؛ أي شاشة تظهر في العرض المنسّق توضيحية وليست أثاثاً قابلاً للتعديل أو بيانات تصنيع.');if(q.excludedItems?.length)add('warning','EXCLUDED_APPLIANCES','Appliance supply is not included; the estimate and any budget comparison cover priced furniture only.','توريد الأجهزة غير مشمول؛ التقدير ومقارنة الميزانية يشملان الأثاث المسعّر فقط.');
 const unquoted=hasUnquotedOptions(q)||laundryAppliances.length>0;if(q.unquotedFronts?.length)add('warning','UNQUOTED_SLIDING_FRONTS','Sliding track, mechanism and front finish/mirror surcharge require a separate supplier quote. The baseline reference estimate is incomplete; factory mirror/track safety and hardware must be verified.','تتطلب تكلفة مسار السحب والآلية وتشطيب الدرف أو المرايا عرض سعر منفصلاً من المورد. التقدير المرجعي غير مكتمل؛ يلزم التحقق من سلامة المرايا والمسار والإكسسوارات لدى المصنع.');
 if(q.unquotedLighting?.length)add('warning','UNQUOTED_CABINET_LIGHTING','Requested vertical cabinet lighting is illustrative; LED, driver, wiring, supplier installation and electrical/factory verification are unquoted. The priced reference is incomplete.','إضاءة الخزائن العمودية المطلوبة توضيحية؛ إضاءة LED والمشغّل والأسلاك والتركيب والتحقق الكهربائي والمصنعي غير مسعّرة. المرجع السعري غير مكتمل.');
 if(q.unquotedTableProfiles?.length)add('warning','UNQUOTED_TABLE_PROFILE','Rounded tabletop shape and support placement are conceptual. Custom machining, edging, finishing and assembly require a separate supplier quote and factory review; the rectangular reserved footprint remains conservative.','شكل سطح الطاولة المستدير ومواقع الدعامات تصورية. تتطلب أعمال القص والحواف والتشطيب والتجميع المخصصة عرض سعر منفصلاً ومراجعة المصنع؛ تبقى مساحة الطاولة المستطيلة المحجوزة محافظة.');
 if(q.unquotedSectionalHands?.length)add('warning','UNQUOTED_SECTIONAL_HAND','Right-chaise configuration is a visual concept; supplier handed assembly, upholstery and verification require a separate quote. The priced reference is incomplete and the full rectangular footprint remains reserved.','تكوين الشازلونغ الأيمن تصور بصري؛ يلزم عرض سعر منفصل لتكوين التجميع والتنجيد والتحقق لدى المورد. المرجع السعري غير مكتمل وتبقى المساحة المستطيلة كاملة محجوزة.');
 if(q.unquotedUpholsteryProfiles?.length)add('warning','UNQUOTED_UPHOLSTERY_PROFILE','Selected upholstery colors and texture are visual concepts, not supplier textile specifications. Swatches, textile selection, upholstery configuration and supplier/factory pricing require separate verification; the priced reference is incomplete.','ألوان التنجيد وملمسه تصورات بصرية وليست مواصفات أقمشة معتمدة من المورد. يلزم التحقق من عينات القماش والتنجيد والتسعير لدى المورد والمصنع؛ المرجع السعري غير مكتمل.');
 if(q.unquotedGlazingProfiles?.length)add('warning','UNQUOTED_GLAZING_PROFILE','Selected glass appearance is illustrative, not verified optical or safety performance. Glass selection, treatment, hardware and supplier/factory pricing require separate verification; the priced reference is incomplete.','مظهر الزجاج المختار توضيحي وليس أداءً بصرياً أو مواصفات سلامة معتمدة. يلزم التحقق من نوع الزجاج ومعالجته والإكسسوارات والتسعير لدى المورد والمصنع؛ المرجع السعري غير مكتمل.');
 if(q.unquotedShelfPositions?.length)for(const row of q.unquotedShelfPositions)add('warning','UNQUOTED_SHELF_POSITIONS','Custom shelf undersides: '+row.shelfHeightsMm.join(', ')+' mm above cabinet floor. Panel-count reference is unchanged; custom drilling, attachment and support verification are unquoted. Factory review required.','ارتفاعات أسفل الرفوف المخصصة: '+row.shelfHeightsMm.join('، ')+' مم من أرضية الخزانة. مرجع عدد الألواح ثابت؛ الحفر والتثبيت والتحقق من الدعامات غير مسعّرة. يلزم تدقيق المصنع.',{pieceId:row.id});
 if(q.unquotedDoorHinges?.length)for(const row of q.unquotedDoorHinges)add('warning','UNQUOTED_DOOR_HINGE','Single leaf right hinge is a visual configuration; actual hinge selection, boring, fitting and support require an unquoted supplier/factory review.','المفصلة اليمنى لدرفة واحدة تكوين بصري؛ اختيار المفصلات والحفر والتركيب والتثبيت الفعلي يحتاج مراجعة غير مسعّرة لدى المورد والمصنع.',{pieceId:row.id});
 if(q.unquotedHandleSystems?.length)for(const row of q.unquotedHandleSystems)add('warning','UNQUOTED_HANDLE_SYSTEM','Push-to-open is handleless visual intent only. Actual compatible mechanism, boring, fitting and installation are unquoted and require supplier/factory review.','الفتح بالضغط تصور بصري لواجهة بلا مقبض فقط. الآلية المتوافقة والحفر والتثبيت والتركيب الفعلي غير مسعّرة وتحتاج مراجعة المورد والمصنع.',{pieceId:row.id});
 if(q.unquotedPartitions?.length)for(const row of q.unquotedPartitions)add('warning','UNQUOTED_VERTICAL_PARTITION','Vertical divider center '+row.partitionCenterMm+' mm from cabinet local left. Added divider, split shelves, edging, machining and supports unquoted; no load or stability approval. Supplier/factory review required.','مركز الفاصل العمودي '+row.partitionCenterMm+' مم من يسار الخزانة. الفاصل والرفوف المقسمة والتلبيس والتصنيع والدعامات غير مسعّرة؛ لا اعتماد للحمل أو الثبات. يلزم تدقيق المورد والمصنع.',{pieceId:row.id,valueMm:row.partitionCenterMm});
 if(q.unquotedDrawerOpeningHeights?.length)for(const row of q.unquotedDrawerOpeningHeights)add('warning','UNQUOTED_DRAWER_OPENINGS','Drawer openings bottom to top: '+row.drawerOpeningHeightsMm.join(', ')+' mm. Total bank and count unchanged; custom runners, machining, hardware and supports unquoted. Supplier/factory review required.','ارتفاعات فتحات الأدراج من الأسفل إلى الأعلى: '+row.drawerOpeningHeightsMm.join('، ')+' مم. إجمالي مجموعة الأدراج وعددها ثابتان؛ السحابات والتصنيع والإكسسوارات والدعامات غير مسعّرة. يلزم تدقيق المورد والمصنع.',{pieceId:row.id});
 if(q.unquotedShelfThicknesses?.length)for(const row of q.unquotedShelfThicknesses)add('warning','UNQUOTED_SHELF_THICKNESS','Shelf board envelope '+row.shelfThicknessMm+' mm; actual thicker board, edging, machining and supports are unquoted. No span or load approval; supplier/factory review required.','سماكة الرف التصورية '+row.shelfThicknessMm+' مم؛ اللوح السميك والتلبيس والتصنيع والدعامات غير مسعّرة. لا اعتماد للبحر أو الحمل؛ يلزم تدقيق المورد والمصنع.',{pieceId:row.id,valueMm:row.shelfThicknessMm});
 if(q.unquotedRailPositions?.length)for(const row of q.unquotedRailPositions)add('warning','UNQUOTED_RAIL_POSITION','Measured rail center '+row.railHeightMm+' mm from cabinet floor; supports, boring, fitting and hardware remain unquoted. Garment drop and overhead reserve are concept checks only, not supplier approval.','مركز قضيب التعليق '+row.railHeightMm+' مم من أرضية الخزانة؛ التثبيت والحفر والتركيب والإكسسوارات غير مسعّرة. خلوص التعليق والفراغ العلوي فحوصات تصورية فقط.',{pieceId:row.id,valueMm:row.railHeightMm});
 if(Number.isFinite(budget)&&budget>0){const delta=Math.round((q.total-budget)*100)/100;
 if(unquoted){add('warning',delta>0?'BUDGET_OVER':'BUDGET_INCOMPLETE','Baseline priced reference '+q.total+' JOD; target '+budget+' JOD. '+(delta>0?'Already above target by '+delta+' JOD before unquoted charges.':laundryAppliances.length?'Total budget compliance cannot be confirmed until laundry appliance supply and installation are quoted.':q.unquotedPartitions?.length?'Total budget compliance cannot be confirmed until the divider, split shelves, machining and supports are quoted.':q.unquotedDrawerOpeningHeights?.length?'Total budget compliance cannot be confirmed until custom drawer runners, machining and supports are quoted.':q.unquotedShelfThicknesses?.length?'Total budget compliance cannot be confirmed until thicker shelf boards, machining and supports are quoted.':q.unquotedRailPositions?.length?'Total budget compliance cannot be confirmed until custom rail support and fitting are quoted.':q.unquotedHandleSystems?.length?'Total budget compliance cannot be confirmed until push-to-open hardware and fitting are quoted.':q.unquotedDoorHinges?.length?'Total budget compliance cannot be confirmed until custom hinge hardware and fitting are quoted.':q.unquotedShelfPositions?.length?'Total budget compliance cannot be confirmed until custom shelf machining and other unquoted options are priced.':q.unquotedGlazingProfiles?.length?'Total budget compliance cannot be confirmed until selected glazing and other unquoted options are priced.':q.unquotedUpholsteryProfiles?.length?'Total budget compliance cannot be confirmed until selected upholstery and other unquoted options are priced.':q.unquotedSectionalHands?.length?'Total budget compliance cannot be confirmed until sectional handed configuration and other unquoted options are priced.':q.unquotedTableProfiles?.length?'Total budget compliance cannot be confirmed until rounded table machining and other unquoted options are priced.':q.unquotedLighting?.length?'Total budget compliance cannot be confirmed until unquoted lighting and other options are priced.':'Total budget compliance cannot be confirmed until sliding/front surcharges are quoted.'),'المرجع السعري '+q.total+' د.أ؛ الميزانية '+budget+' د.أ. '+(delta>0?'يتجاوز الميزانية بالفعل بـ '+delta+' د.أ قبل التكاليف غير المسعّرة.':laundryAppliances.length?'لا يمكن تأكيد توافق الإجمالي مع الميزانية حتى تسعير أجهزة الغسيل والتركيب.':q.unquotedPartitions?.length?'لا يمكن تأكيد توافق الإجمالي مع الميزانية حتى تسعير الفاصل والرفوف المقسمة والتصنيع والدعامات.':q.unquotedDrawerOpeningHeights?.length?'لا يمكن تأكيد توافق الإجمالي مع الميزانية حتى تسعير سحابات الأدراج المخصصة والتصنيع والدعامات.':q.unquotedShelfThicknesses?.length?'لا يمكن تأكيد توافق الإجمالي مع الميزانية حتى تسعير سماكة الرفوف والتصنيع والدعامات.':q.unquotedRailPositions?.length?'لا يمكن تأكيد توافق الإجمالي مع الميزانية حتى تسعير تثبيت قضيب التعليق المخصص وتركيبه.':q.unquotedHandleSystems?.length?'لا يمكن تأكيد توافق الإجمالي مع الميزانية حتى تسعير آلية الفتح بالضغط وتركيبها.':q.unquotedDoorHinges?.length?'لا يمكن تأكيد توافق الإجمالي مع الميزانية حتى تسعير المفصلات المخصصة وتركيبها.':q.unquotedShelfPositions?.length?'لا يمكن تأكيد توافق الإجمالي مع الميزانية حتى تسعير أعمال تثبيت الرفوف المخصصة والخيارات غير المسعّرة.':q.unquotedGlazingProfiles?.length?'لا يمكن تأكيد توافق الإجمالي مع الميزانية حتى تسعير الزجاج المختار والخيارات غير المسعّرة.':q.unquotedUpholsteryProfiles?.length?'لا يمكن تأكيد توافق الإجمالي مع الميزانية حتى تسعير التنجيد المختار والخيارات غير المسعّرة.':q.unquotedSectionalHands?.length?'لا يمكن تأكيد توافق الإجمالي مع الميزانية حتى تسعير تكوين الكنب الزاوي والخيارات غير المسعّرة.':q.unquotedTableProfiles?.length?'لا يمكن تأكيد توافق الإجمالي مع الميزانية حتى تسعير أعمال الطاولات المستديرة والخيارات غير المسعّرة.':q.unquotedLighting?.length?'لا يمكن تأكيد توافق الإجمالي مع الميزانية حتى تسعير الإضاءة والخيارات غير المسعّرة.':'لا يمكن تأكيد توافق الإجمالي مع الميزانية حتى تسعير تكاليف السحب والدرف.'),{estimateJOD:q.total,targetJOD:budget,gapJOD:Math.max(0,delta),completePrice:false});}
 else add(delta>0?'warning':'info',delta>0?'BUDGET_OVER':'BUDGET_WITHIN','Demonstration estimate '+q.total+' JOD; target '+budget+' JOD'+(delta>0?' — '+delta+' JOD above target.':bedding||screens||officeStyling?' — priced furniture scope within target; full furnished room is not quoted.':' — within target.'),'التقدير التجريبي '+q.total+' د.أ؛ الميزانية '+budget+' د.أ'+(delta>0?' — أعلى من الهدف بـ '+delta+' د.أ.':bedding||screens||officeStyling?' — الأثاث المسعّر ضمن الهدف؛ محتويات الغرفة غير مسعّرة بالكامل.':' — ضمن الهدف.'),{estimateJOD:q.total,targetJOD:budget,gapJOD:Math.max(0,delta)});
 }
 add('info','UNVERIFIED_SITE','Concept review only: confirm site openings, door swings, services, measurements and local requirements before installation.','مراجعة تصورية فقط: تحقق ميدانياً من الفتحات وحركة الأبواب والخدمات والقياسات والمتطلبات المحلية قبل التركيب.');
 add('info','PRELIMINARY_MANUFACTURING','No factory or native Cabinet Vision approval; price and panel information are preliminary.','لا يوجد اعتماد مصنع أو تحقق من استيراد Cabinet Vision الأصلي؛ الأسعار والألواح أولية.');
 return {checks,counts:counts(),clearances,estimate:q,limitations,provisional:true};
}
