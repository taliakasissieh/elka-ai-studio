import {validateRoomFootprint} from './room-footprint.mjs';
import {validateRoomFeatures,validateRoomColumns,validateRoomUtilities,openingWallRun} from './room-features.mjs';
// ELKA 2.0: canonical editable room model, integer mm, provisional pricing and BOM.
const entries=[['base','Base cabinet','خزانة سفلية','kitchen',600,820,600,165],['drawer','Drawer cabinet','وحدة أدراج','kitchen',800,820,600,290],['sink','Sink cabinet','وحدة حوض','kitchen',900,820,600,210],['wall','Wall cabinet','خزانة علوية','kitchen',600,720,350,120],['tall','Tall pantry','خزانة مونة','kitchen',600,2150,600,690],['island','Kitchen island','جزيرة مطبخ','kitchen',1800,900,900,1460],['wardrobe','Hinged wardrobe','خزانة ملابس','wardrobe',1200,2400,600,1050],['shelving','Open shelving','رفوف مفتوحة','furniture',900,2200,350,480],['desk','Desk with storage','مكتب بتخزين','office',1600,750,700,780],['sideboard','Dining sideboard','وحدة سفرة','dining',1800,800,480,860],['tv','Media cabinet (screen not included)','خزانة تلفاز (الشاشة غير مشمولة)','living',1800,500,450,680],['bedside','Bedside cabinet','كومدينة','bedroom',550,500,400,260],['bed','Bed platform','سرير','bedroom',1900,1100,2100,1350],['sofa','Three-seat sofa','كنبة ثلاثية','living',2200,800,950,1450],['chair','Dining chair','كرسي طعام','dining',500,840,550,180],['dining-table','Dining table','طاولة سفرة','dining',2000,750,1000,980],['coffee-table','Coffee table','طاولة قهوة','living',1200,380,620,520],['lounge-chair','Lounge chair','كرسي استرخاء','living',860,800,860,690],
['sectional','L-shaped sectional sofa','كنبة زاوية','living',2900,850,1750,2250],
['dresser','Drawer chest','وحدة أدراج غرفة نوم','bedroom',1200,900,500,750],
['vanity','Dressing table with mirror','تسريحة مع مرآة','bedroom',1200,1800,500,900],
['console','Entry console','كونسول مدخل','entryway',1200,800,350,420],
['bench','Upholstered bench','مقعد مبطن','entryway',1200,480,450,380],
['display','Glass display cabinet','خزانة عرض زجاجية','furniture',1000,2100,420,880],
['media-wall','Media wall storage (screen excluded)','وحدة حائط تلفاز (الشاشة غير مشمولة)','living',2600,2300,420,1480],
['side-table','Accent side table','طاولة جانبية','living',500,550,500,230],
['fridge','Freestanding refrigerator allowance (supply excluded)','حيز ثلاجة مستقلة (الجهاز غير مشمول)','kitchen',900,1900,700,0],
['oven-tower','Oven tower cabinet (oven excluded)','خزانة فرن عمودية (الفرن غير مشمول)','kitchen',600,2150,600,790],
['hob-base','Cooking cabinet (cooktop excluded)','خزانة طبخ سفلية (سطح الطبخ غير مشمول)','kitchen',800,820,600,330],
['dishwasher','Dishwasher space with worktop (appliance excluded)','حيز غسالة صحون مع سطح عمل (الجهاز غير مشمول)','kitchen',600,820,600,85],
['washer-space','Washing machine allowance (supply excluded)','حيز غسالة ملابس (الجهاز غير مشمول)','laundry',600,850,650,0],
['dryer-space','Tumble dryer allowance (supply excluded)','حيز نشافة ملابس (الجهاز غير مشمول)','laundry',600,850,650,0]];
export const CATALOG=Object.freeze(entries.map(([type,label,labelAr,category,w,h,d,rate])=>Object.freeze({type,label,labelAr,category,w,h,d,rate,...(['fridge','washer-space','dryer-space'].includes(type)?{priceStatus:'excluded'}:['oven-tower','hob-base'].includes(type)?{priceStatus:'cabinet-only'}:type==='dishwasher'?{priceStatus:'worktop-only'}:{})})));const byType=new Map(CATALOG.map(c=>[c.type,c]));
export const FINISHES=Object.freeze({walnut:1,oak:.94,white:.86,sage:.94,charcoal:.92,sand:.90});const normalizedFinish=f=>typeof f==='string'?f.replace(/^m-/,''):'';
const KINDS=new Set(['kitchen','wardrobe','dressing','bedroom','living','office','dining','entryway','laundry','custom','full']),fields=['type','x','z','y','w','d','h','rotation','finish','interior','worktop','lighting','tableProfile','sectionalHand','upholsteryProfile','glazingProfile','shelfHeightsMm','doorHinge','handleSystem','railHeightMm','shelfThicknessMm','drawerOpeningHeightsMm'];const copy=x=>structuredClone(x);const dimension=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;const heightOf=p=>p.y??(p.type==='wall'?1450:0);
export function bounds(p){const rot=p.rotation??0;return {x:p.x,z:p.z,w:rot===90||rot===270?p.d:p.w,d:rot===90||rot===270?p.w:p.d};}
const overlap=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.z<b.z+b.d&&b.z<a.z+a.d;
const plain=o=>!!o&&typeof o==='object'&&!Array.isArray(o)&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null);
const keysAllowed=(o,keys)=>plain(o)&&Object.keys(o).every(k=>keys.includes(k));
const validId=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(v);
export const INTERIOR_TYPES=Object.freeze(['wardrobe','tall','base','drawer','wall','shelving','sideboard','bedside','dresser','display']);
export const SLIDING_FRONTS=Object.freeze(['sliding','sliding-mirror']);
const interiorKeys=['front','shelves','drawers','hanging','panelMm'];
export const SHELF_THICKNESSES_MM=Object.freeze([18,25,36]);
function interiorDefaults(p){const limit=Math.max(0,p.h-36),wardrobe=p.type==='wardrobe';let drawers=Math.min(Math.floor(limit/140),p.type==='drawer'?3:p.type==='dresser'?4:p.type==='bedside'?2:0);let hanging=wardrobe&&limit>=1588&&p.d>=500?'long':wardrobe&&limit>=988&&p.d>=500?'short':'none';const hang=hanging==='long'?1588:hanging==='short'?988:0;const maxShelves=Math.max(0,Math.floor((limit-drawers*140-hang-100)/118));const shelves=Math.min(maxShelves,({base:1,wall:1,tall:4,wardrobe:2,shelving:4,display:4,sideboard:1})[p.type]||0);return {front:p.type==='shelving'?'open':p.type==='display'?'glass':'hinged',shelves,drawers,hanging,panelMm:18};}
function interiorConfig(p){if(!p||!INTERIOR_TYPES.includes(p.type))return null;return {...interiorDefaults(p),...(p.interior??{})};}
function interiorPlanBody(p){const config=interiorConfig(p);if(!config)return null;const {front,shelves,drawers,hanging,panelMm:t}=config,st=p.shelfThicknessMm??t,boxes=[],rails=[],issues=[];const bad=msg=>issues.push(msg);
if(Object.hasOwn(p,'interior')&&!keysAllowed(p.interior,interiorKeys))bad('unsupported interior fields');if(!['hinged','open','glass',...SLIDING_FRONTS].includes(front)||!dimension(shelves,0,12)||!dimension(drawers,0,6)||!['none','short','long'].includes(hanging)||t!==18)bad('invalid interior configuration');if(Object.hasOwn(p,'shelfThicknessMm')&&(!shelves||!SHELF_THICKNESSES_MM.includes(p.shelfThicknessMm)))bad('custom shelf thickness requires actual shelves and 18, 25 or 36 mm board');if(hanging!=='none'&&(p.type!=='wardrobe'||p.d<500))bad('hanging requires a wardrobe at least 500 mm deep');const sliding=SLIDING_FRONTS.includes(front);if(sliding&&(p.type!=='wardrobe'||p.w<1200||p.d<600||drawers!==0))bad('sliding fronts require a wardrobe at least 1200 mm wide, 600 mm deep and zero external drawers');if(issues.length)return {config,boxes,rails,issues};
const {w,h,d}=p,back=8,innerW=w-2*t,innerH=h-2*t,faceD=sliding?2*t+8:front==='open'&&!drawers?0:t,insideD=d-back-faceD,insideZ=(back-faceD)/2;const hangH=hanging==='short'?988:hanging==='long'?1588:0;const baselineUpperRequired=hangH+(shelves?shelves*t+(shelves+1-(hangH?1:0))*100:0);const upperRequired=baselineUpperRequired+shelves*(st-t);const drawerH=drawers?Math.min(shelves||hangH?240:Infinity,Math.floor((innerH-baselineUpperRequired)/drawers)):0;const remaining=innerH-drawerH*drawers;const shelfClear=shelves?Math.floor((remaining-hangH-shelves*st)/(shelves+1-(hangH?1:0))):0;if(drawers&&drawerH<140)bad('drawer openings require at least 140 mm height each');if(remaining<upperRequired||shelves&&shelfClear<100)bad('insufficient height for shelving and hanging');
const customDrawers=p.drawerOpeningHeightsMm;
if(Object.hasOwn(p,'drawerOpeningHeightsMm')&&(!Array.isArray(customDrawers)||drawers<2||customDrawers.length!==drawers||customDrawers.some(v=>!Number.isInteger(v)||v<140)||customDrawers.reduce((sum,v)=>sum+v,0)!==drawerH*drawers))bad('custom drawer openings require two or more actual drawers, whole mm heights at least 140 mm, and the unchanged automatic drawer bank total');
const explicit=p.shelfHeightsMm;
if(Object.hasOwn(p,'shelfHeightsMm')){
 if(p.type!=='wardrobe'||!Array.isArray(explicit)||explicit.length>12||explicit.length&&explicit.length!==shelves||explicit.some(v=>!Number.isInteger(v)))bad('custom shelf elevations require a wardrobe and one whole millimetre value per shelf');
 else if(explicit.length){let floor=t+drawerH*drawers+hangH;for(let i=0;i<explicit.length;i++){const gap=i===0&&hangH?0:100;if(explicit[i]<floor+gap)bad('custom shelf elevations must preserve hanging/drawer space and 100 mm clear shelf gaps');floor=explicit[i]+st;}if(h-t-floor<100)bad('custom shelf elevations require 100 mm clear space below cabinet top');}
}
if(Object.hasOwn(p,'railHeightMm')){
 const lower=t+drawerH*drawers,upper=shelves?(explicit?.length?explicit[0]:lower+hangH):h-t;
 const min=Math.ceil(lower+(hanging==='long'?1500:900)+12.5),max=Math.floor(upper-12.5-50);
 if(p.type!=='wardrobe'||!hangH||!dimension(p.railHeightMm,min,max))bad('custom rail center requires actual hanging and preserves garment drop plus overhead clearance');
}
if(issues.length)return {config,boxes,rails,issues};
const box=(part,x,y,z,w,h,d,material='panel')=>{if(w>0&&h>0&&d>0)boxes.push({part,x,y,z,w,h,d,finish:p.finish,material})};box('side-left',-w/2+t/2,h/2,0,t,h,d);box('side-right',w/2-t/2,h/2,0,t,h,d);box('top',0,h-t/2,0,innerW,t,d);box('bottom',0,t/2,0,innerW,t,d);box('back',0,h/2,-d/2+back/2,innerW,innerH,back);
let cursor=t;for(let i=0;i<drawers;i++){const dh=customDrawers?.[i]??drawerH;box('drawer-'+(i+1),0,cursor+dh/2,insideZ,innerW-12,dh-12,insideD-12,'drawer');box('drawer-front-'+(i+1),0,cursor+dh/2,d/2-t/2,innerW-4,dh-4,t,'front');cursor+=dh;}if(hangH){rails.push({part:'hanging-rail',x:0,y:p.railHeightMm??cursor+hangH-75,z:insideZ,w:innerW-8,diameter:25});cursor+=hangH;}for(let i=0;i<shelves;i++){if(explicit?.length)cursor=explicit[i];else if(!hangH||i>0)cursor+=shelfClear;box('shelf-'+(i+1),0,cursor+st/2,insideZ,innerW,st,insideD);cursor+=st;}const doorH=remaining-4;if(sliding&&doorH>0){
 // Two bypass leaves: 2 mm side reveals, 40 mm overlap, separate 18 mm
 // visualization planes with 8 mm internal track separation. No fabricated
 // mirror thickness, mechanical rail profile or hardware clearance.
 const clearW=innerW-4,overlapMm=40,leaf=(clearW+overlapMm)/2,travel=clearW-leaf;
 for(let i=0;i<2;i++){box('door-'+(i+1),(i?1:-1)*travel/2,t+remaining/2,d/2-t/2-i*(t+8),leaf,doorH,t,front==='sliding-mirror'?'mirror':'front');boxes.at(-1).track=i+1;}
 }else if(front!=='open'&&doorH>0){const n=Math.max(1,Math.ceil(innerW/600)),leaf=innerW/n;for(let i=0;i<n;i++)box('door-'+(i+1),-innerW/2+(i+.5)*leaf,t+drawers*drawerH+remaining/2,d/2-t/2,leaf-4,doorH,t,front==='glass'?'glass':'front');}return {config,boxes,rails,issues,...(sliding?{sliding:{trackReserveMm:2*t+8,leafOverlapMm:40}}:{})};}
