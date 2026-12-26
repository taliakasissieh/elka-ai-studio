// Model-backed manual glazing appearance. No optical or supplier guarantees.
import {glazingProfileFor,glazingProfilePlan,GLAZING_PROFILES} from './model.mjs';
const OPTIONS=[['standard','Standard glass','الزجاج القياسي'],['bronze-smoked','Bronze smoked glass','زجاج برونزي مدخّن'],['soft-frosted','Soft frosted glass','زجاج مصنفر ناعم']];
let nextId=0;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
export function mountGlazingProfileControls({piece,lang='en',onApply}={}){
 const prior=glazingProfileFor(piece),valid=v=>OPTIONS.some(o=>o[0]===v)&&Object.hasOwn(GLAZING_PROFILES,v);
 if(!valid(prior)||typeof onApply!=='function')return null;
 const ar=lang==='ar',tr=(en,a)=>ar?a:en,uid='glazing-profile-'+(++nextId),name=v=>{const o=OPTIONS.find(o=>o[0]===v);return o?tr(o[1],o[2]):''};
 const root=el('section','glazing-profile-controls');root.id='glazing-profile-controls';root.dir=ar?'rtl':'ltr';root.setAttribute('aria-labelledby',uid+'-heading');
 const head=el('header','glazing-profile-header'),heading=el('h3','glazing-profile-title',tr('Glass appearance','مظهر الزجاج'));heading.id=uid+'-heading';
 head.append(el('p','glazing-profile-eyebrow',tr('GLAZING DETAIL','تفاصيل الزجاج')),heading,el('p','glazing-profile-intro',tr('Choose an illustrative treatment for the existing glass doors. Frame finish, dimensions and reserved clearance remain unchanged.','اختر معالجة توضيحية للدرف الزجاجية الحالية. يبقى تشطيب الإطار والقياسات وحيز الخلوص المحجوز دون تغيير.')));root.append(head);
 const field=el('label','glazing-profile-field');field.htmlFor='glazing-profile';field.append(el('span','',tr('Glass profile','مظهر الزجاج')));
 const select=el('select','glazing-profile-select');select.id='glazing-profile';for(const [id,en,a] of OPTIONS.filter(o=>valid(o[0]))){const op=el('option','',tr(en,a));op.value=id;select.append(op)}select.value=prior;field.append(select);root.append(field);
 const figure=el('figure','glazing-profile-diagram'),sample=el('div','glazing-profile-swatch'),pane=el('span','glazing-profile-pane'),caption=el('figcaption','glazing-profile-caption');sample.setAttribute('aria-hidden','true');sample.append(pane);figure.append(sample,caption);root.append(figure);
 const current=el('p','glazing-profile-current');current.id='glazing-profile-current';current.setAttribute('aria-live','polite');
 const note=el('p','glazing-profile-note');note.id='glazing-profile-note';
 const apply=el('button','primary glazing-profile-apply',tr('Apply glass appearance','طبّق مظهر الزجاج'));apply.id='glazing-profile-apply';apply.type='button';apply.setAttribute('aria-describedby',note.id);
 const status=el('p','glazing-profile-status');status.id='glazing-profile-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');root.append(current,note,apply,status);
 let active=prior,busy=false;
 function refresh(){
  const draft=select.value,custom=draft!=='standard',changed=valid(draft)&&active!==draft,plan=glazingProfilePlan({...piece,glazingProfile:draft});
  sample.dataset.glazingProfile=draft;sample.dataset.treatment=plan?.treatment||'';pane.style.backgroundColor=typeof plan?.color==='string'&&/^#[0-9a-f]{6}$/i.test(plan.color)?plan.color:'';
  caption.textContent=tr('Illustrative colour and treatment · not a supplier sample or measured transparency.','لون ومعالجة توضيحيان · ليست عينة من المورد أو قياساً للشفافية.');
  current.textContent=tr('Current: ','الحالي: ')+name(active)+(changed?tr(' · Draft: ',' · مسودة: ')+name(draft):'');
  note.dataset.unquoted=String(custom||active!=='standard');
  note.textContent=(custom||active!=='standard'?(active!=='standard'&&!custom?tr('The current custom glass remains unquoted until you apply Standard. ','يبقى الزجاج المخصص الحالي غير مسعّر حتى تطبّق المظهر القياسي. '):active==='standard'?tr('If you apply this choice: ','إذا طبّقت هذا الخيار: '):'')+tr('The furniture baseline price is unchanged. Glass treatment, actual thickness, hardware and installation require a separate supplier quotation. Full budget fit is unknown. Reset to Standard before changing to a non-glass front.','لا يتغيّر السعر المرجعي للأثاث. تحتاج معالجة الزجاج وسماكته الفعلية والإكسسوارات والتركيب إلى عرض سعر منفصل من المورد. لا يمكن تأكيد ملاءمة الميزانية الإجمالية. أعد الزجاج إلى المظهر القياسي قبل اختيار واجهة غير زجاجية.'):tr('Standard retains the existing demonstration baseline. Verify actual glass, optical properties, thickness and hardware with staff.','يحتفظ المظهر القياسي بالسعر المرجعي الحالي. تحقّق من الزجاج الفعلي وخصائصه البصرية وسماكته والإكسسوارات مع المختصين.'));
  select.disabled=busy;apply.disabled=busy||!changed;
 }
 select.addEventListener('change',()=>{status.textContent='';status.dataset.error='false';refresh()});refresh();
 apply.addEventListener('click',async()=>{
  const value=select.value;if(busy||!valid(value)||value===active)return;
  busy=true;status.textContent='';status.dataset.error='false';refresh();
  try{
   const result=await onApply({glazingProfile:value});
   if(result!==true&&result?.ok!==true)throw Error('Glazing appearance not confirmed');
   active=value;status.textContent=tr('Glass appearance applied. Frame finish and dimensions are unchanged.','تم تطبيق مظهر الزجاج. لم يتغيّر تشطيب الإطار أو القياسات.');
  }catch{status.dataset.error='true';status.textContent=tr('Glass appearance was not applied. The current design is unchanged.','لم يُطبّق مظهر الزجاج. لم يتغيّر التصميم الحالي.');}
  finally{busy=false;refresh()}
 });
 return root;
}
