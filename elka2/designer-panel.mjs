// ELKA 2.0 designer panel: an explicit, authorized server proposal workflow.
// No fetch, provider configuration, credentials, login, or microphone lives here.
// The owner/minor preview mounts without a service and performs zero requests.
import { projectRevision, validateProposal, approveProposal } from './ai.mjs';
const ar=lang=>/^ar(?:[-_]|$)/i.test(String(lang||''));
const tr=(lang,en,a)=>ar(lang)?a:en;
const copy=value=>structuredClone(value);
let seq=0;
const safeImage=value=>typeof value==='string'&&/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.test(value);
const validQuota=v=>Number.isSafeInteger(v)&&v>=0;
const SOURCE_REAL='workers-ai',SOURCE_TEST='fixture';
export function authorizedDesignerStatus(status,{testOnly=false}={}){
  return !!status&&status.enabled===true&&status.adultAuthenticated===true&&status.consented===true&&
    (testOnly===true?status.source===SOURCE_TEST:status.source===SOURCE_REAL)&&
    typeof status.model==='string'&&status.model.length>0&&status.model.length<=120&&validQuota(status.remaining);
}
const errors={
  auth_required:['Adult review authentication is required.','يلزم تسجيل دخول لمراجعة البالغين.'],
  consent_required:['The authenticated adult must approve server-side model consent.','يلزم موافقة البالغ المسجّل دخوله على معالجة النموذج من الخادم.'],
  quota:['No AI requests remain in the current allowance.','لا توجد طلبات ذكاء اصطناعي متبقية في الحصة الحالية.'],
  rate:['The service is temporarily rate limited.','الخدمة محدودة مؤقتاً بسبب معدل الطلبات.'],
  not_configured:['The approved AI designer service is not configured.','خدمة المصمّم المعتمدة غير مهيأة.'],
  quota_unavailable:['Usage allowance could not be verified. No new request was enabled.','تعذّر التحقق من الحصة؛ لم يُفعّل طلب جديد.'],
  planner_unavailable:['The design validation service is temporarily unavailable. Your design has not changed. Check the request allowance before trying again.','خدمة التحقق من التصميم غير متاحة مؤقتاً. لم يتغيّر تصميمك. تحقّق من حصة الطلبات قبل المحاولة مجدداً.'],
  provider_unavailable:['The approved model is unavailable. No design was changed.','النموذج المعتمد غير متاح. لم يتغيّر التصميم.'],
  invalid_request:['The request was rejected. Check the design and request.','رُفض الطلب. تحقق من التصميم والطلب.'],
  stale_revision:['The design changed; request a new proposal.','تغيّر التصميم؛ اطلب مقترحاً جديداً.'],
  invalid_response:['The model did not return a valid editable proposal. Nothing was applied.','لم يرجع النموذج مقترحاً صالحاً قابلاً للتعديل. لم يُطبّق أي تغيير.'],
  timeout:['The request timed out. Nothing was applied.','انتهت مهلة الطلب. لم يُطبّق أي تغيير.'],
  blocked:['The request was blocked. No design was changed.','حُجب الطلب. لم يتغيّر التصميم.'],
  origin:['The private review origin is not authorized.','مصدر المراجعة الخاصة غير مصرح به.'],
};
function errorCode(error){return Object.hasOwn(errors,error?.code)?error.code:'provider_unavailable';}
function revisionOf(project){try{return project?projectRevision(project):null;}catch{return null;}}
function projectOf(fn){try{return fn?.()||null;}catch{return null;}}
// Only exact local history phrases; a redesign or combined request is not history.
export function localHistoryIntent(text){
  const value=String(text||'').normalize('NFKC').toLowerCase().trim().replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/[.!?؟،]+$/u,'').trim().replace(/\s+/g,' ');
  if(/^(undo|undo last (edit|change)|undo the last (edit|change)|تراجع|تراجع عن اخر (تعديل|تغيير)|الغاء (التعديل|التغيير) الاخير)$/u.test(value))return 'undo';
  if(/^(redo|redo last (edit|change)|redo the last (edit|change)|اعد اخر (تعديل|تغيير)|اعادة اخر (تعديل|تغيير)|اعادة (التعديل|التغيير) الاخير)$/u.test(value))return 'redo';
  return null;
}

