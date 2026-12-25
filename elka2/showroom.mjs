// Original ELKA showroom cards, generated only from actual editable starter models.
const categories=[
 ['kitchen','The kitchen atelier','استوديو المطابخ','Cabinetry, pantry and island concepts','تصاميم الخزائن ووحدة المؤن والجزيرة'],
 ['wardrobe','Built-in wardrobes','خزائن الملابس المدمجة','Editable shelves, drawers, hanging and doors','رفوف وأدراج وتعليق ودرف قابلة للتعديل'],
 ['bedroom','The bedroom collection','مجموعة غرف النوم','Bed platforms and bedside storage','أسرّة ووحدات تخزين جانبية'],
 ['living','Living spaces','غرف المعيشة','Sofas, lounge chairs, coffee tables and media units','كنب وكراسي وطاولات قهوة ووحدات تلفاز'],
 ['dining','Dining spaces','غرف الطعام','Dining tables, chairs and sideboards','طاولات وكراسي ووحدات سفرة'],
 ['office','Home offices','المكاتب المنزلية','Desks and shelving','مكاتب ورفوف'],
 ['dressing','Dressing rooms','غرف الملابس','Corner wardrobes, adjustable storage and seated area','خزائن زاوية وتخزين قابل للتعديل ومنطقة جلوس'],
 ['custom','Custom furniture','أثاث حسب الطلب','Start with an empty measured room','ابدأ بغرفة فارغة بالقياسات']
];
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
export function mountShowroom({newProject,renderPreview,onChoose,onPreview,lang='en'}={}){
 if(typeof newProject!=='function'||typeof onChoose!=='function')throw TypeError('Showroom requires project and selection callbacks');
 let locale=typeof lang==='function'?lang():lang;const tr=(en,ar)=>locale==='ar'?ar:en;
 const root=el('section','elka-showroom');root.id='elka-showroom';root.setAttribute('aria-labelledby','showroom-heading');
 const header=el('header','showroom-header'),eyebrow=el('p','brief-eyebrow'),heading=el('h2','brief-title');heading.id='showroom-heading';const intro=el('p','brief-intro');header.append(eyebrow,heading,intro);
 const grid=el('div','showroom-grid');root.append(header,grid);const entries=[];let queue=Promise.resolve();
 function paintPreview(e){
  const frame=e.frame;frame.replaceChildren();frame.dataset.previewState=e.state;frame.dataset.previewQuality=e.quality||'';frame.dataset.previewReason=e.reason||'';
  if(e.state==='ready'){const img=el('img','showroom-image');img.src=e.src;img.alt=tr('Rendered editable '+e.label+' concept','تصور قابل للتعديل: '+e.labelAr);img.addEventListener('error',()=>{e.state='unavailable';paintPreview(e)},{once:true});frame.append(img);frame.append(el('figcaption','showroom-caption',e.quality==='enhanced'?tr('Enhanced 3D render · actual editable model','عرض ثلاثي الأبعاد محسّن · النموذج الفعلي القابل للتعديل'):e.reason==='mobile-quick'?tr('Quick 3D model · open full render for enhanced lighting','نموذج ثلاثي الأبعاد سريع · افتح العرض الكامل للإضاءة المحسّنة'):tr('Simplified 3D fallback · actual model','عرض ثلاثي الأبعاد مبسط · النموذج الفعلي')));}
  else frame.append(el('p','showroom-render-message',e.state==='blank'?tr('Blank editable workspace','مساحة عمل فارغة قابلة للتعديل'):e.state==='pending'?tr('Rendering the starter model…','يجري عرض النموذج الأولي…'):e.state==='idle'?tr('Preview loads when visible','يظهر العرض عند الوصول إليه'):tr('Rendered preview unavailable','العرض غير متاح')));
 }
 function schedule(e){
  if(e.state!=='idle')return;e.state='pending';paintPreview(e);
  queue=queue.catch(()=>{}).then(async()=>{
   if(!root.isConnected){e.state='idle';return}
   const rect=e.frame.getBoundingClientRect();
   if(observer&&(rect.bottom<-80||rect.top>window.innerHeight+80)){e.state='idle';paintPreview(e);observer.observe(e.frame);return;}
   try{let out=await renderPreview(structuredClone(e.project),{width:560,height:370,quality:'thumbnail'});
    if(out&&typeof out.toDataURL==='function')out=out.toDataURL('image/png');else if(out&&typeof out==='object'){e.quality=out.quality==='enhanced'?'enhanced':'concept';e.reason=out.reason;out=out.currentSrc||out.src||out.dataURL;}
    if(typeof out!=='string'||!(/^(data:image\/(png|jpeg|webp);base64,|blob:)/i.test(out)))throw Error('No local rendering');
    e.src=out;e.quality??='concept';e.state='ready';
   }catch{e.state='unavailable'}paintPreview(e);
  });
 }
 const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{for(const item of entries){if(item.isIntersecting){const e=entriesByFrame.get(item.target);if(e)schedule(e);observer.unobserve(item.target)}}},{rootMargin:'80px'}):null;
 const entriesByFrame=new Map();
 for(const [id,label,labelAr,desc,descAr]of categories){
  let project;try{project=newProject(id)}catch{continue}
  if(!project||!Array.isArray(project.pieces))continue;
  const article=el('article','showroom-card'),frame=el('figure','showroom-render'),title=el('h3','showroom-title'),description=el('p','showroom-description'),choose=el('button','showroom-choose');
  choose.type='button';choose.dataset.showroomKind=id;choose.addEventListener('click',()=>onChoose(structuredClone(project),null));
  const view=el('button','showroom-preview-btn');view.type='button';view.dataset.showroomPreview=id;view.hidden=!project.pieces.length||typeof onPreview!=='function';view.addEventListener('click',()=>onPreview(structuredClone(project),{en:label,ar:labelAr}));article.append(frame,title,description,view,choose);grid.append(article);
  const e={id,label,labelAr,desc,descAr,project,frame,title,description,view,choose,state:project.pieces.length?(typeof renderPreview==='function'?'idle':'unavailable'):'blank',src:null};entries.push(e);entriesByFrame.set(frame,e);
  if(e.state==='idle'){if(observer)observer.observe(frame);else setTimeout(()=>schedule(e),0)}
 }
 function labels(){
  root.dir=locale==='ar'?'rtl':'ltr';eyebrow.textContent=tr('DISCOVER ELKA · THE COLLECTIONS','اكتشف إلكا · المجموعات');heading.textContent=tr('Every room, considered.','لكل غرفة تصميمها.');intro.textContent=tr('Explore actual editable starter models before opening a project. These are concept renders, not finished photographs.','استكشف النماذج الأولية القابلة للتعديل قبل فتح المشروع. هذه تصورات تصميم وليست صوراً لأعمال مكتملة.');
  for(const e of entries){e.title.textContent=tr(e.label,e.labelAr);e.description.textContent=tr(e.desc,e.descAr);e.view.textContent=tr('View full 3D render','اعرض التصميم ثلاثي الأبعاد');e.view.setAttribute('aria-label',tr('View 3D render: ','اعرض التصوّر ثلاثي الأبعاد: ')+tr(e.label,e.labelAr));e.choose.textContent=e.state==='blank'?tr('Open blank workspace','افتح مساحة عمل فارغة'):tr('Open editable model','افتح النموذج القابل للتعديل');paintPreview(e)}
 }
 root.setLanguage=next=>{locale=next==='ar'?'ar':'en';labels()};labels();return root;
}
