import {createLocalDictation} from './local-dictation.mjs';
export function mountDictation({getLanguage=()=> 'en',isAvailable=()=>false,beforeStart=()=>false,onUse=()=>false}={}){
 const el=(tag,attrs={},text='')=>{const e=document.createElement(tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,v));e.textContent=text;return e;};
 const root=el('details',{id:'local-dictation',class:'local-dictation'}),summary=el('summary'),note=el('p',{class:'dictation-privacy'}),status=el('p',{id:'dictation-status',role:'status','aria-live':'polite'}),label=el('label',{for:'dictation-transcript'}),draft=el('textarea',{id:'dictation-transcript',rows:'3',maxlength:'800',autocomplete:'off'}),actions=el('div',{class:'dictation-actions'});
 const speechLabel=el('label',{for:'dictation-language'}),speechLanguage=el('select',{id:'dictation-language'});
 const languageOptions=['auto','en','ar'].map(value=>el('option',{value}));speechLanguage.append(...languageOptions);speechLanguage.value='auto';
 const speechChoice=el('div',{class:'dictation-actions'});speechChoice.append(speechLabel,speechLanguage);
 const button=id=>el('button',{id:'dictation-'+id,type:'button',class:'outline'});
 const check=button('check'),start=button('start'),stop=button('stop'),use=button('use'),discard=button('discard');actions.append(check,start,stop);const transfer=el('div',{class:'dictation-actions'});transfer.append(use,discard);root.append(summary,note,speechChoice,actions,status,label,draft,transfer);
 let phase='idle',eventDetail='',context=null,language=getLanguage(),localNotice='',disposed=false;
 const t=(en,ar)=>getLanguage()==='ar'?ar:en,enabled=()=>!disposed&&root.open&&isAvailable()&&document.visibilityState!=='hidden'&&!document.querySelector('dialog[open]');
 // Speech locale is chosen locally, independently of the display language.
 const dictationLanguage=()=>speechLanguage.value==='ar'?'ar':speechLanguage.value==='en'?'en':getLanguage();
 const engine=createLocalDictation({beforeStart:()=>enabled()&&beforeStart()===true,onStatus:(s,d)=>{phase=s;eventDetail=d;paint()},onTranscript:text=>{
  if(!enabled()){engine.stop();return;}
  const prior=draft.value,joined=prior.trim()?prior+(/\s$/u.test(prior)?'':' ')+text:text;
  // Preserve every previous typed/spoken phrase: a new phrase is append-only
  // and is rejected atomically on overflow; the user may still edit or discard.
  if(joined.length>800)localNotice='append-too-long';else{draft.value=joined;localNotice='';}
  paint();
 }});
 function paint(){
  if(disposed)return;
  summary.textContent=t('Speak or type a local draft','تحدث أو اكتب مسودة محلية');
  note.textContent=t('Optional on-device dictation only. Check an already installed language first, then explicitly start the microphone. No language download, online speech, automatic listening or sending to AI. Choose the spoken language independently. Each new phrase joins your editable draft; check the full text before use.','إملاء اختياري على الجهاز فقط. تحقق أولاً من لغة مثبتة مسبقاً، ثم شغّل الميكروفون صراحةً. لا تنزيل للغات أو كلام عبر الإنترنت أو استماع أو إرسال تلقائي للذكاء الاصطناعي. اختر لغة الإملاء بشكل مستقل. تُضاف كل عبارة جديدة إلى المسودة القابلة للتعديل؛ راجع النص الكامل قبل الاستخدام.');
  speechLabel.textContent=t('Spoken language','لغة الإملاء');
  languageOptions[0].textContent=t('Match website language','مطابقة لغة الموقع');
  languageOptions[1].textContent=t('English – US','الإنجليزية – الولايات المتحدة');
  languageOptions[2].textContent=t('Arabic – Jordan','العربية – الأردن');
  speechLanguage.disabled=!enabled();
  label.textContent=t('Editable local transcript or draft (800 characters)','نص محلي قابل للتعديل (٨٠٠ حرف)');
  check.textContent=t('Check local speech','تحقق من الكلام المحلي');start.textContent=draft.value.trim()?t('Add spoken phrase','أضف عبارة صوتية'):t('Start dictation','ابدأ الإملاء');stop.textContent=t('Stop & discard pending audio','أوقف وتجاهل الصوت المعلّق');use.textContent=t('Use in request draft','استخدم في مسودة الطلب');discard.textContent=t('Discard transcript','تجاهل النص');
  const active=['checking','starting','listening'].includes(phase),available=enabled();
  check.disabled=!available||active;start.disabled=!available||phase!=='ready';stop.disabled=!active&&phase!=='ready';draft.disabled=!available||active;use.disabled=!available||active||!draft.value.trim();discard.disabled=!available||active||!draft.value;
  const messages={idle:['Microphone off.','الميكروفون متوقف.'],unsupported:['Local speech is unsupported here. Type your draft instead.','الكلام المحلي غير مدعوم هنا. اكتب مسودتك بدلاً من ذلك.'],checking:['Checking on-device language availability…','يجري التحقق من توفر اللغة على الجهاز…'],ready:['Local language available. Start only when ready (within 60 seconds).','اللغة المحلية متاحة. ابدأ عند الاستعداد (خلال ٦٠ ثانية).'],unavailable:['No verified installed language. No download or cloud speech attempted.','لا توجد لغة مثبتة متحققة. لم تتم محاولة تنزيل أو كلام سحابي.'],starting:['Waiting for the browser microphone permission…','بانتظار إذن الميكروفون من المتصفح…'],listening:['Listening locally for one utterance. Stop at any time.','استماع محلي لعبارة واحدة. أوقف في أي وقت.'],transcript:['Microphone off. Review and edit the transcript before use.','الميكروفون متوقف. راجع النص وعدّله قبل الاستخدام.'],error:eventDetail==='start-timeout'?['Microphone did not start in time; it is off now. Check permissions or type instead.','لم يبدأ الميكروفون في الوقت المحدد؛ وهو متوقف الآن. تحقق من الأذونات أو اكتب بدلاً من ذلك.']:eventDetail==='speech-timeout'?['Listening timed out; the microphone is off and your draft is unchanged.','انتهت مهلة الاستماع؛ الميكروفون متوقف والمسودة لم تتغير.']:eventDetail==='no-speech'?['No speech was captured. Your previous draft is unchanged. Try a clear short phrase.','لم يتم التقاط كلام. لم تتغير المسودة السابقة. جرّب عبارة قصيرة واضحة.']:eventDetail==='too-long'?['Transcript exceeded 800 characters and was discarded. Try a shorter phrase.','تجاوز النص ٨٠٠ حرف وتم تجاهله. جرّب عبارة أقصر.']:['Dictation unavailable or interrupted. No cloud fallback. Type instead.','الإملاء غير متاح أو انقطع. لا بديل سحابياً. اكتب بدلاً منه.']};
  status.textContent=localNotice==='append-too-long'?t('Spoken phrase would exceed 800 characters. Your previous draft was preserved; shorten it before recording again.','ستتجاوز العبارة الصوتية ٨٠٠ حرف. تم حفظ مسودتك السابقة؛ اختصرها قبل التسجيل مجدداً.'):localNotice==='used'?t('Copied into the local request draft. Nothing sent.','نُسخ إلى مسودة الطلب المحلي. لم يُرسل شيء.'):localNotice==='too-long'?t('Draft would exceed 800 characters. Shorten the text; nothing was changed.','ستتجاوز المسودة ٨٠٠ حرف. اختصر النص؛ لم يتغيّر شيء.'):localNotice==='stale'?t('The current request or access changed. Review the current context; nothing was transferred.','تغيّر الطلب الحالي أو الصلاحية. راجع السياق الحالي؛ لم يُنقل شيء.'):t(...(messages[phase]??messages.idle));root.dataset.dictationState=phase;
 }
 const halt=({clear=false}={})=>{if(clear){draft.value='';localNotice='';}if(phase!=='idle')engine.stop();else paint()};
 check.onclick=()=>{if(enabled()){localNotice='';engine.check(dictationLanguage());}};start.onclick=()=>{if(enabled()&&phase==='ready'){localNotice='';engine.start(dictationLanguage());}};stop.onclick=()=>halt();discard.onclick=()=>{halt({clear:true});};draft.addEventListener('input',()=>{localNotice='';paint()});
 speechLanguage.addEventListener('change',()=>{if(enabled()){localNotice='';halt();}});
 use.onclick=()=>{if(enabled()&&!use.disabled){const text=draft.value.trim();const outcome=onUse(text);if(outcome===true){draft.value='';localNotice='used';}else localNotice=outcome==='too-long'?'too-long':'stale';paint();}};
 root.addEventListener('toggle',()=>{if(!root.open)halt();paint()});
 const hidden=()=>{if(!enabled())halt()};const observer=new MutationObserver(()=>{if(phase!=='idle'&&!enabled())halt()});observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:['hidden','open']});document.addEventListener('visibilitychange',hidden);window.addEventListener('pagehide',hidden);
 return {element:root,update(key){const next=getLanguage();if(context!==null&&(context!==key||next!==language))halt({clear:true});context=key;language=next;if(!enabled()&&phase!=='idle')halt();paint();},stop:halt,dispose(){disposed=true;observer.disconnect();engine.dispose();document.removeEventListener('visibilitychange',hidden);window.removeEventListener('pagehide',hidden);}};
}
