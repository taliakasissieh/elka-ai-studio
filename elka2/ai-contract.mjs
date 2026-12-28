// ELKA 2.0 pure model-tool contract, used by the isolated consent-gated
// server planner. This module does not contact any provider.
import {CATALOG,FINISHES,validate,estimate,bounds,interiorFor,SLIDING_FRONTS,WORKTOP_TYPES,WORKTOP_MATERIALS,worktopFor,claddingPlan,claddingWallContact,rearWallContact,shoeStoragePlan,blindCornerPlan,roomDividerPlan,platformBedPlan} from './model.mjs';
import {projectRevision,validateProposal,allowsExtendedFinishOnly,MAX_FINISH_ONLY_EDITS,INTERIOR_TYPES,prepareLayoutValidation,dressingIslandGaps} from './ai.mjs';
import {reviewProject,REVIEW_THRESHOLDS,OFFICE_ERGONOMIC_LIMITS} from './review.mjs';
import {wallMountingDimensions} from './wall-mounting.mjs';
import {cabinetOperationPlan,cabinetOperationClearance} from './cabinet-operation.mjs';
import {kitchenPlacementSummary} from './kitchen-placement.mjs';
import {roomNotchRect,roomWallRuns} from './room-footprint.mjs';
import {normalizeStyleProfile,styleProfileContext} from './design-preferences.mjs';

const fail=msg=>{throw new Error('Invalid model proposal: '+msg);};
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v));
const own=(o,k)=>Object.hasOwn(o,k);
function shape(v,required,optional=[]){
  if(!plain(v)||Reflect.ownKeys(v).some(k=>typeof k!=='string'||!required.includes(k)&&!optional.includes(k)||
      !('value' in Object.getOwnPropertyDescriptor(v,k)))||required.some(k=>!own(v,k)))fail('unexpected fields');
}
const integer={type:'integer'};
const dimensions={w:integer,d:integer,h:integer};
const obj=(properties,required=[])=>({type:'object',properties,required});
const interior=obj({
  front:{type:'string',enum:['hinged','open','glass',...SLIDING_FRONTS]},
  shelves:{type:'integer',enum:Array.from({length:13},(_,i)=>i)},
  drawers:{type:'integer',enum:Array.from({length:7},(_,i)=>i)},
  hanging:{type:'string',enum:['none','short','long']},
  panelMm:{type:'integer',enum:[18]}
},['front','shelves','drawers','hanging','panelMm']);
const fields={...dimensions,x:integer,z:integer,y:integer,rotation:{type:'integer',enum:[0,90,180,270]},
  finish:{type:'string',enum:Object.keys(FINISHES)},interior,worktop:obj({material:{type:'string',enum:Object.keys(WORKTOP_MATERIALS)},thicknessMm:{type:'integer',enum:[20,30,40]}},['material','thicknessMm'])};
const modelFields=['w','d','h','x','z','y','rotation','finish','interior','worktop'];

