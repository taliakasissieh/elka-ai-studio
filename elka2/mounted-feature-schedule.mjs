// Exact geometric schedule derived from one canonical snapshot. No installed
// mounting, anchorage, heat protection, TV, material order or load certification.
import {validate,bounds,bom,estimate,rearWallContact} from './model.mjs';
const STATUS='PRELIMINARY_NOT_FOR_PRODUCTION';
const TYPES=['wall-cladding','floating-media'];
const csvCell=v=>{let s=v==null?'':String(v);if(typeof v==='string'&&/^[\s\u0000-\u001f]*[=+\-@]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
const overlap=(a0,a1,b0,b1)=>Math.max(0,Math.min(a1,b1)-Math.max(a0,b0));
const gap=(a0,a1,b0,b1)=>Math.max(0,Math.max(a0,b0)-Math.min(a1,b1));
export function buildMountedFeatureSchedule(project){
 if(validate(project).length)throw Error('Valid editable project required');
 const b=bom(project),q=estimate(project),room=project.room,groups=new Map(),members=[];
 for(const p of project.pieces.filter(p=>TYPES.includes(p.type))){
  const run=rearWallContact(room,p);if(!run)throw Error('Measured rear wall contact required');
  const reserve=bounds(p),horizontal=run.dx!==0,startFromRunMm=(horizontal?reserve.x-run.x:reserve.z-run.z),endFromRunMm=startFromRunMm+p.w;
  const lowerMm=p.y??0,upperMm=lowerMm+p.h,panelRows=b.panels.filter(row=>row.pieceId===p.id).map(row=>({id:row.id,part:row.part,widthMm:row.w,heightMm:row.h,thicknessMm:row.thickness,quantity:row.qty,material:row.material??null,finish:row.finish,preliminary:true}));
  const count=panelRows.reduce((a,r)=>a+r.quantity,0),area=panelRows.reduce((a,r)=>a+r.widthMm*r.heightMm*r.quantity,0);
  const member={id:p.id,type:p.type,wallRunId:run.id,rotation:p.rotation,finish:p.finish,widthMm:p.w,depthMm:p.d,heightMm:p.h,startFromRunMm,endFromRunMm,endToRunMm:run.widthMm-endFromRunMm,lowerMm,upperMm,ceilingGapMm:room.h-upperMm,rearContactMm:p.w,rearStart:{x:run.x+run.dx*startFromRunMm,z:run.z+run.dz*startFromRunMm},rearEnd:{x:run.x+run.dx*endFromRunMm,z:run.z+run.dz*endFromRunMm},panelCount:count,panelEnvelopeFaceAreaMm2:area,panelRows,priceStatus:'excluded',priceReason:q.excludedItems.find(x=>x.id===p.id)?.reason??null};
  if(!member.priceReason)throw Error('Unquoted scope missing');
  if(!groups.has(run.id))groups.set(run.id,{wallRun:structuredClone(run),heightMm:room.h,members:[]});
  groups.get(run.id).members.push(member);members.push(member);
 }
 const runs=[...groups.values()].map(g=>{
  g.members.sort((a,b)=>a.startFromRunMm-b.startFromRunMm||a.lowerMm-b.lowerMm||a.id.localeCompare(b.id));
  const relationships=[];
  for(let i=0;i<g.members.length;i++)for(let j=i+1;j<g.members.length;j++){
   const a=g.members[i],b=g.members[j],horizontalOverlapMm=overlap(a.startFromRunMm,a.endFromRunMm,b.startFromRunMm,b.endFromRunMm),verticalOverlapMm=overlap(a.lowerMm,a.upperMm,b.lowerMm,b.upperMm);
   // Report projected relationship only, never mechanical compatibility.
   const horizontalGapMm=gap(a.startFromRunMm,a.endFromRunMm,b.startFromRunMm,b.endFromRunMm),verticalGapMm=gap(a.lowerMm,a.upperMm,b.lowerMm,b.upperMm);
   if(horizontalOverlapMm>0&&verticalOverlapMm>0)throw Error('Mounted envelope overlap');
   if(horizontalOverlapMm>0||verticalOverlapMm>0)relationships.push({aId:a.id,bId:b.id,horizontalOverlapMm,verticalOverlapMm,horizontalGapMm,verticalGapMm});
  }
  return {...g,panelCount:g.members.reduce((n,m)=>n+m.panelCount,0),panelEnvelopeFaceAreaMm2:g.members.reduce((n,m)=>n+m.panelEnvelopeFaceAreaMm2,0),relationships};
 });
 const data={format:'ELKA-mounted-feature-schedule/1',manufacturingStatus:STATUS,nativeImportVerified:false,structuralApproval:false,installationQuoted:false,heatProtectionApproval:false,tvSupplyIncluded:false,coordinateBasis:'wall-run minimum-axis endpoint; x west to east and z north to south; elevation from room floor',scope:'Geometric rear contact and preliminary panel envelopes only; no anchor, fixing, load, machining, support, actual quantities, TV, heat protection, electrical or installation approval. Supply, hardware and installation are unquoted.',runs,componentCount:members.length,panelCount:members.reduce((n,m)=>n+m.panelCount,0),panelEnvelopeFaceAreaMm2:members.reduce((n,m)=>n+m.panelEnvelopeFaceAreaMm2,0)};
 const header=['status','row_kind','wall_run_id','component_id','component_type','related_component_id','part','finish','material','run_length_mm','run_start_x_mm','run_start_z_mm','rear_start_x_mm','rear_start_z_mm','rear_end_x_mm','rear_end_z_mm','start_from_run_mm','end_from_run_mm','end_to_run_mm','lower_mm','upper_mm','ceiling_gap_mm','rear_contact_mm','width_mm','depth_mm','height_mm','panel_thickness_mm','panel_quantity','panel_count','panel_envelope_face_area_mm2','horizontal_overlap_mm','vertical_overlap_mm','horizontal_gap_mm','vertical_gap_mm','price_scope_reason'];
 const rows=[],add=(kind,wall,fields)=>rows.push(header.map(k=>({status:STATUS,row_kind:kind,wall_run_id:wall,...fields})[k]));
 for(const g of runs){
  const r=g.wallRun;
  add('wall-run',r.id,{run_length_mm:r.widthMm,run_start_x_mm:r.x,run_start_z_mm:r.z,height_mm:g.heightMm,panel_count:g.panelCount,panel_envelope_face_area_mm2:g.panelEnvelopeFaceAreaMm2});
  for(const m of g.members){
   add('component',r.id,{component_id:m.id,component_type:m.type,finish:m.finish,rear_start_x_mm:m.rearStart.x,rear_start_z_mm:m.rearStart.z,rear_end_x_mm:m.rearEnd.x,rear_end_z_mm:m.rearEnd.z,start_from_run_mm:m.startFromRunMm,end_from_run_mm:m.endFromRunMm,end_to_run_mm:m.endToRunMm,lower_mm:m.lowerMm,upper_mm:m.upperMm,ceiling_gap_mm:m.ceilingGapMm,rear_contact_mm:m.rearContactMm,width_mm:m.widthMm,depth_mm:m.depthMm,height_mm:m.heightMm,panel_count:m.panelCount,panel_envelope_face_area_mm2:m.panelEnvelopeFaceAreaMm2,price_scope_reason:m.priceReason});
   for(const p of m.panelRows)add('panel-envelope',r.id,{component_id:m.id,component_type:m.type,part:p.part,finish:p.finish,material:p.material,width_mm:p.widthMm,height_mm:p.heightMm,panel_thickness_mm:p.thicknessMm,panel_quantity:p.quantity});
  }
  for(const v of g.relationships)add('projected-relationship',r.id,{component_id:v.aId,related_component_id:v.bId,horizontal_overlap_mm:v.horizontalOverlapMm,vertical_overlap_mm:v.verticalOverlapMm,horizontal_gap_mm:v.horizontalGapMm,vertical_gap_mm:v.verticalGapMm});
 }
 return {data,csv:[header,...rows].map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n'};
}
