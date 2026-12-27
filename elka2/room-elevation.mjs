// Measured target-wall orthographic room elevation. Actual editable geometry
// only; opaque surface projection, not CAD hidden-line or fabrication proof.
import {validate,bounds} from './model.mjs';
import {geometry} from './render.mjs';
import {roomWallRuns,roomNotchRect,roomFloorRectangles} from './room-footprint.mjs';
import {wallSegments,roomUtilityPosition,featureWorldSpan} from './room-features.mjs';
import {pieceDisplayLabel} from './voice.mjs';
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&apos;");
const round=n=>Math.round(n*10000)/10000;
const tr=(lang,en,ar)=>lang==='ar'?ar:en;
const defs={
 north:{az:0,normal:n=>n[2],u:(x,z,r)=>x,depth:(x,z)=>z,span:r=>r.w,label:['North / back wall','الجدار الشمالي / الخلفي']},
 south:{az:Math.PI,normal:n=>-n[2],u:(x,z,r)=>r.w-x,depth:(x,z)=>-z,span:r=>r.w,label:['South / front wall','الجدار الجنوبي / الأمامي']},
 west:{az:Math.PI/2,normal:n=>n[0],u:(x,z,r)=>r.d-z,depth:(x,z)=>x,span:r=>r.d,label:['West / left wall','الجدار الغربي / الأيسر']},
 east:{az:-Math.PI/2,normal:n=>-n[0],u:(x,z,r)=>z,depth:(x,z)=>-x,span:r=>r.d,label:['East / right wall','الجدار الشرقي / الأيمن']}
};
const utilityNames={water:['Water','مياه'],drain:['Drain','صرف'],electrical:['Electrical','كهرباء'],ventilation:['Ventilation','تهوية']};
const utilityColor={water:'#146998',drain:'#477872',electrical:'#8b6020',ventilation:'#785d94'};
const rgb=c=>'#'+(c??[.65,.62,.58]).slice(0,3).map(n=>Math.round((Math.max(0,Math.min(1,n))*.78+.22)*255).toString(16).padStart(2,'0')).join('');
function projection(d,r,face){
 if(d.normal(face.n)<=1e-8)return null;
 const xyz=face.vs.map(([x,y,z])=>[round(d.u(x,z,r)),round(r.h-y),round(d.depth(x,z))]),points=xyz.map(([x,y])=>[x,y]);
 const area=Math.abs(points.reduce((sum,a,i)=>{const b=points[(i+1)%points.length];return sum+a[0]*b[1]-a[1]*b[0];},0))/2;
 if(area<1e-6)return null;
 return {pieceId:face.id,part:face.part??null,material:face.material??0,points,depthMm:round(xyz.reduce((n,v)=>n+v[2],0)/xyz.length),color:face.c};
}
function wallMetadata(r,d,wall){
 const wallRuns=roomWallRuns(r).filter(x=>x.wall===wall).map(run=>{
  const a=d.u(run.x,run.z,r),b=d.u(run.x+run.dx*run.widthMm,run.z+run.dz*run.widthMm,r);
  const segments=wallSegments(r,run.id).map(s=>{
   const local=s.offsetMm-run.offsetMm,x=run.x+run.dx*local,z=run.z+run.dz*local,from=d.u(x,z,r),to=d.u(x+run.dx*s.widthMm,z+run.dz*s.widthMm,r);
   return {uMm:Math.min(from,to),vMm:r.h-s.yMm-s.heightMm,widthMm:s.widthMm,heightMm:s.heightMm};
  });
  return {...run,uMm:Math.min(a,b),depthMm:d.depth(run.x,run.z),segments};
 });
 const openings=(r.features??[]).filter(f=>wallRuns.some(x=>x.id===f.wall)).map(f=>{
  const run=wallRuns.find(x=>x.id===f.wall),span=featureWorldSpan(r,f);
  const a=d.u(span.start.x,span.start.z,r),b=d.u(span.end.x,span.end.z,r);
  return {...f,uMm:Math.min(a,b),vMm:r.h-f.sillMm-f.heightMm,depthMm:run.depthMm,...(f.wall.startsWith('notch-')?{runId:run.id,offsetBasis:'return-local-min-axis',start:span.start,end:span.end}: {})};
 });
 const utilities=(r.utilities??[]).filter(x=>x.wall===wall).map(u=>{const pos=roomUtilityPosition(r,u);return {...u,uMm:d.u(pos.x,pos.z,r),vMm:r.h-pos.y,depthMm:d.depth(pos.x,pos.z)};});
 return {wallRuns,openings,utilities};
}
export function buildRoomElevation(project,{wall='north',lang='en'}={}){
 if(validate(project).length)throw Error('Valid editable room required');
 if(!Object.hasOwn(defs,wall))throw Error('Unsupported elevation wall');
 if(project.pieces.length>120)throw Error('Room elevation supports at most 120 components; use technical schedules for larger rooms');
 lang=lang==='ar'?'ar':'en';
 const r=project.room,d=defs[wall],spanMm=d.span(r),heightMm=r.h,{wallRuns,openings,utilities}=wallMetadata(r,d,wall);
 const ids=new Set(project.pieces.map(p=>p.id)),raw=geometry(project,null,d.az,{styledFurniture:false,fullWalls:true});
 const faces=raw.filter(f=>ids.has(f.id)||typeof f.part==='string'&&f.part.startsWith('site-column-')).map(f=>projection(d,r,f)).filter(Boolean);
 if(faces.length>50000)throw Error('Room elevation geometry too complex; use selected-component drawings');
 const pieces=project.pieces.map(p=>({id:p.id,type:p.type,label:pieceDisplayLabel(p,lang),w:p.w,d:p.d,h:p.h,rotation:p.rotation,elevationMm:p.y??(p.type==='wall'?1450:0),position:{x:p.x,z:p.z}}));
 // Render walls and measured apertures at their actual boundary depths. Do not
 // invent supplier frame geometry in a technical drawing. Furniture in front
 // may obscure them; schedules below report exact measured gross openings.
 const layers=[];
 for(const run of wallRuns)for(const s of run.segments)layers.push({kind:'wall',depthMm:run.depthMm,run:run.id,...s});
 for(const f of openings)layers.push({kind:'opening',depthMm:f.depthMm,opening:f});
 for(const u of utilities)layers.push({kind:'utility',depthMm:u.depthMm,utility:u});
 for(const f of faces)layers.push({kind:'face',depthMm:f.depthMm,face:f});
 layers.sort((a,b)=>a.depthMm-b.depthMm||({wall:0,opening:1,utility:2,face:3}[a.kind]-{wall:0,opening:1,utility:2,face:3}[b.kind]));
 const scale=Math.min(1000/spanMm,410/r.h),ww=spanMm*scale,hh=r.h*scale,x=100+(1000-ww)/2,y=139+(410-hh)/2;
 const width=1200,shownPieces=pieces.slice(0,60),scheduleRows=Math.max(Math.ceil(shownPieces.length/3),Math.ceil((openings.length+utilities.length)/2)),height=Math.max(900,680+scheduleRows*30+110);
 const txt=(xx,yy,s,attr='')=>'<text x="'+round(xx)+'" y="'+round(yy)+'" '+attr+'>'+esc(s)+'</text>';
 const line=(x1,y1,x2,y2,attr='')=>'<line x1="'+round(x1)+'" y1="'+round(y1)+'" x2="'+round(x2)+'" y2="'+round(y2)+'" '+attr+'/>';
 const rect=(u,v,w,h,attr)=>'<rect x="'+round(x+u*scale)+'" y="'+round(y+v*scale)+'" width="'+round(w*scale)+'" height="'+round(h*scale)+'" '+attr+'/>';
 const notch=roomNotchRect(r),area=roomFloorRectangles(r).reduce((sum,a)=>sum+a.w*a.d,0);
 const out=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+width+' '+height+'" width="'+width+'" height="'+height+'" role="img" aria-labelledby="room-elevation-title"><title id="room-elevation-title">'+esc(tr(lang,'Measured room elevation','واجهة الغرفة المقاسة'))+'</title><rect width="1200" height="'+height+'" fill="#fffdf8"/><g font-family="Arial, Tahoma, sans-serif" fill="#243b34">',
 txt(38,34,'ELKA | '+tr(lang,'ROOM TECHNICAL CONCEPT ELEVATION','واجهة الغرفة التقنية التصورية'),'font-size="16" font-weight="bold"'),
 txt(38,61,tr(lang,...d.label),'font-size="23" font-weight="bold"'),
 txt(38,86,tr(lang,'PRELIMINARY — NOT FOR PRODUCTION · SCALE TO FIT · mm','مبدئي — غير صالح للتصنيع · ملاءمة الصفحة · مم'),'font-size="13" fill="#9a4e36" font-weight="bold"'),
 line(38,98,1162,98,'stroke="#b4a38b"')];
 out.push('<g data-room-elevation-wall="'+wall+'">');
 for(const row of layers){
  if(row.kind==='wall'){out.push(rect(row.uMm,row.vMm,row.widthMm,row.heightMm,'data-wall-run="'+esc(row.run)+'" fill="#efe9df" stroke="#b6aca0" stroke-width=".4"'));continue;}
  if(row.kind==='opening'){const f=row.opening;out.push(rect(f.uMm,f.vMm,f.widthMm,f.heightMm,'data-measured-opening="'+esc(f.id)+'" fill="'+(f.type==='window'?'#e1edf0':'#fffdf8')+'" stroke="#617d83" stroke-width="1" stroke-dasharray="4 2"'));continue;}
  if(row.kind==='utility'){const u=row.utility;out.push('<circle data-utility-marker="'+esc(u.id)+'" cx="'+round(x+u.uMm*scale)+'" cy="'+round(y+u.vMm*scale)+'" r="3.5" fill="#fffdf8" stroke="'+utilityColor[u.type]+'" stroke-width="1.5"/>');continue;}
  const f=row.face,points=f.points.map(([u,v])=>round(x+u*scale)+','+round(y+v*scale)).join(' '),outline=/^(side-left|side-right|top|bottom|back|shelf-\d+|door-\d+|drawer-front-\d+|worktop)$/.test(f.part??'')&&f.points.length===4;
  out.push('<polygon data-piece="'+esc(f.pieceId??'')+'" data-actual-part="'+esc(f.part??'')+'" points="'+points+'" fill="'+rgb(f.color)+'"'+(outline?' stroke="#675d50" stroke-width=".55"':' stroke="'+rgb(f.color)+'" stroke-width=".35" stroke-linejoin="round"')+'/>');
 }
 out.push('</g>');
 const guide='stroke="#314a41" stroke-width="1"';
 // Actual projected floor/ceiling and editable overall span, not a fake
 // rectangular footprint. Each target wall run's width is labeled separately.
 out.push(line(x,y,x+ww,y,'stroke="#485850" stroke-width="1.4"'),line(x,y+hh,x+ww,y+hh,'stroke="#485850" stroke-width="1.4"'));
 const dimY=y+hh+29,dimX=x-27;
 out.push(line(x,y+hh,x,dimY+6,guide),line(x+ww,y+hh,x+ww,dimY+6,guide),line(x,dimY,x+ww,dimY,guide),txt(x+ww/2,dimY+17,spanMm+' mm · '+tr(lang,'outer projected span','الامتداد الخارجي المسقط'),'text-anchor="middle" font-size="13" font-weight="bold"'));
 out.push(line(x,y,dimX-5,y,guide),line(x,y+hh,dimX-5,y+hh,guide),line(dimX,y,dimX,y+hh,guide),txt(dimX-10,y+hh/2,r.h+' mm','text-anchor="middle" font-size="13" font-weight="bold" transform="rotate(-90 '+round(dimX-10)+' '+round(y+hh/2)+')"'));
 for(const run of wallRuns){const a=x+run.uMm*scale,b=a+run.widthMm*scale;out.push(line(a,y-11,b,y-11,'stroke="#8c7960" stroke-width=".8"'),txt((a+b)/2,y-16,run.widthMm+' mm'+(run.id.startsWith('notch-')?' '+tr(lang,'return','رجعة'):''),'font-size="11" text-anchor="middle" fill="#79654d"'));}
 out.push(txt(38,620,tr(lang,'Measured wall references (gross openings, not supplier profiles)','مراجع الجدار المقاسة (الفتحات الإجمالية، لا مقاطع المورد)'),'font-size="14" font-weight="bold"'));
 const refs=[...openings.map(f=>tr(lang,f.type==='door'?'Door':'Window',f.type==='door'?'باب':'نافذة')+' '+f.widthMm+' × '+f.heightMm+' mm · '+tr(lang,'offset','إزاحة')+' '+f.offsetMm+' · '+tr(lang,'sill','جلسة')+' '+f.sillMm+(f.wall.startsWith('notch-')?' · '+tr(lang,f.wall==='notch-horizontal'?'horizontal return local offset':'vertical return local offset',f.wall==='notch-horizontal'?'إزاحة محلية للرجعة الأفقية':'إزاحة محلية للرجعة العمودية'):'')),...utilities.map(u=>tr(lang,...utilityNames[u.type])+' · '+tr(lang,'offset','إزاحة')+' '+u.offsetMm+' mm · '+tr(lang,'height','ارتفاع')+' '+u.heightMm+' mm')];
 const refsShown=refs.length?refs:[tr(lang,'No measured openings or points on this target wall.','لا توجد فتحات أو نقاط مقاسة على هذا الجدار.')];
 refsShown.forEach((s,i)=>out.push(txt(38+(i%2)*580,642+Math.floor(i/2)*16,s,'font-size="11"')));
 const labelY=660+Math.ceil(refsShown.length/2)*16;
 out.push(txt(38,labelY,tr(lang,'Editable component references (all geometry shown; obscured parts may not be visible)','مراجع القطع القابلة للتعديل (تظهر الهندسة الفعلية وقد تُحجب أجزاء)'),'font-size="14" font-weight="bold"'));
 shownPieces.forEach((p,i)=>out.push(txt(38+(i%3)*380,labelY+22+Math.floor(i/3)*18,p.label.slice(0,43)+' · '+p.w+'×'+p.d+'×'+p.h+' mm','font-size="10"')));
 const foot=Math.max(height-60,labelY+Math.ceil(shownPieces.length/3)*18+45);
 if(shownPieces.length<pieces.length)out.push(txt(38,foot-24,tr(lang,'Additional component labels omitted here; full technical ZIP includes all actual components.','حُذفت بعض التسميات هنا؛ يشمل الملف التقني الكامل جميع القطع الفعلية.'),'font-size="11"'));
 out.push(line(38,foot,1162,foot,'stroke="#b4a38b"'),txt(38,foot+20,tr(lang,'Opaque orthographic surface projection; no hidden-line, structural, supplier or factory approval.','إسقاط متعامد للأسطح؛ دون اعتماد الخطوط المخفية أو الإنشاء أو المورد أو المصنع.'),'font-size="11" fill="#9a4e36"'));
 if(notch)out.push(txt(38,foot+38,tr(lang,'Measured missing corner: ','الزاوية المقاسة غير الموجودة: ')+r.notch.corner+' · '+notch.w+'×'+notch.d+' mm · '+tr(lang,'net floor','صافي الأرضية')+' '+area/1e6+' m² · '+tr(lang,'measured return apertures use local offsets','فتحات الرجعة المقاسة بإزاحة محلية'),'font-size="11" fill="#9a4e36"'));
 out.push('</g></svg>');
 // Dynamic notes are bounded and included in the SVG viewport. On large
 // drawings a printout may scale smaller; no claim of physical drawing scale.
 const finalHeight=Math.max(height,foot+55),svg=out.join('').replace('viewBox="0 0 '+width+' '+height+'" width="'+width+'" height="'+height+'"','viewBox="0 0 '+width+' '+finalHeight+'" width="'+width+'" height="'+finalHeight+'"').replace('<rect width="1200" height="'+height+'" fill="#fffdf8"/>','<rect width="1200" height="'+finalHeight+'" fill="#fffdf8"/>');
 return {svg,filename:'elka-room-'+project.id+'-'+wall+'-elevation.svg',projectId:project.id,wall,dimensions:{spanMm,heightMm},wallRuns,openings,utilities,faces,pieces,preliminary:true,manufacturingStatus:'PRELIMINARY_NOT_FOR_PRODUCTION',nativeImportVerified:false,...(notch?{notch:structuredClone(r.notch),netFloorAreaMm2:area}:{})};
}
