/**
 * One-session, fail-closed browser LOCAL dictation. Never use legacy
 * recognition fallback. No install/download, network, provider, storage,
 * automatic listening or automatic submit. W3C Web Speech API local contract.
 */
const localeFor=lang=>/^(en|en-US)$/i.test(String(lang))?'en-US':/^(ar|ar-JO)$/i.test(String(lang))?'ar-JO':null;
const MAX_DRAFT=800, MAX_READY_AGE_MS=60000, START_TIMEOUT_MS=30000, LISTEN_TIMEOUT_MS=45000;
export function createLocalDictation({onStatus=()=>{},onTranscript=()=>{},beforeStart=()=>false}={}){
 const w=globalThis.window, doc=w?.document||globalThis.document;
 const Recognition=w?.SpeechRecognition||w?.webkitSpeechRecognition;
 let disposed=false, epoch=0, recognition=null, grant=null, phase='idle',deadline=null;
 const supported=()=>w?.isSecureContext===true&&typeof Recognition==='function'&&typeof Recognition.available==='function'&&!!Recognition.prototype&&'processLocally' in Recognition.prototype;
 const status=(state,detail)=>{if(!disposed){phase=state;onStatus(state,detail);}};
 function clearDeadline(){if(deadline!==null){clearTimeout(deadline);deadline=null;}}
 // Some engines fail to emit start/end/error. Never leave a microphone
 // session running indefinitely, and never retry recognition automatically.
 function armDeadline(token,ms,reason){
  clearDeadline();
  deadline=setTimeout(()=>{
   if(disposed||epoch!==token||!recognition)return;
   abort();status('error',reason);
  },ms);
  // A Node fixture must not be kept alive solely by a production watchdog.
  deadline?.unref?.();
 }
 function abort(){
  clearDeadline();++epoch;grant=null;
  const old=recognition;recognition=null;
  if(old){
   old.onstart=old.onresult=old.onerror=old.onend=old.onnomatch=null;
   try{old.abort();}catch{}
  }
 }
 function stop(){if(disposed)return false;abort();status('idle');return true;}
 async function check(lang){
  if(disposed||doc?.hidden||recognition)return false;
  const locale=localeFor(lang);
  abort();
  if(!locale||!supported()){status('unsupported');return false;}
  const token=epoch;
  status('checking',locale);
  if(disposed||epoch!==token||doc?.hidden)return false;
  try{
   const result=await Recognition.available({langs:[locale],processLocally:true});
   if(disposed||epoch!==token||doc?.hidden)return false;
   if(result!=='available'){status('unavailable',result);return false;}
   grant={locale,at:Date.now()};status('ready',locale);
   return !disposed&&epoch===token&&!!grant;
  }catch{
   if(!disposed&&epoch===token&&!doc?.hidden)status('unavailable');
   return false;
  }
 }
 function start(lang){
  if(disposed||doc?.hidden||recognition)return false;
  const locale=localeFor(lang);
  if(!supported()||!locale){status('unsupported');return false;}
  const proof=grant;grant=null;
  if(!proof||proof.locale!==locale||Date.now()-proof.at>MAX_READY_AGE_MS){status('unavailable');return false;}
  const token=++epoch;
  try{
   if(beforeStart(locale)!==true||disposed||doc?.hidden||epoch!==token){
    if(!disposed&&epoch===token)status('idle');return false;
   }
   const r=new Recognition();
   if(!('processLocally' in r))throw Error('local flag unavailable');
   r.processLocally=true;
   if(r.processLocally!==true)throw Error('local flag not retained');
   r.lang=locale;r.continuous=false;r.interimResults=false;r.maxAlternatives=1;
   if(r.lang!==locale||r.processLocally!==true||r.continuous!==false||r.interimResults!==false)throw Error('local configuration not retained');
   recognition=r;
   const current=()=>!disposed&&!doc?.hidden&&epoch===token&&recognition===r;
   r.onstart=()=>{if(current()){armDeadline(token,LISTEN_TIMEOUT_MS,'speech-timeout');status('listening',locale);}};
   r.onresult=event=>{
    if(!current())return;
    const text=Array.from(event?.results||[]).filter(result=>result?.isFinal)
      .map(result=>typeof result[0]?.transcript==='string'?result[0].transcript.trim():'').filter(Boolean).join(' ');
    if(!text)return;
    abort();const ended=epoch;
    if(text.length>MAX_DRAFT){status('error','too-long');return;}
    status('transcript',locale);
    if(!disposed&&!doc?.hidden&&epoch===ended)onTranscript(text,{lang:locale,final:true});
   };
   r.onerror=()=>{if(current()){abort();status('error');}};
   r.onnomatch=()=>{if(current()){abort();status('error','no-speech');}};
   r.onend=()=>{if(current()){abort();status('error','no-speech');}};
   status('starting',locale);
   if(!current())return false;
   if(r.processLocally!==true){abort();status('error');return false;}
   armDeadline(token,START_TIMEOUT_MS,'start-timeout');r.start();return true;
  }catch{
   if(!disposed&&epoch===token){abort();status('error');}
   return false;
  }
 }
 const hide=()=>{if(doc?.hidden)stop();};
 const leave=()=>stop();
 doc?.addEventListener?.('visibilitychange',hide);
 w?.addEventListener?.('pagehide',leave);
 return {check,start,stop,state:()=>phase,dispose(){if(disposed)return;abort();disposed=true;doc?.removeEventListener?.('visibilitychange',hide);w?.removeEventListener?.('pagehide',leave);}};
}
