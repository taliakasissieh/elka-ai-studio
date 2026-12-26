// Explicit visible board-front appearance. No verified push mechanism.
import {handleSystemFor} from './model.mjs';
export function mountHandleSystemControls({piece,lang='en',onApply}={}){
 const original=handleSystemFor(piece);if(!['standard','push-to-open'].includes(original)||typeof onApply!=='function')return null;
 const t=(en,ar)=>lang==='ar'?ar:en,el=(name,attrs={},text='')=>{const n=document.createElement(name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);n.textContent=text;return n;};
 const root=el('section',{id:'handle-system-controls',class:'interior-controls handle-system-controls','aria-labelledby':'handle-system-title'}),title=el('h3',{id:'handle-system-title'},t('Cabinet handle system','نظام مقابض الخزانة'));
 const note=el('p',{class:'muted'},t('Set visible front appearance for compatible board doors and drawer fronts. This does not change dimensions, the cabinet interior or approved hardware.','حدد مظهر الواجهة للأبواب والأدراج الخشبية المتوافقة. لا يغيّر ذلك القياسات أو داخل الخزانة أو الإكسسوارات المعتمدة.'));
 const label=el('label',{for:'handle-system'},t('Front appearance','مظهر الواجهة')),select=el('select',{id:'handle-system'});select.append(el('option',{value:'standard'},t('Standard visible handle','مقبض ظاهر قياسي')),el('option',{value:'push-to-open'},t('Handleless · push-to-open concept','بدون مقابض · تصور الفتح بالضغط')));select.value=original;label.append(select);
 const visual=el('figure',{class:'handle-system-visual','aria-label':t('Illustrative handle appearance sample','عينة توضيحية لمظهر المقبض')}),front=el('div',{class:'handle-system-sample','aria-hidden':'true'}),cue=el('span',{class:'handle-system-cue'}),caption=el('figcaption');front.append(cue);visual.append(front,caption);
 const scope=el('p',{id:'handle-system-note',class:'muted'}),button=el('button',{type:'button',id:'handle-system-apply',class:'primary','aria-describedby':'handle-system-note'},t('Apply handle system','طبّق نظام المقابض')),status=el('p',{id:'handle-system-status',class:'muted',role:'status','aria-live':'polite'});
 function sync(){
  const draft=select.value,custom=draft==='push-to-open';front.dataset.handleSystem=draft;cue.hidden=custom;
  caption.textContent=custom?t('Illustrative handle-free board front','واجهة لوحية توضيحية دون مقبض'):t('Illustrative visible-handle board front','واجهة لوحية توضيحية بمقبض ظاهر');
  scope.textContent=custom?t('Only the visible handle cue is removed in the model. Push-to-open mechanism, drilling, fitting and installation are unquoted and require supplier verification. Restore Standard before switching to an incompatible front.','يُزال المقبض الظاهر فقط في النموذج. آلية الفتح بالضغط والحفر والتثبيت والتركيب غير مسعّرة وتحتاج تحقق المورد. استعد الوضع القياسي قبل تغيير واجهة غير متوافقة.'):t('Standard appearance. Actual hardware and installation require supplier verification.','المظهر القياسي. تحتاج الإكسسوارات الفعلية والتركيب إلى تحقق المورد.');
  button.disabled=draft===original;status.textContent=button.disabled?t('Current modeled appearance.','المظهر الحالي في النموذج.'):t('Draft only. Apply to update the editable model.','مسودة فقط. طبّق لتحديث النموذج القابل للتعديل.');
 }
 select.addEventListener('change',sync);button.addEventListener('click',()=>{if(!button.disabled&&onApply({handleSystem:select.value})!==true)status.textContent=t('Handle change rejected. The design is unchanged.','لم يُقبل تغيير المقابض. لم يتغيّر التصميم.');});
 root.append(title,note,label,visual,scope,button,status);sync();return root;
}
