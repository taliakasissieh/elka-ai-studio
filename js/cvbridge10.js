/* Neutral engineering handoff, NOT a native CABINET VISION importer. */
(function(E){
'use strict';
const copy=x=>JSON.parse(JSON.stringify(x));
const B=E.CVBridge={};
B.build=function(p,mapping={}){
 if(!p || !p.room || !Array.isArray(p.modules)||!p.modules.length) throw Error('A kitchen design is required');
 if (!mapping || typeof mapping !== 'object' || Array.isArray(mapping)) throw Error('Expected a cabinet type mapping object');
 const m=E.Mfg.model(p), issues=[];
 const types = new Set(m.cabs.map(c => c.type));
 for (const [type, code] of Object.entries(mapping)) {
  if (!types.has(type)) issues.push({code:'UNUSED_MAPPING',type});
  if (typeof code !== 'string' || !code.trim() || code.length > 120) issues.push({code:'INVALID_MAPPING',type});
 }
 const cabinets=m.cabs.map(c=>{
  const f=E.Mfg.rect(c), a=E.Mfg.assembly(p,c,m.rules), code=Object.hasOwn(mapping,c.type)?mapping[c.type]:null;
  const target=typeof code === 'string' && code.trim() && code.length <= 120 ? code.trim() : null;
  if(!target) issues.push({code:'UNMAPPED_ASSEMBLY',cabinet:c.code,type:c.type});
  if(![c.W,c.H,c.D].every(n=>Number.isFinite(n)&&n>0)||![f.x,f.y,f.w,f.h,c.y0].every(Number.isFinite)) issues.push({code:'INVALID_GEOMETRY',cabinet:c.code});
  return {id:c.code,moduleId:c.mid,type:c.type,wall:c.run,dimensions_mm:{width:c.W,height:c.H,depth:c.D},footprint_mm:f,bottom_mm:c.y0,rotation_deg:c.m.rot||0,assemblyOffset_mm:c.ox,proposedCatalogueMapping:target,parts:copy(c.parts),hardware:copy(a.hw),openings:copy(c.ops)};
 });
 if(m.demoRules) issues.push({code:'DEMONSTRATION_FACTORY_RULES'});
 for(const v of m.valid) issues.push({code:'ENGINEERING_CHECK',detail:copy(v)});
 if((p.furniture||[]).length) issues.push({code:'FURNITURE_NOT_ENGINEERED'});
 return {schema:'elka.cv-handoff/1',status:'PRELIMINARY_NOT_FOR_PRODUCTION',nativeImportVerified:false,revision:m.rev,approvals:E.Mfg.state(p).map(({stage,ok,outdated})=>({stage,ok,outdated})),measurementStatus:p.measurementStatus || 'estimated',projectRef:p.ref,units:'mm',coordinateSystem:'Plan origin top-left; x right, y down; bottom_mm measured from floor. Source layout fields below retain centimetres.',room_mm:{length:p.room.L*10,width:p.room.W*10,height:p.room.H*10},sourceLayout:copy({room:p.room,modules:p.modules,layout:p.layout,appliances:p.appliances,storage:p.storage,style:p.style,cabMat:p.cabMat,colour:p.colour,counterMat:p.counterMat,handle:p.handle,budget:p.budget,lighting:p.lighting,furniture:p.furniture,extras:p.extras}),cabinets,parts:copy(m.parts),hardware:copy(m.hw),runs:copy(m.runs),constructionRules:copy(m.rules),issues,requiredVerification:['Installed Cabinet Vision version and modules','Supported import schema','Catalogue, material, hardware and construction mappings','Editable import and placement comparison','Factory technical approval']};
};
B.csv=function(d){const cell=v=>'"'+String(v??'').replace(/^[=+\-@\t\r]/,"'$&").replace(/"/g,'""')+'"';return [['revision','cabinet','type','width_mm','height_mm','depth_mm','plan_x_mm','plan_y_mm','bottom_mm','rotation_deg','proposed_catalogue_mapping'],...d.cabinets.map(c=>[d.revision,c.id,c.type,c.dimensions_mm.width,c.dimensions_mm.height,c.dimensions_mm.depth,c.footprint_mm.x,c.footprint_mm.y,c.bottom_mm,c.rotation_deg,c.proposedCatalogueMapping])].map(r=>r.map(cell).join(',')).join('\r\n');};
E.ACT.cv10json=()=>{const d=B.build(E.S.project);E.saveFile('ELKA-CV-handoff.json',JSON.stringify(d,null,2));};
E.ACT.cv10csv=()=>{const d=B.build(E.S.project);E.saveFile('ELKA-CV-neutral-schedule.csv',B.csv(d));};
})(window.ELKA);
