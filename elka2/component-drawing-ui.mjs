// Actual selected canonical component sheet, local Blob only. No model edits.
import {buildComponentDrawing,supportsComponentInteriorDrawing} from './component-drawing.mjs';
const el=(tag,attrs={},text='')=>{const n=document.createElement(tag);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,v);n.textContent=text;return n;};
export function mountComponentDrawing({root=document.body}={}){
 const dialog=el('dialog',{id:'component-drawing-dialog','aria-labelledby':'component-drawing-title',class:'component-drawing-dialog'});
 const header=el('header',{class:'component-drawing-header'}),title=el('h2',{id:'component-drawing-title'}),close=el('button',{id:'component-drawing-close',type:'button',class:'outline'});header.append(title,close);
 const controls=el('div',{class:'component-drawing-actions'}),label=el('label',{for:'component-drawing-view'}),text=el('span'),view=el('select',{id:'component-drawing-view'});label.append(text,view);
 const download=el('a',{id:'component-drawing-download',class:'outline','aria-disabled':'true'}),print=el('button',{id:'component-drawing-print',type:'button',class:'primary',disabled:''});controls.append(label,download,print);
 const paper=el('section',{id:'component-drawing-paper'}),img=el('img',{id:'component-drawing-image',hidden:''}),note=el('p',{class:'component-drawing-note'}),status=el('p',{id:'component-drawing-status',role:'status','aria-live':'polite',class:'component-drawing-note'});
 paper.append(img,note);dialog.append(header,controls,paper,status);root.append(dialog);
 let snap=null,language='en',pieceId=null,opener=null,url=null,serial=0;
 const t=(en,ar)=>language==='ar'?ar:en;
 function clear(){serial++;if(url)URL.revokeObjectURL(url);url=null;img.hidden=true;img.removeAttribute('src');download.removeAttribute('href');download.removeAttribute('download');download.setAttribute('aria-disabled','true');download.tabIndex=-1;print.disabled=true;paper.removeAttribute('data-piece-id');paper.removeAttribute('data-drawing-view');}
 function draw(){
  clear();const ticket=serial;
  status.textContent=t('Preparing the current component drawing…','جارٍ إعداد الرسم الحالي للقطعة…');
  try{
   const sheet=buildComponentDrawing(snap,pieceId,{view:view.value,lang:language});url=URL.createObjectURL(new Blob([sheet.svg],{type:'image/svg+xml;charset=utf-8'}));
   const blobUrl=url;
   img.onload=()=>{if(ticket!==serial||url!==blobUrl)return;img.hidden=false;download.href=blobUrl;download.download=sheet.filename;download.setAttribute('aria-disabled','false');download.tabIndex=0;print.disabled=false;paper.dataset.pieceId=sheet.pieceId;paper.dataset.drawingView=sheet.view;status.textContent=t('Drawing ready. Download the exact SVG, or use Print to choose Save as PDF if your device supports it.','الرسم جاهز. نزّل ملف SVG نفسه، أو استخدم الطباعة واختر الحفظ بصيغة PDF إذا كان جهازك يدعم ذلك.');};
   img.onerror=()=>{if(ticket===serial){clear();status.textContent=t('The local drawing preview could not load. Change the view or reopen to try again.','تعذّر تحميل معاينة الرسم المحلي. غيّر العرض أو أعد الفتح للمحاولة.');}};
   img.src=blobUrl;
  }catch{status.textContent=t('This component drawing is unavailable. The design has not changed.','هذا الرسم للقطعة غير متاح. لم يتغيّر التصميم.');}
 }
 close.addEventListener('click',()=>dialog.close());view.addEventListener('change',draw);
 print.addEventListener('click',()=>{if(!print.disabled&&url&&dialog.open){try{window.print()}catch{status.textContent=t('Print is unavailable. Download the SVG instead.','الطباعة غير متاحة. نزّل ملف SVG بدلاً منها.');}}});
 download.addEventListener('click',e=>{if(!url||download.getAttribute('aria-disabled')==='true')e.preventDefault();});
 dialog.addEventListener('close',()=>{clear();snap=null;pieceId=null;if(opener?.isConnected)opener.focus({preventScroll:true});opener=null;});
 return {show(project,id,{lang='en',trigger}={}){
  if(dialog.open||!project?.pieces?.some(p=>p.id===id))return false;
  snap=structuredClone(project);pieceId=id;language=lang==='ar'?'ar':'en';opener=trigger??document.activeElement;
  const piece=snap.pieces.find(p=>p.id===id);dialog.dir=language==='ar'?'rtl':'ltr';title.textContent=t('Technical drawing','الرسم الفني');close.textContent=t('Close','إغلاق');text.textContent=t('Drawing view','عرض الرسم');
  view.replaceChildren(el('option',{value:'closed'},t('Closed exterior','واجهة مغلقة')));
  if(supportsComponentInteriorDrawing(piece))view.append(el('option',{value:'inside'},t('Interior inspection','معاينة الداخل')));
  view.value='closed';download.textContent=t('Download SVG','نزّل SVG');print.textContent=t('Print / Save PDF','طباعة / حفظ PDF');
  img.alt=t('Actual selected component: front, right and top orthographic projections with measured dimensions','القطعة المحددة الفعلية: مساقط أمامية وجانبية يمنى وعلوية بالقياسات');
  note.textContent=t('Preliminary orthographic model views, fit to page, not 1:1. Staff and factory must verify dimensions, materials, hardware and assembly. Not for fabrication or certified Cabinet Vision import.','مساقط مبدئية للنموذج بمقياس ملائم للصفحة، وليست بمقياس ١:١. يجب على المختصين والمصنع التحقق من القياسات والخامات والإكسسوارات والتجميع. ليست رسماً للتصنيع أو استيراداً معتمداً في Cabinet Vision.');
  try{dialog.showModal();close.focus();draw();return true;}catch{clear();snap=null;return false;}
 }};
}