// The component height includes the worktop: no hidden increase to room or island dimensions.
export const WORKTOP_TYPES=Object.freeze(['base','drawer','sink','island','hob-base','dishwasher']);
export const WORKTOP_MATERIALS=Object.freeze({quartz:0,laminate:-35,granite:25});
const worktopKeys=['material','thicknessMm'];
const defaultWorktop=()=>({material:'quartz',thicknessMm:30});
export function worktopFor(p){
 if(!p||!WORKTOP_TYPES.includes(p.type))return null;
 if(Object.hasOwn(p,'worktop'))return {...defaultWorktop(),...p.worktop};
 const cfg=defaultWorktop();
 // Reopen older valid projects without silently deleting explicit interior fittings.
 if(p.interior&&INTERIOR_TYPES.includes(p.type)){const legacy={...p,h:p.h-cfg.thicknessMm,interior:interiorConfig(p)};delete legacy.shelfThicknessMm;delete legacy.drawerOpeningHeightsMm;if(interiorPlanBody(legacy).issues.length)return null;}
 return cfg;
}
export function worktopPlan(p){
 const config=worktopFor(p);if(!config)return null;
 const {w,h,d}=p,t=config.thicknessMm,material=config.material==='laminate'?'laminate':'stone';
 const boxes=[],box=(part,x,z,w,d)=>boxes.push({part,x,y:h-t/2,z,w,h:t,d,material,finish:config.material});
 let cutout=null;
 if(p.type==='sink'||p.type==='hob-base'){
  const sw=p.type==='hob-base'?560:Math.round(w*.60),sd=p.type==='hob-base'?490:Math.round(d*.54);cutout={w:sw,d:sd,x:0,z:0};
  for(const sign of [-1,1]){box('worktop-side-'+(sign<0?'left':'right'),sign*(w+sw)/4,0,(w-sw)/2,d);box('worktop-'+(sign<0?'back':'front'),0,sign*(d+sd)/4,sw,(d-sd)/2);}
 }else box('worktop',0,0,w,d);
 return {config,boxes,cutout};
}
function bodyPiece(p){const t=worktopFor(p)?.thicknessMm??0;return {...p,h:p.h-t,...(p.interior&&!p.worktop&&keysAllowed(p.interior,interiorKeys)?{interior:interiorConfig(p)}:{})};}
export function interiorFor(p){return p?interiorConfig(bodyPiece(p)):null}
export function interiorPlan(p){return p?interiorPlanBody(bodyPiece(p)):null}
// Single effective hinged/glass leaf only. Side is local, viewed facing
// the front from +Z: left = negative X. No supplier hardware selection.
export function doorHingeFor(p){
 const ip=p?interiorPlan(p):null;
 if(!ip||ip.issues.length||!['hinged','glass'].includes(ip.config.front)||ip.boxes.filter(b=>/^door-\d+$/.test(b.part)).length!==1)return null;
 return p.doorHinge??'left';
}

