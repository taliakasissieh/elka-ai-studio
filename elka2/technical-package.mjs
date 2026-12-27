import {buildMountedFeatureSchedule} from './mounted-feature-schedule.mjs';
import {buildSiteSurvey} from './site-survey.mjs';
import {wallMountingDimensions} from './wall-mounting.mjs';
import {roomNotchRect,roomFloorRectangles,roomOutline,roomWallRuns} from './room-footprint.mjs';
// Neutral technical review package. All files are derived from the same
// canonical editable snapshot; never an approved production cut list or
// native Cabinet Vision import file. No external libraries or network calls.
import {validate,estimate,bom,bounds} from './model.mjs';
import {reviewProject} from './review.mjs';
import {roomUtilityPosition,featureWorldSpan} from './room-features.mjs';
const STATUS='PRELIMINARY_NOT_FOR_PRODUCTION';
const encode=s=>new TextEncoder().encode(s);
const cell=value=>{
 if(value==null)return '';
 let s=typeof value==='string'?value:typeof value==='object'?JSON.stringify(value):String(value);
 // Quoting alone does not prevent spreadsheet formula execution. For textual
 // cells only, guard unsafe leading characters; exact raw IDs remain in JSON.
 if(typeof value==='string'&&/^[\s\u0000-\u001f]*[=+\-@]/.test(s))s="'"+s;
 return '"'+s.replaceAll('"','""')+'"';
};
const csv=(header,rows)=>[header,...rows].map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n';
const json=x=>JSON.stringify(x,null,2)+'\n';
const crc32=bytes=>{let crc=0xffffffff;for(const b of bytes){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;};
export function storedZip(files){
 const locals=[],central=[];let cursor=0,centralSize=0;
 const buf=n=>{const bytes=new Uint8Array(n),v=new DataView(bytes.buffer);return {bytes,u16:(i,x)=>v.setUint16(i,x,true),u32:(i,x)=>v.setUint32(i,x,true)};};
 for(const f of files){
  const name=encode(f.name),data=encode(f.text),crc=crc32(data);
  const l=buf(30);l.u32(0,0x04034b50);l.u16(4,20);l.u16(6,0x800);l.u16(12,0x21);l.u32(14,crc);l.u32(18,data.length);l.u32(22,data.length);l.u16(26,name.length);
  locals.push(l.bytes,name,data);
  const c=buf(46);c.u32(0,0x02014b50);c.u16(4,20);c.u16(6,20);c.u16(8,0x800);c.u16(14,0x21);c.u32(16,crc);c.u32(20,data.length);c.u32(24,data.length);c.u16(28,name.length);c.u32(42,cursor);
  central.push(c.bytes,name);centralSize+=46+name.length;cursor+=30+name.length+data.length;
 }
 const end=buf(22);end.u32(0,0x06054b50);end.u16(8,files.length);end.u16(10,files.length);end.u32(12,centralSize);end.u32(16,cursor);
 const out=new Uint8Array(cursor+centralSize+22);let at=0;
 for(const bytes of [...locals,...central,end.bytes]){out.set(bytes,at);at+=bytes.length;}
 return out;
}
export function buildTechnicalPackage(project,budget=null,{includeSiteSurvey=false,includeMountedSchedule=false}={}){
 if(validate(project).length)throw Error('Valid editable project required');
 if(budget!==null&&!(Number.isFinite(budget)&&budget>0&&budget<=1000000))throw Error('Invalid budget');
 const p=structuredClone(project),q=estimate(p),b=bom(p),review=reviewProject(p,budget),lines=new Map(q.items.map(x=>[x.id,x]));
 const missing=roomNotchRect(p.room),floor=missing?roomFloorRectangles(p.room):null,returnOpenings=(p.room.features??[]).filter(f=>f.wall.startsWith('notch-')).map(f=>({...f,...featureWorldSpan(p.room,f),offsetBasis:'return-local-min-axis'}));
 const footprint=missing?{schema:'elka2-measured-corner-footprint/1',notch:structuredClone(p.room.notch),missingRect:missing,floorRectangles:floor,outline:roomOutline(p.room),wallRuns:roomWallRuns(p.room),netFloorAreaMm2:floor.reduce((sum,r)=>sum+r.w*r.d,0),innerWallOpeningsSupported:true,...(returnOpenings.length?{returnOpenings}:{}),structuralApproval:false}:null;
 const projectData={format:'ELKA-2.0-concept-v1',manufacturingStatus:STATUS,nativeImportVerified:false,project:p,estimate:q,review,bom:b,...(footprint?{roomFootprint:footprint}:{}),...(budget===null?{}:{budgetJOD:budget})};
 const customThickness=!!q.unquotedShelfThicknesses?.length,customDrawers=!!q.unquotedDrawerOpeningHeights?.length,customPartitions=!!q.unquotedPartitions?.length,customBacks=!!q.unquotedBackThicknesses?.length,customPlinths=!!q.unquotedPlinths?.length,cladding=b.pieces.filter(x=>x.cladding);
 const components=csv(['status','id','type','width_mm','depth_mm','height_mm','x_mm','z_mm','elevation_mm','rotation_deg','world_width_mm','world_depth_mm','finish','quantity','reference_amount_JOD','price_scope','unquoted_options','custom_shelf_underside_elevations_mm',...(customThickness?['custom_shelf_board_thickness_mm']:[]),...(customDrawers?['custom_drawer_opening_heights_bottom_to_top_mm']:[]),...(customPartitions?['custom_partition_center_from_left_mm']:[]),...(customBacks?['custom_back_board_thickness_mm']:[]),...(customPlinths?['custom_recessed_plinth_height_mm']:[])],
 p.pieces.map(item=>{const line=lines.get(item.id),world=bounds(item),flags=Object.entries(line).filter(([k])=>k.endsWith('PriceStatus')).map(([,v])=>v);return [STATUS,item.id,item.type,item.w,item.d,item.h,item.x,item.z,item.y??(item.type==='wall'?1450:0),item.rotation,world.w,world.d,item.finish,1,['wall-cladding','floating-media','dressing-island','shoe-storage','blind-corner-base','room-divider','platform-bed'].includes(item.type)?'':line.amount,line.priceStatus??'provisional',flags.join('; '),item.shelfHeightsMm?.length?item.shelfHeightsMm:'',...(customThickness?[line.shelfThicknessMm??'']:[]),...(customDrawers?[line.drawerOpeningHeightsMm??'']:[]),...(customPartitions?[line.partitionCenterMm??'']:[]),...(customBacks?[line.backThicknessMm??'']:[]),...(customPlinths?[line.plinthHeightMm??'']:[])];}));
 const customHinges=b.panels.some(row=>row.hingeSide),customHandles=b.panels.some(row=>row.handleSystem);
 const panels=csv(['status','panel_id','component_id','part','width_mm','height_mm','thickness_mm','quantity','finish','material','track','envelope_only','cutout_concept_json','shelf_underside_elevation_mm',...(customHinges?['hinge_side_concept']:[]),...(customHandles?['handle_system_concept']:[])],
 b.panels.map(row=>[STATUS,row.id,row.pieceId,row.part,row.w,row.h,row.thickness,row.qty,row.finish,row.material??'',row.track??'',row.envelopeOnly===true,row.cutout??'',row.elevationMm??'',...(customHinges?[row.hingeSide??'']:[]),...(customHandles?[row.handleSystem??'']:[])]));
 const roomHeader=['status','kind','id','wall','x_mm','z_mm','width_mm','depth_mm','height_mm','offset_mm','sill_mm','utility_height_from_floor_mm'];
 const roomRows=[[STATUS,'room','', '',0,0,p.room.w,p.room.d,p.room.h,'','',''],
 ...(p.room.features??[]).map(f=>[STATUS,f.type,f.id,f.wall,'','',f.widthMm,'',f.heightMm,f.offsetMm,f.sillMm,'']),
 ...(p.room.columns??[]).map(c=>[STATUS,'existing-column',c.id,'',c.x,c.z,c.w,c.d,p.room.h,'','','']),
 ...(p.room.utilities??[]).map(u=>{const pt=roomUtilityPosition(p.room,u);return [STATUS,'utility-'+u.type,u.id,u.wall,pt.x,pt.z,'','','',u.offsetMm,'',u.heightMm];})];
 if(footprint){
  roomHeader.push('notch_corner','wall_run_length_mm','run_end_x_mm','run_end_z_mm','inward_normal_x','inward_normal_z','net_usable_floor_area_mm2');
  roomRows[0].push('','','','','','',footprint.netFloorAreaMm2);
  for(const row of roomRows.slice(1))row.push('','','','','','','');
  roomRows.push([STATUS,'measured-missing-corner','','',missing.x,missing.z,missing.w,missing.d,p.room.h,'','','',p.room.notch.corner,'','','','','',footprint.netFloorAreaMm2]);
  for(const run of footprint.wallRuns)roomRows.push([STATUS,'measured-wall-run',run.id,run.wall,run.x,run.z,'','',p.room.h,run.offsetMm,'','','',run.widthMm,run.x+run.dx*run.widthMm,run.z+run.dz*run.widthMm,run.nx,run.nz,'']);
 }
 if(returnOpenings.length){
  roomHeader.push('opening_offset_basis','opening_end_x_mm','opening_end_z_mm','opening_inward_normal_x','opening_inward_normal_z');
  const byId=new Map(returnOpenings.map(f=>[f.id,f]));
  for(const row of roomRows){const f=byId.get(row[2]);if(f&&['door','window'].includes(row[1])){row[4]=f.start.x;row[5]=f.start.z;row.push(f.offsetBasis,f.end.x,f.end.z,f.run.nx,f.run.nz);}else row.push('','','','','');}
 }
 const room=csv(roomHeader,roomRows);

 const checks=csv(['status','source','severity','code','component_id','detail_en','detail_ar'],
 [...review.checks.map(x=>[STATUS,'design-review',x.severity,x.code,x.pieceId??x.id??'',x.detail,x.detailAr]),
 ...b.issues.map(x=>[STATUS,'preliminary-bom',x.severity,x.code,x.id,'Factory review required','يلزم تدقيق المصنع'])]);
 const readme=`ELKA neutral technical review package
${STATUS}
NOT A PRODUCTION CUT LIST. NOT A NATIVE CABINET VISION IMPORT.
Native import verified: false. Factory mappings, actual materials, hardware,
services, installation tolerances, appliance templates and engineering approval
are required before manufacturing. No production release or commercial offer.
Coordinates: mm, x from west, z from north; cabinet width/depth are local,
world width/depth are cardinal reserved footprints. Column rows are existing
site geometry, not furniture. Panel rows are preliminary envelopes only. Custom wardrobe shelf elevation is
from cabinet floor to the underside of the shelf. Custom drilling, attachment
and support verification are unquoted and require factory review.
Room opening offsets are measured along their named wall. Utility markers are
existing measured point references, not confirmed working services, routes,
connections, circuits, plumbing or installation design. Height is from floor.
Price: provisional demo JOD, excludes site work, appliance supply and
unverified hardware. See exact exclusions/unquoted options in project.json.
CSV textual values beginning with spreadsheet formula characters are escaped
with a leading apostrophe. Exact source text and IDs are in project.json.
ملف مراجعة مبدئي غير صالح للتصنيع. لا يوجد اعتماد استيراد Cabinet Vision.
الأسعار إرشادية وليست عرض سعر معتمداً؛ يلزم تدقيق المصنع والمورد.
${footprint?'Measured missing-corner footprint: the omitted area is outside the room, not a column or priced construction. Six actual wall runs, net usable floor area and exact outline are in project.json. Measured inner return openings use local offsets from minimum x/z along the run; utility markers remain exterior. Site measurements and structural verification are required; no structural approval or exterior route.\n':''}`;
 const hingeNote=customHinges?'Custom hinge side is a visual operation/boring intent only; hardware and fitting unquoted, factory verification required.\n':'';
 const customRails=b.pieces.filter(row=>row.railEnvelope);
 const railSchedule=customRails.length?csv(['status','component_id','part','center_height_from_cabinet_floor_mm','local_center_x_mm','local_center_z_mm','visual_span_mm','visual_diameter_mm','hardware_scope'],customRails.map(row=>[STATUS,row.id,row.railEnvelope.part,row.railEnvelope.y,row.railEnvelope.x,row.railEnvelope.z,row.railEnvelope.w,row.railEnvelope.diameter,'visual-only; support and boring unquoted'])):null;
 const files=[{name:'README.txt',text:readme+hingeNote+(customHandles?'Push-to-open is handleless visual intent only; actual mechanism, drilling, fitting and installation unquoted. Supplier/factory verification required.\n':'')},{name:'project.json',text:json(projectData)},{name:'components.csv',text:components},{name:'panel-envelopes.csv',text:panels},{name:'room-measurements.csv',text:room},{name:'review-checks.csv',text:checks}];
 const floating=p.pieces.filter(x=>x.type==='floating-media').map(x=>wallMountingDimensions(p.room,x,p.pieces));
 const platformBeds=b.pieces.filter(x=>x.platformBed);
 if(platformBeds.length){files[0].text+='Headboardless platform bed supply, mattress selection, upholstery, support/feet, hardware, load and installation and bedding unquoted. Actual visual assembly envelopes only; no panel cut list, mattress SKU, foam/comfort, structural support or load approval. Supplier/factory and site review.\n';files.push({name:'platform-bed-assembly-envelopes.csv',text:csv(['status','component_id','part','local_center_x_mm','local_center_y_mm','local_center_z_mm','envelope_width_mm','envelope_height_mm','envelope_depth_mm','material_role','scope'],platformBeds.flatMap(x=>x.platformBed.boxes.map(row=>[STATUS,x.id,row.part,row.x,row.y,row.z,row.w,row.h,row.d,row.material,'visual assembly envelope; unquoted; not a cut list or load approval'])))});}
 const roomDividers=b.pieces.filter(x=>x.roomDivider);
 if(roomDividers.length){files[0].text+='Freestanding open room divider supply, boards, joinery, edging, stability, anchorage, load and installation unquoted. Actual two-sided full-depth panel envelopes only; no stability, capacity or connected circulation approval. Supplier/factory and site review.\n';files.push({name:'room-divider-envelopes.csv',text:csv(['status','component_id','divider_center_from_left_mm','divider_thickness_mm','left_clear_bay_mm','right_clear_bay_mm','shelf_levels_per_bay','shelf_board_thickness_mm','full_shelf_depth_mm','minimum_clear_shelf_gap_mm','access_sides','scope'],roomDividers.map(x=>[STATUS,x.id,x.roomDivider.dividerCenterMm,x.roomDivider.dividerThicknessMm,x.roomDivider.leftClearMm,x.roomDivider.rightClearMm,x.roomDivider.shelfLevels,x.roomDivider.shelfBoardThicknessMm,x.roomDivider.shelfDepthMm,x.roomDivider.minClearGapMm,x.roomDivider.accessSides.join('; '),'unquoted; preliminary; no stability/load/installation approval']))});}
 const blindCorners=b.pieces.filter(x=>x.blindCorner);
 if(blindCorners.length){files[0].text+='Blind corner base supply, worktop, hardware and installation unquoted. Actual stationary blind front and access leaf panel envelopes only, no carousel, reach, corner filler or load approval. Supplier/factory and site review.\n';files.push({name:'blind-corner-envelopes.csv',text:csv(['status','component_id','fixed_blind_front_mm','access_bay_width_mm','access_bay_start_from_left_mm','actual_leaf_width_mm','actual_leaf_height_mm','shelf_count','body_height_mm','scope'],blindCorners.map(x=>[STATUS,x.id,x.blindCorner.blindFrontWidthMm,x.blindCorner.accessBayWidthMm,x.blindCorner.accessBayStartFromLeftMm,x.blindCorner.accessDoorWidthMm,x.blindCorner.doorHeightMm,x.blindCorner.shelfCount,x.blindCorner.bodyHeightMm,'unquoted; preliminary; no blind reach or installation approval']))});}
 const shoeStorage=b.pieces.filter(x=>x.shoeStorage);
 if(shoeStorage.length){
  files[0].text+='Shoe storage cabinet supply, actual boards, hardware, fixing and installation unquoted. Actual level shelf envelope dimensions only; no shoe capacity, ventilation, specialized mechanism or load approval.\n';
  files.push({name:'shoe-storage-envelopes.csv',text:csv(['status','component_id','front','shelf_count','shelf_thickness_mm','usable_shelf_depth_mm','minimum_clear_shelf_gap_mm','front_access','scope'],shoeStorage.map(x=>[STATUS,x.id,x.shoeStorage.front,x.shoeStorage.shelfCount,x.shoeStorage.shelfThicknessMm,x.shoeStorage.shelfDepthMm,x.shoeStorage.minClearGapMm,x.shoeStorage.frontAccess,'unquoted; preliminary level shelf envelopes; no capacity/ventilation/load approval']))});
 }
 const dressingIslands=b.pieces.filter(x=>x.dressingIsland);
 if(dressingIslands.length){
  files[0].text+='Dressing island supply, actual cabinet boards, runners, hardware and installation are unquoted. Single-front cabinet with board top only; no stone, jewellery organizer, second access face or load approval. Panel envelopes preliminary.\n';
  files.push({name:'dressing-island-envelopes.csv',text:csv(['status','component_id','front_access','top_board_thickness_mm','shelf_count','drawer_count','scope'],dressingIslands.map(x=>[STATUS,x.id,x.dressingIsland.frontAccess,x.dressingIsland.topBoardThicknessMm,x.dressingIsland.shelves,x.dressingIsland.drawers,'unquoted; preliminary only; no load/installation approval']))});
 }
 if(floating.length){
  files[0].text+='Floating media cabinet supply, hardware, fixing and installation are unquoted. Actual measured mounting envelope and rear contact are not wall backing, anchor, load or installation verification; no screen included.\n';
  files.push({name:'floating-media-mounting.csv',text:csv(['status','component_id','wall_run_id','lower_mounting_height_mm','upper_mounting_height_mm','ceiling_gap_mm','rear_contact_mm','nearest_below_gap_mm','scope'],floating.map(m=>[STATUS,m.pieceId,m.contactRuns[0],m.lowerMm,m.upperMm,m.ceilingGapMm,m.contactMm,m.nearestBelow?.gapMm??'','unquoted; preliminary measured mounting; no structural approval']))});
 }
 if(cladding.length){
  files[0].text+='Fluted cladding is unquoted; backing and slat records are preliminary measured envelopes only. Nominal pitch and integer slat left positions are conceptual, not a supplier profile or CNC instruction. Wall contact does not certify wall support or fixing. Board, finish, machining, attachment and installation require qualified factory and site review.\n';
  files.push({name:'cladding-envelopes.csv',text:csv(['status','component_id','wall_run_id','backing_thickness_mm','slat_thickness_mm','slat_width_mm','slat_count','nominal_pitch_mm','slat_left_positions_mm','scope'],cladding.map(x=>[STATUS,x.id,x.cladding.wallRunId,x.cladding.backingThicknessMm,x.cladding.slatThicknessMm,x.cladding.slatWidthMm,x.cladding.slatCount,x.cladding.pitchMm,x.cladding.slatLeftMm,'unquoted; preliminary board envelopes; no structural approval']))});
 }
 if(customPlinths){
  files[0].text+='Recessed plinth board records are preliminary panel envelopes only. Edging, joinery, fitting, attachment, level and load verification are unquoted; supplier/factory and site review required.\n';
  files.push({name:'plinth-envelopes.csv',text:csv(['status','component_id','height_mm','front_setback_mm','board_thickness_mm','cabinet_body_height_mm','scope'],b.pieces.filter(x=>x.plinth).map(x=>[STATUS,x.id,x.plinth.heightMm,x.plinth.setbackMm,x.plinth.boardThicknessMm,x.plinth.bodyHeightMm,'preliminary only; no load/installation approval']))});
 }
 if(customBacks)files[0].text+='Custom back board thickness and changed interior panels are actual concept envelopes, not production cut lists. Board, edging, joinery, attachment and load verification unquoted; no structural approval.\n';
 if(customPartitions){
  files[0].text+='Custom divider and split shelf records are preliminary board envelopes, not production cut lists. Added board, edging, machining, joinery, attachment, stability and load are unquoted and require factory/supplier review.\n';
  files.push({name:'partition-envelopes.csv',text:csv(['status','component_id','center_from_local_left_mm','divider_thickness_mm','left_clear_bay_mm','right_clear_bay_mm','scope'],b.pieces.filter(x=>x.partition).map(x=>[STATUS,x.id,x.partition.centerMm,x.partition.thicknessMm,x.partition.leftClearMm,x.partition.rightClearMm,'preliminary board envelopes; no structural approval']))});
 }
 if(customDrawers){
  files[0].text+='Custom drawer openings are fixed-bank conceptual envelopes, not drawer cut lists, runner specifications or load approval. Machining, hardware, fitting and support unquoted; supplier/factory review required.\n';
  const rows=b.pieces.filter(x=>x.drawerEnvelopes).flatMap(x=>x.drawerEnvelopes.map(v=>[STATUS,x.id,v.part,x.drawerOpeningHeightsMm[Number(v.part.split('-').at(-1))-1],v.x,v.y,v.z,v.w,v.h,v.d,'visual-only; not a cut list']));
  files.push({name:'drawer-envelopes.csv',text:csv(['status','component_id','part','opening_height_mm','local_center_x_mm','local_center_y_mm','local_center_z_mm','envelope_width_mm','envelope_height_mm','envelope_depth_mm','scope'],rows)});
 }
 if(q.unquotedShelfThicknesses?.length)files[0].text+='Custom shelf board thickness is recorded as the actual concept panel envelope. Board, edging, machining and support verification are unquoted; no span/load approval. Supplier and factory review required.\n';
 if(railSchedule){files[0].text+='Custom rail center envelopes are visual-only placement intent, not drilling/hardware specifications. Supports, boring and fitting unquoted; factory review required.\n';files.push({name:'rail-envelopes.csv',text:railSchedule});}
 if(includeMountedSchedule){const schedule=buildMountedFeatureSchedule(p);files.push({name:'mounted-feature-schedule.csv',text:schedule.csv},{name:'mounted-feature-schedule.json',text:json(schedule.data)});files[0].text+='Optional mounted-feature composition schedule: exact cladding/floating cabinet rear spans and projected clearances; preliminary panel envelope area is not an order quantity. Unquoted supply, hardware, anchorage, load, installation, TV/heat and electrical verification remain outside this package.\n';}
 if(includeSiteSurvey){const survey=buildSiteSurvey(p);files.push({name:'site-survey.csv',text:survey.csv},{name:'site-survey.json',text:json(survey.data)});files[0].text+='Optional measured site survey: exact wall-run offsets, openings, utility markers and column footprints. Surface areas are geometric only, not finish quantities or installation approval.\n';}
 return {filename:'elka-technical-review-'+p.id+'.zip',files,bytes:storedZip(files)};
}
