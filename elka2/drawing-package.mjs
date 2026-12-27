import {buildSiteSurvey} from './site-survey.mjs';
import {wallMountingDimensions} from './wall-mounting.mjs';
// Separate measured drawing review bundle. All views share one validated snapshot.
// No production drawings, supplier approval, CAD import, or printing-scale promise.
import {validate,bounds,estimate,bom} from './model.mjs';
import {roomFloorRectangles,roomOutline,roomWallRuns,roomNotchRect} from './room-footprint.mjs';
import {roomUtilityPosition,featureWorldSpan} from './room-features.mjs';
import {buildRoomElevation} from './room-elevation.mjs';
import {buildComponentDrawing,supportsComponentInteriorDrawing} from './component-drawing.mjs';
import {storedZip} from './technical-package.mjs';
import {pieceDisplayLabel} from './voice.mjs';
export const DRAWING_PACKAGE_LIMITS=Object.freeze({pieces:120,components:12,bytes:16*1024*1024});
const STATUS='PRELIMINARY_NOT_FOR_PRODUCTION';
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&apos;");
const tr=(lang,en,ar)=>lang==='ar'?ar:en;
const round=n=>Math.round(n*10000)/10000;
const mm=(v)=>String(v)+' mm';
function planData(p,lang){
 const r=p.room,outline=roomOutline(r),wallRuns=roomWallRuns(r),floorRectangles=roomFloorRectangles(r);
 const pieces=p.pieces.map((item,i)=>({number:i+1,id:item.id,type:item.type,label:pieceDisplayLabel(item,lang==='ar'?'ar-JO':'en'),widthMm:item.w,depthMm:item.d,heightMm:item.h,elevationMm:item.y??(item.type==='wall'?1450:0),rotation:item.rotation,finish:item.finish,reservedFootprint:bounds(item)}));
 const openings=(r.features??[]).map(f=>{const span=featureWorldSpan(r,f);return {...f,start:span.start,end:span.end,...(f.wall.startsWith('notch-')?{runId:span.run.id,offsetBasis:'return-local-min-axis',inwardNormal:{x:span.run.nx,z:span.run.nz}}:{})};});
 return {dimensionsMm:{w:r.w,d:r.d,h:r.h},outline,wallRuns,floorRectangles,netFloorAreaMm2:floorRectangles.reduce((a,b)=>a+b.w*b.d,0),missingCorner:roomNotchRect(r),columns:structuredClone(r.columns??[]),openings,utilities:(r.utilities??[]).map(u=>({...u,position:roomUtilityPosition(r,u)})),pieces};
}
function planSVG(data,lang){
 const {w,d,h}=data.dimensionsMm,s=Math.min(940/w,670/d),ox=130+(940-w*s)/2,oz=130+(670-d*s)/2;
 const X=x=>round(ox+x*s),Z=z=>round(oz+z*s),L=n=>round(n*s);
 const line=(x,z,x2,z2,attrs='')=>`<line x1="${X(x)}" y1="${Z(z)}" x2="${X(x2)}" y2="${Z(z2)}" ${attrs}/>`;
 const rect=(b,attrs='')=>`<rect x="${X(b.x)}" y="${Z(b.z)}" width="${L(b.w)}" height="${L(b.d)}" ${attrs}/>`;
 const text=(x,y,v,attrs='')=>`<text x="${round(x)}" y="${round(y)}" ${attrs}>${esc(v)}</text>`;
 const pointLabel=(x,z,t,attrs='')=>text(X(x),Z(z),t,attrs);
 const out=[`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="960" viewBox="0 0 1200 960" role="img"><title>${esc(tr(lang,'Measured floor plan — preliminary','مسقط أفقي مقاس — مبدئي'))}</title><rect width="1200" height="960" fill="#fff"/><g font-family="Arial,sans-serif" fill="#322c27" font-size="16">`,
 text(35,36,tr(lang,'ELKA · Measured floor plan','إلكا · مسقط أفقي مقاس'),'font-size="26" font-weight="bold"'),
 text(35,65,tr(lang,'PRELIMINARY · NOT FOR PRODUCTION','مبدئي · غير صالح للتصنيع'),'fill="#9b4e25" font-weight="bold"'),
 text(35,90,tr(lang,'Scale-to-fit · millimetres · north up · reserved furniture footprints, not cut lines','ملاءمة للصفحة · مليمتر · الشمال لأعلى · حدود الأثاث المحجوزة وليست خطوط قص')),
 `<polygon data-room-outline="true" points="${data.outline.map(p=>X(p.x)+','+Z(p.z)).join(' ')}" fill="#f5f0e6" stroke="#493e34" stroke-width="3" stroke-linejoin="round"/>`];
 if(data.missingCorner){out.push(rect(data.missingCorner,'data-missing-corner="true" fill="#fff" stroke="#a99f92" stroke-dasharray="5 4"'),pointLabel(data.missingCorner.x+data.missingCorner.w/2,data.missingCorner.z+data.missingCorner.d/2,tr(lang,'Outside room','خارج الغرفة'),'text-anchor="middle" font-size="12"'));}
 for(const c of data.columns)out.push(rect(c,`data-column="${esc(c.id)}" fill="#b7b4ae" stroke="#555" stroke-width="1.5"`));
 // Floor and elevated reserves may overlap; dashed outlines distinguish elevated pieces.
 for(const item of [...data.pieces].sort((a,b)=>a.elevationMm-b.elevationMm||a.number-b.number)){
  const b=item.reservedFootprint;
  out.push(rect(b,`data-piece="${esc(item.id)}" fill="${item.elevationMm?'none':'#d7bc9a'}" fill-opacity=".64" stroke="#765d47" stroke-width="1.2" ${item.elevationMm?'stroke-dasharray="5 3"':''}`),
   pointLabel(b.x+b.w/2,b.z+b.d/2,item.number,'text-anchor="middle" dominant-baseline="middle" font-weight="bold" font-size="13"'));
 }
 for(const f of data.openings)out.push(line(f.start.x,f.start.z,f.end.x,f.end.z,`data-opening="${esc(f.id)}" stroke="#fff" stroke-width="7"`),line(f.start.x,f.start.z,f.end.x,f.end.z,`stroke="${f.type==='door'?'#936c3c':'#437c90'}" stroke-width="3" ${f.type==='door'?'stroke-dasharray="7 4"':''}`));
 for(const u of data.utilities)out.push(`<circle data-utility="${esc(u.id)}" cx="${X(u.position.x)}" cy="${Z(u.position.z)}" r="5" fill="#8c5780" stroke="white" stroke-width="1.5"/>`);
 // Exact run length schedule in JSON; show measured line lengths on every actual wall.
 for(const run of data.wallRuns){const midX=run.x+run.dx*run.widthMm/2,midZ=run.z+run.dz*run.widthMm/2;out.push(text(X(midX)-run.nx*17,Z(midZ)-run.nz*17,run.widthMm,'text-anchor="middle" dominant-baseline="middle" font-size="12" fill="#493e34" paint-order="stroke" stroke="#fff" stroke-width="3"'));}
 const dim=(x,z,x2,z2,label)=>[line(x,z,x2,z2,'stroke="#6f665d" stroke-width="1"'),pointLabel((x+x2)/2,(z+z2)/2,label,'font-size="13" text-anchor="middle" dominant-baseline="middle" stroke="#fff" stroke-width="4" paint-order="stroke"')];
 out.push(...dim(0,-35/s,w,-35/s,mm(w)),...dim(-38/s,0,-38/s,d,mm(d)),
 text(35,850,tr(lang,'Gross bounding dimensions: ','الأبعاد الكلية: ')+`${w} × ${d} × ${h} mm`),
 text(35,875,tr(lang,'Net usable floor area: ','صافي مساحة الأرضية: ')+(data.netFloorAreaMm2/1000000).toFixed(4)+' m²'),
 text(35,900,tr(lang,'Numbers correspond to measurements.json. Dashed furniture = elevated; blue = window; brown dashed = door; purple = utility.','الأرقام تقابل ملف القياسات. أثاث متقطع = مرتفع؛ أزرق = نافذة؛ بني متقطع = باب؛ أرجواني = نقطة خدمة.'),'font-size="13"'),
 text(35,925,tr(lang,'No door swing, structural, services, access or installation approval. Verify all measurements on site.','لا اعتماد لحركة الأبواب أو الهيكل أو الخدمات أو الوصول أو التركيب. تحقق من القياسات في الموقع.'),'font-size="13"'),'</g></svg>');
 return out.join('');
}
export function buildDrawingPackage(project,{lang='en',componentIds=[],includeSiteSurvey=false}={}){
 if(!['en','ar'].includes(lang))throw Error('Unsupported drawing language');
 if(validate(project).length)throw Error('Valid editable project required');
 if(project.pieces.length>DRAWING_PACKAGE_LIMITS.pieces)throw Error('Drawing package room exceeds 120 components');
 if(!Array.isArray(componentIds)||componentIds.length>DRAWING_PACKAGE_LIMITS.components||new Set(componentIds).size!==componentIds.length||componentIds.some(id=>typeof id!=='string'||!project.pieces.some(p=>p.id===id)))throw Error('Select up to 12 distinct existing components');
 const p=structuredClone(project),data=planData(p,lang),files=[],enc=new TextEncoder();let size=0;
 const add=(name,text)=>{size+=enc.encode(text).length+name.length*2+76;if(size+22>DRAWING_PACKAGE_LIMITS.bytes)throw Error('Drawing package exceeds 16 MiB; select fewer components or a smaller room');files.push({name,text});};
 const manifest={format:'ELKA-drawing-review/1',language:lang,manufacturingStatus:STATUS,nativeImportVerified:false,scale:'scale-to-fit-not-print-scale',projection:'depth-sorted-approximation-not-hidden-line-CAD',project:p,estimate:estimate(p),bom:bom(p),measurements:data,wallMounting:p.pieces.filter(x=>['wall','floating-media'].includes(x.type)).map(x=>wallMountingDimensions(p.room,x,p.pieces)),drawings:[]};
 add('plan.svg',planSVG(data,lang));manifest.drawings.push({file:'plan.svg',view:'reserved-footprint-plan'});
 for(const wall of ['north','south','west','east']){const result=buildRoomElevation(p,{wall,lang}),file='elevation-'+wall+'.svg';add(file,result.svg);manifest.drawings.push({file,view:'room-elevation',wall,dimensions:result.dimensions,wallRuns:result.wallRuns,openings:result.openings,utilities:result.utilities});}
 for(const [i,id] of componentIds.entries()){const piece=p.pieces.find(x=>x.id===id),n=String(i+1).padStart(2,'0');for(const view of ['closed',...(supportsComponentInteriorDrawing(piece)?['inside']:[])]){const result=buildComponentDrawing(p,id,{view,lang}),file='component-'+n+'-'+view+'.svg';add(file,result.svg);manifest.drawings.push({file,view:'component-'+view,componentId:id,dimensions:result.dimensions});}}
 if(includeSiteSurvey){const survey=buildSiteSurvey(p,{lang});add('site-survey.svg',survey.svg);add('site-survey.csv',survey.csv);add('site-survey.json',JSON.stringify(survey.data,null,2)+'\n');manifest.drawings.push({file:'site-survey.svg',view:'measured-site-schedule'});}
 add('measurements.json',JSON.stringify(manifest,null,2)+'\n');
 add('README.txt',`ELKA measured drawing review bundle
${STATUS}
Preliminary orthographic concept views from one editable model. No production release,
commercial offer or native Cabinet Vision import verification. Scale-to-fit only;
printed SVG dimensions are NOT a physical print scale. Depth-sorted surfaces are an
approximation, not certified hidden-line CAD. The floor plan shows conservative
reserved footprints, with elevated units dashed; no door swing or services routing.
Exact dimensions, measured wall runs/openings/columns/utility markers and component
IDs in measurements.json. Selected components only have detailed orthographic views;
interior drawings included where actual cabinet plans support them. Wall mounting measurements
are rear-edge geometry only, not backing or anchor verification; installation is unquoted.
Site measurements, margins, access, appliance templates, attachment, drilling, hardware,
services, and engineering/factory verification required. No structural or installation
approval. Price/BOM reference in JSON remains provisional, not an approved quotation.
No PDF file or native CAD import is included; use an SVG viewer to print/Save PDF.
حزمة رسومات مقاسة مبدئية غير صالحة للتصنيع. ليست عرض سعر أو اعتماد استيراد Cabinet Vision.
الرسومات ملائمة للصفحة وليست بمقياس طباعة فعلي؛ القياسات الدقيقة في measurements.json.
تمثل الحدود المحجوزة للأثاث ولا تعتمد حركة الأبواب أو الخدمات أو الهيكل أو التركيب.
يلزم التحقق في الموقع ومراجعة المصنع والمورد. لا يوجد ملف PDF أو استيراد CAD أصلي.
${data.openings.some(f=>f.wall.startsWith('notch-'))?'Measured inner return apertures use local offsets from the minimum x/z of their actual wall run; no exterior circulation or structure is approved. فتحات الرجعة الداخلية بإزاحات محلية؛ لا اعتماد لمسار خارجي أو إنشائي.\n':''}`);
 const bytes=storedZip(files);if(bytes.length>DRAWING_PACKAGE_LIMITS.bytes)throw Error('Drawing package exceeds 16 MiB');
 return {filename:'elka-drawing-review-'+lang+'.zip',files,bytes,manifest};
}
