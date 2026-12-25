/**
 * ELKA 2.0 browser voice input. Browser speech recognition may be remote;
 * this module never sends audio, transcripts or requests to any AI provider.
 * Every mic start requires an explicit adult, browser-processing opt-in.
 */
const localeFor = lang => /^ar(?:[-_]|$)/i.test(String(lang || '')) ? 'ar-JO' : 'en-US';

// Device-local playback only. No synthesis request is sent by this module.
function localVoiceFor(synthesis, lang) {
  const locale = localeFor(lang), prefix = locale.split('-')[0].toLowerCase();
  try {
    const voices = (synthesis?.getVoices?.() || []).filter(v => v.localService === true && String(v.lang).toLowerCase().split(/[-_]/)[0] === prefix);
    return voices.find(v => String(v.lang).toLowerCase().replace('_', '-') === locale.toLowerCase()) || voices[0] || null;
  } catch { return null; }
}
export function localSpeechAvailable(lang = 'en') {
  const w = globalThis.window;
  return typeof w?.SpeechSynthesisUtterance === 'function' && !!localVoiceFor(w.speechSynthesis, lang);
}

// A compact accessible description of the current authoritative model.
// Exclude project names, IDs, notes, user input and other potential personal data.
export function designSpeechSummary(project, { lang = 'en', estimate } = {}) {
  const ar = localeFor(lang) === 'ar-JO', room = project?.room, pieces = project?.pieces;
  if (!room || !Array.isArray(pieces) || ![room.w, room.d, room.h].every(n => Number.isSafeInteger(n) && n > 0)) return '';
  const kinds = { kitchen:['Kitchen','مطبخ'], full:['Kitchen and furniture','مطبخ وأثاث'], wardrobe:['Wardrobe','خزانة ملابس'], dressing:['Dressing room','غرفة ملابس'], bedroom:['Bedroom','غرفة نوم'], living:['Living room','غرفة معيشة'], dining:['Dining room','غرفة طعام'], office:['Home office','مكتب منزلي'] };
  const kind = kinds[project.kind]?.[ar ? 1 : 0] || (ar ? 'تصميم' : 'Design');
  const n = new Intl.NumberFormat(ar ? 'ar-JO' : 'en-JO', { maximumFractionDigits: 0, useGrouping: false });
  const count = n.format(pieces.length), [w,d,h] = [room.w,room.d,room.h].map(value=>n.format(value));
  let text = ar ? `${kind}. العرض ${w} مليمتر، العمق ${d} مليمتر، الارتفاع ${h} مليمتر. عدد القطع القابلة للتعديل: ${count}.` : `${kind}. Width ${w} millimetres, depth ${d} millimetres, height ${h} millimetres. Editable pieces: ${count}.`;
  const total = typeof estimate === 'number' ? estimate : estimate?.total;
  const milli = Math.round(total * 1000);
  if (Number.isFinite(total) && total >= 0 && Number.isSafeInteger(milli) && Math.abs(total-milli/1000)<1e-8) {
    const dinar = Math.floor(milli / 1000), fils = milli % 1000;
    if (ar) text += ` التقدير الإرشادي: ${n.format(dinar)} دينار أردني${fils ? ' و' + n.format(fils) + ' فلس' : ''}. ليس عرض سعر نهائياً.`;
    else text += ` Illustrative estimate: ${n.format(dinar)} Jordanian dinars${fils ? ' and ' + n.format(fils) + ' fils' : ''}. Not a final quotation.`;
  } else text += ar ? ' لا يوجد تقدير إرشادي متاح.' : ' No illustrative estimate is available.';
  return text;
}


