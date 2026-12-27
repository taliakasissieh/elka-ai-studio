import {proposeMeasuredCopy} from './measured-copy.mjs';
import {projectPlanMini} from './projects-ui.mjs';
const el=(tag,attrs={},text='')=>{const e=document.createElement(tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,v));e.textContent=text;return e;};
export function mountMeasuredCopy({project,piece,lang='en',createId,getProject,getSelected,onApply}={}){
 if(!project||!piece||typeof createId!=='function'||typeof onApply!=='function')return null;
 const t=(en,ar)=>lang==='ar'?ar:en,money=n=>new Intl.NumberFormat(lang==='ar'?'ar-JO':'en-JO',{style:'currency',currency:'JOD',minimumFractionDigits:2,maximumFractionDigits:2}).format(n);
 const root=el('details',{id:'measured-copy-controls',class:'measured-copy-controls'}),summary=el('summary',{},t('Precision copy alongside','نسخ دقيق بمحاذاة القطعة'));root.append(summary);
 const intro=el('p',{},t('Copy this exact component next to its measured footprint, keeping rotation, elevation, finish and configured parts. Choose a physical direction and a gap. The original remains in place.','انسخ هذه القطعة نفسها بجانب مساحتها المقاسة مع الحفاظ على الدوران والارتفاع والتشطيب والأجزاء المضبوطة. اختر الاتجاه الفعلي والفجوة. تبقى القطعة الأصلية في مكانها.'));
 const fields=el('div',{class:'measured-copy-fields'}),dLabel=el('label',{for:'measured-copy-direction'},t('Place copy toward','ضع النسخة باتجاه')),direction=el('select',{id:'measured-copy-direction'});
 for(const [id,en,ar]of [['east','East · right','شرق · يمين'],['west','West · left','غرب · يسار'],['north','North · up','شمال · أعلى'],['south','South · down','جنوب · أسفل']])direction.append(el('option',{value:id},t(en,ar)));
 const gLabel=el('label',{for:'measured-copy-gap'},t('Edge-to-edge gap (mm)','الفجوة بين الحافتين (مم)')),gap=el('input',{id:'measured-copy-gap',type:'number',min:'0',max:'1000',step:'1',inputmode:'numeric',value:'0'});dLabel.append(direction);gLabel.append(gap);fields.append(dLabel,gLabel);
 const preview=el('button',{id:'measured-copy-preview',type:'button',class:'outline'},t('Preview exact copy','عاين النسخة الدقيقة')),apply=el('button',{id:'measured-copy-apply',type:'button',class:'primary',disabled:''},t('Apply copy','طبّق النسخ')),actions=el('div',{class:'measured-copy-actions'});actions.append(preview,apply);
 const status=el('p',{id:'measured-copy-status',role:'status','aria-live':'polite'}),visual=el('div',{id:'measured-copy-plan'}),scope=el('p',{class:'muted'},t('Modeled placement is checked; it is not operation, site or factory approval. Provisional prices may exclude supplier options, equipment and installation.','تُفحص ملاءمة الوضع في النموذج؛ لا يُعد ذلك اعتماداً للحركة أو الموقع أو المصنع. قد تستثني الأسعار المبدئية خيارات المورد والأجهزة والتركيب.'));
 root.append(intro,fields,actions,status,visual,scope);
 let candidate=null;const snapshot=JSON.stringify(project);
 const current=()=>getSelected?.()===piece.id&&JSON.stringify(getProject?.())===snapshot;
 function clear(){candidate=null;apply.disabled=true;visual.replaceChildren();status.textContent='';status.removeAttribute('data-copy-x');status.removeAttribute('data-copy-z');status.removeAttribute('data-price-delta');status.dataset.valid='false';}
 for(const input of [direction,gap])input.addEventListener('input',clear);
 root.addEventListener('toggle',()=>{if(!root.open)clear()});
 function fail(reason){status.dataset.valid='false';status.textContent=reason==='INVALID_REQUEST'?t('Enter a whole gap from 0 to 1000 mm. Nothing has changed.','أدخل فجوة صحيحة من ٠ إلى ١٠٠٠ مم. لم يتغيّر شيء.'):t('Exact copy could not be placed at this location. Check room boundaries, openings, columns and other furniture, or choose another direction or gap. Nothing has changed.','تعذّر وضع النسخة الدقيقة في هذا الموضع. تحقّق من حدود الغرفة والفتحات والأعمدة والأثاث الآخر، أو اختر اتجاهاً أو فجوة أخرى. لم يتغيّر شيء.');}
 preview.addEventListener('click',()=>{
  clear();if(!current()){fail('STALE');return;}
  const mm=gap.value.trim()&&!gap.validity.badInput?Number(gap.value):NaN,id=createId(),r=proposeMeasuredCopy(project,piece.id,id,{direction:direction.value,gapMm:mm});
  if(!r.valid){fail(r.reason);return;}
  candidate={id,result:r,direction:direction.value,gapMm:mm};apply.disabled=false;status.dataset.valid='true';status.dataset.copyX=String(r.position.x);status.dataset.copyZ=String(r.position.z);status.dataset.priceDelta=String(r.deltaJOD);
  status.textContent=t('Exact proposed position X ','الموضع المقترح الدقيق X ')+r.position.x+' · Z '+r.position.z+' '+t('mm · priced subtotal ','مم · المجموع المسعّر ')+money(r.beforeJOD)+' → '+money(r.afterJOD)+' ('+(r.deltaJOD<0?'−':'+')+money(Math.abs(r.deltaJOD))+')'+(r.quoteIncomplete?' · '+t('Unquoted/excluded items remain','تبقى عناصر غير مسعّرة أو مستثناة'):'');
  const plan=projectPlanMini(r.nextProject,lang);plan.removeAttribute('id');plan.setAttribute('aria-label',t('Actual proposed plan; copy highlighted, original retained','المخطط المقترح الفعلي؛ النسخة مميزة والقطعة الأصلية باقية'));
  for(const g of plan.querySelectorAll('[data-project-piece]')){if(g.dataset.projectPiece===id)g.classList.add('measured-copy-highlight');if(g.dataset.projectPiece===piece.id)g.classList.add('measured-copy-original');}
  visual.append(plan,el('p',{},t('Dashed outline: proposed copy. Solid brown outline: original.','الحد المتقطع: النسخة المقترحة. الحد البني المتصل: القطعة الأصلية.')));
 });
 apply.addEventListener('click',()=>{
  const a=candidate;if(!a||!current()||a.direction!==direction.value||a.gapMm!==Number(gap.value)){clear();fail('STALE');return;}
  const check=proposeMeasuredCopy(getProject(),piece.id,a.id,{direction:a.direction,gapMm:a.gapMm});
  if(!check.valid||JSON.stringify(check.nextProject)!==JSON.stringify(a.result.nextProject)){clear();fail('STALE');return;}
  if(onApply(check.nextProject,check.copy.id)!==true){clear();fail('STALE');}
 });
 return root;
}
