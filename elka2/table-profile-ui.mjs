// Manual local tabletop shape editor. Same measured envelope; explicit edit only.
import {tableProfileFor,tableProfilePlan} from './model.mjs';
const PROFILES=[['rectangular','Rectangular top','سطح مستطيل'],['rounded','Rounded corners','حواف مستديرة']];
let nextId=0;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
export function mountTableProfileControls({piece,lang='en',onApply}={}){
 const prior=tableProfileFor(piece);
 if(!PROFILES.some(p=>p[0]===prior)||typeof onApply!=='function')return null;
 const ar=lang==='ar',tr=(en,a)=>ar?a:en,uid='table-profile-'+(++nextId),name=v=>{const p=PROFILES.find(p=>p[0]===v);return p?tr(p[1],p[2]):''};
 const root=el('section','table-profile-controls');root.id='table-profile-controls';root.dir=ar?'rtl':'ltr';root.setAttribute('aria-labelledby',uid+'-heading');
 const head=el('header','table-profile-header'),eyebrow=el('p','table-profile-eyebrow',tr('TABLETOP PROFILE','شكل سطح الطاولة')),heading=el('h3','table-profile-title',tr('Table edge shape','شكل حافة الطاولة'));heading.id=uid+'-heading';head.append(eyebrow,heading,el('p','table-profile-intro',tr('Keep your exact dimensions and choose the actual tabletop outline.','احتفظ بقياساتك الدقيقة واختر الشكل الفعلي لسطح الطاولة.')));root.append(head);
 const field=el('label','table-profile-field');field.htmlFor='table-profile';field.append(el('span','',tr('Top profile','شكل السطح')));
 const select=el('select','table-profile-select');select.id='table-profile';for(const [id,en,a] of PROFILES){const option=el('option','',tr(en,a));option.value=id;select.append(option)}select.value=prior;field.append(select);root.append(field);
 const preview=el('figure','table-profile-diagram'),sample=el('div','table-profile-sample'),caption=el('figcaption','table-profile-caption');sample.setAttribute('aria-hidden','true');const reserve=el('span','table-profile-reserve'),shape=el('span','table-profile-shape');sample.append(reserve,shape);preview.append(sample,caption);root.append(preview);
 const current=el('p','table-profile-current');current.id='table-profile-current';current.setAttribute('aria-live','polite');
 const note=el('p','table-profile-note');note.id='table-profile-note';
 const apply=el('button','primary table-profile-apply',tr('Apply tabletop profile','طبّق شكل سطح الطاولة'));apply.id='table-profile-apply';apply.type='button';apply.setAttribute('aria-describedby',note.id);
 const status=el('p','table-profile-status');status.id='table-profile-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 root.append(current,note,apply,status);
 let active=prior,busy=false;
 const valid=v=>PROFILES.some(p=>p[0]===v);
 function refresh(){
  const draft=select.value,rounded=draft==='rounded',changed=valid(draft)&&active!==draft;
  sample.dataset.profile=draft;const plan=tableProfilePlan({...piece,tableProfile:draft});const radius=rounded&&Number.isFinite(plan?.radiusMm)?' · '+tr('Concept corner radius: ','نصف قطر الزاوية الإرشادي: ')+new Intl.NumberFormat(ar?'ar-JO':'en-JO',{maximumFractionDigits:1}).format(plan.radiusMm)+' '+tr('mm','مم'):'';caption.textContent=tr('Schematic top view · dashed outline is the reserved clearance','رسم علوي توضيحي · الخط المتقطع هو حيز الخلوص المحجوز')+radius;
  current.textContent=tr('Current: ','الحالي: ')+name(active)+(changed?tr(' · Draft: ',' · مسودة: ')+name(draft):'');
  // Maintain warning for the current rounded shape until a rectangular change succeeds.
  note.dataset.unquoted=String(rounded||active==='rounded');
  note.textContent=rounded||active==='rounded'?(active==='rounded'&&!rounded?tr('The current rounded profile remains unquoted until you apply the rectangular profile. ','يبقى الشكل المستدير الحالي غير مسعّر حتى تطبّق الشكل المستطيل. '):active!=='rounded'?tr('If you apply this choice: ','إذا طبّقت هذا الخيار: '):'')+tr('Rounded tabletop shaping, edge finish and assembly require a separate supplier quote. The priced baseline is unchanged; total budget fit is unknown. The full rectangular clearance remains reserved. Staff review is required.','تشكيل زوايا سطح الطاولة المستديرة وتشطيب الحواف والتجميع يحتاج إلى تسعير منفصل من المورد. لا يتغيّر السعر المرجعي؛ ولا يمكن تأكيد ملاءمة الميزانية الإجمالية. يبقى حيز الخلوص المستطيل كاملاً محجوزاً. يلزم مراجعة المختصين.'):tr('The rectangular profile retains the existing concept estimate and clearance. Actual edge finish, joints and installation still require staff review.','يبقى التقدير الإرشادي الحالي وحيز الخلوص للشكل المستطيل كما هما. تحتاج الحواف والوصلات والتركيب الفعلي إلى مراجعة المختصين.');
  select.disabled=busy;apply.disabled=busy||!changed;
 }
 select.addEventListener('change',()=>{status.textContent='';status.dataset.error='false';refresh()});refresh();
 apply.addEventListener('click',async()=>{
  const value=select.value;if(busy||!valid(value)||value===active)return;
  busy=true;status.textContent='';status.dataset.error='false';refresh();
  try{
   const result=await onApply({tableProfile:value});
   if(result!==true&&result?.ok!==true)throw Error('Profile was not confirmed');
   active=value;status.textContent=tr('Tabletop profile applied. Clearance is unchanged.','تم تطبيق شكل سطح الطاولة. لم يتغيّر حيز الخلوص.');
  }catch{status.dataset.error='true';status.textContent=tr('Profile was not applied. The current design is unchanged.','لم يُطبّق شكل السطح. لم يتغيّر التصميم الحالي.');}
  finally{busy=false;refresh()}
 });
 return root;
}