export function createVoice({ onTranscript = () => {}, onStatus = () => {}, requestConsent } = {}) {
  const w = globalThis.window;
  const doc = w?.document || globalThis.document;
  const Recognition = w?.SpeechRecognition || w?.webkitSpeechRecognition;
  const synthesis = w?.speechSynthesis;
  const Utterance = w?.SpeechSynthesisUtterance;
  const supported = typeof Recognition === 'function';
  let disposed = false, recognition = null, utterance = null;
  let recognitionEpoch = 0, speechEpoch = 0;

  const status = (state, detail) => { if (!disposed) onStatus(state, detail); };
  function cancelRecognition() {
    recognitionEpoch++;
    const old = recognition;
    recognition = null;
    if (old) {
      old.onstart = old.onresult = old.onerror = old.onend = null;
      try { old.abort(); } catch { /* Already ended. */ }
    }
  }
  function cancelSpeech() {
    speechEpoch++;
    const old = utterance;
    utterance = null;
    if (old) {
      old.onstart = old.onend = old.onerror = null;
      try { synthesis.cancel(); } catch { /* Already ended. */ }
    }
  }
  function stop() {
    if (disposed) return false;
    cancelRecognition(); cancelSpeech();
    status('idle');
    return true;
  }
  function confirmMicrophone(lang) {
    const ar = lang === 'ar-JO';
    const message = ar
      ? 'قد يرسل متصفحك تسجيل صوتك إلى خدمة التعرّف على الكلام التابعة له. لن يرسل تطبيق إلكا الصوت إلى مزوّد الذكاء الاصطناعي، ولن يرسل النص تلقائياً. هل عمرك 18 سنة أو أكثر وتوافق على استخدام الميكروفون لهذا التسجيل فقط؟ لا تُملي بيانات شخصية أو حساسة.'
      : 'Your browser may send your audio to its speech recognition service. ELKA itself does not send the audio to an AI provider or submit the transcript automatically. Are you 18 or older and do you agree to microphone use for this recording only? Do not dictate personal or sensitive information.';
    try {
      const approve = requestConsent || (typeof w?.confirm === 'function' ? w.confirm.bind(w) : null);
      return typeof approve === 'function' && approve(message, lang) === true;
    } catch { return false; }
  }
  function start(lang = 'en') {
    if (disposed) return false;
    if (!supported) { status('unsupported'); return false; }
    if (doc?.hidden) { status('idle'); return false; }
    if (recognition) return false;
    const locale = localeFor(lang);
    if (!confirmMicrophone(locale)) { status('consent-required'); return false; }
    if (disposed || doc?.hidden || recognition) return false;
    cancelSpeech();
    const epoch = ++recognitionEpoch;
    let r;
    try {
      r = new Recognition();
      recognition = r;
      r.lang = locale;
      r.continuous = false;
      r.interimResults = false;
      r.maxAlternatives = 1;
      let delivered = false;
      const current = () => !disposed && recognition === r && recognitionEpoch === epoch;
      r.onstart = () => { if (current()) status('listening', locale); };
      r.onresult = event => {
        if (!current() || delivered) return;
        const final = Array.from(event.results || [])
          .filter(result => result.isFinal)
          .map(result => String(result[0]?.transcript || '').trim())
          .filter(Boolean).join(' ');
        if (!final) return;
        delivered = true;
        // Terminate this mic session before calling user code; no auto-restart.
        cancelRecognition();
        const endedEpoch=recognitionEpoch;
        status('idle');
        if (!disposed && !doc?.hidden && recognitionEpoch===endedEpoch && !recognition) onTranscript(final, { lang: locale, final: true });
      };
      r.onerror = event => {
        if (!current()) return;
        cancelRecognition();
        status('error', event?.error || 'recognition-error');
      };
      r.onend = () => {
        if (!current()) return;
        cancelRecognition();
        status('idle');
      };
      status('starting', locale);
      if (!current()) return false;
      r.start();
      return true;
    } catch {
      cancelRecognition();
      status('error', 'recognition-start');
      return false;
    }
  }
  function speak(text, lang = 'en') {
    if (disposed || doc?.hidden) return false;
    const content = String(text || '').trim();
    if (!content) return false;
    if (!synthesis || typeof Utterance !== 'function') { status('speech-unavailable'); return false; }
    const locale = localeFor(lang), voice = localVoiceFor(synthesis, locale);
    if (!voice) { status('speech-unavailable'); return false; }
    // Half-duplex: reject all late STT events before speech begins.
    cancelRecognition(); cancelSpeech();
    const epoch = ++speechEpoch;
    try {
      const u = new Utterance(content);
      utterance = u;
      u.lang = voice.lang; u.voice = voice;
      const current = () => !disposed && utterance === u && speechEpoch === epoch;
      u.onend = () => { if (current()) { utterance = null; status('idle'); } };
      u.onerror = event => { if (current()) { utterance = null; status('error', event?.error || 'speech-error'); } };
      status('speaking', locale);
      if (!current()) return false;
      synthesis.speak(u);
      return true;
    } catch {
      cancelSpeech(); status('error', 'speech-start'); return false;
    }
  }
  const hide = () => { if (doc?.hidden) stop(); };
  const leave = () => stop();
  doc?.addEventListener?.('visibilitychange', hide);
  w?.addEventListener?.('pagehide', leave);
  function dispose() {
    if (disposed) return;
    cancelRecognition(); cancelSpeech(); disposed = true;
    doc?.removeEventListener?.('visibilitychange', hide);
    w?.removeEventListener?.('pagehide', leave);
  }
  return { supported, supportsLocalSpeech:lang=>!disposed&&typeof Utterance==='function'&&!!localVoiceFor(synthesis,lang), start, stop, speak, dispose };
}

// Public UI for accessibility: there is no microphone method in this object.
// Explicit button clicks only; do not auto-read on render or project changes.
export function createLocalReader({onStatus=()=>{},onAvailability=()=>{}}={}) {
  const speech=createVoice({onStatus,requestConsent:()=>false});
  const synthesis=globalThis.window?.speechSynthesis;
  let disposed=false;
  const available=lang=>!disposed&&speech.supportsLocalSpeech(lang);
  const changed=()=>{if(!disposed)onAvailability({en:available('en'),ar:available('ar')});};
  synthesis?.addEventListener?.('voiceschanged',changed);
  return {
    available,
    readDesign(project,options={}){
      if(disposed)return false;
      const summary=designSpeechSummary(project,options);
      if(!summary){onStatus('summary-unavailable');return false;}
      return speech.speak(summary,options.lang);
    },
    stop:()=>speech.stop(),
    dispose(){if(disposed)return;disposed=true;synthesis?.removeEventListener?.('voiceschanged',changed);speech.dispose();}
  };
}