// Visible handleless cue for actual compatible board fronts. No verified
// push mechanism, vendor hardware, drilling or installation specification.
export function handleSystemFor(p){
 const ip=p?interiorPlan(p):null;
 if(!ip||ip.issues.length||!['hinged','open'].includes(ip.config.front)||!ip.boxes.some(b=>b.material==='front'&&/^(door-\d+|drawer-front-\d+)$/.test(b.part)))return null;
 return p.handleSystem??'standard';
}
// Rail center from cabinet base; design heuristic only, not supplier drilling.
export function railHeightRangeMm(p){
 const ip=p?.type==='wardrobe'?interiorPlan(p):null;
 if(!ip||ip.issues.length||!ip.rails.length)return null;
 const r=ip.rails[0],lower=Math.max(18,...ip.boxes.filter(b=>/^drawer-front-\d+$/.test(b.part)).map(b=>b.y+b.h/2+2));
 const upper=Math.min(p.h-18,...ip.boxes.filter(b=>/^shelf-\d+$/.test(b.part)).map(b=>b.y-b.h/2));
 return {min:Math.ceil(lower+(ip.config.hanging==='long'?1500:900)+r.diameter/2),max:Math.floor(upper-r.diameter/2-50),value:r.y,lowerMm:lower,upperMm:upper};
}
export function railHeightFor(p){return railHeightRangeMm(p)?.value??null;}
function normalizeRailDefault(p){if(p.type!=='wardrobe'||!Object.hasOwn(p,'railHeightMm'))return;if(p.railHeightMm===null){delete p.railHeightMm;return;}const automatic={...p};delete automatic.railHeightMm;if(Number.isInteger(p.railHeightMm)&&p.railHeightMm===railHeightFor(automatic))delete p.railHeightMm;}
export function drawerOpeningHeightsFor(p){const plan=p?interiorPlan(p):null;return plan&&!plan.issues.length&&plan.config.drawers>=2?plan.boxes.filter(b=>/^drawer-front-\d+$/.test(b.part)).map(b=>b.h+4):null;}
function normalizeDrawerOpenings(p){if(!INTERIOR_TYPES.includes(p.type)||!Object.hasOwn(p,'drawerOpeningHeightsMm')||!Array.isArray(p.drawerOpeningHeightsMm))return;if(!p.drawerOpeningHeightsMm.length){delete p.drawerOpeningHeightsMm;return;}const automatic={...p};delete automatic.drawerOpeningHeightsMm;const values=drawerOpeningHeightsFor(automatic);if(values&&values.length===p.drawerOpeningHeightsMm.length&&values.every((v,i)=>v===p.drawerOpeningHeightsMm[i]))delete p.drawerOpeningHeightsMm;}
export function shelfThicknessFor(p){const plan=p?interiorPlan(p):null;return plan&&!plan.issues.length&&plan.config.shelves>0?p.shelfThicknessMm??18:null;}
export function shelfElevationsMm(p){if(p?.type!=='wardrobe')return null;const plan=interiorPlan(p);return plan&&!plan.issues.length?plan.boxes.filter(b=>/^shelf-\d+$/.test(b.part)).map(b=>b.y-b.h/2):null;}
// One shared conceptual desk assembly. These are local centered visualization
// envelopes, not approved panels, runners, assembly details or cut-list records.
// Existing desk dimensions, pricing and preliminary assembly-only BOM stay intact.
export function deskConceptPlan(p){
 if(!p||p.type!=='desk'||![p.w,p.h,p.d].every(v=>Number.isFinite(v)&&v>0))return null;
 const {w,h,d}=p,t=Math.min(18,w*.08,d*.08,h*.06),ct=Math.min(32,h*.08),cw=Math.min(w*.29,450),ih=h-ct,pt=Math.min(18,cw*.18,d*.10,ih*.10),px=-w/2+cw/2,faceD=Math.min(20,d*.12),pl=Math.min(65,ih*.12),gap=Math.min(4,cw*.03,ih*.025),fh=(ih-pl)/3;
 const boxes=[],drawers=[],issues=[];
 const box=(part,x,y,z,w,h,d,material='panel',tone=1,extra={})=>{
  if(![x,y,z,w,h,d].every(Number.isFinite)||Math.min(w,h,d)<=0){issues.push('invalid conceptual desk part');return;}
  boxes.push({part,x,y,z,w,h,d,material,tone,finish:p.finish,...extra});
 };
 box('desk-top',0,h-ct/2,0,w,ct,d,'panel',1,{radiusMm:Math.min(12,ct*.30)});
 box('desk-support',w/2-t,ih/2,0,t*2,ih,d*.94,'panel',1,{radiusMm:Math.min(4,t*.28)});
 for(const sign of [-1,1])box('desk-pedestal-side-'+sign,px+sign*(cw-pt)/2,ih/2,-faceD/2,pt,ih,d-faceD);
 box('desk-pedestal-back',px,ih/2,-d/2+pt/2,cw-2*pt,ih,pt,'panel',.86);
 box('desk-pedestal-bottom',px,pl+pt/2,-faceD/2,cw-2*pt,pt,d-faceD,'panel',.90);
 box('desk-pedestal-plinth',px,pl/2,-faceD/2,cw-2*pt,pl,(d-faceD)*.75,'panel',.59);
 for(let j=0;j<3;j++){
  const part='desk-drawer-'+j,frontPart='desk-drawer-front-'+j,bodyW=cw-2*pt-2*gap,backZ=-d/2+pt+gap,frontZ=d/2-faceD-gap+Math.min(1,gap*.25),bodyD=frontZ-backZ,lo=pl+fh*j+gap+(j===0?pt:0),hi=pl+fh*(j+1)-gap,bodyH=hi-lo;
  const wallMm=Math.min(14,bodyW*.12,bodyH*.22,bodyD*.12);
  box(part,px,(lo+hi)/2,(frontZ+backZ)/2,bodyW,bodyH,bodyD,'drawer',.88,{wallMm});
  box(frontPart,px,pl+fh*(j+.5),d/2-faceD/2-gap,cw-2*gap,fh-gap,faceD,'front');
  if(wallMm>0&&bodyD>0)drawers.push({part,frontPart,maxExtensionMm:bodyD*.75});
 }
 return {boxes,drawers,issues,visualOnly:true,knee:{widthMm:w-cw-2*t,heightMm:ih,depthMm:d,leftMm:cw,rightMm:2*t}};
}
// Shared view-only entry console assembly. Original envelope, visible front IDs
// and support silhouettes stay unchanged. Shell and hollow drawer volumes are
// conceptual display geometry only, not approved joinery or cut-list parts.
export function consoleConceptPlan(p){
 if(!p||p.type!=='console'||![p.w,p.h,p.d].every(v=>Number.isFinite(v)&&v>0))return null;
 const {w,h,d}=p,ct=h*.075,topY=h-ct,bh=h*.20,legH=topY-bh,legW=Math.min(w*.062,d*.16,65),cw=w*.92,
  reveal=Math.min(4,w*.008,bh*.08),faceD=d*.105,frontZ=d*.435,faceBack=frontZ-faceD/2,
  shellBack=-d*.465,shellFront=faceBack,shellD=shellFront-shellBack,shellZ=(shellBack+shellFront)/2,
  pt=Math.min(18,cw*.04,shellD*.065,bh*.12),gap=Math.min(4,cw*.015,bh*.045,shellD*.025);
 const boxes=[],drawers=[],issues=[];
 const box=(part,x,y,z,w,h,d,material='panel',tone=1,extra={})=>{
  if(![x,y,z,w,h,d].every(Number.isFinite)||Math.min(w,h,d)<=0){issues.push('invalid conceptual console part');return;}
  boxes.push({part,x,y,z,w,h,d,material,tone,finish:p.finish,...extra});
 };
 box('console-top',0,h-ct/2,0,w,ct,d,'panel',1,{radiusMm:Math.min(42,ct*.25)});
 for(const x of [-1,1])for(const z of [-1,1])box('console-leg-'+x+'-'+z,x*(w/2-legW*1.55),legH/2,z*(d/2-legW*1.20),legW,legH,legW,'panel',1,{shape:'tapered-leg',taper:.58});
 for(const sign of [-1,1])box('console-shell-side-'+(sign<0?'left':'right'),sign*(cw-pt)/2,legH+bh/2,shellZ,pt,bh,shellD,'panel',.83);
 box('console-shell-back',0,legH+bh/2,shellBack+pt/2,cw-2*pt,bh,pt,'panel',.83);
 box('console-shell-bottom',0,legH+pt/2,shellZ,cw-2*pt,pt,shellD,'panel',.83);
 box('console-shell-divider',0,legH+pt+(bh-pt)/2,shellZ,pt,bh-pt,shellD,'panel',.83);
 for(let j=0;j<2;j++){
  const sign=j===0?-1:1,part='console-drawer-body-'+j,frontPart='console-drawer-'+j,
   bodyW=cw/2-1.5*pt-2*gap,bodyX=sign*(cw/4-pt/4),
   z0=shellBack+pt+gap,z1=faceBack+Math.min(1,gap*.25),bodyD=z1-z0,
   y0=legH+pt+gap,y1=topY-gap,bodyH=y1-y0,
   wallMm=Math.min(14,bodyW*.12,bodyH*.22,bodyD*.12);
  box(part,bodyX,(y0+y1)/2,(z0+z1)/2,bodyW,bodyH,bodyD,'drawer',.88,{wallMm});
  box(frontPart,sign*w*.23,legH+bh/2,frontZ,w*.46-reveal,bh-2*reveal,faceD,'front');
  if(bodyW>=100&&bodyD>=140&&bodyH>=40&&wallMm>0)drawers.push({part,frontPart,maxExtensionMm:bodyD*.75});
 }
 // Small permissible decorative consoles remain closed; never expose an
 // opening operation for an implausibly small hollow visualization.
 if(w<400||d<250||h<400||drawers.length!==2)issues.push('console drawer inspection requires at least 400 mm width, 250 mm depth, 400 mm height and viable drawer envelopes');
 return {boxes,drawers:issues.length?[]:drawers,issues,visualOnly:true};
}
// Shared cosmetic vanity assembly, not manufacturing instructions: the deck,
// elliptical mirror and legs remain fixed while three real drawer envelopes move.
export function vanityConceptPlan(p){
 if(!p||p.type!=='vanity'||![p.w,p.h,p.d].every(v=>Number.isFinite(v)&&v>0))return null;
 const {w,h,d}=p,deckY=h*.43,topH=Math.min(34,deckY*.085),cw=w*.30,bh=deckY*.70,legH=deckY-topH-bh,legW=Math.min(42,w*.065,d*.09),px=-w/2+cw/2,fh=bh/3,faceD=d*.105,frontZ=d*.435,faceBack=frontZ-faceD/2,shellBack=-d*.47,shellD=faceBack-shellBack,shellZ=(shellBack+faceBack)/2,pt=Math.min(18,cw*.04,shellD*.065,fh*.12),gap=Math.min(4,cw*.015,fh*.045,shellD*.025);
 const boxes=[],drawers=[],issues=[];
 const box=(part,x,y,z,w,h,d,material='panel',tone=1,extra={})=>{if(![x,y,z,w,h,d].every(Number.isFinite)||Math.min(w,h,d)<=0){issues.push('invalid conceptual vanity part');return;}boxes.push({part,x,y,z,w,h,d,material,tone,finish:p.finish,...extra});};
 box('vanity-top',0,deckY-topH/2,0,w,topH,d,'panel',1,{radiusMm:Math.min(15,topH*.30)});
 for(const x of [-1,1])for(const z of [-1,1]){const lh=x<0?legH:deckY-topH;box('vanity-leg-'+x+'-'+z,x*(w/2-legW*1.6),lh/2,z*(d/2-legW*1.2),legW,lh,legW,'panel',1,{shape:'tapered-leg',taper:.68});}
 for(const sign of [-1,1])box('vanity-shell-side-'+(sign<0?'left':'right'),px+sign*(cw-pt)/2,legH+bh/2,shellZ,pt,bh,shellD,'panel',.82);
 box('vanity-shell-back',px,legH+bh/2,shellBack+pt/2,cw-2*pt,bh,pt,'panel',.82);
 box('vanity-shell-bottom',px,legH+pt/2,shellZ,cw-2*pt,pt,shellD,'panel',.82);
 for(let j=0;j<3;j++){
  const part='vanity-drawer-body-'+j,frontPart='vanity-drawer-'+j,bodyW=cw-2*pt-2*gap,z0=shellBack+pt+gap,z1=faceBack+Math.min(1,gap*.25),bodyD=z1-z0,y0=legH+fh*j+gap+(j===0?pt:0),y1=legH+fh*(j+1)-gap,bodyH=y1-y0,wallMm=Math.min(14,bodyW*.12,bodyH*.22,bodyD*.12);
  box(part,px,(y0+y1)/2,(z0+z1)/2,bodyW,bodyH,bodyD,'drawer',.88,{wallMm});
  box(frontPart,px,legH+bh*(j+.5)/3,frontZ,cw*.95,bh*.315,faceD,'front');
  if(bodyW>=100&&bodyD>=140&&bodyH>=40&&wallMm>0)drawers.push({part,frontPart,maxExtensionMm:bodyD*.75});
 }
 const mh=h-deckY,mirrorW=w*.72,mirrorH=mh*.92,mirrorY=deckY+mh*.50,zBack=-d/2+d*.075,frameD=d*.09;
 box('vanity-mirror-frame',0,mirrorY,zBack,mirrorW,mirrorH,frameD,'panel',1,{shape:'ellipse',axis:'z'});
 box('vanity-mirror',0,mirrorY,zBack+frameD*.42,mirrorW*.94,mirrorH*.95,frameD*.20,'mirror',1,{shape:'ellipse',axis:'z'});
 if(w<600||d<250||h<900||drawers.length!==3)issues.push('vanity drawer inspection requires at least 600 mm width, 250 mm depth, 900 mm height and viable drawer envelopes');
 return {boxes,drawers:issues.length?[]:drawers,issues,visualOnly:true};
}
// Optional manual interior LED intent. The five-field cabinet interior
// remains unchanged; this is a visual surface placement, NOT a fixture SKU,
// cable/driver route, electrical specification or approved installation.
export const LIGHTING_TYPES=Object.freeze(['wardrobe','shelving','display']);
function lightingIssue(p,ip){
 if(!Object.hasOwn(p,'lighting'))return null;
 if(!LIGHTING_TYPES.includes(p.type)||!['none','vertical-led'].includes(p.lighting))return 'unsupported cabinet lighting';
 if(p.lighting==='vertical-led'&&(!ip||ip.issues.length||p.w<400||p.d<300||p.h<600||ip.config.drawers!==0))return 'vertical LED requires cabinet width at least 400 mm, depth 300 mm, height 600 mm and zero drawers';
 return null;
}
export function lightingPlan(p){
 if(!p||p.lighting!=='vertical-led')return null;
 const ip=interiorPlan(p);if(lightingIssue(p,ip))return null;
 const t=ip.config.panelMm,frontReserve=ip.sliding?.trackReserveMm??(ip.config.front==='open'?0:t);
 const z=p.d/2-frontReserve-14,widthMm=8,lo=t+12,hi=p.h-t-12;
 // The line lies on each actual inside gable. Interrupt it before/after
 // every shelf; no light strip passes through solid panel envelopes.
 const blocked=ip.boxes.filter(b=>/^shelf-\d+$/.test(b.part)).map(b=>[Math.max(lo,b.y-b.h/2-6),Math.min(hi,b.y+b.h/2+6)]);
 for(const r of ip.rails)if(Math.abs(r.z-z)<(r.diameter+widthMm)/2)blocked.push([Math.max(lo,r.y-r.diameter/2-6),Math.min(hi,r.y+r.diameter/2+6)]);
 blocked.sort((a,b)=>a[0]-b[0]);let cursor=lo;const ranges=[];
 for(const [a,b] of blocked){if(b<=cursor||a>=hi)continue;if(a-cursor>=20)ranges.push([cursor,a]);cursor=Math.max(cursor,b);}
 if(hi-cursor>=20)ranges.push([cursor,hi]);
 const segments=[];for(const side of ['left','right'])ranges.forEach(([y0,y1],i)=>segments.push({part:'led-'+side+'-'+(i+1),side,x:(side==='left'?-1:1)*(p.w/2-t),z,y0,y1,widthMm}));
 return {lighting:'vertical-led',kelvin:3000,visualOnly:true,segments};
}
// Optional manually selected rounded-rectangle concept. The full rectangular
// footprint remains reserved for collision and measured opening validation;
// rounding changes only the top silhouette and illustrative support positions.
export const TABLE_PROFILE_TYPES=Object.freeze(['dining-table','coffee-table']);
export function tableProfileFor(p){return TABLE_PROFILE_TYPES.includes(p?.type)?(p.tableProfile??'rectangular'):null;}
export function tableProfilePlan(p){
 const profile=tableProfileFor(p);if(!['rectangular','rounded'].includes(profile)||![p.w,p.d,p.h].every(v=>Number.isFinite(v)&&v>0))return null;
 const {w,d,h}=p,coffee=p.type==='coffee-table',topThicknessMm=Math.min(coffee?36:42,h*.12),legWidthMm=Math.min(coffee?76:64,w*.09,d*.09),legHeightMm=h-topThicknessMm,radiusMm=profile==='rounded'?Math.min(350,Math.min(w,d)*.22):0,legInsetMm=Math.max(legWidthMm*1.35,radiusMm*.34+legWidthMm*.75),legs=[],aprons=[];
 for(const x of [-1,1])for(const z of [-1,1])legs.push({part:p.type+'-leg-'+x+'-'+z,x:x*(w/2-legInsetMm),y:legHeightMm/2,z:z*(d/2-legInsetMm),w:legWidthMm,h:legHeightMm,d:legWidthMm});
 if(!coffee){const apronH=Math.min(76,legHeightMm*.55);for(const z of [-1,1])aprons.push({part:p.type+'-apron-'+z,x:0,y:legHeightMm-apronH/2,z:z*(d/2-legInsetMm),w:w-2*legInsetMm,h:apronH,d:legWidthMm*.55});}
 return {profile,w,d,h,radiusMm,topThicknessMm,topY:h,legWidthMm,legInsetMm,legHeightMm,legs,aprons,visualOnly:true};
}
// Optional manual chaise side, as seen facing the sofa's local +Z front.
// The legacy left configuration stays byte-compatible; right is a conceptual
// mirror of the same assembly. Full rectangular layout reserve is unchanged.
export function sectionalHandFor(p){return p?.type==='sectional'?(p.sectionalHand??'left'):null;}
export function sectionalPlan(p){
 const hand=sectionalHandFor(p);if(!['left','right'].includes(hand)||![p.w,p.d,p.h].every(v=>Number.isFinite(v)&&v>0))return null;
 const {w,d,h}=p,mirrorX=hand==='right'?-1:1,sh=h*.49,leg=Math.min(105,sh*.25),seatH=sh*.29,frameH=sh-leg-seatH,frameTop=leg+frameH,mainD=d*.55,chaiseW=w*.38,armW=Math.min(w*.085,170),backD=mainD*.24,mainZ=-d/2+mainD/2,chaiseX=mirrorX*(-w/2+chaiseW/2),mainX=mirrorX*chaiseW/2;
 const baseChaise={x:chaiseX,y:leg+frameH/2,z:0,w:chaiseW-3,h:frameH,d},baseSofa={x:mainX,y:leg+frameH/2,z:mainZ,w:w-chaiseW-3,h:frameH,d:mainD};
 return {hand,mirrorX,w,d,h,sh,leg,seatH,frameH,frameTop,mainD,chaiseW,armW,backD,mainZ,chaiseX,mainX,baseChaise,baseSofa,visualOnly:true};
}
// Exact visible module base rectangles; collision still uses full bounds(p).
export function sectionalPlanFootprints(p){
 const plan=sectionalPlan(p);if(!plan||![0,90,180,270].includes(p.rotation)||![p.x,p.z].every(Number.isFinite))return [];
 const b=bounds(p),cx=b.x+b.w/2,cz=b.z+b.d/2,i=p.rotation/90,ca=[1,0,-1,0][i],sa=[0,1,0,-1][i],sw=i%2!==0;
 return [[plan.baseChaise,'sectional-base-chaise'],[plan.baseSofa,'sectional-base-sofa']].map(([m,part])=>{const w=sw?m.d:m.w,d=sw?m.w:m.d;return {x:cx+m.x*ca+m.z*sa-w/2,z:cz-m.x*sa+m.z*ca-d/2,w,d,part};});
}
// Manual concept-only upholstery appearance. These are visual palettes,
// not supplier textile SKUs, material specifications or approved prices.
export const UPHOLSTERY_PROFILE_TYPES=Object.freeze(['sofa','sectional','lounge-chair']);
export const UPHOLSTERY_PROFILES=Object.freeze({
 standard:Object.freeze({label:'Standard',texture:null,color:null}),
 'linen-ivory':Object.freeze({label:'Ivory linen',texture:'linen',color:'#ded7c5'}),
 'boucle-taupe':Object.freeze({label:'Taupe bouclé',texture:'boucle',color:'#b29e87'}),
 'linen-charcoal':Object.freeze({label:'Charcoal linen',texture:'linen',color:'#4e504c'})
});
export function upholsteryProfileFor(p){return UPHOLSTERY_PROFILE_TYPES.includes(p?.type)?(p.upholsteryProfile??'standard'):null;}
export function upholsteryProfilePlan(p){
 const profile=upholsteryProfileFor(p);if(!Object.hasOwn(UPHOLSTERY_PROFILES,profile))return null;
 const {texture,color}=UPHOLSTERY_PROFILES[profile];return {profile,texture,color,visualOnly:true};
}
// Manual visual glazing options; these are illustrative rendering values,
// never verified optical performance, glass composition or supplier SKUs.
export const GLAZING_PROFILES=Object.freeze({
 standard:Object.freeze({label:'Standard glass',color:null,treatment:null,roughness:null,opacity:null}),
 'bronze-smoked':Object.freeze({label:'Bronze smoked',color:'#8e7562',treatment:'smoked',roughness:.18,opacity:.42}),
 'soft-frosted':Object.freeze({label:'Soft frosted',color:'#e2e6de',treatment:'frosted',roughness:.50,opacity:.68})
});
const glazingEligible=p=>INTERIOR_TYPES.includes(p?.type)&&interiorFor(p)?.front==='glass';
export function glazingProfileFor(p){return glazingEligible(p)?(p.glazingProfile??'standard'):null;}
export function glazingProfilePlan(p){
 const profile=glazingProfileFor(p);if(!Object.hasOwn(GLAZING_PROFILES,profile))return null;
 const {color,treatment,roughness,opacity}=GLAZING_PROFILES[profile];return {profile,color,treatment,roughness,opacity,visualOnly:true};
}
export function hasUnquotedOptions(quote){return !!(quote?.unquotedFronts?.length||quote?.unquotedLighting?.length||quote?.unquotedTableProfiles?.length||quote?.unquotedSectionalHands?.length||quote?.unquotedUpholsteryProfiles?.length||quote?.unquotedGlazingProfiles?.length||quote?.unquotedShelfPositions?.length||quote?.unquotedDoorHinges?.length||quote?.unquotedHandleSystems?.length||quote?.unquotedRailPositions?.length||quote?.unquotedShelfThicknesses?.length||quote?.unquotedDrawerOpeningHeights?.length);}
function worktopPriceDelta(p){if(!p.worktop)return 0;const t=worktopFor(p);return t?(p.w*p.d/1e6)*(WORKTOP_MATERIALS[t.material]+(t.thicknessMm-30)*.8):0;}
function interiorPriceDelta(p){if(!p.interior||!INTERIOR_TYPES.includes(p.type))return 0;const a=interiorFor(p),b=interiorDefaults(p.worktop?bodyPiece(p):p),area=p.w*p.h/1e6;const frontRate={open:-25,hinged:0,glass:45,sliding:0,'sliding-mirror':0},hangRate={none:0,short:20,long:30};return (a.shelves-b.shelves)*14+(a.drawers-b.drawers)*35+(frontRate[a.front]-frontRate[b.front])*area+(hangRate[a.hanging]-hangRate[b.hanging]);}

