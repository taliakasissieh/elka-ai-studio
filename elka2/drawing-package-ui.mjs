import {buildDrawingPackage} from './drawing-package.mjs';
const el=(tag,attrs={},text='')=>{const e=document.createElement(tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,v));e.textContent=text;return e;};
// Explicit export of a validated snapshot; no design mutations or external writes.
export function mountDrawingPackage({getProject,getSelected,getLanguage,validateProject,labelFor,root=document.body}={}){
 const dialog=el('dialog',{id:'drawing-package-dialog',class:'component-drawing-dialog','aria-labelledby':'drawing-package-title'}),header=el('header',{class:'component-drawing-header'}),title=el('h2',{id:'drawing-package-title'}),close=el('button',{id:'drawing-package-close',type:'button',class:'outline'});header.append(title,close);
 const summary=el('p',{class:'component-drawing-note'}),items=el('ul',{class:'drawing-package-items'}),li=()=>el('li');const rows=[li(),li(),li(),li()];items.append(...rows);
 const select=el('label',{class:'drawing-package-selection',for:'drawing-package-include-selected'}),checkbox=el('input',{type:'checkbox',id:'drawing-package-include-selected'}),choice=el('span');select.append(checkbox,choice);
 const surveySelect=el('label',{class:'drawing-package-selection',for:'drawing-package-include-site-survey'}),surveyCheck=el('input',{type:'checkbox',id:'drawing-package-include-site-survey'}),surveyChoice=el('span');surveySelect.append(surveyCheck,surveyChoice);
 const note=el('p',{class:'component-drawing-note',id:'drawing-package-note'}),status=el('p',{id:'drawing-package-status',role:'status','aria-live':'polite',class:'component-drawing-note'}),download=el('button',{type:'button',id:'drawing-package-download',class:'primary','aria-describedby':'drawing-package-note'});dialog.append(header,summary,items,select,surveySelect,note,download,status);root.append(dialog);
 let snap=null,selected=null,opener=null,lang='en';
 const tr=(en,ar)=>lang==='ar'?ar:en;
 const fail=(en,ar)=>{status.textContent=tr(en,ar);status.dataset.error='true';};
 const current=()=>{try{return getProject?.()&&validateProject(getProject()).length===0;}catch{return false;}};
 download.addEventListener('click',()=>{
  if(!dialog.open||!snap||!current()||JSON.stringify(getProject())!==JSON.stringify(snap)){fail('The current design changed. Reopen the bundle dialog to export the latest revision.','تغيّر التصميم الحالي. أعد فتح نافذة الحزمة لتصدير أحدث مراجعة.');return;}
  download.disabled=true;status.dataset.error='false';status.textContent=tr('Preparing local drawing bundle…','جارٍ إعداد حزمة الرسومات محلياً…');
  try{
   const pkg=buildDrawingPackage(snap,{lang,componentIds:checkbox.checked&&selected?[selected.id]:[],includeSiteSurvey:surveyCheck.checked});
   const url=URL.createObjectURL(new Blob([pkg.bytes],{type:'application/zip'})),a=el('a',{href:url,download:pkg.filename});root.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
   status.textContent=tr('Drawing bundle download requested. Preliminary review only; not for production.','تم طلب تنزيل حزمة الرسومات. للمراجعة المبدئية فقط؛ ليست للتصنيع.');
  }catch{fail('Drawing bundle could not be prepared within the supported limits. Your design is unchanged. Individual drawings and the separate Technical ZIP remain available.','تعذّر إعداد حزمة الرسومات ضمن الحدود المدعومة. تصميمك دون تغيير. تبقى الرسومات المفردة والملف التقني ZIP المنفصل متاحين.');}
  finally{download.disabled=false;}
 });
 close.addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>{snap=null;selected=null;if(opener?.isConnected)opener.focus({preventScroll:true});opener=null});
 return {show(trigger){
  if(dialog.open||!current())return false;
  snap=structuredClone(getProject());selected=snap.pieces.find(p=>p.id===getSelected?.())??null;opener=trigger??document.activeElement;lang=getLanguage?.()==='ar'?'ar':'en';dialog.dir=lang==='ar'?'rtl':'ltr';
  title.textContent=tr('Measured drawing bundle','حزمة الرسومات المقاسة');close.textContent=tr('Close','إغلاق');summary.textContent=tr('Download the following local documents from the current editable design, separately from the Technical ZIP.','نزّل المستندات المحلية التالية من التصميم الحالي القابل للتعديل، بشكل منفصل عن الملف التقني ZIP.');
  [rows[0].textContent,rows[1].textContent,rows[2].textContent,rows[3].textContent]=[tr('Measured floor plan (SVG)','المخطط الأفقي المقاس (SVG)'),tr('Four cardinal room elevations (SVG)','أربعة مساقط رأسية للغرفة (SVG)'),tr('Exact measurement schedule and review manifest (JSON)','جدول القياسات الدقيق وبيان المراجعة (JSON)'),tr('Bilingual review instructions','تعليمات المراجعة باللغتين')];
  surveyCheck.checked=false;surveyChoice.textContent=tr('Include detailed measured site schedule (SVG, CSV, JSON): wall runs, opening margins, utility points and columns','أضف جدول قياسات الموقع المفصل (SVG وCSV وJSON): مسارات الجدران وهوامش الفتحات ونقاط الخدمة والأعمدة');
  checkbox.checked=false;select.hidden=!selected;choice.textContent=selected?tr('Include drawings for selected component: ','أضف رسومات القطعة المحددة: ')+(labelFor?.(selected)||tr('Selected furniture','الأثاث المحدد'))+tr(' (closed; interior if supported)',' (واجهة مغلقة؛ الداخل إذا كان مدعوماً)'):'';
  note.textContent=tr('Preliminary model drawings, fit to page and not 1:1. No approved production cut list, service installation or certified Cabinet Vision import. Site and factory verification required. Maximum 120 room components; drawing bundle size limit 16 MiB.','رسومات مبدئية للنموذج بمقياس ملائم للصفحة وليست ١:١. لا تتضمن قائمة قص معتمدة أو تركيب خدمات أو استيراداً معتمداً في Cabinet Vision. يلزم تحقق الموقع والمصنع. الحد الأقصى ١٢٠ قطعة في الغرفة وحجم الحزمة ١٦ ميبيبايت.');
  status.textContent='';status.dataset.error='false';download.textContent=tr('Download drawing ZIP','نزّل حزمة الرسومات ZIP');download.disabled=false;
  try{dialog.showModal();close.focus();return true;}catch{snap=null;return false;}
 }};
}
