// Manual, model-backed upholstery appearance choice. Local texture previews
// are illustrative and never manufacturer swatches, performance or fabric quotes.
import {upholsteryProfileFor,upholsteryProfilePlan,UPHOLSTERY_PROFILES} from './model.mjs';
const OPTIONS=[['standard','Standard · finish-linked','قياسي · حسب التشطيب'],['linen-ivory','Ivory linen-look','مظهر كتان عاجي'],['boucle-taupe','Taupe bouclé-look','مظهر بوكليه بني رمادي'],['linen-charcoal','Charcoal linen-look','مظهر كتان فحمي']];
let nextId=0;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
export function mountUpholsteryProfileControls({piece,lang='en',onApply}={}){
 const prior=upholsteryProfileFor(piece),valid=v=>OPTIONS.some(o=>o[0]===v)&&Object.hasOwn(UPHOLSTERY_PROFILES,v);
 if(!valid(prior)||typeof onApply!=='function')return null;
 const isPlatform=piece?.type==='platform-bed',ar=lang==='ar',tr=(en,a)=>ar?a:en,uid='upholstery-profile-'+(++nextId),name=v=>{const o=OPTIONS.find(o=>o[0]===v);return o?tr(o[1],o[2]):''};
 const root=el('section','upholstery-profile-controls');root.id='upholstery-profile-controls';root.dir=ar?'rtl':'ltr';root.setAttribute('aria-labelledby',uid+'-heading');
 const head=el('header','upholstery-profile-header'),eyebrow=el('p','upholstery-profile-eyebrow',tr('UPHOLSTERY APPEARANCE','مظهر التنجيد')),heading=el('h3','upholstery-profile-title',tr('Fabric appearance','مظهر القماش'));heading.id=uid+'-heading';head.append(eyebrow,heading,el('p','upholstery-profile-intro',isPlatform?tr('Choose an illustrative fabric appearance for the upholstered platform base only. Mattress envelope, dimensions, orientation and reserved clearance remain unchanged.','اختر مظهر قماش توضيحياً لقاعدة المنصة المنجدة فقط. يبقى حيز المرتبة والقياسات والاتجاه وحيز الخلوص المحجوز دون تغيير.'):tr('Choose an illustrated fabric appearance independently of the frame finish. Dimensions, orientation and reserved clearance remain unchanged.','اختر مظهر قماش توضيحياً مستقلاً عن تشطيب الهيكل. تبقى القياسات والاتجاه وحيز الخلوص المحجوز دون تغيير.')));root.append(head);
 const field=el('label','upholstery-profile-field');field.htmlFor='upholstery-profile';field.append(el('span','',tr('Fabric profile','مظهر القماش')));
 const select=el('select','upholstery-profile-select');select.id='upholstery-profile';for(const [id,en,a] of OPTIONS.filter(o=>valid(o[0]))){const op=el('option','',tr(en,a));op.value=id;select.append(op)}select.value=prior;field.append(select);root.append(field);
 const figure=el('figure','upholstery-profile-diagram'),sample=el('div','upholstery-profile-swatch'),caption=el('figcaption','upholstery-profile-caption');sample.setAttribute('aria-hidden','true');figure.append(sample,caption);root.append(figure);
 const current=el('p','upholstery-profile-current');current.id='upholstery-profile-current';current.setAttribute('aria-live','polite');
 const note=el('p','upholstery-profile-note');note.id='upholstery-profile-note';
 const apply=el('button','primary upholstery-profile-apply',tr('Apply fabric appearance','طبّق مظهر القماش'));apply.id='upholstery-profile-apply';apply.type='button';apply.setAttribute('aria-describedby',note.id);
 const status=el('p','upholstery-profile-status');status.id='upholstery-profile-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');root.append(current,note,apply,status);
 let active=prior,busy=false;
 function refresh(){
  const draft=select.value,custom=draft!=='standard',changed=valid(draft)&&active!==draft,plan=upholsteryProfilePlan({...piece,upholsteryProfile:draft});
  sample.dataset.upholsteryProfile=draft;sample.dataset.texture=plan?.texture==='linen'||plan?.texture==='boucle'?plan.texture:'';
  // Real local material map and canonical concept tint. The default follows
  // the existing renderer and has no fixed independent fabric swatch.
  sample.style.backgroundColor=typeof plan?.color==='string'&&/^#[0-9a-f]{6}$/i.test(plan.color)?plan.color:'';
  sample.textContent=custom?'':tr('Standard appearance','المظهر القياسي');
  caption.textContent=custom?tr('Illustrative local texture and concept colour · not a supplier fabric sample','خامة محلية ولون توضيحيان · ليست عينة قماش من المورد'):tr('Standard appearance follows the existing model finish; no independent fabric has been selected.','يتبع المظهر القياسي تشطيب النموذج الحالي؛ لم يُختر قماش مستقل.');
  current.textContent=tr('Current: ','الحالي: ')+name(active)+(changed?tr(' · Draft: ',' · مسودة: ')+name(draft):'');
  note.dataset.unquoted=String(isPlatform||custom||active!=='standard');
  note.textContent=isPlatform?tr('The platform base, fabric, upholstery, mattress, bedding, load/support and installation remain unquoted for every appearance choice. This is visual intent only, not a supplied fabric or a factory-approved product. Full budget fit is unknown.','تبقى قاعدة المنصة والقماش والتنجيد والمرتبة والمفروشات والتحمل والدعم والتركيب غير مسعّرة لكل خيارات المظهر. هذا تصور بصري فقط وليس قماشاً مورّداً أو منتجاً معتمداً من المصنع. لا يمكن تأكيد ملاءمة الميزانية الإجمالية.'):custom||active!=='standard'?(active!=='standard'&&!custom?tr('The current independent fabric appearance remains unquoted until you apply Standard. ','يبقى مظهر القماش المستقل الحالي غير مسعّر حتى تطبّق المظهر القياسي. '):active==='standard'?tr('If you apply this choice: ','إذا طبّقت هذا الخيار: '):'')+tr('The demonstration furniture baseline is unchanged, but fabric selection, upholstery labour and supplier colour/performance specifications require a separate quote. Full budget fit is unknown. This is a visual concept, not a factory-approved specification.','لا يتغيّر السعر المرجعي للأثاث، لكن اختيار القماش وأعمال التنجيد ومواصفات اللون والأداء لدى المورد تحتاج عرض سعر منفصلاً. لا يمكن تأكيد ملاءمة الميزانية الإجمالية. هذا مظهر توضيحي وليس مواصفات معتمدة من المصنع.'):tr('Standard retains the existing demonstration baseline. Actual fabric, durability, colour matching and upholstery require staff review.','يحتفظ المظهر القياسي بالسعر المرجعي الحالي. تحتاج الخامة الفعلية والمتانة ومطابقة اللون والتنجيد إلى مراجعة المختصين.');
  select.disabled=busy;apply.disabled=busy||!changed;
 }
 select.addEventListener('change',()=>{status.textContent='';status.dataset.error='false';refresh()});refresh();
 apply.addEventListener('click',async()=>{
  const value=select.value;if(busy||!valid(value)||value===active)return;
  busy=true;status.textContent='';status.dataset.error='false';refresh();
  try{
   const result=await onApply({upholsteryProfile:value});
   if(result!==true&&result?.ok!==true)throw Error('Fabric appearance not confirmed');
   active=value;status.textContent=tr('Fabric appearance applied. Frame finish and dimensions are unchanged.','تم تطبيق مظهر القماش. لم يتغيّر تشطيب الهيكل أو القياسات.');
  }catch{status.dataset.error='true';status.textContent=tr('Fabric appearance was not applied. The current design is unchanged.','لم يُطبّق مظهر القماش. لم يتغيّر التصميم الحالي.');}
  finally{busy=false;refresh()}
 });
 return root;
}