// Programmes describe basic functional zones, never a fabricated aesthetic
// score or an assertion of complete architecture. All programme indicators
// below are derived from the actual editable pieces/fittings.
const programme={
  kitchen:{essential:{wash:['sink'],cook:['hob-base','oven-tower'],storage:['base','drawer','tall','wall'],cold:['fridge'],prep:['base','drawer','island']},optional:{dishwashing:['dishwasher'],independentIsland:['island'],upperStorage:['wall'],pantry:['tall']},
    intent:'Group sink/dishwasher, usable preparation and cooking landings; do not add or worsen cooktop adjacency to measured windows. Actual window operation, heat separation and ventilation are not verified; use actual adjacent same-slab landing spans and the 600 mm concept comparison target, not a code minimum. Service marker gaps are geometric only; never infer connections; include actual fridge and tall storage where feasible. Respect work aisles and measured appliance envelopes; no unsupported hood, appliance supply, services or seating claims.'},
  living:{essential:{seating:['sofa','sectional','lounge-chair'],centralTable:['coffee-table']},optional:{mediaFocalWall:['media-wall','tv','floating-media'],conversationSeating:['lounge-chair'],accentTables:['side-table'],displayStorage:['display','sideboard','console']},
    intent:'Choose a clearly defined entertaining or media-facing arrangement, proportionate seating group, reachable tables and a deliberate focal wall where requested. Avoid placing seating facing an inaccessible wall or inventing TV/screens, soft furnishings or decor outside the catalogue.'},
  bedroom:{essential:{bed:['bed','platform-bed'],bedsideSupport:['bedside']},optional:{clothingStorage:['wardrobe','dresser','shelving'],dressingStation:['vanity'],vanityAndChair:['vanity','chair'],twoOrMoreBedsides:['bedside'],footBench:['bench'],workstation:['desk','chair']},
    intent:'Anchor the bed, favour paired bedside storage and separate clothing, grooming or work zones as requested; check actual component positions and measured gaps before inferring access. Do not substitute a cabinet for a bed or claim unsupported headboards, mirrors or lighting.'},
  wardrobe:{essential:{clothingBay:['wardrobe'],shelfStorage:['wardrobe','shelving']},optional:{openShelving:['shelving'],drawerStorage:['dresser','wardrobe'],dressingStation:['vanity']},
    intent:'Use actual long/short hanging, shelves and drawer counts, not nominal wardrobe width alone. Honour no-drawer and long-dress requests exactly; unsupported shelf starting height, shoe-floor access and hardware require explicit review, not fabricated capabilities.'},
  dressing:{essential:{clothingBay:['wardrobe'],shelfStorage:['wardrobe','shelving']},optional:{openShelving:['shelving'],drawerStorage:['dresser','wardrobe'],dressingStation:['vanity']},
    intent:'Separate long garments from shirts and folded storage. Choose an actual hanging-shelves or drawer-rich fitting layout that matches the request; include a dressing station only if requested or suitable and measured circulation allows. No-drawer means actual zero drawers.'},
  dining:{essential:{diningTable:['dining-table'],chairs:['chair']},optional:{serviceStorage:['sideboard','display']},intent:'Use a real dining table and distinct chairs facing the table edge; actual dining-seat programme separates paired/unpaired chairs and reports rear floor-envelope gaps against an advisory 600 mm target. Compare each plan against the requested seat count; do not equate unrelated chairs with dining capacity. Separate service storage if room and measured access allow.'},
  office:{essential:{desk:['desk'],deskChair:['chair']},optional:{booksAndFiles:['shelving','display','sideboard'],workSurfaceSupport:['console'],visitorSeat:['lounge-chair'],twoOrMoreDesks:['desk']},intent:'Create aligned desk-facing chairs in the actual clear knee bay, clear floor behind each paired chair and usable storage fronts; use separate visitor seating or additional workstations only when suitable to the brief. The catalogue chair is a concept furniture envelope, not a certified ergonomic task chair. Computers, monitor arms, task lighting, cable management, power and electrical installation are not modeled or separately quoted. Do not claim ergonomic certification.'},
  laundry:{essential:{washingAllowance:['washer-space'],dryingAllowance:['dryer-space'],washingSink:['sink'],utilityStorage:['base','drawer','tall','wall','shelving']},optional:{foldingSurface:['base','drawer','island'],tallStorage:['tall'],upperStorage:['wall']},intent:'Use distinct editable washer and dryer floor-standing envelopes, an actual sink, adjacent utility storage and usable folding surface. Keep the measured 900 mm concept working-front gap; do not assume stacked machines, actual appliances, ventilation, plumbing, drainage, power, manufacturer service spacing, door operation, installation or full budget. Preserve openings and fixed columns. Supply and service quote are separate.'},
  entryway:{essential:{landingSurface:['console']},optional:{seating:['bench'],storage:['dresser','display','sideboard','wardrobe','shelving','tall'],closedStorage:['dresser','sideboard','wardrobe','tall'],displayStorage:['display','shelving']},intent:'Create an uncluttered arrival landing zone with a real console, accessible storage and optional bench when measured size permits. Preserve measured entrance door reserves, actual furniture fronts and cabinet operation. In a narrow entryway omit optional bulky furniture or offer a simpler layout rather than obstructing passage. A reserve and directional gaps are not a verified connected accessible path. Do not invent mirrors, coat hooks, lighting, shoe mechanisms or site details outside the actual catalogue.'}
};
// Adapt the earlier ELKA inspiration palettes to this actual catalogue.
// These are design suggestions, not new materials, style certifications,
// images, or permissions to override an explicit finish.
const STYLE_PLAYBOOK={
  contemporaryWarm:{dominant:['oak','sand'],accent:['walnut','white'],worktop:'quartz',composition:'Warm timber, calm lighter surfaces and a single darker focal accent; repeat finishes across related pieces.'},
  contemporaryLuxury:{dominant:['walnut','sand'],accent:['charcoal','white'],worktop:'granite',candidateStyle:'warm-luxury',composition:'Rich timber focal bank with lighter accents and purposeful storage; quartz is also available.'},
  quietJapandi:{dominant:['oak','white'],accent:['sand','charcoal'],worktop:'quartz',composition:'Natural light timber, restrained neutral contrast and visually continuous storage, with open walking floor rather than scattered small furniture.'},
  economicalNeutral:{dominant:['white','oak'],accent:['sand'],worktop:'laminate',composition:'Simpler finish coordination and the same necessary functional programme. Recalculate the demonstration subtotal; do not assume affordability.'},
  naturalSage:{dominant:['sage','oak'],accent:['walnut','sand'],worktop:'quartz',composition:'Muted green with warm timber, balanced neutral surfaces and a deliberate accent rather than colouring every object.'}
};
// Curated design directions are ideas, not generated proposals or claims of
// feasibility. The model receives actual groups of current component aliases,
// allowing coherent finish hierarchy rather than isolated arbitrary recolour.
const COMPOSITION_DIRECTIONS={
 kitchen:[
  ['Gallery island','جزيرة محورية','If already feasible, use the island as the deliberate visual anchor, coordinated base fronts and a calmer upper bank.'],
  ['Pantry architecture','خزائن مونة معمارية','Give tall storage a restrained continuous rhythm; keep the wash, prep and cooking surfaces functional.'],
  ['Social culinary studio','مطبخ اجتماعي','If circulation permits, orient the composition toward gathering while retaining every required working zone.']],
 wardrobe:[
  ['Quiet wardrobe wall','جدار خزائن هادئ','Unify tall storage with a calm finish rhythm and preserve each clothing fitting.'],
  ['Selective display','عرض انتقائي','Create a deliberate supported display accent only where the requested front type permits.'],
  ['Daily organization','تنظيم يومي','Group actual long hanging, short hanging and folded storage by use, keeping access clear.']],
 dressing:[
  ['Private dressing salon','صالون ملابس متناسق','Anchor a dressing station and coherent storage banks when actual clearances allow.'],
  ['Open garment gallery','معرض ملابس مفتوح','Give the requested open shelves and hanging zones a coordinated rhythm; protect privacy and required closed storage.'],
  ['Compact storage suite','جناح تخزين متكامل','Prioritize accessible garment zoning and leave a generous usable floor rather than clutter.']],
 bedroom:[
  ['Quiet sanctuary','غرفة هادئة','Anchor the bed with balanced bedside pieces and restrained, cohesive tones.'],
  ['Tailored bedroom suite','جناح نوم متكامل','Separate sleeping, clothing and grooming zones where the measured room allows.'],
  ['Contemporary statement','غرفة معاصرة مميزة','Use an intentional bed or wall focal element with calm supporting storage.']],
 living:[
  ['Conversation salon','صالون للحوار','Use an actual seating group with well-positioned tables and a clear conversation focus.'],
  ['Architectural media wall','جدار تلفاز معماري','Orient seating to the real media focal zone and coordinate display and closed storage.'],
  ['Open multifunction lounge','صالة مرنة','Retain distinct measured seating and storage/activity zones with open circulation.']],
 dining:[
  ['Formal dining axis','محور طعام رسمي','Anchor an actual table and coordinated facing chairs; keep service storage accessible.'],
  ['Warm gathering room','غرفة تجمع دافئة','Use a cohesive natural material hierarchy and comfortable actual seat arrangement.'],
  ['Light everyday dining','طعام يومي مشرق','Keep the table as a clear focal point with restrained storage and usable rear clearance.']],
 office:[
  ['Focused work studio','استوديو عمل مركز','Create an actual paired workstation and organized storage with clear knee and rear access.'],
  ['Executive consultation','مكتب استشاري','Balance focused work and separate visitor seating only when measured furniture and circulation support it.'],
  ['Flexible creative office','مكتب إبداعي مرن','Separate work, resources and collaboration surfaces without overfilling the measured floor.']],
 entryway:[
  ['Sculptural arrival','مدخل مميز','Use a deliberate console focal point and preserve the measured doorway reserve.'],
  ['Organized welcome','مدخل منظم','Coordinate accessible storage and seating only where passage remains clear.'],
  ['Quiet gallery entry','مدخل هادئ','Use restrained material repetition, a clear landing surface and uncluttered circulation.']],
 laundry:[
  ['Continuous utility run','وحدة غسيل متناسقة','Coordinate accessible work surfaces and real appliance allowances.'],
  ['Organized service room','غرفة خدمة منظمة','Group washing, drying and actual storage without obstructing front access.'],
  ['Calm compact laundry','غرفة غسيل هادئة','Keep necessary zones in coherent finishes and avoid optional bulk.']]
};
const ROLE_TYPES={
 tallStorage:['tall','wardrobe','shelving','dresser','shoe-storage'],
 upperBank:['wall','display'],
 baseWork:['base','drawer','sink','hob-base','blind-corner-base'],
 independentAnchor:['island','dressing-island','bed','platform-bed','dining-table','desk'],
 seating:['sofa','sectional','lounge-chair','chair','bench'],
 supportingSurfaces:['sideboard','bedside','coffee-table','side-table','vanity','console'],
 focalWall:['tv','media-wall','floating-media','wall-cladding','room-divider'],
 applianceAllowance:['fridge','oven-tower','dishwasher','washer-space','dryer-space']
};
export function compositionBrief(kind,pieces,aliases){
 const groups={};
 for(const [i,piece] of pieces.entries()){
  const role=Object.keys(ROLE_TYPES).find(k=>ROLE_TYPES[k].includes(piece.type))??'other';
  (groups[role]??={})[piece.finish]??=[];
  groups[role][piece.finish].push(aliases[i]);
 }
 const directions=(COMPOSITION_DIRECTIONS[kind]??[
  ['Purposeful anchor','عنصر محوري مدروس','Anchor the most useful real furniture and coordinate supporting components.'],
  ['Quiet continuity','استمرارية هادئة','Use restrained finish repetition across related components.'],
  ['Flexible zoning','تقسيم مرن','Preserve measured clearances and separate genuine functions only where feasible.']
 ]).map(([en,ar,aim])=>({en,ar,aim}));
 return {directions,currentFinishGroups:groups,instruction:'Design directions are alternative creative starting points, not actual layouts. Current finish groups use only existing aliases; a group is descriptive and not permission to edit or proof of adjacency. Use the user’s explicitly chosen daily use and desired atmosphere to decide which concept suits them. Respect exact requested edit counts and explicit locks. For a full redesign compare real distinct candidate geometries and use selected-piece aliases; do not use current aliases for a different layout. If asked for multiple options, distinguish concept advice from one validated proposal. Never claim a layout, component, or price that is not in the measured candidate.'};
}
const linkedZones={
  kitchen:[['sinkToDishwasher',['sink'],['dishwasher']],['hobToPrep',['hob-base'],['base','drawer']],['fridgeToPrep',['fridge'],['base','drawer','island']]],
  living:[['seatingToCoffeeTable',['sofa','sectional','lounge-chair'],['coffee-table']],['seatingToMediaWall',['sofa','sectional'],['media-wall','tv']]],
  bedroom:[['bedToBedside',['bed','platform-bed'],['bedside']],['bedToWardrobe',['bed','platform-bed'],['wardrobe']],['bedToDresser',['bed','platform-bed'],['dresser']],['bedToFootBench',['bed','platform-bed'],['bench']],['vanityToSeat',['vanity'],['chair']]],
  wardrobe:[['wardrobeToShelves',['wardrobe'],['shelving']]],
  dressing:[['wardrobeToVanity',['wardrobe'],['vanity']],['wardrobeToShelves',['wardrobe'],['shelving']]],
  laundry:[['washerToDryer',['washer-space'],['dryer-space']],['washerToSink',['washer-space'],['sink']],['dryerToFolding',['dryer-space'],['base','drawer','island']]],
  dining:[['tableToChair',['dining-table'],['chair']],['tableToServiceStorage',['dining-table'],['sideboard','display']]],
  office:[['deskToChair',['desk'],['chair']],['deskToStorage',['desk'],['shelving','display','sideboard']]]
};
// Minimum straight-line distance between horizontal rectangular envelopes;
// never present this as an accessible route, door swing or certified aisle.
function zoneGaps(kind,pieces){
  const result={};
  for(const [name,left,right] of linkedZones[kind]??[]){
    const a=pieces.filter(p=>left.includes(p.type)).map(bounds),b=pieces.filter(p=>right.includes(p.type)).map(bounds);
    if(!a.length||!b.length)continue;
    let best=Infinity;
    for(const x of a)for(const y of b){
      const dx=Math.max(0,x.x-y.x-y.w,y.x-x.x-x.w),dz=Math.max(0,x.z-y.z-y.d,y.z-x.z-x.d);
      best=Math.min(best,Math.hypot(dx,dz));
    }
    result[name]=Math.round(best);
  }
  return result;
}
// A chair counts as a dining seat only when its physical front faces a
// table edge, projects meaningfully onto that edge and is within 300 mm.
// Rectangular envelopes are conservative for rounded table profiles. This
// is neither a verified access route nor a seat/hardware certification.
export function diningLayoutReview(pieces,room){
  const low=p=>(p.y??(p.type==='wall'?1450:0))<1100;
  const tables=pieces.filter(p=>p.type==='dining-table'),chairs=pieces.filter(p=>p.type==='chair');
  const notch=roomNotchRect(room);
  const physical=pieces.filter(low).map(p=>({...bounds(p),id:p.id})).concat((room.columns??[]).map(c=>({...c})),notch?[{...notch,id:Symbol('missing-corner')}]:[]);
  const overlap=(a,n,b,m)=>Math.max(0,Math.min(a+n,b+m)-Math.max(a,b));
  const distance=(b,o,side)=>{
    if(side==='north'||side==='south')return overlap(b.x,b.w,o.x,o.w)>0?(side==='north'?b.z-o.z-o.d:o.z-b.z-b.d):Infinity;
    return overlap(b.z,b.d,o.z,o.d)>0?(side==='west'?b.x-o.x-o.w:o.x-b.x-b.w):Infinity;
  };
  const forward={0:'south',90:'east',180:'north',270:'west'},backward={0:'north',90:'west',180:'south',270:'east'};
  const rows=chairs.map(chair=>{
    const b=bounds(chair),front=forward[chair.rotation],rear=backward[chair.rotation],horizontal=front==='north'||front==='south';
    const candidates=tables.map(table=>{
      const t=bounds(table),gap=distance(b,t,front),contact=horizontal?overlap(b.x,b.w,t.x,t.w):overlap(b.z,b.d,t.z,t.d);
      if(gap<0||gap>300||contact<Math.ceil((horizontal?b.w:b.d)/2)||(chair.y??0)!==(table.y??0))return null;
      // Do not count an incidental chair aimed at a table behind other furniture.
      if(physical.some(o=>o.id!==chair.id&&o.id!==table.id&&distance(b,o,front)>=0&&distance(b,o,front)<gap))return null;
      return {tableId:table.id,frontGapMm:gap};
    }).filter(Boolean).sort((a,b)=>a.frontGapMm-b.frontGapMm);
    const wall={north:b.z,south:room.d-b.z-b.d,west:b.x,east:room.w-b.x-b.w}[rear];
    let rearGapMm=wall;
    for(const o of physical)if(o.id!==chair.id){const gap=distance(b,o,rear);if(gap>=0&&gap<rearGapMm)rearGapMm=gap;}
    return {chairId:chair.id,...(candidates[0]??{tableId:null,frontGapMm:null}),rearGapMm};
  });
  const targetRearMm=600,result=tables.map(table=>{
    const seated=rows.filter(r=>r.tableId===table.id),rear=seated.map(r=>r.rearGapMm);
    return {tableId:table.id,facingSeats:seated.length,rearGapMinimumMm:rear.length?Math.min(...rear):null,rearBelowTargetCount:rear.filter(mm=>mm<targetRearMm).length};
  });
  return {tables:result,chairs:rows,unpairedSeats:rows.filter(r=>r.tableId===null).length,targetRearMm};
}
function designSummary(kind,pieces,room,clearances=[]){
  const typeCounts={},finishCounts={},worktopMaterialCounts={},storage={shelves:0,drawers:0,longHangingBays:0,shortHangingBays:0,openFrontUnits:0,glassFrontUnits:0,slidingFrontUnits:0,slidingMirrorFrontUnits:0};
  let floorEnvelope=0,deskDrawerConceptCount=0,consoleDrawerConceptCount=0,vanityDrawerConceptCount=0;
  for(const piece of pieces){
    typeCounts[piece.type]=(typeCounts[piece.type]??0)+1;
    if(piece.type==='desk')deskDrawerConceptCount+=cabinetOperationPlan(piece).drawers.length;
    if(piece.type==='console')consoleDrawerConceptCount+=cabinetOperationPlan(piece).drawers.length;
    if(piece.type==='vanity')vanityDrawerConceptCount+=cabinetOperationPlan(piece).drawers.length;
    const finish=piece.finish.replace(/^m-/,'');finishCounts[finish]=(finishCounts[finish]??0)+1;
    const surface=WORKTOP_TYPES.includes(piece.type)?worktopFor(piece)?.material:null;
    if(surface)worktopMaterialCounts[surface]=(worktopMaterialCounts[surface]??0)+1;
    const i=INTERIOR_TYPES.includes(piece.type)?interiorFor(piece):null;
    if(i){storage.shelves+=i.shelves;storage.drawers+=i.drawers;storage.longHangingBays+=Number(i.hanging==='long');storage.shortHangingBays+=Number(i.hanging==='short');storage.openFrontUnits+=Number(i.front==='open');storage.glassFrontUnits+=Number(i.front==='glass');storage.slidingFrontUnits+=Number(i.front==='sliding');storage.slidingMirrorFrontUnits+=Number(i.front==='sliding-mirror');}
    if((piece.y??0)===0&&piece.type!=='wall'){const b=bounds(piece);floorEnvelope+=b.w*b.d;}
  }
  const p=programme[kind],hasAny=types=>types.some(t=>typeCounts[t]>0);
  const dining=kind==='dining'&&pieces.length?diningLayoutReview(pieces,room):null;
  const group=(name,types)=>name==='chairs'&&dining?dining.tables.some(t=>t.facingSeats>0):name==='shelfStorage'?storage.shelves>0:name==='drawerStorage'?storage.drawers>0:name==='workstation'?!!typeCounts.desk&&!!typeCounts.chair:name==='vanityAndChair'?!!typeCounts.vanity&&!!typeCounts.chair:name==='twoOrMoreBedsides'?(typeCounts.bedside??0)>=2:name==='twoOrMoreDesks'?(typeCounts.desk??0)>=2:hasAny(types);
  return {componentCount:pieces.length,typeCounts,storage,finishCounts,worktopMaterialCounts,nearestZoneEnvelopeGapsMm:zoneGaps(kind,pieces),
    reservedFloorEnvelopePercent:Math.round(1000*floorEnvelope/(room.w*room.d-(room.notch?room.notch.w*room.notch.d:0)))/10,
    ...(deskDrawerConceptCount?{deskDrawerConceptCount}:{}),
    ...(consoleDrawerConceptCount?{consoleDrawerConceptCount}:{}),
    ...(vanityDrawerConceptCount?{vanityDrawerConceptCount}:{}),
    ...((typeCounts.bed||typeCounts['platform-bed'])?{beddingIllustrativeNotSeparatelyQuoted:true}:{}),
    ...(typeCounts.tv||typeCounts['media-wall']?{screenSupplyExcluded:true}:{}),
    ...(kind==='kitchen'&&pieces.some(x=>['sink','hob-base','dishwasher'].includes(x.type))?{kitchenPlacement:kitchenPlacementSummary(pieces,room)}:{}),
    ...(dining?{diningSeatProgramme:{tableSeats:dining.tables.map(({tableId,...metrics})=>metrics),unpairedSeats:dining.unpairedSeats,targetRearMm:dining.targetRearMm}}:{}),
    essentialZones:p?Object.fromEntries(Object.entries(p.essential).map(([k,types])=>[k,group(k,types)])):{},
    optionalZones:p?Object.fromEntries(Object.entries(p.optional).map(([k,types])=>[k,group(k,types)])):{},
    ...(clearances.length?{minimumReportedPlannerGapMm:Math.min(...clearances.map(c=>c.gapMm)),
      reportedChecksBelowTarget:clearances.filter(c=>!c.meetsPlanningMinimum).length}: {})};
}
const DESIGN_POLICY='Prioritize the user’s exact measured constraints, preserved items, requested room use, finish and storage requirements; geometry and safety checks override aesthetics. Compare actual candidate programme zones, component counts, storage and reported gaps; choose the best brief match, not blindly the first or largest. Floor envelope is a rectangular reserved footprint, not a verified circulation route. Missing optional zones are not defects unless requested. Do not invent windows, unknown site dimensions, appliance supply, unsupported hardware, lighting or claims of compliance. Use coordinated actual finishes and deliberate focal/secondary zones, not arbitrary clutter or duplicate furniture. In a generous measured room, prefer a complete functional composition over an isolated cabinet strip when the brief calls for the whole room. Use major furniture to form an anchor and supporting furniture only where it serves a purpose: aligned storage banks, reachable side tables, paired bed sides or a separate service/work area. Compare nearest zone envelope gaps as actual geometric distances only, not verified paths or accessibility. Avoid overfilling or chasing piece counts; preserve explicit user requirements before stylistic suggestions. Decorative bedding is illustrative, not separately quoted; TV/media-wall screen supply is excluded. Do not imply a fully furnished-room budget. Inspiration imagery is not an editable model or a photorealistic promise. A priced subtotal excludes listed supply and unverified site/hardware; alternate palettes and refinements must be repriced by the engine. Preserve the layout on ordinary finish/budget/storage follow-ups and make only necessary exact refinements; never silently remove required functionality to reduce cost. Explanation describes real intended edits in the latest user language, with no quote, guarantees, measurements or claims of completion.';