export function validate(p){const errors=[];if(!keysAllowed(p,['id','name','kind','room','pieces'])||!validId(p.id)||typeof p.name!=='string'||!p.name.trim()||p.name.length>100||!KINDS.has(p.kind)||!Array.isArray(p.pieces))return ['Invalid project or unsupported kind'];const r=p.room;if(!keysAllowed(r,['w','d','h','features','columns','utilities','notch'])||!dimension(r.w,1000,20000)||!dimension(r.d,1000,20000)||!dimension(r.h,1800,6000))return ['Room dimensions must be whole millimetres within 1000–20000 mm width/depth and 1800–6000 mm height'];if(p.pieces.length>250)return ['A room may contain at most 250 components'];const seen=new Set(), validPieces=[];
for(const item of p.pieces){if(!keysAllowed(item,[...fields,'id'])){errors.push('Invalid component');continue;}const id=validId(item.id)?item.id:null,c=byType.get(item.type),label=id||'Component';if(!id||seen.has(id))errors.push(label+': missing or duplicate component ID');if(id)seen.add(id);if(!c){errors.push(label+': unknown component type');continue;}if(!dimension(item.w,200,3500)||!dimension(item.d,180,2500)||!dimension(item.h,150,3000)){errors.push(label+': invalid component dimensions');continue;}if(['washer-space','dryer-space'].includes(item.type)&&(!dimension(item.w,450,900)||!dimension(item.d,500,900)||!dimension(item.h,700,1100))){errors.push(label+': laundry appliance allowance must be 450–900 mm wide, 500–900 mm deep and 700–1100 mm high');continue;}if(item.type==='hob-base'&&(!dimension(item.w,600,1200)||!dimension(item.d,550,750)||!dimension(item.h,780,950))){errors.push(label+': cooking cabinet must be 600–1200 mm wide, 550–750 mm deep and 780–950 mm high');continue;}if(item.type==='dishwasher'&&(!dimension(item.w,450,700)||!dimension(item.d,550,700)||!dimension(item.h,800,950))){errors.push(label+': dishwasher space must be 450–700 mm wide, 550–700 mm deep and 800–950 mm high');continue;}if(!Number.isInteger(item.x)||!Number.isInteger(item.z)||!Number.isInteger(heightOf(item))||![0,90,180,270].includes(item.rotation)){errors.push(label+': invalid position or rotation');continue;}if(!Object.hasOwn(FINISHES,normalizedFinish(item.finish))){errors.push(label+': unsupported finish');continue;}if(Object.hasOwn(item,'worktop')&&(!WORKTOP_TYPES.includes(item.type)||!keysAllowed(item.worktop,worktopKeys)||!Object.hasOwn(WORKTOP_MATERIALS,worktopFor(item)?.material)||![20,30,40].includes(worktopFor(item)?.thicknessMm))){errors.push(label+': invalid or unsupported worktop');continue;}if(Object.hasOwn(item,'drawerOpeningHeightsMm')&&!INTERIOR_TYPES.includes(item.type)){errors.push(label+': drawer opening heights require supported internal cabinet drawers');continue;}if(Object.hasOwn(item,'shelfThicknessMm')&&!INTERIOR_TYPES.includes(item.type)){errors.push(label+': shelf thickness requires an actual supported cabinet shelf');continue;}if(Object.hasOwn(item,'railHeightMm')&&item.type!=='wardrobe'){errors.push(label+': custom rail center only supported by wardrobe');continue;}if(Object.hasOwn(item,'handleSystem')&&(!['standard','push-to-open'].includes(item.handleSystem)||!handleSystemFor(item))){errors.push(label+': handle system requires an actual hinged board door or drawer front; reset before switching to incompatible fronts');continue;}if(Object.hasOwn(item,'doorHinge')&&(!['left','right'].includes(item.doorHinge)||!doorHingeFor(item))){errors.push(label+': custom hinge side requires exactly one hinged or glass door; reset before changing to an incompatible front or width');continue;}if(Object.hasOwn(item,'shelfHeightsMm')&&item.type!=='wardrobe'){errors.push(label+': custom shelf elevations only supported by wardrobe');continue;}if(Object.hasOwn(item,'interior')&&!INTERIOR_TYPES.includes(item.type)){errors.push(label+': interior unsupported for this type');continue;}if(Object.hasOwn(item,'tableProfile')&&(!TABLE_PROFILE_TYPES.includes(item.type)||!['rectangular','rounded'].includes(item.tableProfile))){errors.push(label+': invalid or unsupported table profile');continue;}if(Object.hasOwn(item,'sectionalHand')&&(item.type!=='sectional'||!['left','right'].includes(item.sectionalHand))){errors.push(label+': invalid or unsupported sectional hand');continue;}if(Object.hasOwn(item,'upholsteryProfile')&&(!UPHOLSTERY_PROFILE_TYPES.includes(item.type)||typeof item.upholsteryProfile!=='string'||!Object.hasOwn(UPHOLSTERY_PROFILES,item.upholsteryProfile))){errors.push(label+': invalid or unsupported upholstery profile');continue;}if(Object.hasOwn(item,'glazingProfile')&&(!glazingEligible(item)||typeof item.glazingProfile!=='string'||!Object.hasOwn(GLAZING_PROFILES,item.glazingProfile))){errors.push(label+': invalid or unsupported glazing profile; reset to standard before changing away from glass');continue;}const ip=interiorPlan(item);if(ip?.issues.length){errors.push(...ip.issues.map(e=>label+': '+e));continue;}const ledIssue=lightingIssue(item,ip);if(ledIssue){errors.push(label+': '+ledIssue);continue;}const b=bounds(item),y=heightOf(item);if(b.x<0||b.z<0||b.x+b.w>r.w||b.z+b.d>r.d||y<0||y+item.h>r.h)errors.push(label+': exceeds room boundaries');if(item.type==='wall'&&y===0)errors.push(label+': wall cabinet must have an elevated position');if(item.type!=='wall'&&y!==0)errors.push(label+': floor-standing component must rest at floor level');validPieces.push({id:label,b,y,h:item.h});}
for(let i=0;i<validPieces.length;i++)for(let j=0;j<i;j++){const a=validPieces[i],b=validPieces[j];if(overlap(a.b,b.b)&&a.y<b.y+b.h&&b.y<a.y+a.h)errors.push(a.id+' overlaps '+b.id);}return [...errors,...validateRoomFeatures(r,p.pieces),...validateRoomColumns(r,p.pieces),...validateRoomUtilities(r,p.pieces),...validateRoomFootprint(r,p.pieces)];}
function checked(p){const errors=validate(p);if(errors.length)throw new Error(errors.join('; '));return p}
const uid=()=>globalThis.crypto?.randomUUID?.()||'project-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);const freshId=pieces=>{let i=1;while(pieces.some(p=>p.id==='piece-'+i))i++;return 'piece-'+i;};
function component(type,id,x,z,opts={}){const c=byType.get(type);if(!c)throw new Error('Unknown component type: '+type);return {id,type,x,z,w:c.w,d:c.d,h:c.h,rotation:0,finish:'walnut',...(type==='wall'?{y:1450}:{}),...opts};}
export function newProject(kind='kitchen'){if(!KINDS.has(kind))throw new Error('Unsupported project kind: '+kind);const p={id:uid(),name:kind.charAt(0).toUpperCase()+kind.slice(1)+' project',kind,room:{w:5000,d:4000,h:2700},pieces:[]};const add=(type,x,z,opts)=>p.pieces.push(component(type,freshId(p.pieces),x,z,opts));if(kind==='kitchen'||kind==='full'){add('base',0,0);add('drawer',600,0);add('sink',1400,0);add('base',2300,0);add('tall',2900,0);add('wall',0,0);add('wall',600,0);add('wall',1400,0);add('island',1450,1800,{finish:'oak'});}else if(kind==='wardrobe'){p.room={w:4000,d:3300,h:2800};add('wardrobe',0,0);add('wardrobe',1200,0,{finish:'oak'});add('shelving',2400,0);}else if(kind==='dressing'){p.room={w:4000,d:3300,h:2800};add('wardrobe',0,0);add('wardrobe',1200,0,{finish:'oak'});add('shelving',0,600,{rotation:90,finish:'oak'});add('desk',1500,2500,{rotation:180,finish:'walnut'});add('chair',2050,1800,{finish:'sand'});}else if(kind==='bedroom'){add('bed',1550,1000);add('bedside',900,1000);add('bedside',3550,1000);}else if(kind==='office'){add('desk',0,0);add('shelving',1600,0);}else if(kind==='living'){add('tv',1600,0,{finish:'oak'});add('sideboard',0,1000,{finish:'walnut'});add('sofa',1400,3000,{rotation:180,finish:'sand'});add('coffee-table',1900,1850,{finish:'oak'});add('lounge-chair',350,1800,{rotation:90,finish:'sage'});}else if(kind==='entryway'){add('console',0,0,{finish:'oak'});add('display',1200,0,{finish:'walnut'});add('bench',0,1100,{rotation:90,finish:'sand'});}else if(kind==='laundry'){p.room={w:3500,d:2700,h:2700};add('washer-space',0,0);add('dryer-space',600,0);add('sink',1200,0);add('base',2100,0);add('tall',2700,0);add('wall',1200,0);add('wall',1800,0);}else if(kind==='dining'){add('sideboard',0,0,{finish:'walnut'});add('dining-table',1500,1500,{finish:'oak'});add('chair',1750,800,{finish:'sand'});add('chair',2750,800,{finish:'sand'});add('chair',1750,2650,{rotation:180,finish:'sand'});add('chair',2750,2650,{rotation:180,finish:'sand'});add('chair',850,1750,{rotation:90,finish:'sand'});add('chair',3650,1750,{rotation:270,finish:'sand'});}return checked(p);}
const select=(o,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(o,k)).map(k=>[k,o[k]]));function verifyPatch(patch,keys){if(!keysAllowed(patch,keys))throw new Error('Unsupported edit field');}
export function applyEdit(project,edit){checked(project);if(!plain(edit))throw new Error('Invalid edit');const q=copy(project);switch(edit.op){case 'add':{verifyPatch(edit,['op','piece']);const p=edit.piece;verifyPatch(p,[...fields,'id']);const piece=component(p.type,p.id??freshId([...q.pieces,...(q.room.columns??[]),...(q.room.utilities??[]),...(q.room.features??[]).filter(f=>f.wall.startsWith('notch-'))]),p.x??0,p.z??0,{...(WORKTOP_TYPES.includes(p.type)?{worktop:defaultWorktop()}:{}),...select(p,fields)});if(TABLE_PROFILE_TYPES.includes(piece.type)&&piece.tableProfile==='rectangular')delete piece.tableProfile;if(piece.type==='sectional'&&piece.sectionalHand==='left')delete piece.sectionalHand;if(UPHOLSTERY_PROFILE_TYPES.includes(piece.type)&&piece.upholsteryProfile==='standard')delete piece.upholsteryProfile;if(glazingEligible(piece)&&piece.glazingProfile==='standard')delete piece.glazingProfile;if(piece.type==='wardrobe'&&Array.isArray(piece.shelfHeightsMm)&&!piece.shelfHeightsMm.length)delete piece.shelfHeightsMm;if(piece.doorHinge==='left'&&doorHingeFor(piece))delete piece.doorHinge;if(piece.handleSystem==='standard'&&handleSystemFor(piece))delete piece.handleSystem;normalizeRailDefault(piece);normalizeDrawerOpenings(piece);if(INTERIOR_TYPES.includes(piece.type)&&piece.shelfThicknessMm===18)delete piece.shelfThicknessMm;q.pieces.push(piece);break;}case 'update':{verifyPatch(edit,['op','id','patch']);verifyPatch(edit.patch,fields.filter(k=>k!=='type'));const p=q.pieces.find(p=>p.id===edit.id);if(!p)throw new Error('Unknown component ID');const wasGlass=glazingEligible(p);const wasHinge=doorHingeFor(p);const wasHandle=handleSystemFor(p);if(Object.hasOwn(edit.patch,'worktop')){verifyPatch(edit.patch.worktop,worktopKeys);if(!WORKTOP_TYPES.includes(p.type))throw new Error('Worktop unsupported for this type');edit={...edit,patch:{...edit.patch,worktop:{...(worktopFor(p)||defaultWorktop()),...edit.patch.worktop}}};}else if((Object.hasOwn(edit.patch,'interior')||Object.hasOwn(edit.patch,'h'))&&worktopFor(p)&&!p.worktop){edit={...edit,patch:{...edit.patch,worktop:worktopFor(p)}};}if(Object.hasOwn(edit.patch,'interior')){verifyPatch(edit.patch.interior,interiorKeys);if(!INTERIOR_TYPES.includes(p.type))throw new Error('Interior unsupported for this type');edit={...edit,patch:{...edit.patch,interior:{...interiorFor(p),...edit.patch.interior}}};}Object.assign(p,select(edit.patch,fields));if(Object.hasOwn(edit.patch,'railHeightMm'))normalizeRailDefault(p);if(Object.hasOwn(edit.patch,'drawerOpeningHeightsMm'))normalizeDrawerOpenings(p);if(Object.hasOwn(edit.patch,'shelfThicknessMm')&&INTERIOR_TYPES.includes(p.type)&&p.shelfThicknessMm===18)delete p.shelfThicknessMm;if(Object.hasOwn(edit.patch,'handleSystem')&&p.handleSystem==='standard'&&(wasHandle||handleSystemFor(p)))delete p.handleSystem;if(Object.hasOwn(edit.patch,'doorHinge')&&p.doorHinge==='left'&&(wasHinge||doorHingeFor(p)))delete p.doorHinge;if(p.type==='wardrobe'&&Object.hasOwn(edit.patch,'shelfHeightsMm')&&Array.isArray(p.shelfHeightsMm)&&!p.shelfHeightsMm.length)delete p.shelfHeightsMm;if(Object.hasOwn(edit.patch,'tableProfile')&&TABLE_PROFILE_TYPES.includes(p.type)&&p.tableProfile==='rectangular')delete p.tableProfile;if(Object.hasOwn(edit.patch,'sectionalHand')&&p.type==='sectional'&&p.sectionalHand==='left')delete p.sectionalHand;if(Object.hasOwn(edit.patch,'upholsteryProfile')&&UPHOLSTERY_PROFILE_TYPES.includes(p.type)&&p.upholsteryProfile==='standard')delete p.upholsteryProfile;if(Object.hasOwn(edit.patch,'glazingProfile')&&p.glazingProfile==='standard'&&(wasGlass||glazingEligible(p)))delete p.glazingProfile;break;}case 'remove':{verifyPatch(edit,['op','id']);const i=q.pieces.findIndex(p=>p.id===edit.id);if(i<0)throw new Error('Unknown component ID');q.pieces.splice(i,1);break;}case 'room':verifyPatch(edit,['op','patch']);verifyPatch(edit.patch,['w','d','h','features','columns','utilities','notch']);Object.assign(q.room,select(edit.patch,['w','d','h','features','columns','utilities','notch']));if(!Object.hasOwn(edit.patch,'features')&&(project.room.features??[]).some(f=>f.wall.startsWith('notch-')&&JSON.stringify(openingWallRun(project.room,f.wall))!==JSON.stringify(openingWallRun(q.room,f.wall))))throw Error('Changing the measured return wall requires explicit removal or re-measurement of existing return openings');if(Array.isArray(q.room.columns)&&q.room.columns.length===0&&Object.hasOwn(edit.patch,'columns'))delete q.room.columns;if(Array.isArray(q.room.utilities)&&q.room.utilities.length===0&&Object.hasOwn(edit.patch,'utilities'))delete q.room.utilities;if(Object.hasOwn(edit.patch,'notch')&&q.room.notch===null)delete q.room.notch;break;default:throw new Error('Unsupported edit operation');}return checked(q);}
export function estimate(project){checked(project);const items=project.pieces.map(p=>{const c=byType.get(p.type),scale=p.type==='dishwasher'?(p.w/c.w)*(p.d/c.d):(p.w/c.w)*(0.7+0.3*p.h/c.h)*(0.75+0.25*p.d/c.d);return {id:p.id,type:p.type,label:c.label,...(c.priceStatus?{priceStatus:c.priceStatus}:{}),...(SLIDING_FRONTS.includes(p.interior?.front)?{frontPriceStatus:'unquoted-sliding-front',front:p.interior.front}:{}),...(p.lighting==='vertical-led'?{lightingPriceStatus:'unquoted-integrated-lighting',lighting:'vertical-led'}:{}),...(tableProfileFor(p)==='rounded'?{tableProfilePriceStatus:'unquoted-rounded-table-profile',tableProfile:'rounded'}:{}),...(sectionalHandFor(p)==='right'?{sectionalHandPriceStatus:'unquoted-sectional-hand',sectionalHand:'right'}:{}),...(upholsteryProfileFor(p)&&upholsteryProfileFor(p)!=='standard'?{upholsteryProfilePriceStatus:'unquoted-upholstery-profile',upholsteryProfile:upholsteryProfileFor(p)}:{}),...(glazingProfileFor(p)&&glazingProfileFor(p)!=='standard'?{glazingProfilePriceStatus:'unquoted-glazing-profile',glazingProfile:glazingProfileFor(p)}:{}),...(p.shelfHeightsMm?.length?{shelfPositionPriceStatus:'unquoted-shelf-position-machining',shelfHeightsMm:copy(p.shelfHeightsMm)}:{}),...(p.doorHinge==='right'?{doorHingePriceStatus:'unquoted-door-hardware-configuration',doorHinge:'right'}:{}),...(p.handleSystem==='push-to-open'?{handleSystemPriceStatus:'unquoted-push-to-open-hardware',handleSystem:'push-to-open'}:{}),...(Object.hasOwn(p,'railHeightMm')?{railPositionPriceStatus:'unquoted-rail-position-hardware',railHeightMm:p.railHeightMm}:{}),...(p.shelfThicknessMm&&p.shelfThicknessMm!==18?{shelfThicknessPriceStatus:'unquoted-shelf-thickness',shelfThicknessMm:p.shelfThicknessMm}:{}),...(p.drawerOpeningHeightsMm?.length?{drawerOpeningPriceStatus:'unquoted-custom-drawer-openings',drawerOpeningHeightsMm:copy(p.drawerOpeningHeightsMm)}:{}),amount:Math.round(Math.max(c.rate*scale*.25,c.rate*scale+interiorPriceDelta(p)+worktopPriceDelta(p))*(p.type==='dishwasher'?1:FINISHES[normalizedFinish(p.finish)])*100)/100};});const unquotedFronts=items.filter(i=>i.frontPriceStatus).map(i=>({id:i.id,type:i.type,front:i.front,reason:'SLIDING_FRONT_HARDWARE_AND_FINISH_UNQUOTED'}));const unquotedLighting=items.filter(i=>i.lightingPriceStatus).map(i=>({id:i.id,type:i.type,lighting:i.lighting,reason:'LED_AND_INSTALLATION_UNQUOTED'}));const unquotedTableProfiles=items.filter(i=>i.tableProfilePriceStatus).map(i=>({id:i.id,type:i.type,tableProfile:i.tableProfile,reason:'ROUNDED_TABLE_MACHINING_UNQUOTED'}));const unquotedSectionalHands=items.filter(i=>i.sectionalHandPriceStatus).map(i=>({id:i.id,type:i.type,sectionalHand:i.sectionalHand,reason:'SECTIONAL_HAND_CONFIGURATION_UNQUOTED'}));const unquotedUpholsteryProfiles=items.filter(i=>i.upholsteryProfilePriceStatus).map(i=>({id:i.id,type:i.type,upholsteryProfile:i.upholsteryProfile,reason:'UPHOLSTERY_PROFILE_CONFIGURATION_UNQUOTED'}));const unquotedGlazingProfiles=items.filter(i=>i.glazingProfilePriceStatus).map(i=>({id:i.id,type:i.type,glazingProfile:i.glazingProfile,reason:'GLAZING_PROFILE_CONFIGURATION_UNQUOTED'}));const unquotedShelfPositions=items.filter(i=>i.shelfPositionPriceStatus).map(i=>({id:i.id,type:i.type,shelfHeightsMm:copy(i.shelfHeightsMm),reason:'CUSTOM_SHELF_POSITION_MACHINING_UNQUOTED'}));const unquotedDoorHinges=items.filter(i=>i.doorHingePriceStatus).map(i=>({id:i.id,type:i.type,doorHinge:i.doorHinge,reason:'CUSTOM_DOOR_HARDWARE_CONFIGURATION_UNQUOTED'}));const unquotedHandleSystems=items.filter(i=>i.handleSystemPriceStatus).map(i=>({id:i.id,type:i.type,handleSystem:i.handleSystem,reason:'PUSH_TO_OPEN_HARDWARE_CONFIGURATION_UNQUOTED'}));const unquotedRailPositions=items.filter(i=>i.railPositionPriceStatus).map(i=>({id:i.id,type:i.type,railHeightMm:i.railHeightMm,reason:'CUSTOM_RAIL_POSITION_SUPPORT_UNQUOTED'}));const unquotedShelfThicknesses=items.filter(i=>i.shelfThicknessPriceStatus).map(i=>({id:i.id,type:i.type,shelfThicknessMm:i.shelfThicknessMm,reason:'CUSTOM_SHELF_THICKNESS_CONFIGURATION_UNQUOTED'}));const unquotedDrawerOpeningHeights=items.filter(i=>i.drawerOpeningPriceStatus).map(i=>({id:i.id,type:i.type,drawerOpeningHeightsMm:copy(i.drawerOpeningHeightsMm),reason:'CUSTOM_DRAWER_OPENING_CONFIGURATION_UNQUOTED'}));return {total:Math.round(items.reduce((sum,i)=>sum+i.amount,0)*100)/100,items,...(unquotedFronts.length?{unquotedFronts}:{}),...(unquotedLighting.length?{unquotedLighting}:{}),...(unquotedTableProfiles.length?{unquotedTableProfiles}:{}),...(unquotedSectionalHands.length?{unquotedSectionalHands}:{}),...(unquotedUpholsteryProfiles.length?{unquotedUpholsteryProfiles}:{}),...(unquotedGlazingProfiles.length?{unquotedGlazingProfiles}:{}),...(unquotedShelfPositions.length?{unquotedShelfPositions}:{}),...(unquotedDoorHinges.length?{unquotedDoorHinges}:{}),...(unquotedHandleSystems.length?{unquotedHandleSystems}:{}),...(unquotedRailPositions.length?{unquotedRailPositions}:{}),...(unquotedShelfThicknesses.length?{unquotedShelfThicknesses}:{}),...(unquotedDrawerOpeningHeights.length?{unquotedDrawerOpeningHeights}:{}),excludedItems:items.filter(i=>i.priceStatus).map(i=>({id:i.id,type:i.type,reason:i.type==='washer-space'?'WASHER_SUPPLY_EXCLUDED':i.type==='dryer-space'?'DRYER_SUPPLY_EXCLUDED':i.type==='hob-base'?'COOKTOP_SUPPLY_EXCLUDED':i.type==='dishwasher'?'DISHWASHER_SUPPLY_EXCLUDED':i.priceStatus==='excluded'?'APPLIANCE_SUPPLY_EXCLUDED':'OVEN_SUPPLY_EXCLUDED'})),provisional:true,currency:'JOD',note:'Demonstration estimate, not official ELKA pricing. Excludes site work, appliance supply (refrigerator line is an unpriced space allowance, oven tower and cooking cabinets are cabinet-only; dishwasher line is worktop-only), and unverified hardware; no factory approval. Concept option increments: shelf 14 JOD, drawer 35 JOD, open/hinged/glass -25/0/+45 JOD per square metre of full front, short/long hanging +20/+30 JOD, limited to minimum 25% of baseline. Worktop demo delta per m² vs 30 mm quartz: laminate -35 JOD, granite +25 JOD, thickness ±0.8 JOD/mm.'+(unquotedFronts.length?' Sliding wardrobe lines retain an equivalent hinged carcass/board demonstration baseline; sliding track/mechanism and mirror/front finish surcharge are unquoted and excluded from the total.':'')+(unquotedLighting.length?' Integrated LED, drivers, wiring and installation are unquoted and excluded from this baseline reference. Electrical design and supplier pricing require separate verification.':'')+(unquotedTableProfiles.length?' Rounded tables retain the rectangular demonstration baseline. Custom machining, edging, finishing and assembly are unquoted; separate supplier/factory verification is required.':'')+(unquotedSectionalHands.length?' Right-chaise sectional configuration retains the demonstration baseline; supplier handed configuration and assembly are unquoted and require verification.':'')+(unquotedUpholsteryProfiles.length?' Selected upholstery palettes retain the demonstration baseline; supplier textile, swatch, upholstery configuration and installation are unquoted and require verification.':'')+(unquotedGlazingProfiles.length?' Selected glazing appearances retain the demonstration baseline; supplier glass selection, finish, treatment, hardware and verification are unquoted.':'')+(project.pieces.some(p=>['washer-space','dryer-space'].includes(p.type))?' Washing machine and dryer are unpriced appliance allowances only; actual appliance dimensions, services, installation and ventilation require separate supplier/site verification.':'')+(project.pieces.some(p=>p.shelfHeightsMm?.length)?' Custom shelf elevations retain the demonstration panel-count baseline; machining, attachment and support verification are not included.':'')+(unquotedDoorHinges.length?' Reversed single-leaf hinge side is a visual hardware configuration; actual hinges, boring, fitting and support verification are unquoted.':'')+(unquotedHandleSystems.length?' Push-to-open is handleless visual intent only; actual mechanism, drilling, fitting, suitability and installation are unquoted and require supplier/factory review.':'')+(unquotedDrawerOpeningHeights.length?' Custom drawer opening heights retain the same drawer count and bank demonstration reference; actual runners, machining, hardware, attachment and support are unquoted.':'')+(unquotedShelfThicknesses.length?' Custom shelf thickness retains the panel-count demonstration baseline. Actual thicker board, edging, machining, support and supplier/factory verification remain unquoted.':'')+(unquotedRailPositions.length?' Custom rail center retains the demonstration hanging allowance; actual support, boring, hardware and fitting require separate supplier/factory review and are unquoted.':''),rulesVersion:'demo-5-cooking'};}
const CABINET_TYPES=new Set(['base','drawer','sink','wall','tall','island','wardrobe','shelving','sideboard','tv','bedside','dresser','display','hob-base','dishwasher']);
export function bom(project){checked(project);const panels=[],pieces=[],issues=[];for(const p of project.pieces){const t=18,back=8,entry={id:p.id,type:p.type,finish:p.finish,dimensions:{w:p.w,d:p.d,h:p.h},position:{x:p.x,z:p.z,y:heightOf(p)},rotation:p.rotation,preliminary:true};pieces.push(entry);if(tableProfileFor(p)==='rounded'){const tp=tableProfilePlan(p);entry.tableProfile={profile:tp.profile,radiusMm:tp.radiusMm,topThicknessMm:tp.topThicknessMm,visualOnly:true};issues.push({id:p.id,code:'ROUNDED_TABLE_MACHINING_TEMPLATE_REQUIRED',severity:'review'});}if(sectionalHandFor(p)==='right'){const sp=sectionalPlan(p);entry.sectionalHand={hand:sp.hand,baseChaise:sp.baseChaise,baseSofa:sp.baseSofa,visualOnly:true};issues.push({id:p.id,code:'SECTIONAL_HAND_CONFIGURATION_TEMPLATE_REQUIRED',severity:'review'});}if(upholsteryProfileFor(p)&&upholsteryProfileFor(p)!=='standard'){entry.upholsteryProfile=upholsteryProfilePlan(p);issues.push({id:p.id,code:'UPHOLSTERY_PROFILE_CONFIGURATION_TEMPLATE_REQUIRED',severity:'review'});}if(glazingProfileFor(p)&&glazingProfileFor(p)!=='standard'){entry.glazingProfile=glazingProfilePlan(p);issues.push({id:p.id,code:'GLAZING_PROFILE_CONFIGURATION_TEMPLATE_REQUIRED',severity:'review'});}if(!CABINET_TYPES.has(p.type)){issues.push({id:p.id,code:['washer-space','dryer-space'].includes(p.type)?'LAUNDRY_APPLIANCE_SERVICES_TEMPLATE_REQUIRED':p.type==='fridge'?'APPLIANCE_ENVELOPE_SUPPLIER_TEMPLATE_REQUIRED':p.type==='oven-tower'?'OVEN_TOWER_APPLIANCE_AND_CABINET_TEMPLATE_REQUIRED':'ASSEMBLY_TEMPLATE_REQUIRED',severity:'review'});if(['fridge','oven-tower','washer-space','dryer-space'].includes(p.type))entry.applianceSupplyExcluded=true;continue}const panel=(part,w,h,thickness=t)=>panels.push({id:p.id+'-'+part,pieceId:p.id,part,w,h,thickness,qty:1,finish:p.finish,preliminary:true});const wp=worktopPlan(p);if(wp){entry.worktop={...wp.config,cutout:wp.cutout};panel('worktop',p.w,p.d,wp.config.thicknessMm);panels.at(-1).material=wp.config.material;panels.at(-1).cutout=wp.cutout;issues.push({id:p.id,code:p.type==='hob-base'?'HOB_WORKTOP_TEMPLATE_REQUIRED':wp.cutout?'SINK_WORKTOP_TEMPLATE_REQUIRED':'WORKTOP_TEMPLATE_REQUIRED',severity:'review'});}if(p.type==='hob-base'||p.type==='dishwasher'){entry.applianceSupplyExcluded=true;issues.push({id:p.id,code:p.type==='hob-base'?'HOB_CABINET_APPLIANCE_AND_VENTILATION_TEMPLATE_REQUIRED':'DISHWASHER_APPLIANCE_AND_SERVICES_TEMPLATE_REQUIRED',severity:'review'});continue;}const ip=interiorPlan(p);if(ip){entry.interior=ip.config;if(p.drawerOpeningHeightsMm?.length){entry.drawerOpeningHeightsMm=drawerOpeningHeightsFor(p);entry.drawerEnvelopes=ip.boxes.filter(b=>/^drawer-(?:front-)?\d+$/.test(b.part)).map(b=>({...b,visualOnly:true}));issues.push({id:p.id,code:'CUSTOM_DRAWER_OPENING_TEMPLATE_REQUIRED',severity:'review'});}if(p.shelfThicknessMm&&p.shelfThicknessMm!==18){entry.shelfThicknessMm=p.shelfThicknessMm;issues.push({id:p.id,code:'CUSTOM_SHELF_THICKNESS_TEMPLATE_REQUIRED',severity:'review'});}if(Object.hasOwn(p,'railHeightMm')){entry.railHeightMm=p.railHeightMm;entry.railEnvelope={...ip.rails[0],visualOnly:true};issues.push({id:p.id,code:'CUSTOM_RAIL_POSITION_SUPPORT_TEMPLATE_REQUIRED',severity:'review'});}if(p.handleSystem==='push-to-open'){entry.handleSystem={system:'push-to-open',visualOnly:true,parts:ip.boxes.filter(b=>b.material==='front'&&/^(door-\d+|drawer-front-\d+)$/.test(b.part)).map(b=>b.part)};issues.push({id:p.id,code:'PUSH_TO_OPEN_HARDWARE_CONFIGURATION_TEMPLATE_REQUIRED',severity:'review'});}if(p.doorHinge==='right'){entry.doorHinge={side:'right',part:'door-1',visualOnly:true};issues.push({id:p.id,code:'CUSTOM_DOOR_HARDWARE_CONFIGURATION_TEMPLATE_REQUIRED',severity:'review'});}if(p.shelfHeightsMm?.length){entry.shelfHeightsMm=shelfElevationsMm(p);issues.push({id:p.id,code:'CUSTOM_SHELF_POSITION_SUPPORT_TEMPLATE_REQUIRED',severity:'review'});}const light=lightingPlan(p);if(light){entry.lighting=light;issues.push({id:p.id,code:'LIGHTING_ELECTRICAL_TEMPLATE_REQUIRED',severity:'review'});}if(ip.sliding)entry.sliding=ip.sliding;for(const b of ip.boxes){if(b.material==='drawer')continue;const dims=b.part.startsWith('side-')?[b.d,b.h,b.w]:b.part==='top'||b.part==='bottom'||b.part.startsWith('shelf-')?[b.w,b.d,b.h]:[b.w,b.h,b.d];panel(b.part,...dims);panels.at(-1).material=b.material;if(p.handleSystem==='push-to-open'&&b.material==='front'&&/^(door-\d+|drawer-front-\d+)$/.test(b.part))panels.at(-1).handleSystem='push-to-open';if(p.doorHinge==='right'&&b.part==='door-1')panels.at(-1).hingeSide='right';if(p.shelfHeightsMm?.length&&/^shelf-\d+$/.test(b.part))panels.at(-1).elevationMm=b.y-b.h/2;if(ip.sliding&&b.track){panels.at(-1).track=b.track;panels.at(-1).envelopeOnly=true;}}if(ip.sliding){issues.push({id:p.id,code:'SLIDING_TRACK_AND_HARDWARE_TEMPLATE_REQUIRED',severity:'review'});if(ip.config.front==='sliding-mirror')issues.push({id:p.id,code:'MIRROR_FRONT_TEMPLATE_REQUIRED',severity:'review'});}if(ip.rails.length)issues.push({id:p.id,code:'HANGING_HARDWARE_TEMPLATE_REQUIRED',severity:'review'});if(ip.config.drawers)issues.push({id:p.id,code:'DRAWER_TEMPLATE_REQUIRED',severity:'review'});if(ip.config.front==='glass')issues.push({id:p.id,code:'GLASS_TEMPLATE_REQUIRED',severity:'review'});issues.push({id:p.id,code:'FACTORY_CONSTRUCTION_TEMPLATE_REQUIRED',severity:'review'});continue;}const bh=bodyPiece(p).h;panel('side-left',p.d,bh);panel('side-right',p.d,bh);panel('top',p.w-2*t,p.d);panel('bottom',p.w-2*t,p.d);panel('back',p.w-2*t,bh-2*t,back);issues.push({id:p.id,code:'FACTORY_CONSTRUCTION_TEMPLATE_REQUIRED',severity:'review'});}return {schema:'elka2-preliminary-bom/1',status:'PRELIMINARY_NOT_FOR_PRODUCTION',nativeImportVerified:false,units:'mm',projectId:project.id,pieces,panels,issues,note:'Concept carcass and supported interior panel envelopes only; drawer boxes, rails, glass hardware and worktop/sink/cooktop cutouts and appliance service/ventilation clearances require separate engineering; worktop records are overall envelopes, not fabricated segments; 18 mm glass front is visualization envelope not glass specification. Not a production cut list. Engineering, actual materials, installation tolerances, hardware, appliance templates and Cabinet Vision mappings require factory approval.'+(pieces.some(p=>p.sliding)?' Sliding leaf records are visualization envelopes (18 mm), not a mirror thickness or hardware specification; track and mirror/front assembly need factory verification.':'')+(pieces.some(p=>p.lighting)?' Lighting lines are visual-only placement intent, not a fixture, wiring, driver or electrical installation specification. Separate supplier pricing and qualified factory/electrical review required.':'')+(pieces.some(p=>p.tableProfile)?' Rounded table silhouette and illustrative support placement are conceptual only, not machining, edging, joinery, load or production specifications. Rectangular reserved footprint is conservative; factory and supplier review required.':'')+(pieces.some(p=>p.sectionalHand)?' Right-chaise sectional assembly and support locations are visual concepts only, not joinery, structural, upholstery or production specifications; predefined rectangular reserved footprint remains conservative. Supplier/factory verification required.':'')+(pieces.some(p=>p.upholsteryProfile)?' Selected upholstery colors and texture are visual concepts, not verified textile SKU, material composition, performance, upholstery, or production specifications. Supplier/factory review required.':'')+(pieces.some(p=>p.drawerOpeningHeightsMm)?' Custom drawer opening dimensions and drawer-body envelopes are concept only; runners, joinery, machining, hardware, attachment and load require supplier/factory review.':'')+(pieces.some(p=>p.shelfThicknessMm)?' Custom shelf thickness is a measured board envelope, not proof of material grade, span/load capacity, edge banding, hardware, machining or attachments; supplier/factory verification required.':'')+(pieces.some(p=>p.glazingProfile)?' Glazing colors, opacity and roughness are visual concepts, not verified optical transmission, glass thickness/composition, finish, safety or production specifications. Supplier/factory review required.':'')};}

