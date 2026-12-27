// Only mounts actual validated synthetic local-model output checked by the
// release procedure. This static replay never calls or pretends to be an AI.
import {validate,estimate} from './model.mjs';
export function validateRecordedLocalAI(data){
 if(data?.source!=='recorded-local-model-not-live'||data.fictional!==true||
    typeof data.model!=='string'||!data.model||!Array.isArray(data.turns)||
    !data.turns.length||data.turns.length>2)throw Error('Unsupported recorded model evidence');
 return data.turns.map(t=>{
  if(!t||!Number.isFinite(t.elapsedMs)||t.elapsedMs<0||typeof t.project?.kind!=='string'||validate(t.project).length||
    !Number.isFinite(t.budgetJOD)||t.budgetJOD<1||estimate(t.project).total!==t.pricedSubtotalJOD)throw Error('Invalid recorded design');
  return {...structuredClone(t),pricedSubtotalJOD:estimate(t.project).total};
 });
}
export function mountRecordedLocalAI({root,data,getLanguage=()=> 'en',openExample}){
 const turns=validateRecordedLocalAI(data);
 if(!root||typeof openExample!=='function')return null;
 const node=(tag,text,attrs={})=>{const n=document.createElement(tag);if(text)n.textContent=text;for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
 let currentLanguage='';
 function refresh(){
  const lang=getLanguage()==='ar'?'ar':'en';if(lang===currentLanguage)return;currentLanguage=lang;
  const ar=lang==='ar',tr=(en,a)=>ar?a:en;
  root.replaceChildren();root.dir=ar?'rtl':'ltr';
  const top=node('header','',{class:'recorded-ai-heading'});
  top.append(node('p',tr('REAL LOCAL MODEL · RECORDED TEST','نموذج محلي حقيقي · اختبار مسجل'),{class:'eyebrow'}),node('h2',tr('See an actual model-assisted editable design','شاهد تصميماً قابلاً للتعديل بمساعدة نموذج فعلي')));
  const blurb=node('p',tr('A real '+data.model+' local model selected from measured ELKA layouts. ELKA validated the output; this recorded example is not a live AI chat, GPT-OSS, or a customer quotation.','اختار نموذج محلي فعلي '+data.model+' من توزيعات إلكا المقاسة. تحققت إلكا من الناتج؛ هذا مثال مسجل وليس محادثة ذكاء اصطناعي مباشرة أو GPT-OSS أو عرض سعر للعميل.'));
  root.append(top,blurb);
  const cards=node('div','',{class:'recorded-ai-cards'});
  for(const [i,t] of turns.entries()){
   const card=node('article','',{class:'recorded-ai-card'});
   card.append(node('h3',i===0?tr('Initial measured design','التصميم المقاس الأول'):tr('Recorded follow-up edit','التعديل اللاحق المسجل')));
   card.append(node('p',tr(t.taskEn,t.taskAr)));
   if(t.decision)card.append(node('p',tr('Actual model response (English): ','الرد الفعلي للنموذج (بالإنجليزية): ')+t.decision,{class:'recorded-ai-decision'}));
   const p=t.project;
   card.append(node('p',p.room.w+' × '+p.room.d+' × '+p.room.h+' '+tr('mm · ','مم · ')+p.pieces.length+' '+tr('editable components','قطعة قابلة للتعديل'),{class:'recorded-ai-meta'}));
   card.append(node('p',tr('Actual local processing: ','المعالجة المحلية الفعلية: ')+ (t.elapsedMs/1000).toFixed(1)+' '+tr('seconds','ثانية'),{class:'recorded-ai-meta'}));
   card.append(node('p',new Intl.NumberFormat(ar?'ar-JO':'en-JO',{style:'currency',currency:'JOD'}).format(t.pricedSubtotalJOD)+' · '+tr('provisional priced subtotal only, exclusions remain','مجموع مبدئي للبنود المسعّرة فقط، وتبقى الاستثناءات'),{class:'recorded-ai-meta'}));
   const button=node('button',i===0?tr('Open initial editable example','افتح المثال الأول القابل للتعديل'):tr('Open edited example','افتح المثال المعدّل'),{type:'button',class:'primary','data-recorded-ai-turn':String(i)});
   button.addEventListener('click',()=>openExample(structuredClone(t)));card.append(button);cards.append(card);
  }
  root.append(cards,node('p',tr('Open either design and edit its real furniture, inspect the room render or compare its measured price. No model request is made.','افتح أي تصميم وعدّل أثاثه الفعلي أو استعرض تصيير الغرفة أو قارن التقدير المقاس. لا يُرسل طلب إلى نموذج.'),{class:'recorded-ai-note'}));
 }
 refresh();return {refresh};
}