// The exact project revision binds the positional selection. No raw client
// component ID, name, arbitrary preferences or metadata enter model context.
// Only enumerated, deliberately selected preferences are allowed.
export function validateDesignContext(project,input){
  if(input===undefined)return null;
  shape(input,[],['budgetJOD','selectedComponentIndex','styleProfile']);
  if(!Object.keys(input).length)fail('empty design context');
  if(own(input,'budgetJOD')&&(typeof input.budgetJOD!=='number'||!Number.isFinite(input.budgetJOD)||input.budgetJOD<=0||input.budgetJOD>1000000))fail('invalid active budget');
  if(own(input,'selectedComponentIndex')&&(!Number.isSafeInteger(input.selectedComponentIndex)||input.selectedComponentIndex<0||
     !Array.isArray(project?.pieces)||input.selectedComponentIndex>=project.pieces.length))fail('invalid selected component');
  const profile=own(input,'styleProfile')?normalizeStyleProfile(input.styleProfile):null;
  if(own(input,'styleProfile')&&!profile)fail('empty style profile');
  return {...input,...(profile?{styleProfile:profile}:{})};
}
const gap=(price,target)=>Math.max(0,Math.round((price-target)*100)/100);
// Deterministic, read-only demo catalogue comparisons. The public helper
// calculates its own quote; only the trusted contract builder may reuse one.
const FINISH_COST_TYPES=new Set(['base','drawer','sink','wall','tall','island','wardrobe','shelving','sideboard','bedside','dresser','display','hob-base','oven-tower','tv','media-wall']);
const finishKey=v=>typeof v==='string'?v.replace(/^m-/,''):'';
const cents=v=>Math.round(v*100)/100;
export function finishCostOptions(project,designContext){
 return buildFinishCostOptions(project,designContext);
}
function buildFinishCostOptions(project,designContext,knownQuote){
 const focus=validateDesignContext(project,designContext);
 if(!focus||!own(focus,'budgetJOD')||!Array.isArray(project?.pieces)||!project.pieces.length)return null;
 const current=knownQuote??estimate(project);
 const eligible=project.pieces.map((p,i)=>({p,i,finish:finishKey(p.finish)})).filter(({p})=>FINISH_COST_TYPES.has(p.type));
 const selected=own(focus,'selectedComponentIndex'),pool=selected?eligible.filter(x=>x.i===focus.selectedComponentIndex):eligible;
 const scope=selected?'selected-component':'all-eligible-cabinetry';
 if(!pool.length)return null;
 // These visible or supplied furnishing omissions are not separately quoted,
 // just as in the manual estimate/voice disclosure. No model authority.
 const unquotedFurnishing=project.pieces.some(p=>['bed','platform-bed','tv','media-wall','floating-media'].includes(p.type)||project.kind==='office'&&(p.type==='desk'||p.type==='chair'||p.type==='shelving'&&interiorFor(p)?.front==='open'));
 const customShelfPositions=project.pieces.some(p=>p.shelfHeightsMm?.length);
 const exclusions={
  applianceSupplyExcluded:[...new Set((current.excludedItems??[]).filter(x=>!['wall-cladding','floating-media','dressing-island','shoe-storage','blind-corner-base','room-divider','platform-bed'].includes(x.type)).map(x=>x.type))],
  ...(current.excludedItems?.some(x=>x.type==='wall-cladding')?{claddingSupplyExcluded:true}:{}),
  ...(current.excludedItems?.some(x=>x.type==='floating-media')?{floatingMediaSupplyExcluded:true}:{}),
  ...(current.excludedItems?.some(x=>x.type==='dressing-island')?{dressingIslandSupplyExcluded:true}:{}),
  ...(current.excludedItems?.some(x=>x.type==='shoe-storage')?{shoeStorageSupplyExcluded:true}:{}),
  ...(current.excludedItems?.some(x=>x.type==='blind-corner-base')?{blindCornerSupplyExcluded:true}:{}),
  ...(current.excludedItems?.some(x=>x.type==='room-divider')?{roomDividerSupplyExcluded:true}:{}),
  ...(current.excludedItems?.some(x=>x.type==='platform-bed')?{platformBedSupplyExcluded:true}:{}),
  unquotedSlidingFronts:!!current.unquotedFronts?.length,
  unquotedLighting:!!current.unquotedLighting?.length,
  ...(current.unquotedTableProfiles?.length?{unquotedTableProfiles:true}:{}),
  ...(current.unquotedSectionalHands?.length?{unquotedSectionalHands:true}:{}),
  ...(current.unquotedUpholsteryProfiles?.length?{unquotedUpholsteryProfiles:true}:{}),
  ...(current.unquotedGlazingProfiles?.length?{unquotedGlazingProfiles:true}:{}),
  ...(customShelfPositions?{unquotedShelfPositions:true}:{}),
  ...(current.unquotedDoorHinges?.length?{unquotedDoorHinges:true}:{}),
  ...(current.unquotedHandleSystems?.length?{unquotedHandleSystems:true}:{}),
  ...(current.unquotedRailPositions?.length?{unquotedRailPositions:true}:{}),
  ...(current.unquotedShelfThicknesses?.length?{unquotedShelfThicknesses:true}:{}),
  ...(current.unquotedDrawerOpeningHeights?.length?{unquotedDrawerOpeningHeights:true}:{}),
  ...(current.unquotedPartitions?.length?{unquotedPartitions:true}:{}),
  ...(current.unquotedBackThicknesses?.length?{unquotedBackThicknesses:true}:{}),
  ...(current.unquotedPlinths?.length?{unquotedPlinths:true}:{}),
  unquotedFurnishing
 };
 const options=[];
 for(const targetFinish of ['white','sand','oak']){
  let rows=pool.filter(x=>FINISHES[x.finish]>FINISHES[targetFinish]),candidateScope=scope,candidateSource;
  // Scope is target-specific: a 14-piece kitchen may have only three walnut
  // pieces that actually become cheaper in oak. Do not truncate a group.
  if(rows.length>12){
   const g=Object.keys(FINISHES).map(f=>({finish:f,rows:rows.filter(x=>x.finish===f)})).filter(g=>g.rows.length&&g.rows.length<=12).sort((a,b)=>b.rows.length-a.rows.length||FINISHES[b.finish]-FINISHES[a.finish])[0];
   if(!g)continue;rows=g.rows;candidateScope='same-finish-cabinet-group';candidateSource=g.finish;
  }
  const indices=new Set(rows.map(x=>x.i));
  if(!indices.size)continue;
  const proposal={...project,pieces:project.pieces.map((p,i)=>indices.has(i)?{...p,finish:targetFinish}:p)};
  const quote=estimate(proposal),components=[...indices].filter(i=>quote.items[i].amount<current.items[i].amount).map(i=>'component-'+(i+1));
  // Omitting a zero-cent line changes neither the candidate subtotal nor the
  // exact alias set that needs a material change to realize that saving.
  const savingJOD=cents(current.total-quote.total);if(!components.length||savingJOD<=0)continue;
  const quoteIncomplete=!!(quote.unquotedFronts?.length||quote.unquotedLighting?.length||quote.unquotedTableProfiles?.length||quote.unquotedSectionalHands?.length||quote.unquotedUpholsteryProfiles?.length||quote.unquotedGlazingProfiles?.length||quote.excludedItems?.length||unquotedFurnishing||customShelfPositions||quote.unquotedDoorHinges?.length||quote.unquotedHandleSystems?.length||quote.unquotedRailPositions?.length||quote.unquotedShelfThicknesses?.length||quote.unquotedDrawerOpeningHeights?.length||quote.unquotedPartitions?.length||quote.unquotedBackThicknesses?.length||quote.unquotedPlinths?.length);
  const pricedSubtotalUnderTarget=quote.total<=focus.budgetJOD;
  options.push({targetFinish,provisional:true,scope:candidateScope,...(candidateSource?{sourceFinish:candidateSource}:{}),components,pricedSubtotalJOD:quote.total,savingJOD,pricedScopeGapJOD:gap(quote.total,focus.budgetJOD),quoteIncomplete,budgetFitKnown:!quoteIncomplete,pricedScopeWithinTarget:quoteIncomplete?null:pricedSubtotalUnderTarget,pricedSubtotalUnderTarget});
 }
 if(!options.length)return null;
 return {scope,exclusions,options,instruction:'Optional same-geometry priced-scope comparisons only. Precisely the listed aliases have a lower demo line price; all other finishes, dimensions, fittings, worktops, manual lighting, openings and IDs stay unchanged. A same-finish-cabinet-group is a bounded subset, never all cabinets. Do not assume consent or substitute a requested material; choose only if the latest request allows it. Apply exact separate finish update edits only, not layout replacement. These are demo subtotals, never full furnished-room budgets; supply, site work, unquoted hardware, furnishings and installation remain excluded. Recompute proposal quote after all actual edits.'};
}


