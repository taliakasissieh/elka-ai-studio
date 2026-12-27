// ELKA showroom: curated planner proposals rendered from exact editable models.
// No marketing images or scripted AI responses are substituted for a room.
import {applyEdit,estimate,hasUnquotedOptions} from './model.mjs';
import {unquotedFurnishingNote} from './voice.mjs';
const categories=[
 {id:'living',label:'The living collection',labelAr:'مجموعة غرف المعيشة',labelDesc:'Complete seating and media compositions',labelDescAr:'تصاميم متكاملة للجلوس ووحدات التلفاز',preferred:['media','corner','conversation']},
 {id:'bedroom',label:'The bedroom collection',labelAr:'مجموعة غرف النوم',labelDesc:'Sleeping and storage compositions',labelDescAr:'تصاميم متكاملة للنوم والتخزين',preferred:['storage','suite','rest']},
 {id:'dining',label:'Dining collection',labelAr:'مجموعة غرف السفرة',labelDesc:'Tables, seating and room storage',labelDescAr:'طاولات وجلسات وتخزين',preferred:['service','six','four']},
 {id:'kitchen',label:'The kitchen atelier',labelAr:'استوديو المطابخ',labelDesc:'Work zones and integrated storage',labelDescAr:'مناطق العمل والتخزين المتكامل',preferred:['island','galley','wall']},
 {id:'dressing',label:'Dressing rooms',labelAr:'غرف الملابس',labelDesc:'Coordinated wardrobe layouts',labelDescAr:'توزيعات متناسقة للخزائن',preferred:['corner','double','linear']},
 {id:'wardrobe',label:'Built-in wardrobes',labelAr:'خزائن الملابس المدمجة',labelDesc:'Editable interior storage designs',labelDescAr:'تقسيمات تخزين داخلية قابلة للتعديل',preferred:['double','corner','linear']},
 {id:'office',label:'Home office collection',labelAr:'مجموعة المكاتب المنزلية',labelDesc:'Complete studies with workstations, seating and library storage',labelDescAr:'غرف دراسة متكاملة مع مكاتب ومقاعد وتخزين مكتبي',preferred:['focus','corner-office','shared']},
 {id:'entryway',label:'Entryway collection',labelAr:'مجموعة المداخل',labelDesc:'Composed arrival spaces with console, upholstered seating and fitted storage',labelDescAr:'مداخل متناسقة مع كونسول ومقاعد مبطنة وتخزين متكامل',preferred:['gallery','storage','welcome']},
 {id:'laundry',label:'Laundry workshop',labelAr:'غرفة الغسيل',labelDesc:'Utility storage, sink and washing/drying space allowances',labelDescAr:'تخزين خدمي وحوض وحيزا الغسالة والنشافة',preferred:['laundry-linear','laundry-parallel']},
 {id:'custom',label:'Custom furniture',labelAr:'أثاث حسب الطلب',labelDesc:'Start with an empty measured room',labelDescAr:'ابدأ بغرفة فارغة بالقياسات',preferred:[]}
];
const rooms={living:[5000,4200,2700],bedroom:[5000,4000,2700],dining:[4500,4500,2700],kitchen:[5000,4000,2700],dressing:[4000,3300,2800],wardrobe:[4000,3300,2800],office:[3800,3200,2700],entryway:[3500,2500,2700],laundry:[3500,2700,2700]};
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const modelExists=o=>o?.project&&Array.isArray(o.project.pieces)&&o.project.pieces.length>0;
// These specific rooms are fictional showroom examples, not a customer's
// measured brief. Add a sample window only if canonical validation accepts it.
function sampleWindow(project){
 if(project.room.features?.some(f=>f.type==='window'))return {project,added:false};
 const features=project.room.features||[],used=new Set(features.map(f=>f.id));let id='showroom-window',n=2;while(used.has(id))id='showroom-window-'+n++;
 for(const wall of ['north','west','east','south']){
  const length=['north','south'].includes(wall)?project.room.w:project.room.d;
  const widthMm=Math.min(1600,Math.floor((length-500)/100)*100),sillMm=950,heightMm=Math.min(1200,project.room.h-1200);
  if(widthMm<600||heightMm<300)continue;
  const offsets=[Math.round((length-widthMm)/2),250,length-widthMm-250];
  for(const offsetMm of [...new Set(offsets)].filter(x=>x>=0)){
   const feature={id,type:'window',wall,offsetMm,widthMm,sillMm,heightMm};
   try{return {project:applyEdit(project,{op:'room',patch:{features:[...features,feature]}}),added:true}}catch{}
  }
 }
 return {project,added:false};
}

