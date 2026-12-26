// ELKA 2.0 local worktop controls: exact material/thickness transaction only.
import {WORKTOP_TYPES} from './model.mjs';
const TYPES=new Set(WORKTOP_TYPES);
const MATERIALS=[['quartz','Quartz','كوارتز'],['laminate','Laminate','لامينيت'],['granite','Granite','جرانيت']];
const THICKNESSES=[20,30,40];
let nextId=0;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
export function mountWorktopControls({piece,lang='en',defaultWorktop,onApply}={}){
 if(!piece||!TYPES.has(piece.type)||typeof onApply!=='function')return null;
 const ar=lang==='ar',tr=(en,arabic)=>ar?arabic:en,uid='worktop-'+(++nextId);
 const root=el('section','worktop-controls');root.id='worktop-controls';root.dir=ar?'rtl':'ltr';root.setAttribute('aria-labelledby',uid+'-heading');
 const head=el('header','worktop-header'),eyebrow=el('p','worktop-eyebrow',tr('SURFACE SPECIFICATION','مواصفات الأسطح'));
 const h=el('h3','worktop-title',tr('Worktop material','خامة سطح العمل'));h.id=uid+'-heading';
 const intro=el('p','worktop-intro',tr('Choose an actual model material and slab thickness. The total cabinet height remains fixed.','اختر خامة فعلية للنموذج وسماكة السطح. يبقى الارتفاع الكلي للخزانة ثابتاً.'));
 head.append(eyebrow,h,intro);root.append(head);
 const prior=typeof defaultWorktop==='function'?defaultWorktop(piece):defaultWorktop;
 if(!prior||!MATERIALS.some(m=>m[0]===prior.material)||!THICKNESSES.includes(prior.thicknessMm)){
  const unavailable=el('p','worktop-unavailable',tr('Worktop options are not available for the current configuration. Review its dimensions or interior layout first.','خيارات سطح العمل غير متاحة لهذا التقسيم الحالي. راجع القياسات أو التقسيم الداخلي أولاً.'));
  unavailable.setAttribute('role','note');root.append(unavailable);return root;
 }
 const fields=el('fieldset','worktop-fields'),legend=el('legend','worktop-legend',tr('Editable surface','سطح عمل قابل للتعديل'));fields.append(legend);
 const wrap=(label,input)=>{const w=el('label','worktop-field');w.htmlFor=input.id;w.append(el('span','worktop-field-label',label),input);fields.append(w);return input};
 const select=(id,options)=>{const s=el('select','worktop-select');s.id=id;for(const [v,text]of options){const o=el('option','',text);o.value=String(v);s.append(o)}return s};
 const material=wrap(tr('Material','الخامة'),select('worktop-material',MATERIALS.map(([id,en,arabic])=>[id,tr(en,arabic)])));
 const thickness=wrap(tr('Slab thickness','سماكة السطح'),select('worktop-thickness',THICKNESSES.map(n=>[n,n+' '+tr('mm','مم')])));
 material.value=prior.material;thickness.value=String(prior.thicknessMm);
 // Schematic material swatch, not a supplier photograph or guaranteed colour match.
 const sample=el('figure','worktop-sample'),swatch=el('span','worktop-swatch'),caption=el('figcaption','worktop-sample-caption');swatch.setAttribute('aria-hidden','true');sample.append(swatch,caption);
 const note=el('p','worktop-note',tr('The renderer uses this material choice. The model checks fit and updates the illustrative estimate. Actual slabs, joints, cut-outs and installation need technical review.','يستخدم العارض الخامة المختارة. يفحص النموذج التوافق ويحدّث التقدير الإرشادي. تحتاج الألواح الفعلية والوصلات والفتحات والتركيب إلى مراجعة فنية.'));
 note.id=uid+'-note';
 const apply=el('button','primary worktop-apply',tr('Apply worktop changes','طبّق تعديلات سطح العمل'));apply.type='button';apply.id='worktop-apply';apply.setAttribute('aria-describedby',note.id);
 const status=el('p','worktop-status');status.id=uid+'-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 root.append(fields,sample,note,apply,status);
 let active={material:prior.material,thicknessMm:prior.thicknessMm},busy=false;
 const read=()=>({material:material.value,thicknessMm:Number(thickness.value)});
 const equal=(a,b)=>a.material===b.material&&a.thicknessMm===b.thicknessMm;
 const refresh=()=>{
  const spec=read(),m=MATERIALS.find(x=>x[0]===spec.material);
  swatch.dataset.material=spec.material;caption.textContent=tr('Schematic sample only · ','عينة توضيحية فقط · ')+(m?tr(m[1],m[2]):'');
  apply.disabled=busy||equal(active,spec);
 };
 for(const input of [material,thickness])input.addEventListener('change',()=>{status.textContent='';status.dataset.error='false';refresh()});refresh();
 apply.addEventListener('click',async()=>{
  if(busy)return;const spec=read();
  if(equal(active,spec)||!MATERIALS.some(m=>m[0]===spec.material)||!THICKNESSES.includes(spec.thicknessMm))return;
  busy=true;fields.disabled=true;status.dataset.error='false';status.textContent='';refresh();
  try{
   const result=await onApply({...spec});
   if(result===false||result?.ok===false)throw Error('Model rejected worktop');
   if(result===true||result?.ok===true){active={...spec};status.textContent=tr('Worktop changes applied.','تم تطبيق تعديلات سطح العمل.');}
  }catch{status.dataset.error='true';status.textContent=tr('Worktop changes were not applied. Review the dimensions and model feedback.','لم تُطبّق تعديلات سطح العمل. راجع القياسات وملاحظات النموذج.');}
  finally{busy=false;fields.disabled=false;refresh();}
 });
 return root;
}