// Same-footprint actual worktop demo pricing. The material may change only
// if explicitly requested/allowed; thickness, cutout and every other
// component field remain exact. This is guidance, never a model decision.
export function worktopCostOptions(project,designContext){
 return buildWorktopCostOptions(project,designContext);
}
function buildWorktopCostOptions(project,designContext,knownQuote){
 const focus=validateDesignContext(project,designContext);
 if(!focus||!own(focus,'budgetJOD')||!Array.isArray(project?.pieces)||!project.pieces.length)return null;
 const eligible=project.pieces.map((p,i)=>({p,i,worktop:worktopFor(p)})).filter(x=>x.worktop&&x.p.type!=='blind-corner-base');
 const selected=own(focus,'selectedComponentIndex'),pool=selected?eligible.filter(x=>x.i===focus.selectedComponentIndex):eligible;
 const scope=selected?'selected-component':'all-eligible-worktops';
 if(!pool.length)return null;
 const current=knownQuote??estimate(project);
 const unquotedFurnishing=project.pieces.some(p=>['bed','platform-bed','tv','media-wall','floating-media'].includes(p.type)||project.kind==='office'&&(p.type==='desk'||p.type==='chair'||p.type==='shelving'&&interiorFor(p)?.front==='open'));
 const exclusions={
  applianceSupplyExcluded:[...new Set((current.excludedItems??[]).filter(x=>!['wall-cladding','floating-media','dressing-island','shoe-storage','blind-corner-base','room-divider','platform-bed'].includes(x.type)).map(x=>x.type))],
  ...(current.excludedItems?.some(x=>x.type==='wall-cladding')?{claddingSupplyExcluded:true}:{}),
  ...(current.excludedItems?.some(x=>x.type==='floating-media')?{floatingMediaSupplyExcluded:true}:{}),
  ...(current.excludedItems?.some(x=>x.type==='dressing-island')?{dressingIslandSupplyExcluded:true}:{}),
  ...(current.excludedItems?.some(x=>x.type==='shoe-storage')?{shoeStorageSupplyExcluded:true}:{}),
  ...(current.excludedItems?.some(x=>x.type==='blind-corner-base')?{blindCornerSupplyExcluded:true}:{}),
  ...(current.excludedItems?.some(x=>x.type==='room-divider')?{roomDividerSupplyExcluded:true}:{}),
  ...(current.excludedItems?.some(x=>x.type==='platform-bed')?{platformBedSupplyExcluded:true}:{}),
  unquotedSlidingFronts:!!current.unquotedFronts?.length,
  unquotedLighting:!!current.unquotedLighting?.length,
  ...(current.unquotedTableProfiles?.length?{unquotedTableProfiles:true}:{}),
  ...(current.unquotedSectionalHands?.length?{unquotedSectionalHands:true}:{}),
  ...(current.unquotedUpholsteryProfiles?.length?{unquotedUpholsteryProfiles:true}:{}),
  ...(current.unquotedGlazingProfiles?.length?{unquotedGlazingProfiles:true}:{}),
  ...(current.unquotedShelfPositions?.length?{unquotedShelfPositions:true}:{}),
  ...(current.unquotedDoorHinges?.length?{unquotedDoorHinges:true}:{}),
  ...(current.unquotedHandleSystems?.length?{unquotedHandleSystems:true}:{}),
  ...(current.unquotedRailPositions?.length?{unquotedRailPositions:true}:{}),
  ...(current.unquotedShelfThicknesses?.length?{unquotedShelfThicknesses:true}:{}),
  ...(current.unquotedDrawerOpeningHeights?.length?{unquotedDrawerOpeningHeights:true}:{}),
  ...(current.unquotedPartitions?.length?{unquotedPartitions:true}:{}),
  ...(current.unquotedBackThicknesses?.length?{unquotedBackThicknesses:true}:{}),
  ...(current.unquotedPlinths?.length?{unquotedPlinths:true}:{}),
  unquotedFurnishing
 };
 const options=[];
 // Granite is the highest demo rate; only two genuine lower materials can
 // save money. Preserve each individual slab thickness; no forced uniformity.
 for(const targetMaterial of ['laminate','quartz']){
  let rows=pool.filter(x=>WORKTOP_MATERIALS[x.worktop.material]>WORKTOP_MATERIALS[targetMaterial]),candidateScope=scope,sourceMaterial;
  if(rows.length>12){
   const g=Object.keys(WORKTOP_MATERIALS).map(material=>({material,rows:rows.filter(x=>x.worktop.material===material)})).filter(g=>g.rows.length&&g.rows.length<=12).sort((a,b)=>b.rows.length-a.rows.length||WORKTOP_MATERIALS[b.material]-WORKTOP_MATERIALS[a.material])[0];
   if(!g)continue;rows=g.rows;candidateScope='same-material-worktop-group';sourceMaterial=g.material;
  }
  if(!rows.length)continue;
  const proposed=new Map(rows.map(x=>[x.i,{material:targetMaterial,thicknessMm:x.worktop.thicknessMm}]));
  const candidate={...project,pieces:project.pieces.map((p,i)=>proposed.has(i)?{...p,worktop:proposed.get(i)}:p)};
  let quote;try{quote=estimate(candidate);}catch{continue;}
  const changes=rows.filter(x=>quote.items[x.i].amount<current.items[x.i].amount).map(x=>({component:'component-'+(x.i+1),worktop:proposed.get(x.i)}));
  const savingJOD=cents(current.total-quote.total);
  if(!changes.length||savingJOD<=0)continue;
  const quoteIncomplete=!!(quote.unquotedFronts?.length||quote.unquotedLighting?.length||quote.unquotedTableProfiles?.length||quote.unquotedSectionalHands?.length||quote.unquotedUpholsteryProfiles?.length||quote.unquotedGlazingProfiles?.length||quote.excludedItems?.length||unquotedFurnishing||quote.unquotedShelfPositions?.length||quote.unquotedDoorHinges?.length||quote.unquotedHandleSystems?.length||quote.unquotedRailPositions?.length||quote.unquotedShelfThicknesses?.length||quote.unquotedDrawerOpeningHeights?.length||quote.unquotedPartitions?.length||quote.unquotedBackThicknesses?.length||quote.unquotedPlinths?.length);
  const pricedSubtotalUnderTarget=quote.total<=focus.budgetJOD;
  options.push({targetMaterial,provisional:true,scope:candidateScope,...(sourceMaterial?{sourceMaterial}:{}),changes,pricedSubtotalJOD:quote.total,savingJOD,pricedScopeGapJOD:gap(quote.total,focus.budgetJOD),quoteIncomplete,budgetFitKnown:!quoteIncomplete,pricedScopeWithinTarget:quoteIncomplete?null:pricedSubtotalUnderTarget,pricedSubtotalUnderTarget});
 }
 if(!options.length)return null;
 return {scope,exclusions,options,instruction:'Optional exact same-footprint worktop comparisons: apply only the listed component aliases and exact material/thickness pairs through ordinary worktop update edits, if the latest request permits a material substitution. A same-material-worktop-group is a bounded subset, not an entire run; preserve coordinated continuous surfaces unless the user explicitly wants contrast. Never override a requested material or thickness, pretend these are equivalent supplier products, alter slab/cabinet geometry, cutouts, other fittings or layout, or automatically add savings from separate finish comparisons. Reprice all actual edits together. These are provisional demo subtotals only; neither heat/water suitability nor installation, supplier specifications or full budget fit is certified.'};
}

// Questions are deliberately bounded, plain single questions, not executable
// operations, links, a substitute quote, or claims of completed work.
export function validateClarification(question){
  if(typeof question!=='string'||question.trim().length<8||question.length>300||
     /[\x00-\x1f\x7f<>]|https?:|www\.|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b|(?:\d[\d\s().+-]{7,}\d)/iu.test(question)||
     !/[?؟]$/u.test(question.trim())||(question.match(/[?؟]/gu)||[]).length!==1||
     /\b(?:phone|email|home address|full name|contact details|password|credentials?|api key|national id)\b|رقم الهاتف|رقم الجوال|البريد الإلكتروني|عنوان المنزل|الاسم الكامل|كلمة المرور|رقم الهوية/iu.test(question)||
     /\p{Sc}|(?:\d\s*(?:JOD|USD|EUR|دينار|دنانير|دولار|يورو)|(?:JOD|USD|EUR)\s*\d)/iu.test(question)||
     /\b(?:guarantee[d]?|approved|successfully|manufacturing-ready|installed|applied)\b|معتمد|تم التنفيذ|جاهز للتصنيع/iu.test(question))fail('invalid clarification question');
  return question.trim();
}
/**
 * Build one server-owned tool schema and a minimal design context.
 * Project names, project IDs, customer data, price overrides and supplier
 * information are never placed in model context. Model-visible component
 * identifiers are opaque positional aliases, not user-controlled record IDs.
 * The trusted relay, not the model, binds a validated output to its snapshot.
 */
