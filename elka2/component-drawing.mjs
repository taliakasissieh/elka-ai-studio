// Selected-component orthographic concept drawing from the same actual mesh
// as native rendering. Scale-to-fit only; not fabrication or installation.
import {validate,bounds,interiorPlan,bom,shelfElevationsMm,railHeightFor,shelfThicknessFor,drawerOpeningHeightsFor,partitionPlan,backThicknessFor,plinthPlan,claddingPlan,claddingWallContact,rearWallContact,shoeStoragePlan,blindCornerPlan,roomDividerPlan,platformBedPlan} from './model.mjs';
import {detailGeometry} from './render.mjs';
import {pieceDisplayLabel} from './voice.mjs';
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&apos;");
const round=n=>Math.round(n*10000)/10000;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const tr=(lang,en,ar)=>lang==='ar'?ar:en;
export function supportsComponentInteriorDrawing(p){const ip=p?interiorPlan(p):null;return !!(ip&&!ip.issues.length);}
function localFrame(p){
 const b=bounds(p),i=p.rotation/90,c=[1,0,-1,0][i],s=[0,1,0,-1][i],cx=b.x+b.w/2,cz=b.z+b.d/2,Y=p.y??(p.type==='wall'?1450:0);
 return {
  point:([x,y,z])=>[round((x-cx)*c-(z-cz)*s+p.w/2),round(y-Y),round((x-cx)*s+(z-cz)*c+p.d/2)],
  normal:([x,y,z])=>[x*c-z*s,y,x*s+z*c]
 };
}
const viewDefs={
 front:{axes:(x,y,z,p)=>[x,p.h-y,z],normal:n=>n[2],size:p=>[p.w,p.h],label:['Front elevation','الواجهة الأمامية'],xLabel:['Width','العرض'],yLabel:['Height','الارتفاع']},
 side:{axes:(x,y,z,p)=>[p.d-z,p.h-y,x],normal:n=>n[0],size:p=>[p.d,p.h],label:['Right-side elevation','الواجهة اليمنى'],xLabel:['Depth','العمق'],yLabel:['Height','الارتفاع']},
 top:{axes:(x,y,z)=>[x,z,y],normal:n=>n[1],size:p=>[p.w,p.d],label:['Top plan','المسقط الأفقي'],xLabel:['Width','العرض'],yLabel:['Depth','العمق']}
};
function projectFaces(piece,faces){
 const frame=localFrame(piece);
 return Object.entries(viewDefs).map(([name,d])=>{
  const [widthMm,heightMm]=d.size(piece),projected=[];
  for(const f of faces){
   const n=frame.normal(f.n);if(d.normal(n)<=1e-8)continue;
   const xyz=f.vs.map(v=>d.axes(...frame.point(v),piece));
   const points=xyz.map(([x,y])=>[round(x),round(y)]);
   const area=Math.abs(points.reduce((sum,a,i)=>{const b=points[(i+1)%points.length];return sum+a[0]*b[1]-a[1]*b[0];},0))/2;
   if(area<1e-6)continue;
   projected.push({part:f.part??null,material:f.material??0,points,depthMm:round(xyz.reduce((sum,v)=>sum+v[2],0)/xyz.length),color:f.c??[.65,.62,.58]});
  }
  // Orthographic painter view of actual model surfaces. No hidden-line or
  // machining certification. Nearer surfaces paint over farther surfaces.
  projected.sort((a,b)=>a.depthMm-b.depthMm);
  return {name,widthMm,heightMm,faces:projected};
 });
}
function fillColor(c){
 return '#'+c.slice(0,3).map(v=>Math.round((clamp(Number(v)||0,0,1)*.77+.23)*255).toString(16).padStart(2,'0')).join('');
}
export function buildComponentDrawing(project,pieceId,{view='closed',lang='en'}={}){
 if(validate(project).length)throw Error('Valid editable project required');
 const p=project.pieces.find(x=>x.id===pieceId);
 if(!p)throw Error('Selected component required');
 if(!['closed','inside'].includes(view)||view==='inside'&&!supportsComponentInteriorDrawing(p))throw Error('Unsupported component drawing view');
 lang=lang==='ar'?'ar':'en';
 const detail=detailGeometry(project,{focusId:pieceId,...(view==='inside'?{inspectId:pieceId}:{})});
 const faces=detail.faces.filter(f=>f.id===pieceId);
 if(!faces.length||faces.length>25000)throw Error('Component drawing geometry unavailable or too complex');
 const views=projectFaces(p,faces);
 const scale=Math.min(430/Math.max(p.w,p.d),250/Math.max(p.h,p.d)),slots=[[40,118],[620,118],[40,470]];
 const txt=(x,y,s,attrs='')=>'<text x="'+x+'" y="'+y+'" '+attrs+'>'+esc(s)+'</text>';
 const line=(x1,y1,x2,y2,extra='')=>'<line x1="'+round(x1)+'" y1="'+round(y1)+'" x2="'+round(x2)+'" y2="'+round(y2)+'" '+extra+'/>';
 const title=pieceDisplayLabel(p,lang),out=[
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900" width="1200" height="900" role="img" aria-labelledby="drawing-title drawing-desc">',
  '<title id="drawing-title">'+esc(title)+'</title><desc id="drawing-desc">'+esc(tr(lang,'Preliminary front, right and top orthographic concept views; measured editable dimensions, scale-to-fit. Not for production.','مساقط أمامية ويمنى وأفقية تصورية مبدئية؛ قياسات النموذج القابل للتعديل، ملاءمة الصفحة فقط. غير صالحة للتصنيع.'))+'</desc>',
  '<rect width="1200" height="900" fill="#fffdf8"/><g font-family="Arial, Tahoma, sans-serif" fill="#243b34">',
  txt(38,34,'ELKA | '+tr(lang,'TECHNICAL CONCEPT DRAWING','رسم تقني تصوري'),'font-size="16" font-weight="bold"'),
  txt(38,62,title,'font-size="22" font-weight="bold"'),
  txt(38,85,tr(lang,'PRELIMINARY — NOT FOR PRODUCTION · SCALE TO FIT · mm','مبدئي — غير صالح للتصنيع · ملاءمة الصفحة · مم'),'font-size="13" fill="#9a4e36" font-weight="bold"'),
  line(38,97,1162,97,'stroke="#b4a38b"')
 ];
 for(const [i,v] of views.entries()){
  const d=viewDefs[v.name],[sx,sy]=slots[i],ww=v.widthMm*scale,hh=v.heightMm*scale,x=sx+35+(470-ww)/2,y=sy+25+(250-hh)/2;
  out.push('<g data-drawing-view="'+v.name+'">',txt(sx+255,sy+5,tr(lang,...d.label),'font-size="15" text-anchor="middle" font-weight="bold"'));
  // Actual rendered polygons, no external images, scripts or invented parts.
  for(const f of v.faces){const points=f.points.map(([u,z])=>round(x+u*scale)+','+round(y+z*scale)).join(' ');
   const outline=/^(side-left|side-right|top|bottom|back|shelf-\d+(?:-left|-right)?|partition-vertical|door-\d+|drawer-front-\d+|worktop)$/.test(f.part??'')&&f.points.length===4;
   // Planar cabinet-part outlines reveal actual panel edges; do not outline
   // every tessellated upholstery/round surface triangle.
   out.push('<polygon data-part="'+esc(f.part??'')+'" points="'+points+'" fill="'+fillColor(f.color)+'" fill-opacity="1"'+(outline?' stroke="#62594c" stroke-width=".65" stroke-linejoin="round"':'')+'/>');
  }
  // Reserved dimension envelope uses authoritative editable millimetres.
  out.push('<rect x="'+round(x)+'" y="'+round(y)+'" width="'+round(ww)+'" height="'+round(hh)+'" fill="none" stroke="#59635d" stroke-dasharray="4 3" stroke-width=".8"/>');
  const dy=y+hh+26,dx=x-25,stroke='stroke="#314a41" stroke-width="1"';
  out.push(line(x,y+hh,x,dy+6,stroke),line(x+ww,y+hh,x+ww,dy+6,stroke),line(x,dy,x+ww,dy,stroke),
   line(x-3,dy+3,x+3,dy-3,stroke),line(x+ww-3,dy+3,x+ww+3,dy-3,stroke),
   txt(x+ww/2,dy+17,v.widthMm+' mm','text-anchor="middle" font-size="12" font-weight="bold"'));
  out.push(line(x,y,dx-6,y,stroke),line(x,y+hh,dx-6,y+hh,stroke),line(dx,y,dx,y+hh,stroke),
   line(dx-3,y+3,dx+3,y-3,stroke),line(dx-3,y+hh+3,dx+3,y+hh-3,stroke),
   txt(dx-9,y+hh/2,v.heightMm+' mm','text-anchor="middle" font-size="12" font-weight="bold" transform="rotate(-90 '+round(dx-9)+' '+round(y+hh/2)+')"'));
  // Actual measured shelf undersides, from the existing shared interior plan.
  // Avoid overlapping labels on dense shelves; exact values remain in notes.
  const shelves=view==='inside'&&v.name==='front'?shelfElevationsMm(p):null;
  if(shelves?.length&&shelves.length<=8&&shelves.every((h,j)=>!j||(h-shelves[j-1])*scale>=15)){
   for(const value of shelves){const yy=y+(p.h-value)*scale;
    out.push(line(x+ww,yy,x+ww+16,yy,'stroke="#6e786e" stroke-width=".8"'),txt(x+ww+20,yy+4,value+' mm','font-size="10" fill="#45574e" data-shelf-underside-mm="'+value+'"'));
   }
  }
  out.push('</g>');
 }
 const metaX=655,metaY=493;
 out.push(txt(metaX,metaY,tr(lang,'Editable component envelope','حدود القطعة القابلة للتعديل'),'font-size="17" font-weight="bold"'));
 const lines=[
  tr(lang,'Width × depth × height: ','العرض × العمق × الارتفاع: ')+[p.w,p.d,p.h].join(' × ')+' mm',
  tr(lang,'Room rotation: ','الدوران في الغرفة: ')+p.rotation+'°',
  tr(lang,'Elevation from room floor: ','الارتفاع عن أرضية الغرفة: ')+(p.y??(p.type==='wall'?1450:0))+' mm',
  tr(lang,'View: ','العرض: ')+(view==='inside'?tr(lang,'Interior inspection','معاينة الداخل'):tr(lang,'Closed exterior','واجهة مغلقة')),
  tr(lang,'Dashed rectangle: conservative editable envelope.','المستطيل المتقطع: حدود النموذج المحافظة.'),
  tr(lang,'Concept visible surface projection; no hidden-line certification.','إسقاط تصوري للأسطح؛ دون اعتماد الخطوط المخفية.'),
  tr(lang,'Confirm actual materials, drilling, support and factory dimensions.','تحقق من المواد والحفر والتثبيت وقياسات المصنع.')
 ];
 const shelfHeights=shelfElevationsMm(p);
 const platformBed=platformBedPlan(p);if(platformBed)lines.push(tr(lang,'Headboardless · feet / base height / mattress envelope W×D×H (mm): ','بدون رأسية · ارتفاع الأقدام / القاعدة / حيز المرتبة عرض×عمق×ارتفاع (مم): ')+[platformBed.feetHeightMm,platformBed.baseHeightMm,platformBed.mattressWidthMm+'×'+platformBed.mattressDepthMm+'×'+platformBed.mattressHeightMm].join(' / '));
 const roomDivider=roomDividerPlan(p);if(roomDivider)lines.push(tr(lang,'Two-sided open shelf levels / left and right clear bays / depth / gap (mm): ','مستويات الأرفف المفتوحة من الجهتين / عرض الحجرتين / العمق / الخلوص (مم): ')+[roomDivider.shelfLevels,roomDivider.leftClearMm,roomDivider.rightClearMm,roomDivider.shelfDepthMm,roomDivider.minClearGapMm].join(' / '));
 const blindCorner=blindCornerPlan(p);if(blindCorner)lines.push(tr(lang,'Fixed blind front / nominal access bay / actual leaf width (mm): ','الواجهة الثابتة / فتحة الوصول الاسمية / عرض الدرفة الفعلي (مم): ')+[blindCorner.blindFrontWidthMm,blindCorner.accessBayWidthMm,blindCorner.accessDoorWidthMm].join(' / '));
 const shoeStorage=shoeStoragePlan(p);if(shoeStorage)lines.push(tr(lang,'Level shelves / usable depth / minimum clear gap (mm): ','الرفوف الأفقية / العمق المتاح / الخلوص الأدنى (مم): ')+[shoeStorage.shelfCount,shoeStorage.shelfDepthMm,shoeStorage.minClearGapMm].join(' / '));
 if(p.type==='dressing-island')lines.push(tr(lang,'Single access face · board top 18 mm · no stone or jewellery accessories','واجهة وصول واحدة · سطح لوح ١٨ مم · لا حجر أو إكسسوارات مجوهرات'));
 if(p.type==='floating-media')lines.push(tr(lang,'Lower / upper mounting height (mm): ','ارتفاع التركيب أسفل / أعلى (مم): ')+p.y+' / '+(p.y+p.h)+' · '+tr(lang,'wall run ','مسار الجدار ')+rearWallContact(project.room,p).id);
 const cladding=claddingPlan(p);if(cladding)lines.push(tr(lang,'Fluted cladding: ','كسوة مخددة: ')+cladding.slatCount+' '+tr(lang,'slats, width / backing / slat depth (mm): ','شرائح، العرض / اللوح / عمق الشريحة (مم): ')+[cladding.slatWidthMm,cladding.backingThicknessMm,cladding.slatThicknessMm].join(' / ')+' · '+tr(lang,'wall run ','مسار الجدار ')+claddingWallContact(project.room,p).id);
 const plinth=plinthPlan(p);if(plinth)lines.push(tr(lang,'Plinth height / front setback / body height (mm): ','ارتفاع القاعدة / التراجع الأمامي / ارتفاع الجسم (مم): ')+[plinth.heightMm,plinth.setbackMm,plinth.bodyHeightMm].join(' / '));
 if(p.backThicknessMm===18)lines.push(tr(lang,'Back board envelope thickness (mm): ','سماكة لوح الظهر التصورية (مم): ')+backThicknessFor(p));
 const division=partitionPlan(p);if(division)lines.push(tr(lang,'Divider center from left (mm): ','مركز الفاصل من اليسار (مم): ')+division.centerMm+' · '+tr(lang,'clear bays ','الخلوص في القسمين ')+division.leftClearMm+' / '+division.rightClearMm+' mm');
 if(p.drawerOpeningHeightsMm?.length)lines.push(tr(lang,'Drawer openings bottom to top (mm): ','ارتفاعات فتحات الأدراج من الأسفل إلى الأعلى (مم): ')+drawerOpeningHeightsFor(p).join(', '));
 if(view==='inside'&&railHeightFor(p)!==null)lines.push(tr(lang,'Rail center from cabinet base (mm): ','مركز قضيب التعليق من قاعدة الخزانة (مم): ')+railHeightFor(p));
 if(view==='inside'&&p.shelfThicknessMm&&p.shelfThicknessMm!==18)lines.push(tr(lang,'Shelf board envelope thickness (mm): ','سماكة لوح الرف التصورية (مم): ')+shelfThicknessFor(p));
 if(view==='inside'&&shelfHeights?.length)lines.push(tr(lang,'Shelf undersides from cabinet base (mm): ','ارتفاعات أسفل الرفوف من قاعدة الخزانة (مم): ')+shelfHeights.join(', '));
 lines.forEach((s,i)=>out.push(txt(metaX,metaY+25+i*23,s,'font-size="12"')));
 out.push(line(38,840,1162,840,'stroke="#b4a38b"'),txt(38,860,tr(lang,'Preliminary model view · not a fabrication drawing or Cabinet Vision import.','عرض نموذج مبدئي · ليس رسم تصنيع أو ملف استيراد Cabinet Vision.'),'font-size="12" fill="#9a4e36"'),'</g></svg>');
 return {svg:out.join(''),filename:'elka-component-'+pieceId+'-'+view+'.svg',projectId:project.id,pieceId,dimensions:{w:p.w,d:p.d,h:p.h},view,views,preliminary:true,manufacturingStatus:'PRELIMINARY_NOT_FOR_PRODUCTION',nativeImportVerified:false,panels:bom(project).panels.filter(row=>row.pieceId===pieceId),...(shelfHeights?.length?{shelfHeightsMm:shelfHeights}:{}),...(p.shelfThicknessMm&&p.shelfThicknessMm!==18?{shelfThicknessMm:shelfThicknessFor(p)}:{}),...(p.drawerOpeningHeightsMm?.length?{drawerOpeningHeightsMm:drawerOpeningHeightsFor(p)}:{}),...(division?{partition:division}:{}),...(p.backThicknessMm===18?{backThicknessMm:18}:{}),...(plinth?{plinth}: {}),...(cladding?{cladding:{slatCount:cladding.slatCount,slatLeftMm:cladding.slatLeftMm,wallRunId:claddingWallContact(project.room,p).id}}:{}),...(p.type==='floating-media'?{mounting:{lowerMm:p.y,upperMm:p.y+p.h,wallRunId:rearWallContact(project.room,p).id}}:{})};
}
