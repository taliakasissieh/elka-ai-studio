// Measured geometric site schedule, never a construction or installation specification.
import {validate} from './model.mjs';
import {roomWallRuns,roomFloorRectangles} from './room-footprint.mjs';
import {featureWorldSpan,roomUtilityPosition,wallSegments} from './room-features.mjs';
const STATUS='PRELIMINARY_NOT_FOR_PRODUCTION';
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&apos;");
const cell=v=>{let s=v==null?'':String(v);if(typeof v==='string'&&/^[\s\u0000-\u001f]*[=+\-@]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
const tr=(lang,en,ar)=>lang==='ar'?ar:en;
export function buildSiteSurvey(project,{lang='en'}={}){
 if(!['en','ar'].includes(lang)||validate(project).length)throw Error('Validated measured room and supported language required');
 const r=project.room;
 const runs=roomWallRuns(r).map(run=>{
  const end={x:run.x+run.dx*run.widthMm,z:run.z+run.dz*run.widthMm};
  const openings=(r.features??[]).filter(f=>f.wall===run.id).map(f=>{
   const span=featureWorldSpan(r,f),startFromRunMm=f.offsetMm-run.offsetMm;
   return {...f,start:span.start,end:span.end,offsetBasis:run.id.startsWith('notch-')?'return-local-min-axis':'exterior-global-min-axis',startFromRunMm,endToRunMm:run.widthMm-startFromRunMm-f.widthMm,headMm:f.sillMm+f.heightMm,aboveHeadMm:r.h-f.sillMm-f.heightMm,apertureAreaMm2:f.widthMm*f.heightMm};
  });
  const utilities=(r.utilities??[]).filter(u=>u.wall===run.id).map(u=>({...u,position:roomUtilityPosition(r,u),startFromRunMm:u.offsetMm-run.offsetMm,endToRunMm:run.widthMm-(u.offsetMm-run.offsetMm)}));
  const grossAreaMm2=run.widthMm*r.h,apertureAreaMm2=openings.reduce((a,f)=>a+f.apertureAreaMm2,0),solidAreaMm2=wallSegments(r,run.id).reduce((a,s)=>a+s.widthMm*s.heightMm,0);
  if(grossAreaMm2-apertureAreaMm2!==solidAreaMm2)throw Error('Measured wall surface accounting mismatch');
  return {...run,end,heightMm:r.h,grossAreaMm2,apertureAreaMm2,solidAreaMm2,openings,utilities};
 });
 const columns=(r.columns??[]).map(c=>({...c,elevationMm:0,heightMm:r.h,footprintAreaMm2:c.w*c.d}));
 const netFloorAreaMm2=roomFloorRectangles(r).reduce((a,b)=>a+b.w*b.d,0),columnFootprintAreaMm2=columns.reduce((a,b)=>a+b.footprintAreaMm2,0);
 const data={format:'ELKA-measured-site-survey/1',manufacturingStatus:STATUS,structuralApproval:false,installationApproval:false,dimensionsMm:{w:r.w,d:r.d,h:r.h},netFloorAreaMm2,columnFootprintAreaMm2,floorAreaExcludingColumnsMm2:netFloorAreaMm2-columnFootprintAreaMm2,wallRuns:runs,columns};
 const header=['status','kind','id','wall_run','world_start_x_mm','world_start_z_mm','world_end_x_mm','world_end_z_mm','width_mm','depth_mm','height_mm','offset_mm','offset_basis','start_from_run_mm','end_to_run_mm','sill_mm','head_mm','above_head_mm','gross_wall_area_mm2','aperture_area_mm2','solid_wall_area_mm2','utility_height_mm','inward_normal_x','inward_normal_z','footprint_area_mm2'];
 const rows=[];
 const row=(kind,id,run,fields)=>rows.push(header.map(k=>({status:STATUS,kind,id,wall_run:run?.id??'',inward_normal_x:run?.nx,inward_normal_z:run?.nz,...fields})[k]));
 for(const run of runs){
  row('wall-run',run.id,run,{world_start_x_mm:run.x,world_start_z_mm:run.z,world_end_x_mm:run.end.x,world_end_z_mm:run.end.z,width_mm:run.widthMm,height_mm:run.heightMm,offset_mm:run.offsetMm,gross_wall_area_mm2:run.grossAreaMm2,aperture_area_mm2:run.apertureAreaMm2,solid_wall_area_mm2:run.solidAreaMm2});
  for(const f of run.openings)row(f.type,f.id,run,{world_start_x_mm:f.start.x,world_start_z_mm:f.start.z,world_end_x_mm:f.end.x,world_end_z_mm:f.end.z,width_mm:f.widthMm,height_mm:f.heightMm,offset_mm:f.offsetMm,offset_basis:f.offsetBasis,start_from_run_mm:f.startFromRunMm,end_to_run_mm:f.endToRunMm,sill_mm:f.sillMm,head_mm:f.headMm,above_head_mm:f.aboveHeadMm,aperture_area_mm2:f.apertureAreaMm2});
  for(const u of run.utilities)row('utility-'+u.type,u.id,run,{world_start_x_mm:u.position.x,world_start_z_mm:u.position.z,offset_mm:u.offsetMm,offset_basis:'exterior-global-min-axis',start_from_run_mm:u.startFromRunMm,end_to_run_mm:u.endToRunMm,utility_height_mm:u.heightMm});
 }
 for(const c of columns)row('existing-column',c.id,null,{world_start_x_mm:c.x,world_start_z_mm:c.z,world_end_x_mm:c.x+c.w,world_end_z_mm:c.z+c.d,width_mm:c.w,depth_mm:c.d,height_mm:c.heightMm,footprint_area_mm2:c.footprintAreaMm2});
 const csv=[header,...rows].map(a=>a.map(cell).join(',')).join('\r\n')+'\r\n';
 const t=(en,ar)=>tr(lang,en,ar),num=n=>String(n),m2=n=>(n/1e6).toFixed(6);
 const lines=[];
 const add=(text,{bold=false,small=false}={})=>lines.push({text,bold,small});
 add(t('ELKA · Measured site schedule','إلكا · جدول قياسات الموقع'),{bold:true});
 add(t('PRELIMINARY · NOT FOR PRODUCTION · millimetres (mm)','مبدئي · غير صالح للتصنيع · مليمتر (مم)'),{bold:true});
 add(t('Room bounding dimensions: ','الأبعاد الكلية للغرفة: ')+r.w+' × '+r.d+' × '+r.h+' mm');
 add(t('Measured floor / column footprint / floor excluding columns (m²): ','مساحة الأرضية / الأعمدة / الأرضية بعد استبعاد الأعمدة (م²): ')+[netFloorAreaMm2,columnFootprintAreaMm2,data.floorAreaExcludingColumnsMm2].map(m2).join(' / '));
 add(t('Offsets increase with world x (west to east) or z (north to south); run margins are measured from minimum-axis endpoint.','تزداد الإزاحات مع x (غرب إلى شرق) أو z (شمال إلى جنوب)؛ الهوامش من بداية المحور.'),{small:true});
 for(const run of runs){
  add(t('Wall run ','مسار الجدار ')+run.id+' · '+run.widthMm+' × '+run.heightMm+' mm · ('+run.x+', '+run.z+') → ('+run.end.x+', '+run.end.z+')',{bold:true});
  add(t('Gross / aperture / remaining wall surface (m²): ','المساحة الإجمالية / الفتحات / سطح الجدار المتبقي (م²): ')+[run.grossAreaMm2,run.apertureAreaMm2,run.solidAreaMm2].map(m2).join(' / '));
  for(const [i,f] of run.openings.entries()){
   add(t(f.type==='window'?'Window':'Door',f.type==='window'?'نافذة':'باب')+' '+(i+1)+' · '+f.widthMm+' × '+f.heightMm+' mm · '+t('offset ','إزاحة ')+f.offsetMm+' · '+f.offsetBasis);
   add(t('Run start/end margins · sill/head/above head (mm): ','هوامش البداية والنهاية · الجلسة/الرأس/فوق الرأس (مم): ')+[f.startFromRunMm,f.endToRunMm].join(' / ')+' · '+[f.sillMm,f.headMm,f.aboveHeadMm].join(' / '),{small:true});
  }
  for(const [i,u] of run.utilities.entries())add(t('Utility marker ','نقطة خدمة ')+(i+1)+' · '+u.type+' · '+t('offset / height / run margins (mm): ','الإزاحة / الارتفاع / الهوامش (مم): ')+[u.offsetMm,u.heightMm,u.startFromRunMm,u.endToRunMm].join(' / '));
  if(!run.openings.length&&!run.utilities.length)add(t('No measured openings or utility points on this run.','لا توجد فتحات أو نقاط خدمة مقاسة على هذا المسار.'),{small:true});
 }
 for(const [i,c] of columns.entries())add(t('Existing column ','عمود قائم ')+(i+1)+' · '+c.w+' × '+c.d+' × '+c.heightMm+' mm · (x,z)=('+c.x+', '+c.z+')');
 add(t('Geometry only. Wall surface area is not a finish order, cladding quantity or construction estimate.','هندسة فقط. مساحة سطح الجدار ليست طلب تشطيب أو كمية كسوة أو تقدير إنشاء.'),{bold:true,small:true});
 add(t('No door swing, structural, service routing, appliance, access or installation approval. Verify on site.','لا اعتماد لحركة الأبواب أو الهيكل أو مسارات الخدمات أو الأجهزة أو الوصول أو التركيب. تحقق في الموقع.'),{small:true});
 const height=44+lines.length*30;
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="'+height+'" viewBox="0 0 1200 '+height+'" role="img"><title>'+esc(t('Measured site schedule','جدول قياسات الموقع'))+'</title><rect width="1200" height="'+height+'" fill="#fffdf8"/><g font-family="Arial,Tahoma,sans-serif" fill="#342d27">'+lines.map((l,i)=>'<text x="'+(lang==='ar'?1160:40)+'" y="'+(36+i*30)+'" text-anchor="'+(lang==='ar'?'end':'start')+'" font-size="'+(l.small?14:18)+'"'+(l.bold?' font-weight="bold"':'')+'>'+esc(l.text)+'</text>').join('')+'</g></svg>';
 return {data,csv,svg};
}