export function mountDesignerPanel({root=globalThis.document,getProject,getLanguage=()=> 'en',onPrepare,onApply,onHistory,renderPreview,onPreview,service=null,testOnly=false}={}){
  if(!root?.createElement||typeof getProject!=='function')throw new TypeError('Designer panel requires document and current project callback');
  const id='elka-designer-'+(++seq),configured=!!service&&typeof service.status==='function'&&typeof service.proposal==='function';
  const el=(tag,cls,text)=>{const e=root.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
  const rootEl=el('section','designer-panel');rootEl.id=id;rootEl.setAttribute('aria-labelledby',id+'-title');
  const head=el('header','designer-header'),eyebrow=el('p','designer-eyebrow'),title=el('h3','designer-title'),intro=el('p','designer-intro');title.id=id+'-title';head.append(eyebrow,title,intro);
  const availability=el('p','designer-availability'),quota=el('p','designer-quota'),refresh=el('button','outline designer-refresh');refresh.type='button';refresh.hidden=!configured;
  const availabilityRow=el('div','designer-availability-row');availabilityRow.append(availability,quota,refresh);
  const conversation=el('div','designer-conversation');conversation.setAttribute('role','log');conversation.setAttribute('aria-live','polite');conversation.setAttribute('aria-relevant','additions text');
  const form=el('form','designer-form'),label=el('label','designer-label'),prompt=el('textarea','designer-prompt');prompt.id=id+'-prompt';prompt.rows=4;prompt.maxLength=800;prompt.required=true;label.htmlFor=prompt.id;
  const briefHint=el('p','designer-privacy');briefHint.id=id+'-brief-hint';const privacy=el('p','designer-privacy');privacy.id=id+'-privacy';prompt.setAttribute('aria-describedby',briefHint.id+' '+privacy.id);
  const scope=el('fieldset','designer-scope'),scopeLegend=el('legend');scope.append(scopeLegend);
  const makeCheck=(key)=>{const wrap=el('label','designer-checkbox'),box=el('input'),text=el('span');box.type='checkbox';box.name=key;wrap.append(box,text);scope.append(wrap);return {box,text};};
  const remove=makeCheck('allowRemove'),room=makeCheck('allowRoomChange');
  const commandHint=el('p','designer-privacy');commandHint.id=id+'-commands';prompt.setAttribute('aria-describedby',briefHint.id+' '+privacy.id+' '+commandHint.id);
  const scopeHint=el('p','designer-scope-hint');scopeHint.id=id+'-scope-hint';scope.append(scopeHint);remove.box.setAttribute('aria-describedby',scopeHint.id);
  const actions=el('div','designer-actions'),send=el('button','primary designer-request'),cancel=el('button','outline designer-stop');send.type='submit';cancel.type='button';actions.append(send,cancel);form.append(label,prompt,briefHint,privacy,commandHint,scope,actions);
  const statusLine=el('p','designer-status');statusLine.setAttribute('role','status');statusLine.setAttribute('aria-live','polite');
  const reviewPanel=el('section','designer-review');reviewPanel.hidden=true;reviewPanel.setAttribute('aria-labelledby',id+'-review-title');
  const reviewTitle=el('h4');reviewTitle.id=id+'-review-title';const layoutNote=el('p','designer-layout-note');layoutNote.hidden=true;const explanation=el('p','designer-explanation'),price=el('p','designer-price'),editCount=el('p','designer-edit-count'),reviewNote=el('p','designer-review-note'),previewImage=el('img','designer-preview-image');
  previewImage.hidden=true;
  const reviewActions=el('div','designer-actions'),preview=el('button','outline designer-preview'),apply=el('button','primary designer-apply'),discard=el('button','outline designer-discard');preview.type=apply.type=discard.type='button';reviewActions.append(preview,apply,discard);reviewPanel.append(reviewTitle,layoutNote,explanation,price,editCount,reviewNote,previewImage,reviewActions);
  rootEl.append(head,availabilityRow,conversation,form,statusLine,reviewPanel);

  let serverStatus=null,mode='idle',ticket=0,controller=null,disposed=false,pending=null,ready=false,projectId=null,knownRevision=null,history=[],messages=[],notice='initial';
  const lang=()=>getLanguage()||'en';const t=(en,a)=>tr(lang(),en,a);
  const isTest=()=>serverStatus?.source===SOURCE_TEST;
  const authorized=()=>configured&&authorizedDesignerStatus(serverStatus,{testOnly});
  const busy=()=>['checking','requesting','rendering','applying'].includes(mode);
  const canType=()=>authorized()&&!!revisionOf(projectOf(getProject))&&!busy()&&!pending;
  const requestable=()=>canType()&&serverStatus.remaining>0;
  const historyIntent=()=>localHistoryIntent(prompt.value);
  function updateQuota(){
    quota.textContent=authorized()?t('Remaining requests: ','الطلبات المتبقية: ')+new Intl.NumberFormat(ar(lang())?'ar-JO':'en-JO').format(serverStatus.remaining):'';
    if(authorized()&&serverStatus.resetAt!=null){const d=new Date(serverStatus.resetAt);if(!Number.isNaN(d.getTime()))quota.textContent+=t(' · resets ',' · تتجدّد الحصة ')+new Intl.DateTimeFormat(ar(lang())?'ar-JO':'en-JO',{dateStyle:'medium',timeStyle:'short'}).format(d);}
  }
  function statusText(){
    if(Object.hasOwn(errors,notice))return t(...errors[notice]);
    const map={
      initial:['',''],checking:['Checking server authorization…','يجري التحقق من صلاحية الخادم…'],
      ready:['Choose a design request. Every model proposal requires review.','اكتب طلب التصميم. يتطلب كل مقترح من النموذج مراجعة.'],
      requesting:['Waiting for the model proposal. Nothing has been changed.','بانتظار مقترح النموذج. لم يتغيّر شيء.'],
      rendering:['Preparing the validated editable preview…','يجري إعداد معاينة النموذج القابل للتعديل بعد التحقق…'],
      reviewed:['Validated proposal ready. Review the model before applying.','المقترح صالح. راجع النموذج قبل التطبيق.'],
      preview_required:['Open a successful design preview before applying.','افتح معاينة ناجحة للتصميم قبل التطبيق.'],
      preview_failed:['The model preview could not be prepared. The current design is unchanged.','تعذّرت معاينة النموذج. لم يتغيّر التصميم الحالي.'],
      preview_ready:['Preview ready. Apply only if you want these exact changes.','المعاينة جاهزة. طبّق فقط إذا أردت هذه التعديلات بالتحديد.'],
      applying:['Applying the reviewed local changes…','يجري تطبيق التعديلات المحلية التي تمت مراجعتها…'],
      applied:['The reviewed changes were applied to the editable design.','تم تطبيق التعديلات التي تمت مراجعتها على التصميم القابل للتعديل.'],
      apply_failed:['The design was not confirmed as applied. Check the current design.','لم يتأكد تطبيق التصميم. تحقق من التصميم الحالي.'],
      cancelled:['Proposal discarded. The design is unchanged.','تم تجاهل المقترح. لم يتغيّر التصميم.'],
      stopped:['Stopped waiting. A request may still count; check the server allowance before trying again.','تم إيقاف الانتظار. قد يُحتسب الطلب؛ تحقق من حصة الخادم قبل المحاولة مجدداً.'],
      no_project:['Open an editable project first.','افتح مشروعاً قابلاً للتعديل أولاً.'],
      undone:['Last design edit undone locally. No AI request used.','تم التراجع عن آخر تعديل محلياً دون استخدام طلب ذكاء اصطناعي.'],
      redone:['Last design edit redone locally. No AI request used.','تمت إعادة آخر تعديل محلياً دون استخدام طلب ذكاء اصطناعي.'],
      history_unavailable:['No matching design revision could be restored. No AI request used.','تعذّرت استعادة مراجعة التصميم المطلوبة. لم يُستخدم أي طلب ذكاء اصطناعي.'],
    };
    return t(...(map[notice]||map.initial));
  }
  const money=n=>new Intl.NumberFormat(ar(lang())?'ar-JO':'en-JO',{style:'currency',currency:'JOD',maximumFractionDigits:3}).format(n);
  function addMessage(role,text,source='local'){
    const row=el('div','designer-message designer-'+role),who=el('span','designer-message-role'),body=el('p','designer-message-text',String(text));row.append(who,body);conversation.append(row);messages.push({row,who,role,source});
    if(messages.length>12){messages.shift().row.remove();}
  }
  function clearConversation(){messages=[];conversation.replaceChildren();history=[];}
  function paint(){
    if(disposed)return;
    eyebrow.textContent=testOnly===true?t('TEST FIXTURE · NOT LIVE AI','اختبار محاكاة فقط · ليس ذكاءً اصطناعياً مباشراً'):t('AI DESIGNER · PRIVATE REVIEW','المصمّم الذكي · مراجعة خاصة');
    title.textContent=t('Design through conversation','صمّم عبر المحادثة');
    intro.textContent=t('Ask for a measured editable design proposal, review the actual model and estimate, then choose whether to apply.','اطلب مقترح تصميم قابلاً للتعديل وفق القياسات، وراجع النموذج الفعلي والتقدير، ثم اختر ما إذا كنت تريد التطبيق.');
    availability.textContent=!configured?t('Not connected in this preview. A separately authorized adult review service is required. No request is sent.','غير متصل في هذه المعاينة. يلزم خادم مراجعة منفصل ومصرّح للبالغين. لا يُرسل أي طلب.'):authorized()?isTest()?t('Test fixture only. No genuine model request.','اختبار محاكاة فقط. لا يوجد طلب لنموذج حقيقي.'):t('Authorized designer service: ','خدمة المصمّم المصرّح بها: ')+serverStatus.model:t('Server authorization and adult consent are not verified.','صلاحية الخادم وموافقة البالغ غير مثبتتين.');
    refresh.textContent=t('Check server access','تحقق من صلاحية الخادم');refresh.disabled=busy()||!!pending;
    updateQuota();conversation.setAttribute('aria-label',t('Design conversation','محادثة التصميم'));
    for(const m of messages)m.who.textContent=m.role==='user'?t('You','أنت'):m.source===SOURCE_REAL?t('Model design intent','نية التصميم من النموذج'):m.source===SOURCE_TEST?t('Test proposal — not live AI','مقترح اختبار — ليس ذكاءً اصطناعياً مباشراً'):t('ELKA status','حالة إلكا');
    label.textContent=t('Design request','طلب التصميم');prompt.placeholder=t('Describe the design or change you want','صف التصميم أو التعديل المطلوب');
    briefHint.textContent=t('Include room dimensions, measured doors and windows, proposed cooking and appliance locations, storage and layout priorities, finishes and target budget. Verify actual utility connections with the site team.','اذكر قياسات الغرفة والأبواب والنوافذ المقاسة، ومواقع الطبخ والأجهزة المقترحة، وأولويات التخزين والتوزيع، والتشطيبات والميزانية المستهدفة. تحقّق من مواقع الخدمات الفعلية مع فريق الموقع.');
    commandHint.hidden=typeof onHistory!=='function';commandHint.textContent=!authorized()?t('Undo and Redo are available directly in the editor without an AI request.','يمكن استخدام التراجع والإعادة مباشرة في المحرر دون طلب ذكاء اصطناعي.'):t('Type exactly Undo or Redo to restore a prior design revision locally; no model request is used. For a new design, write a full request.','اكتب تراجع أو إعادة آخر تعديل لاستعادة مراجعة تصميم محلياً دون إرسال طلب للنموذج. لتصميم جديد، اكتب طلباً كاملاً.');
    privacy.textContent=t('Demonstration designs only. Do not enter names, contact information, addresses or confidential customer details.','للتصاميم التجريبية فقط. لا تُدخل أسماء أو بيانات اتصال أو عناوين أو تفاصيل عملاء سرية.');
    scopeLegend.textContent=t('Proposal scope — approval is still required','نطاق المقترح — لا يزال التطبيق بحاجة إلى موافقة');
    remove.text.textContent=t('Allow proposed removals, including replacement of the existing layout','السماح باقتراح إزالة قطع، بما في ذلك استبدال التوزيع الحالي');
    const hasPieces=(projectOf(getProject)?.pieces?.length||0)>0;scopeHint.textContent=hasPieces?t('For this request, a complete new layout may replace the existing furniture only if you enable this option. Measured room openings are preserved, and every proposal requires your approval.','لهذا الطلب فقط، لا يمكن اقتراح توزيع جديد كامل يحل محل الأثاث الحالي إلا عند تفعيل هذا الخيار. تُحفظ فتحات الغرفة المقاسة، ويتطلب كل مقترح موافقتك.'):t('This empty project may receive a complete measured layout without enabling removals. Every proposal requires your approval.','يمكن اقتراح توزيع كامل وفق القياسات لهذا المشروع الفارغ دون تفعيل إزالة القطع. يتطلب كل مقترح موافقتك.');
    room.text.textContent=t('Allow proposed room dimensions','السماح باقتراح تعديل قياسات الغرفة');
    const localCommand=historyIntent();send.textContent=localCommand==='undo'?t('Undo locally','تراجع محلياً'):localCommand==='redo'?t('Redo locally','أعد التعديل محلياً'):t('Request design proposal','اطلب مقترح تصميم');cancel.textContent=t('Stop waiting','إيقاف الانتظار');
    prompt.disabled=!(canType()&&(serverStatus.remaining>0||typeof onHistory==='function'));remove.box.disabled=room.box.disabled=!requestable();send.disabled=!(requestable()||canType()&&!!localCommand);cancel.hidden=mode!=='requesting';cancel.disabled=mode!=='requesting';
    statusLine.textContent=statusText();
    reviewPanel.hidden=!pending;
    if(pending){
      reviewTitle.textContent=t('Validated proposal — not applied','مقترح صالح — لم يُطبّق');
      layoutNote.hidden=!pending.envelope.layout;
      if(pending.envelope.layout)layoutNote.textContent=pending.source===SOURCE_TEST?t('Test-selected measured layout — not live AI. The room planner constructed the exact editable furniture model.','توزيع مقاس اختاره الاختبار — ليس ذكاءً اصطناعياً مباشراً. أنشأ مخطط الغرفة نموذج الأثاث الفعلي القابل للتعديل.'):t('Model-selected measured layout. The room planner constructed the exact editable furniture model; review all proposed replacements.','توزيع مقاس اختاره النموذج. أنشأ مخطط الغرفة نموذج الأثاث الفعلي القابل للتعديل؛ راجع جميع الاستبدالات المقترحة.');
      explanation.textContent=pending.review.explanation;
      price.textContent=t('Illustrative estimate calculated from proposed editable model: ','تقدير إرشادي محسوب من النموذج المقترح القابل للتعديل: ')+money(pending.review.estimate.total);
      editCount.textContent=t('Validated operations: ','عدد العمليات التي تم التحقق منها: ')+new Intl.NumberFormat(ar(lang())?'ar-JO':'en-JO').format(pending.review.editCount);
      const excluded=pending.review.estimate.excludedItems?.length||0;
      reviewNote.textContent=t('Not a final quotation or factory approval. Nothing changes until you apply.','ليس عرض سعر نهائياً أو اعتماداً مصنعياً. لن يتغيّر شيء حتى التطبيق.')+(excluded?t(' Unpriced/excluded items: ',' عناصر غير مسعّرة أو مستثناة: ')+excluded+'.':'');
      previewImage.alt=t('Actual proposed editable 3D model preview, not a photograph','معاينة ثلاثية الأبعاد للنموذج المقترح القابل للتعديل، وليست صورة حقيقية');
      preview.textContent=t('Preview proposed design','عاين التصميم المقترح');preview.hidden=typeof onPreview!=='function';preview.disabled=busy();
      apply.textContent=t('Apply reviewed changes','طبّق التعديلات بعد المراجعة');apply.disabled=busy()||!ready||typeof onApply!=='function'||revisionOf(projectOf(getProject))!==pending.review.baseRevision;
      discard.textContent=t('Discard proposal','تجاهل المقترح');discard.disabled=mode==='applying';
    }
  }
  function invalidate(){ticket++;controller?.abort();controller=null;}
  function clearProposal(){pending=null;ready=false;previewImage.hidden=true;previewImage.removeAttribute('src');}
  function syncProject(){
    const p=projectOf(getProject),rev=revisionOf(p),wasRequesting=mode==='requesting';
    if(p?.id!==projectId){const first=projectId===null;projectId=p?.id||null;clearConversation();prompt.value='';remove.box.checked=false;room.box.checked=false;if(!first&&mode!=='applying'){invalidate();clearProposal();mode='idle';notice=wasRequesting?'stale_revision':'initial';if(wasRequesting)serverStatus=null;}}
    if(knownRevision!==null&&rev!==knownRevision&&mode!=='applying'){
      history=[];
      const activeRequest=mode==='requesting';
      if(activeRequest||pending||mode==='rendering'){invalidate();clearProposal();mode='idle';notice='stale_revision';if(activeRequest)serverStatus=null;}
    }
    knownRevision=rev;paint();
  }
  async function refreshStatus(){
    if(!configured||disposed||busy()||pending)return false;
    const n=++ticket;controller=new AbortController();mode='checking';notice='checking';serverStatus=null;paint();
    try{
      const result=await service.status({signal:controller.signal});if(disposed||n!==ticket)return false;
      if(!authorizedDesignerStatus(result,{testOnly})){notice=result?.adultAuthenticated===true&&!result?.consented?'consent_required':result?.adultAuthenticated===true&&result?.enabled!==true?'not_configured':'auth_required';mode='idle';paint();return false;}
      serverStatus={...result};mode='idle';notice=serverStatus.remaining>0?'ready':'quota';paint();return true;
    }catch(error){if(disposed||n!==ticket)return false;mode='idle';notice=errorCode(error);paint();return false;}
    finally{if(n===ticket)controller=null;}
  }
  async function prepareImage(n){
    if(typeof renderPreview!=='function'){notice='preview_required';mode='idle';paint();return true;}
    mode='rendering';notice='rendering';paint();
    try{
      const result=await renderPreview(copy(pending.review.project),{width:720,height:480,view:'room',perspective:true});
      if(disposed||n!==ticket||!pending)return false;
      const data=typeof result==='string'?result:result?.dataURL;if(!safeImage(data))throw Error('invalid local preview');
      previewImage.src=data;if(typeof previewImage.decode==='function')await previewImage.decode();
      if(disposed||n!==ticket||!pending)return false;
      previewImage.hidden=false;ready=true;mode='idle';notice='preview_ready';paint();return true;
    }catch{if(disposed||n!==ticket||!pending)return false;previewImage.hidden=true;previewImage.removeAttribute('src');mode='idle';notice='preview_failed';paint();return false;}
  }
  async function submit(event){
    event?.preventDefault?.();syncProject();
    const command=historyIntent();
    if(command&&canType()){
      const beforeProject=projectOf(getProject),prior=revisionOf(beforeProject);let changed=false;
      try{changed=onHistory?.(command)===true&&projectOf(getProject)?.id===beforeProject?.id&&revisionOf(projectOf(getProject))!==prior;}catch{}
      prompt.value='';remove.box.checked=false;room.box.checked=false;
      if(changed)history=[];notice=changed?(command==='undo'?'undone':'redone'):'history_unavailable';knownRevision=revisionOf(projectOf(getProject));paint();return changed;
    }
    if(!requestable())return false;
    const text=String(prompt.value||'').trim();if(!text||text.length>800){notice='invalid_request';paint();return false;}
    const p=projectOf(getProject),rev=revisionOf(p);if(!rev){notice='no_project';paint();return false;}
    const expectedSource=serverStatus.source,n=++ticket,scopeRequest={allowRoomChange:room.box.checked===true,allowRemove:remove.box.checked===true};let quotaKnown=false;remove.box.checked=false;room.box.checked=false;controller=new AbortController();mode='requesting';notice='requesting';addMessage('user',text);prompt.value='';paint();
    try{
      const result=await service.proposal({project:copy(p),baseRevision:rev,prompt:text,priorRequests:history.slice(-4),scope:scopeRequest,demoOnly:true},{signal:controller.signal});
      if(disposed||n!==ticket)return false;
      if(!result||result.source!==expectedSource||result.model!==serverStatus.model||!validQuota(result.remaining)||result.remaining>serverStatus.remaining){serverStatus=null;throw Object.assign(Error(),{code:'invalid_response'});}
      serverStatus={...serverStatus,remaining:result.remaining,resetAt:result.resetAt??serverStatus.resetAt};quotaKnown=true;
      const current=projectOf(getProject);
      if(revisionOf(current)!==rev)throw Object.assign(Error(),{code:'stale_revision'});
      // Never trust a remote calculated review. The authoritative local model checks every edit.
      if(result.proposal?.layout&&current.pieces.length>0&&!scopeRequest.allowRemove)throw Object.assign(Error(),{code:'invalid_response'});
      if(!Array.isArray(result.proposal?.edits)||result.proposal.edits.some(edit=>edit?.op==='room'&&!scopeRequest.allowRoomChange||edit?.op==='remove'&&!scopeRequest.allowRemove))throw Object.assign(Error(),{code:'invalid_response'});
      const review=validateProposal(current,result.proposal);
      if(typeof onPrepare==='function'){
        const prepared=await onPrepare(copy(result.proposal));
        if(disposed||n!==ticket)return false;
        if(!prepared||revisionOf(prepared.project)!==revisionOf(review.project)||prepared.baseRevision!==review.baseRevision)throw Object.assign(Error(),{code:'invalid_response'});
        if(revisionOf(projectOf(getProject))!==rev)throw Object.assign(Error(),{code:'stale_revision'});
      }
      if(result.review?.project&&revisionOf(result.review.project)!==revisionOf(review.project))throw Object.assign(Error(),{code:'invalid_response'});
      pending={envelope:copy(result.proposal),review,source:result.source,request:text};
      addMessage('assistant',review.explanation,result.source);mode='idle';notice='reviewed';paint();
      return await prepareImage(n);
    }catch(error){if(disposed||n!==ticket)return false;clearProposal();mode='idle';notice=error?.code?errorCode(error):'invalid_response';if(!quotaKnown||!['invalid_request','stale_revision','blocked','invalid_response'].includes(notice))serverStatus=null;paint();return false;}
    finally{if(n===ticket)controller=null;}
  }
  function stopWaiting(){if(mode!=='requesting')return false;invalidate();serverStatus=null;clearProposal();mode='idle';notice='stopped';paint();return true;}
  async function openPreview(){
    if(!pending||busy()||typeof onPreview!=='function')return false;const n=ticket,snapshot=pending;
    mode='rendering';notice='rendering';paint();
    try{const ok=await onPreview(copy(snapshot.review.project),snapshot.source===SOURCE_TEST?(snapshot.envelope.layout?t('Test-selected layout • not applied','توزيع اختباري • لم يُطبّق'):t('Test proposal • not applied','مقترح اختبار • لم يُطبّق')):(snapshot.envelope.layout?t('Model-selected measured layout • not applied','توزيع مقاس اختاره النموذج • لم يُطبّق'):t('AI proposal • not applied','مقترح ذكاء اصطناعي • لم يُطبّق')),{aiDraft:true,source:snapshot.source});if(disposed||n!==ticket||pending!==snapshot)return false;if(ok===true){ready=true;mode='idle';notice='preview_ready';paint();return true;}}catch{}
    if(!disposed&&n===ticket){mode='idle';notice='preview_failed';paint();}return false;
  }
  async function applyReview(){
    if(!pending||!ready||busy()||typeof onApply!=='function')return false;const snapshot=pending;
    let next;try{next=approveProposal(projectOf(getProject),snapshot.envelope,snapshot.review);}catch{clearProposal();notice='stale_revision';paint();return false;}
    mode='applying';notice='applying';paint();
    try{
      const outcome=await onApply(copy(snapshot.envelope),copy(snapshot.review));
      if(disposed)return false;
      const changed=outcome!==false&&revisionOf(projectOf(getProject))===revisionOf(next.project);
      mode='idle';clearProposal();knownRevision=revisionOf(projectOf(getProject));if(changed){history.push(snapshot.request);if(history.length>4)history.shift();}else history=[];notice=changed?'applied':'apply_failed';
      paint();return changed;
    }catch{if(disposed)return false;mode='idle';clearProposal();notice='apply_failed';paint();return false;}
  }
  function discardReview(){if(!pending||mode==='applying')return false;invalidate();clearProposal();mode='idle';notice='cancelled';paint();return true;}
  function cancelPendingRequest(){if(mode==='requesting')return stopWaiting();if(mode==='checking'){invalidate();serverStatus=null;mode='idle';notice='initial';paint();return true;}return false;}
  function cancelPanel(){return cancelPendingRequest()||discardReview();}
  refresh.addEventListener('click',refreshStatus);prompt.addEventListener('input',paint);form.addEventListener('submit',submit);cancel.addEventListener('click',stopWaiting);preview.addEventListener('click',openPreview);apply.addEventListener('click',applyReview);discard.addEventListener('click',discardReview);
  rootEl.refreshProject=syncProject;rootEl.refresh=syncProject;rootEl.setLanguage=paint;rootEl.refreshStatus=refreshStatus;rootEl.cancelPendingRequest=cancelPendingRequest;rootEl.cancel=cancelPanel;
  rootEl.dispose=()=>{if(disposed)return;disposed=true;invalidate();clearProposal();clearConversation();};
  syncProject();return rootEl;
}