// Manual duplicate preserves every editable property, including legacy optional
// fields, rotation, interior and worktop. It is a single validated revision.
export function duplicateComponent(project,id,newId){
 checked(project);
 const original=project.pieces.find(p=>p.id===id);if(!original)throw Error('Unknown component ID');
 if(!validId(newId)||project.pieces.some(p=>p.id===newId)||(project.room.columns??[]).some(c=>c.id===newId))throw Error('Duplicate component requires a unique ID');
 if(project.pieces.length>=250)throw Error('Room component limit reached');
 const b=bounds(original),r=project.room;
 const xs=new Set([b.x,0,r.w-b.w,b.x+b.w,b.x-b.w]),zs=new Set([b.z,0,r.d-b.d,b.z+b.d,b.z-b.d]);
 for(const p of project.pieces){const q=bounds(p);xs.add(q.x-b.w);xs.add(q.x+q.w);zs.add(q.z-b.d);zs.add(q.z+q.d);}for(const c of r.columns??[]){xs.add(c.x-b.w);xs.add(c.x+c.w);zs.add(c.z-b.d);zs.add(c.z+c.d);}
 // Nearest bounded edge candidates, avoiding an unbounded grid scan.
 const axis=(vals,origin,limit)=>[...vals].filter(x=>x>=0&&x<=limit).sort((a,b)=>Math.abs(a-origin)-Math.abs(b-origin)||a-b).slice(0,22);
 const X=axis(xs,b.x,r.w-b.w),Z=axis(zs,b.z,r.d-b.d);
 const candidates=X.flatMap(x=>Z.map(z=>({x,z}))).filter(p=>p.x!==b.x||p.z!==b.z)
  .sort((a,c)=>Math.abs(a.x-b.x)+Math.abs(a.z-b.z)-Math.abs(c.x-b.x)-Math.abs(c.z-b.z)||a.z-c.z||a.x-c.x);
 const solids=project.pieces.filter(p=>heightOf(p)<heightOf(original)+original.h&&heightOf(original)<heightOf(p)+p.h).map(bounds).concat(r.columns??[]);
 const next=copy(project);
 for(const q of candidates.slice(0,200)){
  const footprint={...q,w:b.w,d:b.d};if(solids.some(p=>overlap(footprint,p)))continue;
  next.pieces.push({...copy(original),...q,id:newId});
  if(!validate(next).length)return next;
  next.pieces.pop();
 }
 throw Error('No clear nearby position found for an exact duplicate. Move furniture or place manually.');
}
