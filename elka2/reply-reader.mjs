// Explicit local-only model reply reader. No recognition, requests, storage,
// auto-read, auto-resume or provider calls. Source remains in visible transcript.
import {createVoice} from './voice.mjs';
const ar=lang=>/^ar(?:[-_]|$)/i.test(String(lang));
const replyLocale=(text,fallback)=>{const arabic=(text.match(/\p{Script=Arabic}/gu)||[]).length,latin=(text.match(/\p{Script=Latin}/gu)||[]).length;return arabic>latin?'ar-JO':latin>arabic?'en-US':ar(fallback)?'ar-JO':'en-US';};
export function createReplyReader({root=globalThis.document,getLanguage=()=> 'en',isAuthorized=()=>false,isVisible=()=>false,beforeRead=()=>false,testOnly=false}={}){
 const el=(tag,cls)=>{const node=root.createElement(tag);node.className=cls;return node;};
 const records=new Set();let disposed=false,active=null,muted=false,phase='idle',lastLanguage=getLanguage(),context=null;
 const sourceAllowed=source=>source===(testOnly?'fixture':'workers-ai');
 const enabled=()=>!disposed&&isAuthorized()===true&&isVisible()===true&&!globalThis.document?.hidden;
 const t=(en,a)=>ar(getLanguage())?a:en;
 const synthesis=globalThis.window?.speechSynthesis;
 const voice=createVoice({requestConsent:()=>false,onStatus:state=>{phase=state;if(state!=='speaking')active=null;paint();}});
 const mute=el('button','outline reply-mute');mute.type='button';
 const notice=el('p','reply-reader-status');notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');
 const bar=el('div','reply-reader-bar');bar.append(mute,notice);
 function halt(){active=null;voice.stop();phase='idle';paint();}
 function paint(){
  if(disposed)return;
  bar.hidden=!records.size;
  mute.textContent=muted?t('Unmute reply audio','إلغاء كتم صوت الردود'):t('Mute reply audio','كتم صوت الردود');
  mute.setAttribute('aria-pressed',String(muted));mute.disabled=!enabled();
  notice.textContent=muted?t('Reply audio muted. Unmuting does not start playback.','صوت الردود مكتوم. إلغاء الكتم لا يبدأ القراءة.'):phase==='speaking'?t('Reading reply on this device.','تجري قراءة الرد على هذا الجهاز.'):phase==='error'||phase==='speech-unavailable'?t('Local playback unavailable. Read the transcript.','القراءة المحلية غير متاحة. اقرأ النص.'):t('Read a reply only when you choose. Uses local device voices only.','اقرأ الرد عند اختيارك فقط. يستخدم أصوات الجهاز المحلية فقط.');
  for(const item of records){
   item.read.textContent=item.source==='fixture'?t('Read test reply','اقرأ رد الاختبار'):t('Read model reply','اقرأ رد النموذج');
   item.stop.textContent=t('Stop reply','أوقف قراءة الرد');
   item.read.disabled=muted||!enabled()||!voice.supportsLocalSpeech(item.locale)||active===item;
   item.stop.disabled=active!==item;
   item.status.textContent=!voice.supportsLocalSpeech(item.locale)?t('No verified local voice for this reply language.','لا يتوفر صوت محلي متحقق للغة هذا الرد.'):item.source==='fixture'?t('Test fixture · not live AI.','محاكاة اختبار · ليس ذكاءً اصطناعياً مباشراً.'):t('Model reply transcript remains visible.','يبقى نص رد النموذج ظاهراً.');
  }
 }
 function add({text,source,role}={}){
  if(disposed||!sourceAllowed(source)||!['assistant','question','advisory','critique'].includes(role)||typeof text!=='string'||!text.trim()||text.length>5000)return null;
  const item={text,source,locale:replyLocale(text,getLanguage()),read:el('button','outline reply-read'),stop:el('button','outline reply-stop'),status:el('p','reply-message-status')};
  item.read.type=item.stop.type='button';
  const element=el('div','reply-reader-actions');element.append(item.read,item.stop,item.status);records.add(item);
  item.read.addEventListener('click',()=>{
   if(disposed||!records.has(item)||muted||!enabled()||!voice.supportsLocalSpeech(item.locale))return;
   if(beforeRead()!==true||disposed||!records.has(item)||muted||!enabled())return;
   halt();active=item;phase='speaking';
   if(!voice.speak(item.text,item.locale)){active=null;phase='speech-unavailable';paint();}
  });
  item.stop.addEventListener('click',()=>{if(active===item)halt();});
  paint();
  return {element,remove(){if(active===item)halt();records.delete(item);paint();}};
 }
 mute.addEventListener('click',()=>{if(!enabled())return;muted=!muted;if(muted)halt();paint();});
 const changed=()=>{if(active&&!voice.supportsLocalSpeech(active.locale))halt();paint();};
 synthesis?.addEventListener?.('voiceschanged',changed);
 const observer=typeof globalThis.MutationObserver==='function'&&globalThis.document?.body?new MutationObserver(()=>{if(active&&!enabled())halt();}):null;
 observer?.observe(document.body,{subtree:true,attributes:true,attributeFilter:['hidden','open']});
 return {element:bar,add,stop:halt,update(key){const lang=getLanguage();if(active&&(!enabled()||context!==null&&context!==key||lang!==lastLanguage))halt();context=key;lastLanguage=lang;paint();},clear(){halt();records.clear();paint();},dispose(){if(disposed)return;halt();disposed=true;voice.dispose();observer?.disconnect();records.clear();synthesis?.removeEventListener?.('voiceschanged',changed);}};
}
