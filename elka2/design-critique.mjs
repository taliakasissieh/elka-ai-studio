// ELKA concept comparison, based exclusively on canonical editable models.
// No provider, aesthetic score, quotation, construction or access certification.
import {validate,interiorFor,bounds,worktopFor,shelfThicknessFor,shelfElevationsMm,railHeightFor,drawerOpeningHeightsFor,partitionPlan,roomDividerPlan,platformBedPlan} from './model.mjs';
import {cabinetOperationPlan} from './cabinet-operation.mjs';
import {reviewProject} from './review.mjs';
import {kitchenPlacementReview} from './kitchen-placement.mjs';
import {diningLayoutReview} from './ai-contract.mjs';

const own=(o,k)=>Object.hasOwn(o,k), cents=n=>Math.round(n*100)/100;
const count=(pieces,type)=>pieces.filter(p=>p.type===type).length;
const quantity=(pieces,types)=>pieces.filter(p=>types.includes(p.type)).length;
const cabinetTypes=['base','drawer','wall','tall','wardrobe','shelving','display','sideboard','dresser','bedside'];
const scopeLimitations=['Demonstration prices only; actual site, installation and supplier/factory quotation remain unknown.','Directional rectangular gaps and operation envelopes are concept checks, not verified connected circulation, code compliance or installation safety.','Preference, visual balance, texture, daylight, composition and luxury aesthetic quality require human review; no aesthetic score is calculated.'];
const programmeMetrics={
 kitchen:['washingZones','cookingZones','refrigeratorAllowances','prepRunMm'],
 living:['livingSeatingUnits','coffeeTables'],
 bedroom:['beds','bedsides'],
 wardrobe:['wardrobeBays'],
 dressing:['wardrobeBays'],
 dining:['diningTables','tableFacingSeats'],
 office:['desks','pairedWorkstations'],
 entryway:['landingSurfaces'],laundry:['washerAllowances','dryerAllowances','washingZones','prepRunMm','storageModules']
};
// Conventional programme signals are descriptive, not user-mandated minima.
// A custom brief may deliberately omit one.
const conventionalMinimum={prepRunMm:600};
const metricNames=['washingZones','cookingZones','refrigeratorAllowances','prepRunMm','livingSeatingUnits','coffeeTables','beds','bedsides','wardrobeBays','diningTables','tableFacingSeats','desks','pairedWorkstations','landingSurfaces','shelves','drawers','longHangingBays','shortHangingBays','storageModules','storageWidthMm','islands','islandWidthMm','dishwasherAllowances','ovenAllowances','serviceStorage','glazedCabinets','dressingStations','wardrobeDrawers','wardrobeShelves','wardrobeLongHangingBays','wardrobeHangingBays','washerAllowances','dryerAllowances'];
function longestPrepRun(pieces){
 const rows=new Map();
 for(const p of pieces.filter(p=>['base','drawer','island'].includes(p.type))){
  const t=worktopFor(p);if(!t)continue;const b=bounds(p),vertical=[90,270].includes(p.rotation);
  const key=JSON.stringify([p.rotation,vertical?b.x:b.z,vertical?b.w:b.d,p.h,t.material,t.thicknessMm]),start=vertical?b.z:b.x,end=start+(vertical?b.d:b.w);
  if(!rows.has(key))rows.set(key,[]);rows.get(key).push([start,end]);
 }
 let max=0;
 for(const items of rows.values()){
  let run=null;for(const [start,end] of items.sort((a,b)=>a[0]-b[0])){if(!run||start>run[1])run=[start,end];else run[1]=Math.max(run[1],end);max=Math.max(max,run[1]-run[0]);}
 }
 return max;
}
function roomSignature(room){
 return JSON.stringify([room.w,room.d,room.h,(room.features??[]).map(({id,...f})=>JSON.stringify([f.type,f.wall,f.offsetMm,f.widthMm,f.sillMm??0,f.heightMm])).sort(),(room.columns??[]).map(({x,z,w,d})=>JSON.stringify([x,z,w,d])).sort(),(room.utilities??[]).map(({type,wall,offsetMm,heightMm})=>JSON.stringify([type,wall,offsetMm,heightMm])).sort(),room.notch?[room.notch.corner,room.notch.w,room.notch.d]:null]);
}
function spatialSignature(pieces){return JSON.stringify(pieces.map(p=>JSON.stringify([p.type,p.x,p.z,p.y??(p.type==='wall'?1450:0),p.w,p.d,p.h,p.rotation])).sort());}
function arrangementSignature(pieces){return JSON.stringify(pieces.map(p=>JSON.stringify([p.type,p.x,p.z,p.y??(p.type==='wall'?1450:0),p.rotation])).sort());}
function typeSignature(pieces){return JSON.stringify(pieces.map(p=>p.type).sort());}
function detailsSignature(pieces){return JSON.stringify(pieces.map(p=>JSON.stringify([p.type,p.x,p.z,p.y??(p.type==='wall'?1450:0),p.w,p.d,p.h,p.rotation,interiorFor(p),shelfElevationsMm(p),shelfThicknessFor(p),railHeightFor(p),drawerOpeningHeightsFor(p),partitionPlan(p),worktopFor(p)?.thicknessMm??null,p.tableProfile??'rectangular',p.sectionalHand??'left',p.doorHinge??'left',p.handleSystem??'standard'])).sort());}
function checkedOptions(input){
 if(input===undefined)return {requirements:[]};
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['budgetJOD','requirements'].includes(k)))throw Error('Invalid critique options');
 if(own(input,'budgetJOD')&&(!Number.isFinite(input.budgetJOD)||input.budgetJOD<=0||input.budgetJOD>10000000))throw Error('Invalid budget target');
 const requirements=input.requirements??[];
 if(!Array.isArray(requirements)||requirements.length>32)throw Error('Invalid mandatory requirements');
 const seen=new Set();
 for(const r of requirements){
  if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).some(k=>!['metric','min','max'].includes(k))||!metricNames.includes(r.metric)||seen.has(r.metric)||!own(r,'min')&&!own(r,'max')||['min','max'].some(k=>own(r,k)&&(!Number.isSafeInteger(r[k])||r[k]<0||r[k]>1000000))||own(r,'min')&&own(r,'max')&&r.min>r.max)throw Error('Invalid mandatory requirement');
  seen.add(r.metric);
 }
 return {...input,requirements};
}
function aggregateMetrics(pieces,review,dining){
 const interiors=pieces.map(interiorFor).filter(Boolean),storage=pieces.filter(p=>cabinetTypes.includes(p.type));
 const number=(type)=>count(pieces,type),wardrobeInteriors=pieces.filter(p=>p.type==='wardrobe').map(interiorFor);
 return {washerAllowances:number('washer-space'),dryerAllowances:number('dryer-space'),washingZones:number('sink'),cookingZones:number('hob-base'),refrigeratorAllowances:number('fridge'),prepRunMm:longestPrepRun(pieces),
  livingSeatingUnits:quantity(pieces,['sofa','sectional','lounge-chair']),coffeeTables:number('coffee-table'),beds:quantity(pieces,['bed','platform-bed']),bedsides:number('bedside'),wardrobeBays:number('wardrobe'),
  diningTables:number('dining-table'),tableFacingSeats:dining?.tables.reduce((n,t)=>n+t.facingSeats,0)??0,desks:number('desk'),pairedWorkstations:review.clearances.filter(r=>r.code==='OFFICE_CHAIR_REAR_ACCESS').length,
  landingSurfaces:number('console'),shelves:interiors.reduce((n,i)=>n+i.shelves,0),drawers:interiors.reduce((n,i)=>n+i.drawers,0)+pieces.filter(p=>['desk','vanity','console'].includes(p.type)).reduce((n,p)=>n+cabinetOperationPlan(p).drawers.length,0),
  longHangingBays:interiors.filter(i=>i.hanging==='long').length,shortHangingBays:interiors.filter(i=>i.hanging==='short').length,
  storageModules:storage.length,storageWidthMm:storage.reduce((n,p)=>n+p.w,0),islands:number('island'),islandWidthMm:Math.max(0,...pieces.filter(p=>p.type==='island').map(p=>p.w)),
  dishwasherAllowances:number('dishwasher'),ovenAllowances:number('oven-tower'),serviceStorage:quantity(pieces,['sideboard','display']),glazedCabinets:interiors.filter(i=>i.front==='glass').length,dressingStations:number('vanity'),wardrobeDrawers:wardrobeInteriors.reduce((n,i)=>n+i.drawers,0),wardrobeShelves:wardrobeInteriors.reduce((n,i)=>n+i.shelves,0),wardrobeLongHangingBays:wardrobeInteriors.filter(i=>i.hanging==='long').length,wardrobeHangingBays:wardrobeInteriors.filter(i=>i.hanging!=='none').length};
}
function paletteSummary(pieces){
 const finishes={},worktops={};
 for(const p of pieces){const f=p.finish.replace(/^m-/,'');finishes[f]=(finishes[f]??0)+1;const top=worktopFor(p);if(top)worktops[top.material]=(worktops[top.material]??0)+1;}
 return {finishComponentCounts:finishes,worktopComponentCounts:worktops,distinctComponentFinishes:Object.keys(finishes).length,interpretation:'Descriptive component counts only. Repetition/contrast do not establish coordinated colour, material quality or aesthetic merit.'};
}
function quoteScope(project,q,budget){
 const unquoted=Object.entries(q).filter(([k,v])=>k.startsWith('unquoted')&&Array.isArray(v)&&v.length).map(([code,v])=>({code,count:v.length}));
 const illustrative=[];
 if(project.pieces.some(p=>['bed','platform-bed'].includes(p.type)))illustrative.push('BEDDING_NOT_QUOTED');
 if(project.pieces.some(p=>['media-wall','tv','floating-media'].includes(p.type)))illustrative.push('SCREEN_SUPPLY_EXCLUDED');
 if(project.kind==='office'&&project.pieces.some(p=>['desk','shelving'].includes(p.type)))illustrative.push('OFFICE_ACCESSORIES_NOT_QUOTED');
 if(project.pieces.some(p=>['washer-space','dryer-space'].includes(p.type)))illustrative.push('LAUNDRY_APPLIANCE_SERVICES_UNVERIFIED');
 const excluded=q.excludedItems?.map(x=>({type:x.type,reason:x.reason}))??[];
 return {currency:'JOD',pricedSubtotalJOD:q.total,provisional:true,excluded,unquoted,illustrative,fullQuoteKnown:false,...(budget!==undefined?{budgetJOD:budget,pricedSubtotalWithinTarget:q.total<=budget,overTargetJOD:Math.max(0,cents(q.total-budget)),fullBudgetFitKnown:false}:{}),note:q.note};
}
export function critiqueDesign(project,input){
 const {requirements,budgetJOD}=checkedOptions(input),errors=validate(project);
 if(errors.length)return {hardValid:false,geometryErrors:errors,requirements:requirements.map(r=>({...r,actual:null,met:false,notEvaluated:true})),mandatorySatisfied:false,limitations:scopeLimitations};
 const review=reviewProject(project),geometryErrors=review.checks.filter(c=>c.severity==='error'),dining=project.kind==='dining'?diningLayoutReview(project.pieces,project.room):null;
 const metrics=aggregateMetrics(project.pieces,review,dining);
 const rows=requirements.map(r=>({...r,actual:metrics[r.metric],met:(!own(r,'min')||metrics[r.metric]>=r.min)&&(!own(r,'max')||metrics[r.metric]<=r.max)}));
 const advisory=review.checks.filter(c=>c.severity==='warning'&&!c.code.startsWith('UNQUOTED_')&&!['EXCLUDED_APPLIANCES','LAUNDRY_APPLIANCE_SERVICES_UNVERIFIED','UTILITY_POINT_COVERED'].includes(c.code));
 const gaps=review.clearances.map(c=>({pieceId:c.pieceId,direction:c.direction,gapMm:c.mm,code:c.code??'ISLAND_CLEARANCE',nearestId:c.nearestId}));
 return {hardValid:!geometryErrors.length,geometryErrors,mandatorySatisfied:!geometryErrors.length&&rows.every(r=>r.met),requirements:rows,
  programme:{metrics,conventionalSignals:(programmeMetrics[project.kind]??[]).map(metric=>({metric,actual:metrics[metric],referenceMinimum:conventionalMinimum[metric]??1,present:metrics[metric]>=(conventionalMinimum[metric]??1)})),note:'Signals describe modeled function only, not completeness for every household or request. Living seating counts furniture units, not person capacity; kitchen preparation span excludes sink/cooktop/dishwasher cuts and does not prove service suitability.'},
  access:{advisoryWarnings:advisory,clearances:gaps,...(dining?{dining}:{}),...(project.kind==='kitchen'?{kitchenPlacement:kitchenPlacementReview(project.pieces,project.room)}:{}),verifiedConnectedRoute:false},
  ...((project.room.utilities??[]).length?{utilityMarkers:{count:project.room.utilities.length,siteWarnings:review.checks.filter(c=>c.code==='UTILITY_POINT_COVERED'),connectionsVerified:false}}:{}),
  ...(project.room.notch?{footprint:{shape:'measured-missing-corner',notch:{...project.room.notch},usableFloorAreaMm2:project.room.w*project.room.d-project.room.notch.w*project.room.notch.d,verifiedConnectedRoute:false}}:{}),
  ...(project.pieces.some(p=>['floating-media','wall-cladding'].includes(p.type))?{mountedComposition:{claddingPanels:count(project.pieces,'wall-cladding'),floatingCabinets:count(project.pieces,'floating-media'),glazedDisplays:project.pieces.filter(p=>p.type==='display'&&interiorFor(p)?.front==='glass').length,structuralApproval:false,installationQuoted:false,screenSupplied:false}}:{}),
  ...(project.pieces.some(p=>p.type==='room-divider')?{roomDividerComposition:{dividers:project.pieces.filter(p=>p.type==='room-divider').map(p=>({pieceId:p.id,...roomDividerPlan(p),faceAccess:gaps.filter(r=>r.pieceId===p.id&&['ROOM_DIVIDER_FRONT_ACCESS','ROOM_DIVIDER_REAR_ACCESS'].includes(r.code))})),structuralApproval:false,installationQuoted:false,verifiedConnectedRoute:false}}:{}),
  ...(project.pieces.some(p=>p.type==='platform-bed')?{platformBedComposition:{beds:project.pieces.filter(p=>p.type==='platform-bed').map(p=>{const a=platformBedPlan(p);return {pieceId:p.id,headboard:false,overallHeightMm:a.overallHeightMm,mattressWidthMm:a.mattressWidthMm,mattressDepthMm:a.mattressDepthMm,mattressHeightMm:a.mattressHeightMm,access:gaps.filter(r=>r.pieceId===p.id&&['BED_SIDE_ACCESS','BED_FOOT_ACCESS'].includes(r.code))};}),claddingPanels:count(project.pieces,'wall-cladding'),structuralApproval:false,installationQuoted:false}}:{}),
  palette:paletteSummary(project.pieces),pricing:quoteScope(project,review.estimate,budgetJOD),aesthetics:{judgment:'human-review-required',score:null},limitations:scopeLimitations};
}
// Exact signatures ignore IDs and all presentation-only/finish data. Matching
// geometry is never advertised as a different spatial plan. Different room
// measurements are not comparable alternatives, even if all are valid.
export function compareDesigns(options,input){
 const checked=checkedOptions(input);
 if(!Array.isArray(options)||options.length<1||options.length>3||options.some(x=>!x||typeof x.id!=='string'||!x.id||!x.project)||new Set(options.map(x=>x.id)).size!==options.length)throw Error('Expected one to three distinct option identifiers');
 const results=options.map(o=>({id:o.id,critique:critiqueDesign(o.project,checked)})),pairs=[];
 for(let a=0;a<options.length;a++)for(let b=a+1;b<options.length;b++){
  const p=options[a].project,q=options[b].project,x=results[a],y=results[b];let distinction='not-comparable';
  if(x.critique.hardValid&&y.critique.hardValid&&p.kind===q.kind&&roomSignature(p.room)===roomSignature(q.room)){
   if(spatialSignature(p.pieces)===spatialSignature(q.pieces))distinction=detailsSignature(p.pieces)===detailsSignature(q.pieces)?'same-spatial-layout':'same-layout-different-configuration';
   else distinction=typeSignature(p.pieces)!==typeSignature(q.pieces)?'different-furniture-programme':arrangementSignature(p.pieces)!==arrangementSignature(q.pieces)?'different-position-or-orientation':'same-arrangement-different-dimensions';
  }
  pairs.push({left:x.id,right:y.id,distinction,distinctSpatialPlan:['different-furniture-programme','different-position-or-orientation'].includes(distinction),verifiedAestheticDifference:false});
 }
 return {options:results,pairs,allDistinctSpatialPlans:options.length>1&&pairs.every(p=>p.distinctSpatialPlan),note:'Exact envelope/programme distinctions are not an aesthetic ranking; small movements, alternate orientations or extra pieces may not constitute meaningfully different design concepts. Review human preference and measured constraints.'};
}
