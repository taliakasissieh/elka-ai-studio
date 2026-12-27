import {estimate,hasUnquotedOptions} from './model.mjs';
import {projectPlanMini} from './projects-ui.mjs';
import {unquotedFurnishingNote} from './voice.mjs';
import {MAX_CHECKPOINTS,checkpointName,sameCheckpointProject} from './revision-checkpoints.mjs';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
const tr=(lang,en,ar)=>lang==='ar'?ar:en;
const currency=(v,lang)=>new Intl.NumberFormat(lang==='ar'?'ar-JO':'en-JO',{style:'currency',currency:'JOD',minimumFractionDigits:2,maximumFractionDigits:2}).format(v);
const date=(v,lang)=>new Intl.DateTimeFormat(lang==='ar'?'ar-JO':'en-JO',{dateStyle:'medium',timeStyle:'short'}).format(v);
const number=(v,lang)=>new Intl.NumberFormat(lang==='ar'?'ar-JO':'en-JO').format(v);
export function mountCheckpointControls({onSave,onRestore,onRemove}={}){
 if(typeof onSave!=='function'||typeof onRestore!=='function')throw Error('Checkpoint callbacks required');
 let state={project:null,saved:false,records:[],storageError:null,lang:'en'},lastProjectId=null,lastRecords=null,lastLang=null,busy=false,message=null,previewRecord=null;
 const t=(en,ar)=>tr(state.lang,en,ar);
 const root=el('section','revision-checkpoints');root.id='revision-checkpoints';root.setAttribute('aria-labelledby','checkpoint-heading');
 const heading=el('h3','');heading.id='checkpoint-heading';const note=el('p','checkpoint-note'),count=el('p','checkpoint-count');count.id='checkpoint-count';
 const form=el('form','checkpoint-form'),label=el('label',''),name=el('input','');name.id='checkpoint-name';name.type='text';name.maxLength=60;name.required=true;name.autocomplete='off';label.htmlFor=name.id;
 const save=el('button','primary');save.id='checkpoint-save';save.type='submit';form.append(label,name,save);
 const ready=el('p','checkpoint-note');ready.id='checkpoint-ready';
 const status=el('p','checkpoint-status');status.id='checkpoint-status';status.tabIndex=-1;status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.setAttribute('aria-atomic','true');
 const list=el('div','checkpoint-list');list.id='checkpoint-list';root.append(heading,note,count,form,ready,status,list);
 const dialog=el('dialog','checkpoint-preview-dialog');dialog.id='checkpoint-preview-dialog';dialog.setAttribute('aria-labelledby','checkpoint-preview-title');
 const head=el('header','checkpoint-preview-header'),previewTitle=el('h2','');previewTitle.id='checkpoint-preview-title';const close=el('button','outline');close.id='checkpoint-preview-close';close.type='button';close.addEventListener('click',()=>dialog.close());head.append(previewTitle,close);const body=el('div','checkpoint-preview-body');body.id='checkpoint-preview-body';dialog.append(head,body);document.body.append(dialog);
 let opener=null;
 dialog.addEventListener('close',()=>{previewRecord=null;body.replaceChildren();opener?.isConnected&&opener.focus({preventScroll:true});opener=null;});
 const quoteCache=new WeakMap();
 function quote(p){if(!quoteCache.has(p)){try{quoteCache.set(p,estimate(p));}catch{quoteCache.set(p,null);}}return quoteCache.get(p);}
 function priceText(record){const q=quote(record.project);return q?currency(q.total,state.lang):t('Priced reference unavailable','المرجع المسعّر غير متاح');}
 function statusText(){
  const reason=message?.reason;switch(reason){
   case 'REMOVED':return t('Named checkpoint removed from this device. Current design, budget and Undo/Redo history are unchanged.','أُزيلت المراجعة المسماة من هذا الجهاز. لم يتغيّر التصميم الحالي أو الميزانية أو سجل التراجع والإعادة.');
   case 'REMOVE_CANCELLED':return t('Removal cancelled. Named checkpoints and design unchanged.','أُلغيت الإزالة. لم تتغيّر المراجعات المسماة أو التصميم.');
   case 'CHECKPOINT_CHANGED':return t('This named checkpoint changed or was removed in another tab. Nothing was removed. Check the refreshed list.','تغيّرت المراجعة المسماة أو أُزيلت في تبويب آخر. لم تُزل أي مراجعة. راجع القائمة المحدّثة.');
   case 'REMOVE_WRITE_FAILED':return t('Could not remove this checkpoint. Existing checkpoints and design are unchanged.','تعذّرت إزالة المراجعة. لم تتغيّر المراجعات الحالية أو التصميم.');
   case 'SAVED':return t('Named checkpoint saved on this device. The project and Undo history are unchanged.','تم حفظ المراجعة المسماة على هذا الجهاز. لم يتغيّر المشروع أو سجل التراجع.');
   case 'RESTORED':return t('Checkpoint restored as one new editable revision. Current budget unchanged. Use Undo to return.','استُعيدت المراجعة كمراجعة جديدة قابلة للتعديل. بقيت الميزانية الحالية دون تغيير. استخدم التراجع للعودة.');
   case 'ALREADY_CURRENT':return t('This checkpoint is already the current model. No revision was added.','هذه المراجعة هي النموذج الحالي بالفعل. لم تُضف مراجعة جديدة.');
   case 'CANCELLED':return t('Restore cancelled. Design unchanged.','تم إلغاء الاستعادة. لم يتغيّر التصميم.');
   case 'INVALID_NAME':return t('Enter a unique checkpoint name of 1–60 characters.','أدخل اسم مراجعة فريداً من حرف واحد إلى ٦٠ حرفاً.');
   case 'DUPLICATE_NAME':return t('A checkpoint already uses this name. Choose another name.','توجد مراجعة بهذا الاسم. اختر اسماً آخر.');
   case 'FULL':return t('Checkpoint limit reached. Existing checkpoints are retained.','تم بلوغ الحد الأقصى للمراجعات. المراجعات الحالية محفوظة.');
   case 'UNSAVED_PROJECT':return t('Save the project on this device first, then save named checkpoints.','احفظ المشروع على هذا الجهاز أولاً ثم احفظ المراجعات المسماة.');
   case 'STORAGE_UNAVAILABLE':return t('Local checkpoint storage is unavailable. Existing project data is unchanged.','تخزين المراجعات محلياً غير متاح. لم تتغيّر بيانات المشروع الحالية.');
   case 'INVALID_STORAGE':return t('Stored checkpoint data could not be validated. It has not been overwritten.','تعذّر التحقق من بيانات المراجعات المخزنة. لم تُستبدل البيانات.');
   case 'STORAGE_WRITE_FAILED':return t('Checkpoint could not be saved; device storage may be full. Existing checkpoints are unchanged.','تعذّر حفظ المراجعة؛ قد تكون ذاكرة الجهاز ممتلئة. لم تتغيّر المراجعات الحالية.');
   case 'NOT_FOUND':return t('Checkpoint is no longer available. Design unchanged.','لم تعد المراجعة متاحة. لم يتغيّر التصميم.');
   default:return reason?t('Checkpoint action unavailable. Design unchanged.','إجراء المراجعة غير متاح. لم يتغيّر التصميم.'):'';
  }
 }
 function updateStatus(){status.textContent=busy?t('Checking local checkpoint…','يجري التحقق من المراجعة المحلية…'):statusText();status.dataset.reason=message?.reason??'';status.dataset.error=String(!!message&&!message.ok&&!['CANCELLED','REMOVE_CANCELLED'].includes(message.reason));}
 function canSave(){return !!state.project&&state.saved&&!state.storageError&&state.records.length<MAX_CHECKPOINTS&&!busy;}
 function labels(){
  const lang=state.lang;root.dir=lang==='ar'?'rtl':'ltr';heading.textContent=t('Named design checkpoints','مراجعات تصميم مسمّاة');
  note.textContent=t('Save a named local copy of this exact editable model. No automatic project save, no cloud sync. Checkpoints do not store budget targets or Undo history.','احفظ نسخة محلية مسمّاة من النموذج الفعلي القابل للتعديل. لا حفظ تلقائي للمشروع ولا مزامنة سحابية. لا تخزّن المراجعات الميزانية أو سجل التراجع.');
  count.textContent=number(state.records.length,lang)+' / '+MAX_CHECKPOINTS+t(' saved checkpoints for this project',' مراجعة محفوظة لهذا المشروع');
  label.textContent=t('Checkpoint name','اسم المراجعة');name.placeholder=t('e.g. Oak concept before revision','مثال: تصميم السنديان قبل التعديل');save.textContent=t('Save checkpoint','احفظ المراجعة');
  name.disabled=!canSave();save.disabled=!canSave()||!checkpointName(name.value);
  ready.textContent=state.storageError?t('Checkpoint storage could not be read. Existing data is not overwritten.','تعذّرت قراءة تخزين المراجعات. لن تُستبدل البيانات الحالية.'):!state.saved?t('Use Save in the studio first so this project can be reopened.','استخدم حفظ في الاستوديو أولاً لإعادة فتح المشروع لاحقاً.'):state.records.length>=MAX_CHECKPOINTS?t('Maximum retained checkpoints reached. Remove one named copy to free a slot; existing copies remain available.','تم بلوغ الحد الأقصى للمراجعات المحفوظة. أزل مراجعة مسماة لإتاحة مساحة؛ تظل النسخ الحالية متاحة.'):t('Each restore creates a new Undo revision; current budget remains unchanged.','تنشئ كل استعادة مراجعة تراجع جديدة؛ تبقى الميزانية الحالية دون تغيير.');
  updateStatus();
 }
 function preview(record,button){
  previewRecord=record;opener=button;paintPreview();dialog.showModal();close.focus();
 }
 function paintPreview(){
  if(!previewRecord)return;const r=previewRecord,q=quote(r.project);dialog.dir=state.lang==='ar'?'rtl':'ltr';
  previewTitle.textContent=r.name;close.textContent=t('Close preview','أغلق المعاينة');
  const plan=projectPlanMini(r.project,state.lang);plan.removeAttribute('id');plan.setAttribute('data-checkpoint-plan',r.id);plan.setAttribute('aria-label',t('Exact measured model of saved checkpoint','النموذج المقاس للمراجعة المحفوظة'));
  body.replaceChildren(el('p','checkpoint-note',t('Saved locally: ','محفوظ محلياً: ')+date(r.savedAt,state.lang)),el('p','checkpoint-note',r.project.room.w+' × '+r.project.room.d+' × '+r.project.room.h+t(' mm · ',' مم · ')+number(r.project.pieces.length,state.lang)+t(r.project.pieces.length===1?' editable piece':' editable pieces',' قطعة قابلة للتعديل')),plan,el('strong','checkpoint-preview-price',priceText(r)),el('p','checkpoint-note',t('Provisional priced reference calculated using current demonstration rules; excluded appliances, site work, installation and unverified supplier items are not included as applicable.','مرجع سعري مبدئي محسوب بقواعد التسعير الإرشادي الحالية؛ لا يشمل حسب الحالة الأجهزة المستثناة وأعمال الموقع والتركيب والمواد غير المتحققة من المورد.')),el('p','checkpoint-note',t('Read-only preview. Current design, budget and history are unchanged.','معاينة للقراءة فقط. لم يتغيّر التصميم الحالي أو الميزانية أو السجل.')));
  if(q&&(q.excludedItems?.length||hasUnquotedOptions(q)||unquotedFurnishingNote(r.project)))body.append(el('p','checkpoint-note',t('This checkpoint includes excluded or unquoted items.','تتضمن هذه المراجعة عناصر مستثناة أو غير مسعّرة.')));
 }
 function renderList(){
  const lang=state.lang;list.replaceChildren();
  if(!state.records.length){list.append(el('p','checkpoint-note',t('No named checkpoints yet. Save one at a meaningful design milestone.','لا توجد مراجعات مسماة بعد. احفظ واحدة عند مرحلة تصميم مهمة.')));return;}
  for(const r of state.records){
   const card=el('article','checkpoint-card');card.dataset.checkpointId=r.id;const current=sameCheckpointProject(state.project,r.project);card.dataset.current=String(current);
   card.append(el('strong','checkpoint-name',r.name),el('p','checkpoint-note',date(r.savedAt,lang)+' · '+number(r.project.pieces.length,lang)+t(r.project.pieces.length===1?' editable piece':' editable pieces',' قطعة قابلة للتعديل')),el('strong','checkpoint-card-price',priceText(r)),el('p','checkpoint-note',t('Provisional priced reference','مرجع سعري مبدئي')));
   const actions=el('div','checkpoint-actions'),view=el('button','outline',t('Preview','معاينة')),restore=el('button','outline',current?t('Already current','الحالي بالفعل'):t('Restore as new revision','استعد كمراجعة جديدة'));view.type=restore.type='button';view.dataset.checkpointPreview=r.id;restore.dataset.checkpointRestore=r.id;restore.disabled=current||busy||!state.saved||!!state.storageError;view.addEventListener('click',()=>preview(r,view));restore.addEventListener('click',()=>runRestore(r.id));actions.append(view,restore);
   if(typeof onRemove==='function'){
    const remove=el('button','outline',t('Remove checkpoint','أزل المراجعة'));remove.type='button';remove.dataset.checkpointRemove=r.id;remove.setAttribute('aria-label',t('Remove checkpoint: ','أزل المراجعة: ')+r.name);remove.disabled=busy||!!state.storageError;remove.addEventListener('click',()=>runRemove(r));actions.append(remove);
   }
   card.append(actions);list.append(card);
  }
 }
 async function runRemove(record){
  if(busy)return;busy=true;message=null;labels();renderList();
  try{message=await onRemove(record)??{ok:false,reason:'UNAVAILABLE'};}catch(e){message={ok:false,reason:e?.code??'UNAVAILABLE'};}
  finally{busy=false;labels();renderList();status.focus({preventScroll:true});}
 }
 async function runRestore(id){
  if(busy)return;busy=true;message=null;labels();renderList();
  try{message=await onRestore(id)??{ok:false,reason:'UNAVAILABLE'};}catch(e){message={ok:false,reason:e?.code??'UNAVAILABLE'};}
  finally{busy=false;labels();renderList();status.focus({preventScroll:true});}
 }
 name.addEventListener('input',()=>{save.disabled=!canSave()||!checkpointName(name.value);});
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(!canSave())return;const clean=checkpointName(name.value);if(!clean){message={ok:false,reason:'INVALID_NAME'};updateStatus();return;}
  busy=true;message=null;labels();renderList();
  try{message=await onSave(clean)??{ok:false,reason:'UNAVAILABLE'};if(message.ok)name.value='';}catch(e){message={ok:false,reason:e?.code??'UNAVAILABLE'};}
  finally{busy=false;labels();renderList();}
 });
 root.update=next=>{
  const id=next.project?.id??null;
  if(lastProjectId!==id){lastProjectId=id;name.value='';message=null;if(dialog.open)dialog.close();}
  const projectChanged=state.project!==next.project,recordsChanged=lastRecords!==next.records,languageChanged=lastLang!==next.lang;
  state={...state,...next};lastRecords=state.records;lastLang=state.lang;labels();
  if(projectChanged||recordsChanged||languageChanged)renderList();
  if(dialog.open&&previewRecord&&languageChanged)paintPreview();
 };
 labels();renderList();return root;
}
