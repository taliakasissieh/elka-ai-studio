// A local provisional printable data view, never a final offer, supplier order,
// installed-room price or production package. No DOM, network, storage or time.
import {validate,estimate,interiorFor,hasUnquotedOptions,claddingPlan,claddingWallContact,rearWallContact,shoeStoragePlan,blindCornerPlan,roomDividerPlan,platformBedPlan} from './model.mjs';
import {pieceDisplayLabel} from './voice.mjs';

const categories=['unquotedFronts','unquotedLighting','unquotedTableProfiles','unquotedSectionalHands','unquotedUpholsteryProfiles','unquotedGlazingProfiles','unquotedShelfPositions','unquotedDoorHinges','unquotedHandleSystems','unquotedRailPositions','unquotedShelfThicknesses','unquotedDrawerOpeningHeights','unquotedPartitions','unquotedBackThicknesses','unquotedPlinths'];
const money=n=>Math.round(n*100)/100;
const validBudget=n=>typeof n==='number'&&Number.isFinite(n)&&n>0&&n<=1000000;
const copy=x=>structuredClone(x);
// Canonical key ordering matches the AI revision representation, without its
// AI-specific 64 KB proposal cap: a valid 250-piece local project can be quoted.
function localRevision(value){
 if(value===null||typeof value!=='object')return JSON.stringify(value);
 if(Array.isArray(value))return '['+value.map(localRevision).join(',')+']';
 return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+localRevision(value[k])).join(',')+'}';
}
function displayRevision(revision){
 // A compact non-security display aid only. The full canonical string remains
 // the exact binding; this checksum is not an approval/authentication token.
 let n=2166136261;
 for(let i=0;i<revision.length;i++)n=Math.imul(n^revision.charCodeAt(i),16777619);
 return 'REF-'+(n>>>0).toString(16).padStart(8,'0').toUpperCase();
}
function furnishingExclusions(project){
 const rows=[];
 for(const p of project.pieces){
  let reason=null;
  if(['bed','platform-bed'].includes(p.type))reason='ILLUSTRATED_BEDDING_NOT_SEPARATELY_QUOTED';
  else if(['tv','media-wall'].includes(p.type))reason='SCREEN_SUPPLY_EXCLUDED';
  else if(project.kind==='office'&&p.type==='desk')reason='ILLUSTRATIVE_DESK_ACCESSORIES_EXCLUDED';
  else if(project.kind==='office'&&p.type==='chair')reason='ERGONOMIC_TASK_CHAIR_REVIEW_REQUIRED';
  else if(project.kind==='office'&&p.type==='shelving'&&interiorFor(p)?.front==='open')reason='ILLUSTRATIVE_BOOKS_EXCLUDED';
  if(reason)rows.push({id:p.id,type:p.type,reason});
 }
 return rows;
}
// Derived from exact quote lines only. Group by canonical furniture family,
 // never by an assumed supplier price, volume, or incompatible configuration.
