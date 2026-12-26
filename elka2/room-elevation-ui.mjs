// Read-only measured room elevation sheets generated locally from the current model.
import {buildRoomElevation} from './room-elevation.mjs';
const el=(tag,attrs={},text='')=>{const n=document.createElement(tag);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,v);n.textContent=text;return n;};
export function mountRoomElevation({root=document.body}={}){
 const dialog=el('dialog',{id:'room-elevation-dialog','aria-labelledby':'room-elevation-title',class:'component-drawing-dialog room-elevation-dialog'});
 const header=el('header',{class:'component-drawing-header'}),title=el('h2',{id:'room-elevation-title'}),close=el('button',{id:'room-elevation-close',type:'button',class:'outline'});header.append(title,close);
 const controls=el('div',{class:'component-drawing-actions'}),label=el('label',{for:'room-elevation-wall'}),text=el('span'),wall=el('select',{id:'room-elevation-wall'});label.append(text,wall);
 const download=el('a',{id:'room-elevation-download',class:'outline','aria-disabled':'true'}),print=el('button',{id:'room-elevation-print',type:'button',class:'primary',disabled:''});controls.append(label,download,print);
 const zoom=el('div',{class:'room-elevation-zoom',role:'group'}),fit=el('button',{id:'room-elevation-fit',type:'button',class:'outline','aria-pressed':'true'}),detail=el('button',{id:'room-elevation-zoom',type:'button',class:'outline','aria-pressed':'false'});zoom.append(fit,detail);
 const paper=el('section',{id:'room-elevation-paper'}),viewport=el('div',{id:'room-elevation-viewport',class:'room-elevation-viewport',tabindex:'0',role:'region'}),img=el('img',{id:'room-elevation-image',hidden:''}),note=el('p',{class:'component-drawing-note'}),status=el('p',{id:'room-elevation-status',role:'status','aria-live':'polite',class:'component-drawing-note'});
 viewport.append(img);paper.append(viewport,note);dialog.append(header,controls,zoom,paper,status);root.append(dialog);
 let snap=null,language='en',opener=null,url=null,serial=0;
 const t=(en,ar)=>language==='ar'?ar:en;
 const wallNames={north:['North wall · top','الجدار الشمالي · أعلى المخطط'],east:['East wall · right','الجدار الشرقي · يمين المخطط'],south:['South wall · bottom','الجدار الجنوبي · أسفل المخطط'],west:['West wall · left','الجدار الغربي · يسار المخطط'],'notch-horizontal':['Recess horizontal wall','جدار التجويف الأفقي'],'notch-vertical':['Recess vertical wall','جدار التجويف العمودي']};
 function scale(expanded=false){viewport.dataset.zoom=expanded?'2x':'fit';fit.setAttribute('aria-pressed',String(!expanded));detail.setAttribute('aria-pressed',String(expanded));viewport.scrollLeft=0;viewport.scrollTop=0;}
 function clear(){serial++;if(url)URL.revokeObjectURL(url);url=null;img.hidden=true;img.removeAttribute('src');download.removeAttribute('href');download.removeAttribute('download');download.setAttribute('aria-disabled','true');download.tabIndex=-1;print.disabled=true;fit.disabled=true;detail.disabled=true;paper.removeAttribute('data-wall-id');scale(false);}
 function draw(){
  clear();const ticket=serial;
  status.textContent=t('Preparing measured room elevation…','جارٍ إعداد المسقط الرأسي للغرفة…');
  try{
   const sheet=buildRoomElevation(snap,{wall:wall.value,lang:language});url=URL.createObjectURL(new Blob([sheet.svg],{type:'image/svg+xml;charset=utf-8'}));
   const blobUrl=url;
   img.onload=()=>{if(ticket!==serial||url!==blobUrl)return;img.hidden=false;download.href=blobUrl;download.download=sheet.filename;download.setAttribute('aria-disabled','false');download.tabIndex=0;print.disabled=false;fit.disabled=false;detail.disabled=false;paper.dataset.wallId=wall.value;status.textContent=t('Elevation ready. Zoom for inspection, download the exact SVG, or Print to save as PDF if supported.','المسقط جاهز. كبّر للمعاينة أو نزّل ملف SVG نفسه أو استخدم الطباعة للحفظ بصيغة PDF إذا كان مدعوماً.');};
   img.onerror=()=>{if(ticket===serial){clear();status.textContent=t('Local drawing preview could not load. Change the wall or reopen to try again.','تعذّر تحميل معاينة الرسم المحلي. غيّر الجدار أو أعد الفتح للمحاولة.');}};
   img.src=blobUrl;
  }catch{status.textContent=t('This measured elevation is unavailable. No design change was made.','هذا المسقط المقاس غير متاح. لم يتغيّر التصميم.');}
 }
 close.addEventListener('click',()=>dialog.close());wall.addEventListener('change',draw);fit.addEventListener('click',()=>scale(false));detail.addEventListener('click',()=>scale(true));
 print.addEventListener('click',()=>{if(!print.disabled&&url&&dialog.open){try{window.print()}catch{status.textContent=t('Print is unavailable. Download the SVG instead.','الطباعة غير متاحة. نزّل ملف SVG بدلاً منها.');}}});
 download.addEventListener('click',e=>{if(!url||download.getAttribute('aria-disabled')==='true')e.preventDefault();});
 dialog.addEventListener('close',()=>{clear();snap=null;if(opener?.isConnected)opener.focus({preventScroll:true});opener=null;});
 return {show(project,{lang='en',trigger}={}){
  if(dialog.open||!project?.room)return false;
  snap=structuredClone(project);language=lang==='ar'?'ar':'en';opener=trigger??document.activeElement;
  dialog.dir=language==='ar'?'rtl':'ltr';title.textContent=t('Measured room elevations','المساقط الرأسية للغرفة المقاسة');close.textContent=t('Close','إغلاق');text.textContent=t('Measured wall','الجدار المقاس');
  wall.replaceChildren(...['north','east','south','west'].map(id=>el('option',{value:id},t(...wallNames[id])+' · '+(['north','south'].includes(id)?snap.room.w:snap.room.d)+' '+t('mm overall','مم إجمالي'))));wall.value='north';
  download.textContent=t('Download SVG','نزّل SVG');print.textContent=t('Print / Save PDF','طباعة / حفظ PDF');fit.textContent=t('Fit','ملاءمة');detail.textContent=t('2× zoom','تكبير ٢×');zoom.setAttribute('aria-label',t('Drawing magnification','تكبير الرسم'));viewport.setAttribute('aria-label',t('Drawing sheet; swipe or scroll while zoomed','ورقة الرسم؛ اسحب أو مرّر عند التكبير'));
  img.alt=t('Measured orthographic room projection toward the selected wall, with actual modeled furniture','مسقط رأسي مقاس باتجاه الجدار المحدد والأثاث الفعلي في النموذج');
  note.textContent=t('Preliminary measured model projections toward each wall, fit to page, not 1:1. No certified hidden-line or occlusion drawing. Site measurements, utility operation, connections, structural work, hardware and fabrication must be verified by qualified staff. Not a construction drawing or certified Cabinet Vision import.','مساقط مبدئية للنموذج المقاس باتجاه كل جدار بمقياس ملائم للصفحة وليست بمقياس ١:١. ليست رسماً معتمداً للخطوط المخفية أو حجب العناصر. يجب على المختصين التحقق من قياسات الموقع وعمل الخدمات والتوصيلات والأعمال الإنشائية والإكسسوارات والتصنيع. ليست رسماً تنفيذياً أو استيراداً معتمداً في Cabinet Vision.');
  try{dialog.showModal();close.focus();draw();return true;}catch{clear();snap=null;return false;}
 }};
}