export function mountShowroom({newProject,planOptions,renderPreview,onChoose,onPreview,lang='en'}={}){
 if(typeof newProject!=='function'||typeof planOptions!=='function'||typeof onChoose!=='function')throw TypeError('Showroom requires canonical planner and selection callbacks');
 let locale=typeof lang==='function'?lang():lang;const tr=(en,ar)=>locale==='ar'?ar:en;
 const root=el('section','elka-showroom');root.id='elka-showroom';root.setAttribute('aria-labelledby','showroom-heading');
 const header=el('header','showroom-header'),eyebrow=el('p','brief-eyebrow'),heading=el('h2','brief-title');heading.id='showroom-heading';const intro=el('p','brief-intro');header.append(eyebrow,heading,intro);
 const nav=el('nav','showroom-navigation');nav.setAttribute('aria-label','Room collections');
 const grid=el('div','showroom-grid');root.append(header,nav,grid);const entries=[];let queue=Promise.resolve();
 const money=n=>new Intl.NumberFormat(locale==='ar'?'ar-JO':'en-JO',{style:'currency',currency:'JOD',maximumFractionDigits:0}).format(n);
 function paintPreview(e){
  const frame=e.frame;frame.replaceChildren();e.enhance.hidden=!(e.state==='ready'&&e.quality==='concept');e.enhance.disabled=e.state==='pending';e.enhance.textContent=tr('Render this room in higher detail','اعرض هذه الغرفة بتفاصيل أعلى');frame.dataset.previewState=e.state;frame.dataset.previewQuality=e.quality||'';frame.dataset.previewReason=e.reason||'';frame.dataset.previewStyled=String(e.styled===true);frame.dataset.actualView=e.actualView||'';frame.dataset.diningFocus=String(e.state==='ready'&&e.quality==='enhanced'&&e.actualView==='room'&&e.diningFocus===true);
  if(e.state==='ready'){
   const img=el('img','showroom-image');img.src=e.src;img.alt=tr('Actual editable 3D render: '+e.option.label,'عرض ثلاثي الأبعاد للنموذج الفعلي: '+e.option.labelAr);
   img.addEventListener('error',()=>{e.state='unavailable';paintPreview(e)},{once:true});frame.append(img);
   frame.append(el('figcaption','showroom-caption',e.quality==='enhanced'?(e.actualView==='room-cutaway'?tr('Enhanced cutaway · actual editable model, not a photograph','منظور مقطعي محسّن · النموذج الفعلي القابل للتعديل، وليس صورة حقيقية'):e.actualView==='room'?tr('Eye-level room render · actual editable model, not a photograph','عرض بمستوى النظر · النموذج الفعلي القابل للتعديل، وليس صورة حقيقية'):tr('Enhanced room render · actual editable model, not a photograph','عرض غرفة محسّن · النموذج الفعلي القابل للتعديل، وليس صورة حقيقية'))+(e.styled?tr(' · Styling is not editable or included in the estimate.',' · عناصر التنسيق غير قابلة للتعديل وغير مشمولة في التقدير.'): ''):e.reason==='mobile-quick'?tr('Quick model preview · open full render for enhanced lighting','معاينة سريعة للنموذج · افتح العرض الكامل للإضاءة المحسّنة'):tr('Simplified 3D fallback · actual editable model','عرض ثلاثي الأبعاد مبسط · النموذج الفعلي القابل للتعديل')));
   if(e.quality==='enhanced'&&e.actualView==='room'&&e.diningFocus===true)frame.lastElementChild.append(document.createTextNode(tr(' · dining focus; Full model for the complete arrangement',' · تركيز على منطقة الطعام؛ اختر النموذج الكامل لمعاينة الترتيب بأكمله')));
  }else frame.append(el('p','showroom-render-message',e.state==='blank'?tr('Blank editable workspace','مساحة عمل فارغة قابلة للتعديل'):e.state==='pending'?tr('Rendering the actual room design…','يجري عرض تصميم الغرفة الفعلي…'):e.state==='idle'?tr('Room render loads when visible','يظهر عرض الغرفة عند الوصول إليه'):tr('Room render unavailable. Open the editable model or try the full preview.','عرض الغرفة غير متاح. افتح النموذج القابل للتعديل أو جرّب المعاينة الكاملة.')));
 }
 function schedule(e,explicit=false){
  if(!e||(explicit?!(e.state==='ready'&&e.quality==='concept'):e.state!=='idle'))return;const prior=explicit?{src:e.src,quality:e.quality,reason:e.reason,styled:e.styled,actualView:e.actualView,diningFocus:e.diningFocus}:null;e.state='pending';paintPreview(e);
  queue=queue.catch(()=>{}).then(async()=>{
   if(!root.isConnected){e.state='idle';return}
   const rect=e.frame.getBoundingClientRect();
   if(!explicit&&observer&&(rect.bottom<-80||rect.top>window.innerHeight+80)){e.state='idle';paintPreview(e);observer.observe(e.frame);return;}
   try{let out=await renderPreview(structuredClone(e.project),{width:640,height:440,view:'room',quality:explicit?'enhanced':'thumbnail'});
    if(out&&typeof out.toDataURL==='function')out=out.toDataURL('image/png');else if(out&&typeof out==='object'){e.quality=out.quality==='enhanced'?'enhanced':'concept';e.reason=out.reason;e.actualView=out.actualView;e.diningFocus=out.diningFocus===true;e.styled=out.styled===true;out=out.currentSrc||out.src||out.dataURL;}
    if(typeof out!=='string'||!(/^(data:image\/(png|jpeg|webp);base64,|blob:)/i.test(out)))throw Error('No local rendering');
    e.src=out;e.quality??='concept';e.state='ready';
   }catch{if(prior){Object.assign(e,prior);e.state='ready';e.reason='enhanced-unavailable'}else e.state='unavailable'}paintPreview(e);
  });
 }
 const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{for(const item of entries){if(item.isIntersecting){const e=entriesByFrame.get(item.target);if(e)schedule(e);observer.unobserve(item.target)}}},{rootMargin:'80px'}):null;
 const entriesByFrame=new Map();
 for(const category of categories){
  const {id,label,labelAr,labelDesc,labelDescAr,preferred}=category;let project,option;
  try{
   if(id==='custom'){project=newProject(id);option={label,labelAr,description:labelDesc,descriptionAr:labelDescAr};}
   else{
    // Generous showroom demonstration dimensions, not assumed customer measurements.
    const [w,d,h]=rooms[id];const options=planOptions({kind:id,w,d,h,style:'luxury',...(id==='wardrobe'?{frontPreference:'sliding-mirror'}:{})});
    if(!Array.isArray(options))continue;
    const valid=options.filter(modelExists);
    option=preferred.map(k=>valid.find(v=>v.id===k)).find(Boolean)||valid.sort((a,b)=>b.project.pieces.length-a.project.pieces.length)[0];
    if(!option)continue;const example=id==='laundry'?{project:option.project,added:false}:sampleWindow(option.project);project=example.project;option={...option,project,estimate:estimate(project),sampleOpening:example.added};
   }
  }catch{continue}
  if(!project||!Array.isArray(project.pieces))continue;
  const article=el('article','showroom-card'),frame=el('figure','showroom-render'),body=el('div','showroom-card-body'),kicker=el('p','showroom-kicker'),title=el('h3','showroom-title'),description=el('p','showroom-description'),modelMeta=el('div','showroom-model-meta'),choose=el('button','showroom-choose');
  article.id='collection-'+id;article.dataset.collectionKind=id;article.dataset.sampleOpening=String(option.sampleOpening===true);if(id==='wardrobe')article.dataset.frontExample='sliding-mirror';
  choose.type='button';choose.dataset.showroomKind=id;choose.addEventListener('click',()=>onChoose(structuredClone(project),null));
  const view=el('button','showroom-preview-btn');view.type='button';view.dataset.showroomPreview=id;view.hidden=!project.pieces.length||typeof onPreview!=='function';view.addEventListener('click',()=>onPreview(structuredClone(project),{en:option.label,ar:option.labelAr}));
  const enhance=el('button','showroom-enhance-btn');enhance.type='button';enhance.hidden=true;enhance.dataset.showroomEnhance=id;enhance.addEventListener('click',()=>schedule(entriesByFrame.get(frame),true));
  body.append(kicker,title,description,modelMeta,enhance,view,choose);article.append(frame,body);grid.append(article);
  const jump=el('a','showroom-nav-link');jump.href='#'+article.id;jump.addEventListener('click',event=>{event.preventDefault();article.scrollIntoView({block:'start',behavior:'auto'});});nav.append(jump);
  const e={...category,option,project,frame,kicker,title,description,modelMeta,enhance,view,choose,jump,state:project.pieces.length?(typeof renderPreview==='function'?'idle':'unavailable'):'blank',src:null};entries.push(e);entriesByFrame.set(frame,e);
  if(e.state==='idle'){if(observer)observer.observe(frame);else setTimeout(()=>schedule(e),0)}
 }
 function labels(){
  root.dir=locale==='ar'?'rtl':'ltr';
  eyebrow.textContent=tr('ELKA · CURATED ROOM DESIGNS','إلكا · تصاميم غرف مختارة');
  heading.textContent=tr('Explore complete spaces.','استكشف مساحات متكاملة.');
  intro.textContent=tr('Open a composed room, not a single cabinet. Each collection is an editable template with real furniture, dimensions and an illustrative estimate. View the actual room render before editing. Use the higher-detail control to upgrade a quick preview on your device.','افتح غرفة متناسقة، وليس خزانة واحدة. كل مجموعة قالب قابل للتعديل بأثاث وقياسات فعلية وتقدير إرشادي. شاهد عرض الغرفة الفعلي قبل التعديل. استخدم زر التفاصيل الأعلى لتحسين المعاينة السريعة على جهازك.');
  nav.setAttribute('aria-label',tr('Room collections','مجموعات الغرف'));
  for(const e of entries){
   e.kicker.textContent=tr(e.label,e.labelAr);e.title.textContent=tr(e.option.label,e.option.labelAr||e.option.label);e.description.textContent=tr(e.option.description||e.labelDesc,e.option.descriptionAr||e.labelDescAr);
   e.jump.textContent=tr(e.label,e.labelAr);
   e.modelMeta.replaceChildren();
   if(e.state!=='blank'){
    const count=el('span','showroom-piece-count',e.project.pieces.length+' '+tr('editable pieces','قطع قابلة للتعديل'));
    const dims=el('span','showroom-dimensions',[e.project.room.w,e.project.room.d,e.project.room.h].join(' × ')+' '+tr('mm','مم'));dims.dir='ltr';e.modelMeta.append(count,dims);if(e.option.sampleOpening)e.modelMeta.append(el('small','showroom-sample-opening',tr('Fictional room example · sample editable window; supply and installation excluded.','مثال لغرفة افتراضية · نافذة نموذجية قابلة للتعديل؛ التوريد والتركيب مستثنيان.')));
    if(Number.isFinite(e.option.estimate?.total)){const furnishing=unquotedFurnishingNote(e.project,locale),price=el('span','showroom-price');price.append(el('small','',(hasUnquotedOptions(e.option.estimate)||!!furnishing||e.id==='laundry')?tr('Incomplete baseline estimate','تقدير مرجعي غير مكتمل'):tr('Illustrative estimate','تقدير إرشادي')),el('strong','',money(e.option.estimate.total)));e.modelMeta.append(price);if(e.option.estimate.unquotedFronts?.length){const note=el('small','showroom-exclusions',tr('Sliding track, mirror/front finish and hardware surcharge unquoted; not the total price.','تكلفة مسار السحب والمرايا أو التشطيب والإكسسوارات غير مسعّرة؛ ليس السعر الإجمالي.'));note.dataset.unquotedFronts='true';e.modelMeta.append(note);}if(e.option.estimate?.unquotedLighting?.length){const note=el('small','showroom-exclusions',tr('Cabinet lighting, driver, wiring and installation unquoted; not the total price.','إضاءة الخزائن والمشغّل والأسلاك والتركيب غير مسعّرة؛ ليس السعر الإجمالي.'));note.dataset.unquotedLighting='true';e.modelMeta.append(note);}if(e.option.estimate?.unquotedTableProfiles?.length){const note=el('small','showroom-exclusions',tr('Rounded tabletop shaping, edge finish and assembly unquoted; not the total price.','تشكيل زوايا سطح الطاولة المستديرة وتشطيب الحواف والتجميع غير مسعّرة؛ ليس السعر الإجمالي.'));note.dataset.unquotedTableProfiles='true';e.modelMeta.append(note);}if(e.option.estimate?.unquotedSectionalHands?.length){const note=el('small','showroom-exclusions',tr('Right-chaise sectional configuration and assembly unquoted; not the total price.','تكوين كنبة الزاوية بامتداد يمين والتجميع غير مسعّرين؛ ليس السعر الإجمالي.'));note.dataset.unquotedSectionalHands='true';e.modelMeta.append(note);}if(e.option.estimate?.unquotedUpholsteryProfiles?.length){const note=el('small','showroom-exclusions',tr('Selected upholstery fabric and labour unquoted; not the total price.','القماش المحدد وأعمال التنجيد غير مسعّرين؛ ليس السعر الإجمالي.'));note.dataset.unquotedUpholsteryProfiles='true';e.modelMeta.append(note);}if(e.option.estimate?.unquotedGlazingProfiles?.length){const note=el('small','showroom-exclusions',tr('Selected cabinet glass finish and fabrication unquoted; not the total price.','تشطيب زجاج الخزائن المحدد وتصنيعه غير مسعّران؛ ليس السعر الإجمالي.'));note.dataset.unquotedGlazingProfiles='true';e.modelMeta.append(note);}if(e.option.estimate?.excludedItems?.length)e.modelMeta.append(el('small','showroom-exclusions',tr('Appliance supply excluded','توريد الأجهزة مستثنى')));if(e.id==='laundry'){const note=el('small','showroom-exclusions',tr('Washer and dryer are unpriced model allowances. Supply, services and installation excluded.','الغسالة والنشافة حيزان غير مسعّرين في النموذج؛ التوريد والخدمات والتركيب مستثناة.'));note.dataset.laundryExcluded='true';e.modelMeta.append(note);}if(furnishing){const note=el('small','showroom-exclusions',furnishing);note.dataset.unquotedFurnishings='true';e.modelMeta.append(note)}}
   }else e.modelMeta.append(el('span','',tr('No furniture or estimate until components are added.','لا أثاث أو تقدير حتى إضافة القطع.')));
   e.view.textContent=tr('View the full room render','اعرض الغرفة كاملة');e.view.setAttribute('aria-label',tr('View 3D render: ','اعرض التصوّر ثلاثي الأبعاد: ')+tr(e.option.label,e.option.labelAr||e.option.label));
   e.choose.textContent=e.state==='blank'?tr('Open blank workspace','افتح مساحة عمل فارغة'):tr('Open editable room','افتح الغرفة القابلة للتعديل');paintPreview(e);
  }
 }
 root.setLanguage=next=>{locale=next==='ar'?'ar':'en';labels()};labels();return root;
}