export function quoteCostGroups(lines){
 const groups=new Map();
 for(const row of lines){
  if(!groups.has(row.type))groups.set(row.type,{type:row.type,count:0,pricedCount:0,excludedCount:0,cents:0,scopeCodes:new Set()});
  const g=groups.get(row.type);g.count+=row.quantity;
  if(row.priceStatus==='excluded')g.excludedCount+=row.quantity;
  else {g.pricedCount+=row.quantity;g.cents+=Math.round(row.amount*100);}
  for(const x of [...row.excludedItems,...row.unquotedOptions,...row.furnishingExclusions])g.scopeCodes.add(x.reason);
 }
 return [...groups.values()].sort((a,b)=>b.cents-a.cents||a.type.localeCompare(b.type)).map(({cents,scopeCodes,...g})=>({...g,amount:cents/100,scopeCodes:[...scopeCodes].sort()}));
}
export function buildProjectsQuote(project,budget=null){
 const errors=validate(project);
 if(errors.length)throw new Error('A valid editable project is required');
 if(budget!==null&&!validBudget(budget))throw new Error('Invalid budget target');
 const q=estimate(project),revision=localRevision(project);
 const exclusions=copy(q.excludedItems),unquotedOptions=categories.flatMap(k=>copy(q[k]??[]));
 const furnishing=furnishingExclusions(project);
 const scopeIncomplete=!!(exclusions.length||hasUnquotedOptions(q)||furnishing.length);
 const pieces=new Map(project.pieces.map(p=>[p.id,p]));
 const lines=q.items.map(item=>{
  const p=pieces.get(item.id),cladding=claddingPlan(p);
  return {id:p.id,type:p.type,label:pieceDisplayLabel(p,'en'),labelAr:pieceDisplayLabel(p,'ar'),quantity:1,
   dimensions:{w:p.w,d:p.d,h:p.h},finish:p.finish,
   ...(p.shelfHeightsMm?.length?{shelfHeightsMm:copy(p.shelfHeightsMm)}:{}),...(p.doorHinge==='right'?{doorHinge:'right'}:{}),...(p.handleSystem==='push-to-open'?{handleSystem:'push-to-open'}:{}),...(Object.hasOwn(p,'railHeightMm')?{railHeightMm:p.railHeightMm}:{}),...(p.shelfThicknessMm&&p.shelfThicknessMm!==18?{shelfThicknessMm:p.shelfThicknessMm}:{}),
   ...(p.drawerOpeningHeightsMm?.length?{drawerOpeningHeightsMm:copy(p.drawerOpeningHeightsMm)}:{}),
   ...(Number.isInteger(p.partitionCenterMm)?{partitionCenterMm:p.partitionCenterMm}:{}),...(p.backThicknessMm===18?{backThicknessMm:18}:{}),...(p.plinthHeightMm?{plinthHeightMm:p.plinthHeightMm}:{}),...(p.type==='platform-bed'?{platformBed:platformBedPlan(p)}:{}),...(p.type==='room-divider'?{roomDivider:roomDividerPlan(p)}:{}),...(p.type==='blind-corner-base'?{blindCorner:blindCornerPlan(p)}:{}),...(p.type==='shoe-storage'?{shoeStorage:shoeStoragePlan(p)}:{}),...(p.type==='dressing-island'?{dressingIsland:{frontAccess:'local-positive-z',topBoardThicknessMm:18,shelves:interiorFor(p).shelves,drawers:interiorFor(p).drawers}}:{}),...(p.type==='floating-media'?{mounting:{wallRunId:rearWallContact(project.room,p).id,lowerMm:p.y,upperMm:p.y+p.h,structuralApproval:false,installationQuoted:false}}:{}),...(cladding?{cladding:{slatCount:cladding.slatCount,slatWidthMm:cladding.slatWidthMm,backingThicknessMm:cladding.backingThicknessMm,slatThicknessMm:cladding.slatThicknessMm,wallRunId:claddingWallContact(project.room,p).id}}:{}),
   amount:item.amount,priceStatus:item.priceStatus??'provisional',
   excludedItems:exclusions.filter(x=>x.id===p.id),
   unquotedOptions:unquotedOptions.filter(x=>x.id===p.id),
   furnishingExclusions:furnishing.filter(x=>x.id===p.id)};
 });
 const delta=budget===null?null:money(q.total-budget);
 return {
  schema:'elka2-provisional-quotation/1',status:'PROVISIONAL_NOT_AN_OFFER',
  projectId:project.id,projectName:project.name,kind:project.kind,room:copy(project.room),
  revision,revisionLabel:displayRevision(revision),
  lines,currency:q.currency,total:q.total,provisional:true,rulesVersion:q.rulesVersion,
  excludedItems:exclusions,unquotedOptions,furnishingExclusions:furnishing,scopeIncomplete,
  budget:{targetJOD:budget,
   pricedScopeStatus:delta===null?'not-set':delta>0?'over':'within',
   fullStatus:delta===null?'not-set':delta>0?'over-priced-reference':'unknown',
   gapJOD:delta===null?null:Math.max(0,delta),remainingJOD:delta===null?null:Math.max(0,-delta)},
  note:q.note,manufacturingStatus:'PRELIMINARY_NOT_FOR_PRODUCTION'
 };
}


