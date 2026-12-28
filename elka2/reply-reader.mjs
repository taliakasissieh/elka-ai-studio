// Explicit local-only model reply reader. No recognition, requests, storage,
// auto-resume or provider calls. Optional session-only new-reply reading.
import {createVoice} from './voice.mjs';
const ar=lang=>/^ar(?:[-_]|$)/i.test(String(lang));
const replyLocale=(text,fallback)=>{const arabic=(text.match(/\p{Script=Arabic}/gu)||[]).length,latin=(text.match(/\p{Script=Latin}/gu)||[]).length;return arabic>latin?'ar-JO':latin>arabic?'en-US':ar(fallback)?'ar-JO':'en-US';};
export function createReplyReader({root=globalThis.document,getLanguage=()=> 'en',isAuthorized=()=>false,isVisible=()=>false,beforeRead=()=>false,testOnly=false}={}){
 const el=(tag,cls)=>{const node=root.createElement(tag);node.className=cls;return node;};
 const records=new Set();let disposed=false,active=null,muted=false,autoRead=false,phase='idle',lastLanguage=getLanguage(),context=null;
 const sourceAllowed=source=>source===(testOnly?'fixture':'workers-ai');
 const enabled=()=>!disposed&&isAuthorized()===true&&isVisible()===true&&!(globalThis.window?.document||globalThis.document)?.hidden;
 const t=(en,a)=>ar(getLanguage())?a:en;
 const synthesis=globalThis.window?.speechSynthesis,doc=globalThis.window?.document||globalThis.document;
 const voice=createVoice({requestConsent:()=>false,onStatus:state=>{phase=state;if(state==='error'||state==='speech-unavailable')autoRead=false;if(state!=='speaking'&&state!=='paused')active=null;paint();}});
 const mute=el('button','outline reply-mute'),auto=el('button','outline reply-auto');mute.type=auto.type='button';
 const notice=el('p','reply-reader-status');notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');
 const bar=el('div','reply-reader-bar');bar.append(mute,auto,notice);
 function halt(reset=true){if(reset)autoRead=false;active=null;voice.stop();phase='idle';paint();}
 const supportsCurrent=()=>voice.supportsLocalSpeech(getLanguage());
 function paint(){
  if(disposed)return;
  bar.hidden=!records.size&&!enabled();
  auto.textContent=testOnly?t('Read new test replies automatically','قراءة ردود الاختبار الجديدة تلقائياً'):t('Read new model replies automatically','قراءة ردود النموذج الجديدة تلقائياً');
  auto.setAttribute('aria-pressed',String(autoRead));auto.disabled=!enabled()||muted||!supportsCurrent();
  mute.textContent=muted?t('Unmute reply audio','إلغاء كتم صوت الردود'):t('Mute reply audio','كتم صوت الردود');
  mute.setAttribute('aria-pressed',String(muted));mute.disabled=!enabled();
  notice.textContent=muted?t('Reply audio muted. Unmuting does not start playback.','صوت الردود مكتوم. إلغاء الكتم لا يبدأ القراءة.'):phase==='speaking'?t('Reading reply on this device.','تجري قراءة الرد على هذا الجهاز.'):phase==='paused'?t('Reply paused. Resume or stop when ready.','قراءة الرد متوقفة مؤقتاً. تابع أو أوقف عند الاستعداد.'):phase==='error'||phase==='speech-unavailable'?t('Local playback unavailable. Read the transcript.','القراءة المحلية غير متاحة. اقرأ النص.'):autoRead?t('New replies will be read on this device until stopped. No automatic listening.','ستُقرأ الردود الجديدة على هذا الجهاز حتى الإيقاف. لا استماع تلقائي.'):t('Read a reply only when you choose. Uses local device voices only.','اقرأ الرد عند اختيارك فقط. يستخدم أصوات الجهاز المحلية فقط.');
  for(const item of records){
   item.read.textContent=item.source==='fixture'?t('Read test reply','اقرأ رد الاختبار'):t('Read model reply','اقرأ رد النموذج');
   item.stop.textContent=t('Stop reply','أوقف قراءة الرد');
   item.read.disabled=muted||!enabled()||!voice.supportsLocalSpeech(item.locale)||active===item;
   item.stop.disabled=active!==item;
   item.pause.hidden=!voice.supportsPause();
   item.pause.disabled=active!==item||muted||!enabled()||!voice.supportsPause();
   item.pause.textContent=active===item&&phase==='paused'?t('Resume reply','تابع قراءة الرد'):t('Pause reply','أوقف القراءة مؤقتاً');
   item.pause.setAttribute('aria-pressed',String(active===item&&phase==='paused'));
   item.status.textContent=!voice.supportsLocalSpeech(item.locale)?t('No verified local voice for this reply language.','لا يتوفر صوت محلي متحقق للغة هذا الرد.'):item.source==='fixture'?t('Test fixture · not live AI.','محاكاة اختبار · ليس ذكاءً اصطناعياً مباشراً.'):t('Model reply transcript remains visible.','يبقى نص رد النموذج ظاهراً.');
  }
 }
 function add({text,source,role}={}){
  if(disposed||!sourceAllowed(source)||!['assistant','question','advisory','critique'].includes(role)||typeof text!=='string'||!text.trim()||text.length>5000)return null;
  const item={text,source,locale:replyLocale(text,getLanguage()),read:el('button','outline reply-read'),stop:el('button','outline reply-stop'),pause:el('button','outline reply-pause'),status:el('p','reply-message-status')};
  item.read.type=item.stop.type=item.pause.type='button';
  const element=el('div','reply-reader-actions');element.append(item.read,item.stop,item.pause,item.status);records.add(item);
  const play=()=>{
   if(disposed||!records.has(item)||muted||!enabled()||!voice.supportsLocalSpeech(item.locale))return;
   if(beforeRead()!==true||disposed||!records.has(item)||muted||!enabled()){if(autoRead)halt();return;}
   halt(false);active=item;phase='speaking';
   if(!voice.speak(item.text,item.locale)){active=null;autoRead=false;phase='speech-unavailable';paint();}
  };
  item.read.addEventListener('click',play);
  item.stop.addEventListener('click',()=>{if(active===item)halt();});
  // Native pause reuses exactly the active utterance; no second speak call.
  item.pause.addEventListener('click',()=>{if(active===item&&enabled()&&!muted&&voice.supportsPause()){
   if(phase==='paused')voice.resume();else if(phase==='speaking')voice.pause();
  }});
  paint();
  const eligibleAtArrival=autoRead;let announced=false;
  return {element,announceNew(){if(announced)return;announced=true;if(eligibleAtArrival&&autoRead&&(!enabled()||muted)){halt();return;}if(eligibleAtArrival&&autoRead&&enabled()&&!muted){if(!voice.supportsLocalSpeech(item.locale))halt();else play();}},remove(){if(active===item)halt();records.delete(item);paint();}};
 }
 mute.addEventListener('click',()=>{if(!enabled())return;muted=!muted;if(muted)halt();paint();});
 auto.addEventListener('click',()=>{if(!enabled()||muted||!supportsCurrent())return;if(autoRead)halt();else{autoRead=true;paint();}});
 const changed=()=>{if(autoRead&&!supportsCurrent()||active&&!voice.supportsLocalSpeech(active.locale))halt();paint();};
 const hide=()=>{if(doc?.hidden)halt();};const leave=()=>halt();
 doc?.addEventListener?.('visibilitychange',hide);globalThis.window?.addEventListener?.('pagehide',leave);
 synthesis?.addEventListener?.('voiceschanged',changed);
 const observer=typeof globalThis.MutationObserver==='function'&&globalThis.document?.body?new MutationObserver(()=>{if((active||autoRead)&&!enabled())halt();}):null;
 observer?.observe(document.body,{subtree:true,attributes:true,attributeFilter:['hidden','open']});
 return {element:bar,add,stop:()=>halt(),interrupt:()=>halt(false),update(key){const lang=getLanguage();if((active||autoRead)&&(!enabled()||context!==null&&context!==key||lang!==lastLanguage||autoRead&&!supportsCurrent()))halt();context=key;lastLanguage=lang;paint();},clear(){halt();records.clear();paint();},dispose(){if(disposed)return;halt();disposed=true;voice.dispose();observer?.disconnect();doc?.removeEventListener?.('visibilitychange',hide);globalThis.window?.removeEventListener?.('pagehide',leave);records.clear();synthesis?.removeEventListener?.('voiceschanged',changed);}};
}