// Qualitative consultation only; never substitute a quote or certification.
export function validateAdvisory(answer){
 if(typeof answer!=='string'||answer.trim().length<8||answer.length>700||/[\p{N}\p{Sc}\x00-\x1f\x7f<>]/u.test(answer)||
 /https?:|www\.|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|\b(?:jod|usd|eur|dinar[s]?|dollar[s]?|price[s]?|cost[s]?|budget|affordable|guarantee[d]?|certified|approved|installed|applied|manufacturing-ready|password|credentials?|phone|email|contact details|full name|home address)\b|دينار|دولار|ميزاني|تكلف|سعر|أسعار|معتمد|مضمون|تم التنفيذ|جاهز للتصنيع|رقم الهاتف|البريد الإلكتروني|الاسم الكامل|كلمة المرور/iu.test(answer))fail('invalid design advisory');
 return answer.trim();
}
export function proposalContract(project,{allowRoomChange=false,allowRemove=false,compareLayouts=false}={},designContext){
  if(typeof allowRoomChange!=='boolean'||typeof allowRemove!=='boolean'||typeof compareLayouts!=='boolean'||compareLayouts&&allowRoomChange||validate(project).length)fail('invalid trusted scope or project');
  const snapshot=structuredClone(project),revision=projectRevision(snapshot),focus=validateDesignContext(snapshot,designContext);
  // Keep context comfortably below the old relay's byte cap. Larger scenes
  // need a deliberately scoped selection, not silent truncation of geometry.
  if(snapshot.pieces.length>80)fail('select a smaller design before requesting AI');
  const aliases=new Map(snapshot.pieces.map((p,i)=>['component-'+(i+1),p.id]));
  const ids=[...aliases.keys()];
  const prepared=(allowRemove||!ids.length)?prepareLayoutValidation(snapshot):null;
  const candidates=prepared?.candidates??[];
  if(compareLayouts&&(!prepared||new Set(candidates.map(c=>c.topology)).size<3))fail('not enough distinct measured layouts to compare');

  const layoutIds=[...new Set(candidates.flatMap(c=>c.componentAliases.map(a=>a.alias)))];
  const allIds=[...ids,...layoutIds];
  const operations=['add',...(allIds.length?['update']:[]),...(allowRemove&&ids.length?['remove']:[]),...(allowRoomChange?['room']:[])];
  const piece=obj({type:{type:'string',enum:CATALOG.filter(c=>!['wall-cladding','floating-media','dressing-island','shoe-storage','blind-corner-base','room-divider','platform-bed'].includes(c.type)).map(c=>c.type)},...fields},
    ['type','w','d','h','x','z','rotation','finish']);
  const edit=obj({op:{type:'string',enum:operations},...(allIds.length?{id:{type:'string',enum:allIds}}:{}),piece,patch:obj(fields)},['op']);
  const tool={type:'function',function:{name:'propose_design',
    description:'Qualitative questions: advisory text only, empty edits and explanation, no layoutCandidate or clarification. Ground in the measured model, no numbers, prices, guarantees or unsupported supplier claims. Propose, never apply, editable changes using supported components/finishes and whole millimetres. Add uses piece; update uses an existing component id and patch. For a supported cabinet, interior is optional but if present supply all five exact fields; preserve the other interior settings, never invent panel thickness or storage beyond the measured cabinet. Sliding and sliding-mirror fronts are actual wardrobe-only configurations, minimum width twelve hundred mm and depth six hundred mm, no drawers, exact eighteen mm panels. Choose only when explicitly requested. Never remove existing drawers to enable sliding within this proposal; ask whether a separately reviewed drawer change is desired. Sliding hardware and mirror/front surcharge are unquoted; do not claim total price or budget fit. Do not attach an interior to other furniture. Preserve fixed desk, console and vanity drawer clearances. Lighting is manual-only. For a supported worktop use exact material and thickness, keeping the overall piece height. Measured doors/windows are immutable; remove uses existing id only if authorized; room uses only authorized measured dimensions. Max twelve edits; thirty-two only for distinct finish-only updates on the current layout. Read the actual currentDesign and layoutGeometries program summaries and supported stylePlaybook. Select a complete, deliberate functional composition for full-room requests when it fits; prefer a coherent palette and focal element over disconnected furniture. Compare only measured constraints and genuine supported zones, not invented scores. If measured layout candidates are available and a complete room is requested, select one opaque layoutCandidate and use edits only for optional refinements to its own selected-piece-N component aliases from the corresponding measured geometry rows (add or update, no room changes); edits may then be empty. A selected hanging-shelves layout must preserve actual zero drawers, long hanging and shelves; a drawer-rich layout must retain drawers. A selected sliding frontPreference must retain that exact front type on every wardrobe in its measured layout and keep zero drawers. Do not select a layout for an ordinary follow-up edit. If essential ambiguity prevents a safe useful proposal, return one concise clarification question in the latest user language in the clarification field, with an empty edits array and an empty explanation string; do not include a layoutCandidate. Do not ask for details already provided, ordinary price/finish refinements, names, contacts or private information. Otherwise explanation must describe design intent only without prices, numbers, manufacturing approval or success claims.',
    parameters:obj({edits:{type:'array',maxItems:MAX_FINISH_ONLY_EDITS,items:edit},explanation:{type:'string'},clarification:{type:'string'},advisory:{type:'string'},...(candidates.length?{layoutCandidate:{type:'string',enum:candidates.map(c=>c.id)}}:{}),
      ...(compareLayouts?{options:{type:'array',description:'Three distinct measured layouts in preference order; each may include up to four exact refinements. Recommendation first. No palette-only duplicates.',minItems:3,maxItems:3,items:obj({layoutCandidate:{type:'string',enum:candidates.map(c=>c.id)},edits:{type:'array',maxItems:4,items:edit},explanation:{type:'string'}},['layoutCandidate','edits','explanation'])}}:{})},['edits','explanation'])}};
  if(compareLayouts)tool.function.description+=' This is an explicitly authorized comparison. Return options with exactly three distinct measured topologies, recommendation first, each with its own layoutCandidate, zero to four exact refinements and a short design rationale. Top-level edits must be empty and explanation empty. Do not select three palette variants of one geometry. If the brief cannot honestly be satisfied, use advisory or clarification instead.';

  const actualRoomReview=(['living','office','entryway','laundry'].includes(snapshot.kind)||snapshot.pieces.some(p=>['room-divider','platform-bed'].includes(p.type)))&&snapshot.pieces.length?reviewProject(snapshot):null;
  const livingAccess=snapshot.kind==='living'&&actualRoomReview?actualRoomReview.clearances.filter(c=>['SEATING_FRONT_ACCESS','STORAGE_FRONT_ACCESS'].includes(c.code)).map(c=>{
    const i=snapshot.pieces.findIndex(p=>p.id===c.pieceId);
    return {component:ids[i],side:c.direction,gapMm:c.mm,targetMm:c.code==='SEATING_FRONT_ACCESS'?500:snapshot.pieces[i].type==='console'?REVIEW_THRESHOLDS.livingConsoleAccessMm:REVIEW_THRESHOLDS.livingStorageAccessMm,kind:c.code};
  }):null;
  const officeAccess=snapshot.kind==='office'&&actualRoomReview?actualRoomReview.clearances.filter(c=>['OFFICE_DESK_FRONT_ACCESS','OFFICE_CHAIR_REAR_ACCESS','OFFICE_STORAGE_FRONT_ACCESS','SEATING_FRONT_ACCESS','WARDROBE_FRONT_ACCESS'].includes(c.code)).map(c=>{
    const i=snapshot.pieces.findIndex(p=>p.id===c.pieceId),desk=ids[snapshot.pieces.findIndex(p=>p.id===c.deskId)];
    const target=c.code==='OFFICE_CHAIR_REAR_ACCESS'?800:c.code==='OFFICE_DESK_FRONT_ACCESS'?REVIEW_THRESHOLDS.officeDeskAccessMm:c.code==='OFFICE_STORAGE_FRONT_ACCESS'?snapshot.pieces[i].type==='console'?REVIEW_THRESHOLDS.officeConsoleAccessMm:REVIEW_THRESHOLDS.officeStorageAccessMm:c.code==='SEATING_FRONT_ACCESS'?REVIEW_THRESHOLDS.seatingAccessMm:REVIEW_THRESHOLDS.wardrobeAccessMm;
    return {component:ids[i],...(desk?{desk}:{}),side:c.direction,gapMm:c.mm,targetMm:target,kind:c.code};
  }):null;
  const officeErgonomicAdvisories=snapshot.kind==='office'&&actualRoomReview?actualRoomReview.checks.filter(c=>['OFFICE_DESK_ERGONOMICS','OFFICE_CHAIR_ERGONOMICS'].includes(c.code)).map(c=>({component:ids[snapshot.pieces.findIndex(p=>p.id===c.pieceId)],metric:c.direction,valueMm:c.valueMm,targetMm:c.thresholdMm,kind:c.code})):null;
  const entrywayAccess=snapshot.kind==='entryway'&&actualRoomReview?actualRoomReview.clearances.filter(c=>['ENTRY_STORAGE_FRONT_ACCESS','ENTRY_CONSOLE_FRONT_ACCESS','ENTRY_BENCH_FRONT_ACCESS','WARDROBE_FRONT_ACCESS'].includes(c.code)).map(c=>{
    const target=c.code==='ENTRY_STORAGE_FRONT_ACCESS'?REVIEW_THRESHOLDS.entryStorageAccessMm:c.code==='ENTRY_CONSOLE_FRONT_ACCESS'?800:c.code==='ENTRY_BENCH_FRONT_ACCESS'?600:REVIEW_THRESHOLDS.wardrobeAccessMm;
    return {component:ids[snapshot.pieces.findIndex(p=>p.id===c.pieceId)],side:c.direction,gapMm:c.mm,targetMm:target,kind:c.code};
  }):null;
  const laundryAccess=snapshot.kind==='laundry'&&actualRoomReview?actualRoomReview.clearances.filter(c=>c.code==='LAUNDRY_FRONT_ACCESS').map(c=>({component:ids[snapshot.pieces.findIndex(p=>p.id===c.pieceId)],side:c.direction,gapMm:c.mm,targetMm:900})):null;
  const conceptDrawers=type=>snapshot.pieces.flatMap((p,i)=>{
    if(p.type!==type)return [];
    const operation=cabinetOperationClearance(snapshot,p.id,{door:0,drawer:1});
    if(!operation.drawers.length)return [];
    return [{component:ids[i],drawers:operation.drawers.map(d=>({part:d.part,maxExtensionMm:d.maxExtensionMm})),
      warnings:operation.warnings.map(w=>{
        const component=ids[snapshot.pieces.findIndex(p=>p.id===w.targetId)],opening=(snapshot.room.features??[]).findIndex(f=>f.id===w.targetId),column=(snapshot.room.columns??[]).findIndex(c=>c.id===w.targetId);
        return {part:w.part,code:w.code,target:w.code==='POSSIBLE_OPENING_SWEEP'&&opening>=0?'opening-'+(opening+1):w.targetId==='@missing-corner'&&snapshot.room.notch?'missing-corner':column>=0?'column-'+(column+1):component??'room-boundary',...(Number.isFinite(w.obstructedTravelMm)?{obstructedTravelMm:w.obstructedTravelMm}:{})};
      })}];
  });
  const diningSeats=snapshot.kind==='dining'&&snapshot.pieces.length?diningLayoutReview(snapshot.pieces,snapshot.room):null;
  const manualHingeOperations=snapshot.pieces.flatMap((p,i)=>{
    if(!own(p,'doorHinge'))return [];
    const plan=cabinetOperationPlan(p,{door:1}),leaf=plan.doors[0];
    if(!leaf)return [];
    const warnings=cabinetOperationClearance(snapshot,p.id,{door:1,drawer:0}).warnings.map(w=>{
      const component=ids[snapshot.pieces.findIndex(x=>x.id===w.targetId)],opening=(snapshot.room.features??[]).findIndex(f=>f.id===w.targetId),column=(snapshot.room.columns??[]).findIndex(c=>c.id===w.targetId);
      return {part:w.part,code:w.code,target:w.code==='POSSIBLE_OPENING_SWEEP'&&opening>=0?'opening-'+(opening+1):w.targetId==='@missing-corner'&&snapshot.room.notch?'missing-corner':column>=0?'column-'+(column+1):component??'room-boundary'};
    });
    return [{component:ids[i],side:p.doorHinge,localPivotXmm:leaf.pivotX,localPivotZmm:leaf.pivotZ,warnings}];
  });
  const deskDrawerConcepts=conceptDrawers('desk'),consoleDrawerConcepts=conceptDrawers('console'),vanityDrawerConcepts=conceptDrawers('vanity');
  const wallMounts=snapshot.pieces.flatMap((p,i)=>{if(p.type!=='wall')return [];const r=wallMountingDimensions(snapshot.room,p,snapshot.pieces);return [{component:ids[i],rearSide:r.rearSide,rearWidthMm:r.rearWidthMm,contactMm:r.contactMm,nearestRearGapMm:r.nearestRearRun?.gapMm??null,nearestBelowGapMm:r.nearestBelow?.gapMm??null,lowerMm:r.lowerMm,upperMm:r.upperMm,structuralApproval:false,installationQuoted:false}];});
  const currentEstimate=actualRoomReview?.estimate??estimate(snapshot);
  const currentUnquoted=(currentEstimate.unquotedFronts??[]).map(x=>({component:ids[snapshot.pieces.findIndex(p=>p.id===x.id)],front:x.front,reason:x.reason}));
  const currentUnquotedLighting=(currentEstimate.unquotedLighting??[]).map(x=>({component:ids[snapshot.pieces.findIndex(p=>p.id===x.id)],lighting:x.lighting,reason:x.reason}));
  const currentUnquotedTableProfiles=(currentEstimate.unquotedTableProfiles??[]).map(x=>({component:ids[snapshot.pieces.findIndex(p=>p.id===x.id)],tableProfile:x.tableProfile,reason:x.reason}));
  const currentUnquotedSectionalHands=(currentEstimate.unquotedSectionalHands??[]).map(x=>({component:ids[snapshot.pieces.findIndex(p=>p.id===x.id)],sectionalHand:x.sectionalHand,reason:x.reason}));
  const currentUnquotedUpholsteryProfiles=(currentEstimate.unquotedUpholsteryProfiles??[]).map(x=>({component:ids[snapshot.pieces.findIndex(p=>p.id===x.id)],upholsteryProfile:x.upholsteryProfile,reason:x.reason}));
  const currentUnquotedGlazingProfiles=(currentEstimate.unquotedGlazingProfiles??[]).map(x=>({component:ids[snapshot.pieces.findIndex(p=>p.id===x.id)],glazingProfile:x.glazingProfile,reason:x.reason}));
  const customShelfPositions=snapshot.pieces.flatMap((p,i)=>p.shelfHeightsMm?.length?[{component:ids[i],shelfHeightsMm:p.shelfHeightsMm}]:[]);
  const laundryAppliances=snapshot.pieces.flatMap((p,i)=>['washer-space','dryer-space'].includes(p.type)?[{component:ids[i],type:p.type}]:[]);
  const customDoorHinges=(currentEstimate.unquotedDoorHinges??[]).map(x=>({component:ids[snapshot.pieces.findIndex(p=>p.id===x.id)],doorHinge:x.doorHinge,reason:x.reason}));
  const customHandleSystems=(currentEstimate.unquotedHandleSystems??[]).map(x=>({component:ids[snapshot.pieces.findIndex(p=>p.id===x.id)],handleSystem:x.handleSystem,reason:x.reason}));
  const customRails=(currentEstimate.unquotedRailPositions??[]).map(x=>({component:ids[snapshot.pieces.findIndex(p=>p.id===x.id)],railHeightMm:x.railHeightMm,reason:x.reason}));
  const customThicknesses=(currentEstimate.unquotedShelfThicknesses??[]).map(x=>({component:ids[snapshot.pieces.findIndex(p=>p.id===x.id)],shelfThicknessMm:x.shelfThicknessMm,reason:x.reason}));
  const customDrawerOpenings=(currentEstimate.unquotedDrawerOpeningHeights??[]).map(x=>({component:ids[snapshot.pieces.findIndex(p=>p.id===x.id)],drawerOpeningHeightsMm:x.drawerOpeningHeightsMm,reason:x.reason}));
  const customPartitions=(currentEstimate.unquotedPartitions??[]).map(x=>({component:ids[snapshot.pieces.findIndex(p=>p.id===x.id)],partitionCenterMm:x.partitionCenterMm,reason:x.reason}));
  const customBackThicknesses=(currentEstimate.unquotedBackThicknesses??[]).map(x=>({component:ids[snapshot.pieces.findIndex(p=>p.id===x.id)],backThicknessMm:x.backThicknessMm,reason:x.reason}));
  const customPlinths=(currentEstimate.unquotedPlinths??[]).map(x=>({component:ids[snapshot.pieces.findIndex(p=>p.id===x.id)],plinthHeightMm:x.plinthHeightMm,reason:x.reason}));
  const manualCladdings=snapshot.pieces.flatMap((p,i)=>{if(p.type!=='wall-cladding')return [];const plan=claddingPlan(p),wall=claddingWallContact(snapshot.room,p);return [{component:ids[i],wall:wall?.wall,wallId:wall?.id??wall?.wall,backingThicknessMm:plan.backingThicknessMm,slatThicknessMm:plan.slatThicknessMm,slatCount:plan.slatCount,reason:'FLUTED_CLADDING_SUPPLY_AND_INSTALLATION_UNQUOTED'}];});
  const manualFloatingMedia=snapshot.pieces.flatMap((p,i)=>{if(p.type!=='floating-media')return [];const wall=rearWallContact(snapshot.room,p);return [{component:ids[i],wall:wall?.wall,wallId:wall?.id??wall?.wall,lowerMm:p.y,upperMm:p.y+p.h,reason:'FLOATING_MEDIA_SUPPLY_AND_INSTALLATION_UNQUOTED'}];});
  const manualDressingIslands=snapshot.pieces.flatMap((p,i)=>p.type==='dressing-island'?[{component:ids[i],directionalGapsMm:dressingIslandGaps(snapshot,p),targetMm:900,reason:'DRESSING_ISLAND_SUPPLY_AND_INSTALLATION_UNQUOTED'}]:[]);
  const manualShoeStorage=snapshot.pieces.flatMap((p,i)=>{if(p.type!=='shoe-storage')return [];const plan=shoeStoragePlan(p);return [{component:ids[i],front:plan.front,shelfCount:plan.shelfCount,shelfThicknessMm:plan.shelfThicknessMm,shelfDepthMm:plan.shelfDepthMm,minClearGapMm:plan.minClearGapMm,targetFrontMm:800,reason:'SHOE_STORAGE_SUPPLY_AND_INSTALLATION_UNQUOTED'}];});
  const manualBlindCorners=snapshot.pieces.flatMap((p,i)=>{if(p.type!=='blind-corner-base')return [];const a=blindCornerPlan(p);return [{component:ids[i],accessBayWidthMm:a.accessBayWidthMm,accessDoorWidthMm:a.accessDoorWidthMm,blindFrontWidthMm:a.blindFrontWidthMm,shelfCount:a.shelfCount,targetFrontMm:900,blindReachVerified:false,reason:'BLIND_CORNER_BASE_SUPPLY_AND_INSTALLATION_UNQUOTED'}];});
  const manualRoomDividers=snapshot.pieces.flatMap((p,i)=>{if(p.type!=='room-divider')return [];const plan=roomDividerPlan(p);return [{component:ids[i],shelfLevels:plan.shelfLevels,leftClearMm:plan.leftClearMm,rightClearMm:plan.rightClearMm,shelfDepthMm:plan.shelfDepthMm,minClearGapMm:plan.minClearGapMm,openBothFaces:true,faceAccess:actualRoomReview.clearances.filter(c=>c.pieceId===p.id&&['ROOM_DIVIDER_FRONT_ACCESS','ROOM_DIVIDER_REAR_ACCESS'].includes(c.code)).map(c=>({side:c.direction,gapMm:c.mm,targetMm:900,kind:c.code})),structuralApproval:false,reason:'ROOM_DIVIDER_SUPPLY_AND_INSTALLATION_UNQUOTED'}];});
  const manualPlatformBeds=snapshot.pieces.flatMap((p,i)=>{if(p.type!=='platform-bed')return [];const a=platformBedPlan(p);return [{component:ids[i],headboard:false,overallHeightMm:a.overallHeightMm,baseHeightMm:a.baseHeightMm,mattressWidthMm:a.mattressWidthMm,mattressDepthMm:a.mattressDepthMm,mattressHeightMm:a.mattressHeightMm,access:actualRoomReview.clearances.filter(c=>c.pieceId===p.id&&['BED_SIDE_ACCESS','BED_FOOT_ACCESS'].includes(c.code)).map(c=>({side:c.direction,gapMm:c.mm,targetMm:600,kind:c.code})),structuralApproval:false,reason:'PLATFORM_BED_SUPPLY_AND_INSTALLATION_UNQUOTED'}];});
  const quoteIncomplete=manualPlatformBeds.length>0||manualRoomDividers.length>0||manualBlindCorners.length>0||manualShoeStorage.length>0||manualDressingIslands.length>0||manualFloatingMedia.length>0||manualCladdings.length>0||customPlinths.length>0||customBackThicknesses.length>0||customPartitions.length>0||customDrawerOpenings.length>0||customThicknesses.length>0||customRails.length>0||customHandleSystems.length>0||customDoorHinges.length>0||laundryAppliances.length>0||customShelfPositions.length>0||currentUnquoted.length>0||currentUnquotedLighting.length>0||currentUnquotedTableProfiles.length>0||currentUnquotedSectionalHands.length>0||currentUnquotedUpholsteryProfiles.length>0||currentUnquotedGlazingProfiles.length>0;
  const finishCostComparison=focus?buildFinishCostOptions(snapshot,focus,currentEstimate):null;
  const worktopCostComparison=focus?buildWorktopCostOptions(snapshot,focus,currentEstimate):null;
  const unquotedScope={...(manualPlatformBeds.length?{platformBedSupplyExcluded:true,unquotedPlatformBeds:manualPlatformBeds}:{}),...(manualRoomDividers.length?{roomDividerSupplyExcluded:true,unquotedRoomDividers:manualRoomDividers}:{}),...(manualBlindCorners.length?{blindCornerSupplyExcluded:true,unquotedBlindCorners:manualBlindCorners}:{}),...(manualShoeStorage.length?{shoeStorageSupplyExcluded:true,unquotedShoeStorage:manualShoeStorage}:{}),...(manualDressingIslands.length?{dressingIslandSupplyExcluded:true,unquotedDressingIslands:manualDressingIslands}:{}),...(manualFloatingMedia.length?{floatingMediaSupplyExcluded:true,unquotedFloatingMedia:manualFloatingMedia}:{}),...(manualCladdings.length?{claddingSupplyExcluded:true,unquotedCladding:manualCladdings}:{}),...(customPlinths.length?{unquotedPlinths:customPlinths}:{}),...(customBackThicknesses.length?{unquotedBackThicknesses:customBackThicknesses}:{}),...(customPartitions.length?{unquotedPartitions:customPartitions}:{}),...(customDrawerOpenings.length?{unquotedDrawerOpeningHeights:customDrawerOpenings}:{}),...(customThicknesses.length?{unquotedShelfThicknesses:customThicknesses}:{}),...(customRails.length?{unquotedRailPositions:customRails}:{}),...(customHandleSystems.length?{unquotedHandleSystems:customHandleSystems}:{}),...(customDoorHinges.length?{unquotedDoorHinges:customDoorHinges}:{}),...(laundryAppliances.length?{unquotedLaundryApplianceServices:laundryAppliances}:{}),...(customShelfPositions.length?{unquotedShelfPositions:customShelfPositions.map(x=>({...x,reason:'CUSTOM_SHELF_POSITION_MACHINING_UNQUOTED'}))}:{}),...(currentUnquoted.length?{unquotedSlidingFronts:currentUnquoted}:{}),...(currentUnquotedLighting.length?{unquotedLighting:currentUnquotedLighting}:{}),...(currentUnquotedTableProfiles.length?{unquotedTableProfiles:currentUnquotedTableProfiles}:{}),...(currentUnquotedSectionalHands.length?{unquotedSectionalHands:currentUnquotedSectionalHands}:{}),...(currentUnquotedUpholsteryProfiles.length?{unquotedUpholsteryProfiles:currentUnquotedUpholsteryProfiles}:{}),...(currentUnquotedGlazingProfiles.length?{unquotedGlazingProfiles:currentUnquotedGlazingProfiles}:{})};
  const context={kind:snapshot.kind,room:{w:snapshot.room.w,d:snapshot.room.d,h:snapshot.room.h,features:(snapshot.room.features||[]).map(({type,wall,offsetMm,widthMm,sillMm,heightMm},i)=>({id:'opening-'+(i+1),type,wall,offsetMm,widthMm,sillMm,heightMm})),...((snapshot.room.columns??[]).length?{columns:snapshot.room.columns.map(({x,z,w,d},i)=>({id:'column-'+(i+1),x,z,w,d}))}:{}),...((snapshot.room.utilities??[]).length?{utilities:snapshot.room.utilities.map(({type,wall,offsetMm,heightMm},i)=>({id:'utility-'+(i+1),type,wall,offsetMm,heightMm}))}:{}),...(snapshot.room.notch?{notch:{corner:snapshot.room.notch.corner,w:snapshot.room.notch.w,d:snapshot.room.notch.d}}:{})},pieces:snapshot.pieces.map((p,i)=>({
    id:ids[i],type:p.type,...(own(p,'plinthHeightMm')?{plinthHeightMm:p.plinthHeightMm}:{}),...(own(p,'backThicknessMm')?{backThicknessMm:p.backThicknessMm}:{}),...(own(p,'partitionCenterMm')?{partitionCenterMm:p.partitionCenterMm}:{}),...(own(p,'drawerOpeningHeightsMm')?{drawerOpeningHeightsMm:p.drawerOpeningHeightsMm}:{}),...(own(p,'shelfThicknessMm')?{shelfThicknessMm:p.shelfThicknessMm}:{}),...(own(p,'railHeightMm')?{railHeightMm:p.railHeightMm}:{}),...(own(p,'handleSystem')?{handleSystem:p.handleSystem}:{}),...(own(p,'doorHinge')?{doorHinge:p.doorHinge}:{}),...(own(p,'shelfHeightsMm')?{shelfHeightsMm:p.shelfHeightsMm}:{}),...(own(p,'lighting')?{lighting:p.lighting}:{}),...(own(p,'tableProfile')?{tableProfile:p.tableProfile}:{}),...(own(p,'sectionalHand')?{sectionalHand:p.sectionalHand}:{}),...(own(p,'upholsteryProfile')?{upholsteryProfile:p.upholsteryProfile}:{}),...(own(p,'glazingProfile')?{glazingProfile:p.glazingProfile}:{}),...Object.fromEntries(modelFields.filter(k=>!['interior','worktop'].includes(k)&&own(p,k)).map(k=>[k,p[k]])),...(INTERIOR_TYPES.includes(p.type)?{interior:interiorFor(p)}:{}),...(WORKTOP_TYPES.includes(p.type)?{worktop:worktopFor(p)}:{})
  })),catalogue:CATALOG.filter(c=>!['wall-cladding','floating-media','dressing-island','shoe-storage','blind-corner-base','room-divider','platform-bed'].includes(c.type)).map(({type,w,d,h,category,rate,priceStatus})=>({type,category,w,d,h,baselineDemoRateJOD:rate,...(priceStatus?{priceStatus}:{}),supportsInterior:INTERIOR_TYPES.includes(type),supportsWorktop:WORKTOP_TYPES.includes(type),...(type==='wardrobe'?{slidingFronts:{supported:SLIDING_FRONTS,minWidthMm:1200,minDepthMm:600,drawers:0,panelMm:18,priceStatus:'unquoted-sliding-front'}}:{})})),finishes:Object.keys(FINISHES),finishPriceMultipliers:FINISHES,
    ...(focus?{designContext:{
      ...(own(focus,'styleProfile')?{stylePreferences:styleProfileContext(focus.styleProfile)}:{}),
      ...(own(focus,'budgetJOD')?{targetBudgetJOD:focus.budgetJOD,currentPricedScopeGapJOD:gap(currentEstimate.total,focus.budgetJOD),
        currentPricedScopeWithinTarget:quoteIncomplete?null:currentEstimate.total<=focus.budgetJOD,
        ...(quoteIncomplete?{quoteIncomplete:true,pricedSubtotalUnderTarget:currentEstimate.total<=focus.budgetJOD,...unquotedScope}:{}),
        budgetInstruction:'Active budget is a priced-scope target, not permission to remove functionality or a full furnished-room quotation. Compare actual component estimates and keep the layout unless explicitly authorized. Sliding/front surcharge and manual lighting installation are unquoted; where present, subtotal gap is only a lower bound and budget fit is unknown.'}:{}),
      ...(finishCostComparison?{finishCostComparison}:{}),
      ...(worktopCostComparison?{worktopCostComparison}:{}),
      ...(own(focus,'selectedComponentIndex')?{selectedComponent:'component-'+(focus.selectedComponentIndex+1),
        selectionInstruction:'The selected component is current visual focus, not new permission. Resolve this/it/selected unit references to that exact alias when appropriate; preserve other components unless the latest request explicitly asks to change them.'}:{})
    }}:{}),
    currentDesign:{...designSummary(snapshot.kind,snapshot.pieces,snapshot.room),
      ...(wallMounts.length?{wallMounts,wallMountingInstruction:'Measured rear-edge contact only, not structural support or installation approval. Preserve or improve existing shortfalls; no newly floating wall cabinet, and maintain the 450 mm concept workspace gap above furniture beneath. Actual anchorage, backing and installation require qualified site verification.'}:{}),
      ...(manualHingeOperations.length?{manualHingeOperations}:{}),
      ...(deskDrawerConcepts.length?{deskDrawerConcepts,deskDrawerInstruction:'Integral desk drawer travel is a fixed concept envelope, not editable hardware or certified construction. Do not add interior fields to a desk; preserve or improve actual sweep clearance against furniture, measured openings and room boundaries.'}:{}),
      ...(vanityDrawerConcepts.length?{vanityDrawerConcepts,vanityDrawerInstruction:'Vanity drawers are fixed concept envelopes; deck/mirror stay fixed. No unsupported interior fields; preserve or improve sweep clearance. حافظ على خلوص الأدراج.'}:{}),
      ...(consoleDrawerConcepts.length?{consoleDrawerConcepts,consoleDrawerInstruction:'Integral console drawer travel is a fixed concept envelope, not editable hardware or certified construction. Do not add interior fields to a console; preserve or improve actual sweep clearance against furniture, measured openings and room boundaries.'}:{}),
      ...(diningSeats?{diningSeatAliases:diningSeats.chairs.map(({chairId,tableId,frontGapMm,rearGapMm})=>({chair:ids[snapshot.pieces.findIndex(p=>p.id===chairId)],table:tableId?ids[snapshot.pieces.findIndex(p=>p.id===tableId)]:null,frontGapMm,rearGapMm})),diningSeatInstruction:'Count only seats facing the table edge within the measured envelope rule. Rear gap target 600 mm is an advisory straight-line concept gap, not a verified route or chair movement; preserve or improve existing seating access and do not claim unsupported seat capacity.'}:{}),
      ...(livingAccess?.length?{livingConceptAccess:livingAccess,livingAccessInstruction:'Actual directional floor-envelope gaps, not a verified path; preserve or improve existing shortfalls, no new furniture or operation obstruction.'}:{}),
      ...(officeAccess?{officeConceptAccess:officeAccess,pairedWorkstations:officeAccess.filter(c=>c.kind==='OFFICE_CHAIR_REAR_ACCESS').length,officeErgonomicAdvisories,officeAccessInstruction:'Directional concept gaps and actual paired chair/desk aliases; preserve or improve existing shortfalls and ergonomic dimensions. No certified ergonomic, accessibility or installation claim.'}:{}),
      ...(laundryAccess?{laundryConceptAccess:laundryAccess,laundryAccessInstruction:'Measured directional 900 mm advisory working-front gaps. Preserve or improve current shortfalls; not a verified appliance door swing, maintenance clearance or connected accessible route.'}:{}),
      ...(entrywayAccess?{entrywayConceptAccess:entrywayAccess,entrywayAccessInstruction:'Actual directional furniture-front gaps, not a verified route. Preserve measured door reserves and improve or retain existing clearances without obstructing cabinet operation.'}:{}),
      pricedSubtotalJOD:currentEstimate.total,applianceSupplyExcluded:currentEstimate.excludedItems?.filter(x=>!['wall-cladding','floating-media','dressing-island','shoe-storage','blind-corner-base','room-divider','platform-bed'].includes(x.type)).map(x=>x.type)||[],
      componentAmountsJOD:currentEstimate.items.map((x,i)=>[ids[i],['wall-cladding','floating-media','dressing-island','shoe-storage','blind-corner-base','room-divider','platform-bed'].includes(x.type)?null:x.amount]),...(quoteIncomplete?{quoteIncomplete:true,...unquotedScope}:{})},
    designPolicy:DESIGN_POLICY,...(!candidates.length?{compositionBrief:compositionBrief(snapshot.kind,snapshot.pieces,ids)}:{}),stylePlaybook:STYLE_PLAYBOOK,stylePlaybookInstruction:'Suggestions only. Candidate geometry and actual finish/worktop rows remain authoritative; palette maps only recolour existing components. A suggested worktop must be selected through an exact supported edit, not assumed. Explicit user materials and measured constraints take precedence.',roomProgramme:programme[snapshot.kind]?.intent??'Use the measured project and explicit requested functional zones; do not invent unsupported components.',
    ...(laundryAppliances.length?{laundryApplianceInstruction:'Washer/dryer are editable non-stacked envelope allowances only; supply, manufacturer access, door movement, plumbing/drainage, power, ventilation and installation are unquoted. No complete budget fit, appliance specification or installation claim.'}:{}),
    ...(manualPlatformBeds.length?{manualPlatformBedInstruction:'Existing headboard-free platform bed is a protected manual component. No AI addition, update, removal or replacement. Preserve measured side and foot concept access and independent wall components. Bed, bedding, hardware, support and installation unquoted; no supplier, structural or load approval.'}:{}),
    ...(manualRoomDividers.length?{manualRoomDividerInstruction:'Existing two-sided open divider is a protected manual component. No AI addition, update, removal or replacement. Preserve measured front and rear concept gaps; no stability, load, anchorage or connected circulation approval. Supply and installation unquoted, not a free item.'}:{}),
    ...(manualBlindCorners.length?{manualBlindCornerInstruction:'Existing blind corner cabinet is a protected manually selected floor component with fixed blind panel and one actual access leaf. Preserve exact position, worktop, interior, hinge and real 900 mm concept access-bay front gap; no AI additions, changes, removal or whole-room replacement. Preserve or improve directional shortfalls and avoid new modeled door obstruction. Supply, worktop, hardware and installation are unquoted, not free; no carousel, actual reach, joining filler or installation approval.'}:{}),
    ...(manualShoeStorage.length?{manualShoeStorageInstruction:'Existing shoe storage is a protected manually placed level-shelf cabinet. Preserve exact geometry, front, shelves and 800 mm concept front access; no AI additions, changes, removal or layout replacement. Preserve or improve existing directional shortfalls and avoid new modeled door obstruction. Actual boards, cabinet hardware and installation are unquoted; shoe capacity, ventilation, specialized fittings and load are not certified or specified. Never a free item.'}:{}),
    ...(manualDressingIslands.length?{manualDressingIslandInstruction:'Existing dressing island is a protected manually selected single-front cabinet with actual drawer configuration and four directional 900 mm concept gaps. No AI addition, changes, removal or replacement. Preserve or improve existing gap shortfalls and avoid new modeled operation obstruction. Cabinet supply, board, runners, hardware and installation are unquoted; no stone top, jewellery organizer, second access face, certified route or full budget guarantee. Never a free item.'}:{}),
    ...(manualFloatingMedia.length?{manualFloatingMediaInstruction:'Existing suspended media cabinet is a protected manual component with explicit lower elevation, measured rear wall-run contact, actual interior and operation envelopes. No AI addition, changes, removal or replacement. Preserve measured run, existing directional front access and do not introduce a modeled door/drawer obstruction. Furniture supply, mounting, site support and installation unquoted; no screen or anchorage approval, never a free item.'}:{}),
    ...(manualCladdings.length?{manualCladdingInstruction:'Existing fluted wall cladding is an immutable manually placed component, 40 mm deep (18 backing, 22 slats), with measured wall-run contact only. No AI addition, changes, removal or layout replacement. Preserve exact room wall placement; supply and installation unquoted, no connection, structural or anchorage approval, not a zero-price item.'}:{}),
    ...(snapshot.pieces.some(p=>own(p,'plinthHeightMm'))?{manualPlinthInstruction:'Manual recessed plinth height (0, 60, 80, 100 or 120 mm) is exact in the base/drawer worktop envelope, reducing available body height; preserve setting, compatible fittings and cabinet identity. No AI setter, reset, removal or whole-layout replacement. Plinth construction, joinery and support are unquoted; no full budget fit or structural guarantee.'}:{}),
    ...(snapshot.pieces.some(p=>own(p,'backThicknessMm'))?{manualBackBoardInstruction:'Manual back board thickness is an exact 8 or 18 mm value; the thicker board reduces actual internal depth. Preserve exact value, compatible fittings and cabinet identity. No AI setter, reset, removal or whole-layout replacement. Custom board, joinery and support are unquoted; no structural approval or full budget fit.'}:{}),
    ...(snapshot.pieces.some(p=>own(p,'partitionCenterMm'))?{manualPartitionInstruction:'Manual vertical partition is an exact local-left centre position in millimetres of an actual 18 mm board, restricted to compatible open shelf geometry. Preserve it and cabinet identity; no AI setter, reset, removal or whole-layout replacement. Custom machining and support are unquoted; no structural approval or full budget fit.'}:{}),
    ...(snapshot.pieces.some(p=>own(p,'drawerOpeningHeightsMm'))?{manualDrawerOpeningInstruction:'Manual drawer opening heights are whole millimetres from bottom to top in the fixed actual drawer bank. Preserve the exact array, cabinet identity, count, and compatible bank geometry. No AI setter, reset, removal or whole-layout replacement. Custom machining, runners and support are unquoted; no full budget fit or hardware approval.'}:{}),
    ...(snapshot.pieces.some(p=>own(p,'shelfThicknessMm'))?{manualShelfThicknessInstruction:'Explicit shelf-only thickness is a protected manual board configuration (18, 25 or 36 mm). Preserve the exact value on the same cabinet with actual compatible shelves and existing carcass/door panel thickness. No AI setter/reset/removal or whole-layout replacement. Custom board cost and support are unquoted, not a structural load or full budget guarantee.'}:{}),
    ...(customRails.length?{manualRailPositionInstruction:'Manual wardrobe rail height is an exact floor-to-rail centre measurement in millimetres. Preserve it on the same wardrobe with compatible hanging and shelf/drawer geometry. No AI setting, reset, removal or whole-room replacement. Support, drilling and hardware are unquoted; no certified load capacity or full budget fit.'}:{}),
    ...(snapshot.pieces.some(p=>own(p,'handleSystem'))?{manualHandleSystemInstruction:'An explicit manual handleSystem is protected. Push-to-open means a handleless visual cue on compatible actual board hinged or drawer fronts only; not a mechanism, verified vendor part, installation or drilling specification. Preserve the exact stored system and compatible fronts on the same cabinet; no AI setter/reset, removal or whole-layout replacement. Actual hardware and fitting are unquoted; no full budget fit, working mechanism or supplier approval claim.'}:{}),
    ...(snapshot.pieces.some(p=>own(p,'doorHinge'))?{manualDoorHingeInstruction:'A manually selected single hinged or glass door hinge side is local as viewed facing the cabinet front. Preserve its exact explicit side on the same cabinet, and preserve the single supported hinged/glass leaf. No AI hinge setting/reset; do not remove an explicitly configured hinge unit or replace the whole room until reset manually. Preserve actual swing clearance. Reversed hardware configuration is unquoted; no full budget fit or supplier/installation approval.'}:{}),
    ...(customShelfPositions.length?{manualShelfHeightsInstruction:'Custom wardrobe shelf elevations are exact floor-to-under-shelf whole millimetres and manual-only. Preserve positions, count and compatible measured fittings on the same cabinet. Do not set, remove, move individual shelves or replace the whole room. If incompatible, ask the user to review/reset these positions manually. Price is a demonstration panel-count baseline only; machining, attachment and support verification not included; full budget fit is unknown.'}:{}),
    ...(snapshot.kind==='entryway'?{entrywayConceptTargets:{storageFrontMm:REVIEW_THRESHOLDS.entryStorageAccessMm,consoleFrontMm:REVIEW_THRESHOLDS.entryConsoleAccessMm,benchFrontMm:REVIEW_THRESHOLDS.entryBenchAccessMm,premiumConsoleFrontMm:800,premiumBenchFrontMm:600}}:{}),
    ...(snapshot.kind==='office'?{officeConceptTargets:{...OFFICE_ERGONOMIC_LIMITS,chairRearMm:REVIEW_THRESHOLDS.officeChairRearMm,premiumChairRearMm:800,deskFrontMm:REVIEW_THRESHOLDS.officeDeskAccessMm,storageFrontMm:REVIEW_THRESHOLDS.officeStorageAccessMm,consoleFrontMm:REVIEW_THRESHOLDS.officeConsoleAccessMm}}:{}),
    ...((snapshot.room.features??[]).some(f=>['notch-horizontal','notch-vertical'].includes(f.wall))?{measuredReturnRuns:roomWallRuns(snapshot.room).filter(r=>['notch-horizontal','notch-vertical'].includes(r.id)).map(({id,x,z,widthMm,dx,dz,nx,nz})=>({wallId:id,x,z,widthMm,dx,dz,nx,nz})),measuredReturnInstruction:'Inner return openings use local offsets from the measured minimum x or z of their actual run, not global exterior wall coordinates. dx/dz is the positive offset axis; nx/nz is the inward normal into usable floor. Preserve all exact opening records, do not relocate or invent openings or alter their wall run. Door reserve and operation clearance are actual concept checks, not installation or connected-route certification. Utilities remain exterior-only.'}:{}),
    ...(snapshot.room.notch?{measuredNotchInstruction:'The rectangular bounding room has an existing measured missing corner. Its corner is the physical cardinal corner and w/d are the removed rectangle dimensions in whole millimetres; the remaining floor is L-shaped. Preserve this exact notch, do not fill, move, remove or invent it. All furniture envelopes must remain entirely in actual usable floor. Whole-room AI layout replacement remains unavailable for this footprint. The separate offline deterministic measured layout comparison is available. Only ordinary measured edits on this project are permitted. Directional gap proxies are concept checks, not connected pathways, building-code compliance or construction certification.'}:{}),
    ...((snapshot.room.utilities??[]).length?{measuredUtilityInstruction:'Existing manually measured wall markers only. Each utility-N has type, wall, offsetMm along that wall and heightMm above floor. Preserve every marker exactly. Do not invent, move, delete, price or infer active supply, load, plumbing/electrical/ventilation routes, connection availability, capacity, cable/piping or code compliance from a marker. Measured wall bounds still apply. AI whole-room layout replacement is disabled for rooms with utility markers; propose only compatible edits on this measured project. Qualified site verification required before service design or installation.'}:{}),
    ...((snapshot.room.columns??[]).length?{measuredColumnInstruction:'Measured columns are permanent full-height physical obstacles. Coordinates x,z are whole millimetres from west and north. Preserve them exactly; do not edit, remove, price, invent or move columns. Do not overlap with any furniture elevation. The manual guided comparison can provide an existing measured editable design, but the AI whole-room layout replacement macro remains disabled for rooms with columns. Propose only exact compatible measured edits to this snapshot or ask a concise clarification if no safe design is possible.'}:{}),...(currentUnquotedGlazingProfiles.length?{manualGlazingProfileInstruction:'Selected tinted or frosted glazing is a protected manual concept glass profile, not a supplier glass specification or price. Preserve it and the effective glass front on the same cabinet. No AI profile changes or reset, removal of profiled cabinets, opaque front conversion or whole-layout replacement. Ordinary finish changes may change the cabinet board but not the glazing; quote fit remains unknown.'}:{}),...(currentUnquotedUpholsteryProfiles.length?{manualUpholsteryProfileInstruction:'The non-standard upholstery fabric is a protected manual concept profile, not a verified supplier textile or price. Preserve it on the same furniture. No AI upholstery changes, removing profiled furniture or whole-layout replacement. Ordinary frame finish changes do not change the protected fabric; quote fit remains unknown.'}:{}),...(currentUnquotedSectionalHands.length?{manualSectionalHandInstruction:'Right-hand return is as viewed facing the sofa, not a room direction. This sectional configuration is manual-only and unquoted. Preserve the same unit and hand; no AI reset, removal or whole-layout replacement. Existing rectangular footprint and safety checks remain authoritative; no price or full budget-fit claim.'}:{}),...(currentUnquotedTableProfiles.length?{manualTableProfileInstruction:'Rounded tabletop profile is manual-only and its machining is unquoted. Preserve the same table and profile; no AI profile edits, removing rounded tables or whole-layout replacement. Bounding footprint and existing geometry rules remain authoritative; no full price or budget-fit claim.'}:{}),...(currentUnquotedLighting.length?{manualLightingInstruction:'Existing manual vertical-led lighting is protected; no AI edits to lighting, removals of lit units or whole-layout replacement. LED hardware and installation are unquoted.'}:{}),allowRoomChange,allowRemove,...(candidates.length?{
      layoutCandidates:candidates.map(c=>({id:c.id,style:c.style,topology:c.topology,description:c.label,...(c.storageIntent?{storageIntent:c.storageIntent}:{}),...(c.frontPreference?{frontPreference:c.frontPreference}:{}),...(c.windowAdaptation?{windowAdaptation:c.windowAdaptation}:{}),
        geometry:c.geometryKey,palette:c.palette,...(c.canonicalLuxury?{canonicalLuxury:true}:{}),...(c.sameSpatialProgramme?{sameSpatialProgramme:true}:{}),...(c.style==='warm'||c.canonicalLuxury?{pricedSubtotalJOD:c.baseEstimate.total}:{warmPaletteReferenceSubtotalJOD:c.baseEstimate.total}),
        ...(focus&&own(focus,'budgetJOD')?{...(c.canonicalLuxury?{pricedScopeGapJOD:gap(c.baseEstimate.total,focus.budgetJOD)}:{warmPaletteReferenceGapJOD:gap(c.baseEstimate.total,focus.budgetJOD)}),...(c.baseEstimate.unquotedFronts?.length?{warmPaletteReferenceGapIsLowerBound:true,budgetFitKnown:false}:{})}:{}),
        applianceSupplyExcluded:c.baseEstimate.excludedItems?.map(x=>x.type)||[],...(c.baseEstimate.excludedItems?.some(x=>['washer-space','dryer-space'].includes(x.type))?{quoteIncomplete:true,budgetFitKnown:false,laundryServicesUnquoted:true}:{}),...(c.baseEstimate.unquotedFronts?.length?{quoteIncomplete:true,unquotedSlidingFronts:c.baseEstimate.unquotedFronts.map(x=>({component:c.componentAliases.find(a=>a.piece.id===x.id)?.alias,front:x.front,reason:x.reason}))}:{})})),
      layoutGeometries:candidates.filter(c=>c.style==='warm'||c.canonicalLuxury).map(c=>({id:c.geometryKey,program:designSummary(snapshot.kind,c.componentAliases.map(a=>a.piece),snapshot.room,c.clearances),clearances:c.clearances.map(a=>[a.side,a.gapMm,a.planningMinimumMm,c.componentAliases.find(x=>x.piece.id===a.component)?.alias??null]),
        components:c.componentAliases.map(({alias,piece:p})=>[alias,p.type,p.x,p.z,p.w,p.d,p.h,p.rotation,p.finish,p.y??0,
          p.interior?[p.interior.front,p.interior.shelves,p.interior.drawers,p.interior.hanging,p.interior.panelMm]:null,
          p.worktop?[p.worktop.material,p.worktop.thicknessMm]:null])})),
      layoutClearanceColumns:['side','gapMm','planningMinimumMm','componentAliasOrNullForGeneralCheck'],
      layoutComponentColumns:['alias','type','x','z','w','d','h','rotation','referenceFinish','y','interior [front,shelves,drawers,hanging,panelMm]','worktop [material,thicknessMm]'],
      layoutInstruction:'Each layout candidate uses its specified geometry and palette mapping over the referenceFinish column. A canonicalLuxury candidate has exact premium planner finish rows and priced subtotal. If marked sameSpatialProgramme, it shares spatial geometry with another option and is not a distinct layout; otherwise it has its own premium planner geometry. A clearance row identifies the measured component alias when known, or null for general room checks; do not infer verified routes or exact access for unrelated furniture. Use only selected-piece-N aliases within that chosen geometry. Unpriced appliance supply and sliding-front scopes are excluded from provisional subtotals; budget fit is unknown when unquoted fronts are present. Choose a sliding frontPreference only for an explicit front request and preserve that preference in all wardrobe refinements. Alternate palette amounts are warm-palette references only; the exact selected palette and refinements are priced by the engine after model response.'
    }: {})};
  const read=(response,currentProject=snapshot)=>{
    if(projectRevision(currentProject)!==revision)fail('project changed while the proposal was running');
    const message=response?.message??response;
    if(!plain(message)||message.role!=='assistant'||!Array.isArray(message.tool_calls)||message.tool_calls.length!==1)fail('expected exactly one complete structured proposal');
    const call=message.tool_calls[0];
    if(!plain(call)||call.type!=='function'||!plain(call.function)||call.function.name!=='propose_design'||call.thought_signature)fail('unsupported tool or route');
    let args=call.function.arguments;
    if(typeof args==='string'){
      if(args.length>24000)fail('proposal too large');
      try{args=JSON.parse(args);}catch{fail('invalid arguments JSON');}
    }
    return readArgs(args,currentProject,false);
  };
  const readArgs=(args,currentProject,fromOption)=>{
    shape(args,['edits','explanation'],['layoutCandidate','clarification','advisory',...(compareLayouts?['options']:[])]);
    if(own(args,'options')){
      if(fromOption||!Array.isArray(args.edits)||args.edits.length||args.explanation!==''||own(args,'layoutCandidate')||own(args,'advisory')||own(args,'clarification')||!Array.isArray(args.options)||args.options.length!==3)fail('invalid comparison result');
      const ids=new Set(),topologies=new Set(),spatial=new Set(),alternatives=[];
      for(const option of args.options){
        shape(option,['layoutCandidate','edits','explanation']);
        if(!Array.isArray(option.edits)||option.edits.length>4)fail('invalid comparison edit count');
        const layout=candidates.find(c=>c.id===option.layoutCandidate);
        if(!layout||ids.has(layout.id)||topologies.has(layout.topology))fail('comparison layouts must have distinct topologies');
        ids.add(layout.id);topologies.add(layout.topology);
        const resolved=readArgs(option,currentProject,true);
        const signature=JSON.stringify(resolved.review.project.pieces.map(p=>[p.type,p.w,p.d,p.h,p.x,p.z,p.y??0,p.rotation]).map(x=>JSON.stringify(x)).sort());
        if(spatial.has(signature))fail('comparison layouts must have distinct geometry');
        spatial.add(signature);
        alternatives.push(resolved);
      }
      return {alternatives};
    }
    if(own(args,'advisory')){if(!Array.isArray(args.edits)||args.edits.length!==0||args.explanation!==''||own(args,'layoutCandidate')||own(args,'clarification'))fail('advisory cannot contain design operations or clarification');return {advisory:{answer:validateAdvisory(args.advisory)}};}
    if(own(args,'clarification')){
      if(!Array.isArray(args.edits)||args.edits.length!==0||args.explanation!==''||own(args,'layoutCandidate'))fail('clarification cannot contain design operations');
      return {clarification:{question:validateClarification(args.clarification)}};
    }
    if(compareLayouts&&!fromOption)fail('comparison requires three measured alternatives');
    const selected=own(args,'layoutCandidate')?prepared?.select(args.layoutCandidate):null;
    if(own(args,'layoutCandidate')&&!selected)fail('layout replacement not authorized or unknown candidate');
    if(!Array.isArray(args.edits)||args.edits.length<(selected?0:1)||(args.edits.length>12&&(selected||!allowsExtendedFinishOnly(args.edits))))fail('invalid edit count');
    const prefix=selected?.edits??[];
    const activeAliases=selected?new Map(selected.componentAliases.map(a=>[a.alias,a.id])):aliases;
    const used=new Set([...snapshot.pieces.map(p=>p.id),...(snapshot.room.features??[]).map(f=>f.id),...(snapshot.room.columns??[]).map(c=>c.id),...(snapshot.room.utilities??[]).map(u=>u.id),...prefix.filter(e=>e.op==='add').map(e=>e.piece.id)]);
    const nextId=()=>{let i=1;while(used.has('proposal-piece-'+i))i++;const id='proposal-piece-'+i;used.add(id);return id;};
    const target=id=>{if(!activeAliases.has(id))fail('unknown selected component');return activeAliases.get(id);};
    const edits=args.edits.map(e=>{
      if(!plain(e)||!operations.includes(e.op)||selected&&!['add','update'].includes(e.op))fail('operation not authorized');
      if(e.op==='add'){
        shape(e,['op','piece']);
        shape(e.piece,['type','w','d','h','x','z','rotation','finish'],['y','interior','worktop']);
        if(!Object.hasOwn(FINISHES,e.piece.finish))fail('unsupported catalogue finish');
        return {op:'add',piece:{...e.piece,id:nextId()}};
      }
      if(e.op==='update'){
        shape(e,['op','id','patch']);shape(e.patch,[],modelFields);
        if(own(e.patch,'finish')&&!Object.hasOwn(FINISHES,e.patch.finish))fail('unsupported catalogue finish');
        return {op:'update',id:target(e.id),patch:e.patch};
      }
      if(e.op==='remove'){
        shape(e,['op','id']);return {op:'remove',id:target(e.id)};
      }
      shape(e,['op','patch']);shape(e.patch,[],['w','d','h']);
      return {op:'room',patch:e.patch};
    });
    const envelope={version:1,projectId:currentProject.id,baseRevision:revision,edits:[...prefix,...edits],explanation:args.explanation,...(selected?{layout:{candidate:selected.id,prefixCount:prefix.length}}:{})};
    return {envelope,review:prepared?prepared.review(currentProject,envelope):validateProposal(currentProject,envelope)};
  };
  return {tool,context,read};
}