// Stable machine-readable preliminary quotation. All user-originated strings
// are spreadsheet-safe text, never executable formulae. Numeric columns are
// exact priced-reference amounts; excluded supply has no invented amount.
const quoteCsvColumns=['row_type','revision','project','status','currency','component_id','component_type','label_en','label_ar','quantity','width_mm','depth_mm','height_mm','finish','price_status','priced_amount_jod','scope_codes','shelf_undersides_mm','shelf_thickness_mm','rail_center_mm','drawer_opening_heights_mm','partition_center_from_left_mm','total_priced_reference_jod','budget_target_jod','priced_scope_status','full_budget_status','gap_jod','remaining_jod','manufacturing_status','scope_note'];
function quoteCsvText(value){
 let s=value==null?'':String(value);
 if(/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/u.test(s))s="'"+s;
 return '"'+s.replaceAll('"','""')+'"';
}
const decimal=n=>Number.isFinite(n)?n.toFixed(2):'';
export function projectsQuoteCsv(q){
 if(q?.schema!=='elka2-provisional-quotation/1'||q.status!=='PROVISIONAL_NOT_AN_OFFER'||!Array.isArray(q.lines))throw Error('Preliminary quotation required');
 const columns=[...quoteCsvColumns,...(q.lines.some(row=>Number.isInteger(row.backThicknessMm))?['back_board_thickness_mm']:[]),...(q.lines.some(row=>Number.isInteger(row.plinthHeightMm))?['recessed_plinth_height_mm']:[]),...(q.lines.some(row=>row.platformBed)?['platform_bed_base_height_mm','platform_bed_mattress_width_mm','platform_bed_mattress_depth_mm','platform_bed_mattress_height_mm','platform_bed_feet_height_mm']:[]),...(q.lines.some(row=>row.roomDivider)?['room_divider_shelf_levels_per_bay','room_divider_left_clear_mm','room_divider_right_clear_mm','room_divider_shelf_depth_mm','room_divider_minimum_clear_gap_mm']:[]),...(q.lines.some(row=>row.blindCorner)?['blind_front_width_mm','blind_corner_access_bay_width_mm','blind_corner_access_bay_start_mm','blind_corner_leaf_width_mm']:[]),...(q.lines.some(row=>row.shoeStorage)?['shoe_storage_shelf_count','shoe_storage_shelf_depth_mm','shoe_storage_minimum_clear_gap_mm','shoe_storage_shelf_thickness_mm']:[]),...(q.lines.some(row=>row.dressingIsland)?['dressing_island_front_access','dressing_island_top_board_thickness_mm','dressing_island_shelf_count','dressing_island_drawer_count']:[]),...(q.lines.some(row=>row.mounting)?['floating_media_lower_mounting_mm','floating_media_upper_mounting_mm','floating_media_wall_run_id']:[]),...(q.lines.some(row=>row.cladding)?['cladding_slat_count','cladding_backing_thickness_mm','cladding_slat_thickness_mm','cladding_wall_run_id']:[])];
 const record=(type,fields)=>columns.map(k=>quoteCsvText(k==='row_type'?type:fields[k])).join(',');
 const meta={revision:q.revisionLabel,project:q.projectName,status:q.status,currency:q.currency,manufacturing_status:q.manufacturingStatus};
 const codes=rows=>[...new Set(rows.map(x=>x.reason))].join('; ');
 const summary=record('summary',{...meta,scope_codes:codes([...q.excludedItems,...q.unquotedOptions,...q.furnishingExclusions]),total_priced_reference_jod:decimal(q.total),budget_target_jod:decimal(q.budget.targetJOD),priced_scope_status:q.budget.pricedScopeStatus,full_budget_status:q.budget.fullStatus,scope_note:q.note,gap_jod:decimal(q.budget.gapJOD),remaining_jod:decimal(q.budget.remainingJOD)});
 const lines=q.lines.map(row=>record('component',{...meta,component_id:row.id,component_type:row.type,label_en:row.label,label_ar:row.labelAr,quantity:row.quantity,width_mm:row.dimensions.w,depth_mm:row.dimensions.d,height_mm:row.dimensions.h,finish:row.finish,price_status:row.priceStatus,priced_amount_jod:row.priceStatus==='excluded'?'':decimal(row.amount),scope_codes:codes([...row.excludedItems,...row.unquotedOptions,...row.furnishingExclusions]),shelf_undersides_mm:row.shelfHeightsMm?.join(';'),shelf_thickness_mm:row.shelfThicknessMm,rail_center_mm:row.railHeightMm,drawer_opening_heights_mm:row.drawerOpeningHeightsMm?.join(';'),partition_center_from_left_mm:row.partitionCenterMm,back_board_thickness_mm:row.backThicknessMm,recessed_plinth_height_mm:row.plinthHeightMm,cladding_slat_count:row.cladding?.slatCount,cladding_backing_thickness_mm:row.cladding?.backingThicknessMm,cladding_slat_thickness_mm:row.cladding?.slatThicknessMm,cladding_wall_run_id:row.cladding?.wallRunId,floating_media_lower_mounting_mm:row.mounting?.lowerMm,floating_media_upper_mounting_mm:row.mounting?.upperMm,floating_media_wall_run_id:row.mounting?.wallRunId,dressing_island_front_access:row.dressingIsland?.frontAccess,dressing_island_top_board_thickness_mm:row.dressingIsland?.topBoardThicknessMm,dressing_island_shelf_count:row.dressingIsland?.shelves,dressing_island_drawer_count:row.dressingIsland?.drawers,platform_bed_base_height_mm:row.platformBed?.baseHeightMm,platform_bed_mattress_width_mm:row.platformBed?.mattressWidthMm,platform_bed_mattress_depth_mm:row.platformBed?.mattressDepthMm,platform_bed_mattress_height_mm:row.platformBed?.mattressHeightMm,platform_bed_feet_height_mm:row.platformBed?.feetHeightMm,room_divider_shelf_levels_per_bay:row.roomDivider?.shelfLevels,room_divider_left_clear_mm:row.roomDivider?.leftClearMm,room_divider_right_clear_mm:row.roomDivider?.rightClearMm,room_divider_shelf_depth_mm:row.roomDivider?.shelfDepthMm,room_divider_minimum_clear_gap_mm:row.roomDivider?.minClearGapMm,blind_front_width_mm:row.blindCorner?.blindFrontWidthMm,blind_corner_access_bay_width_mm:row.blindCorner?.accessBayWidthMm,blind_corner_access_bay_start_mm:row.blindCorner?.accessBayStartFromLeftMm,blind_corner_leaf_width_mm:row.blindCorner?.accessDoorWidthMm,shoe_storage_shelf_count:row.shoeStorage?.shelfCount,shoe_storage_shelf_depth_mm:row.shoeStorage?.shelfDepthMm,shoe_storage_minimum_clear_gap_mm:row.shoeStorage?.minClearGapMm,shoe_storage_shelf_thickness_mm:row.shoeStorage?.shelfThicknessMm}));
 return '\uFEFF'+[columns.map(quoteCsvText).join(','),summary,...lines].join('\r\n')+'\r\n';
}
