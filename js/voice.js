/* ELKA AI — voice consultant.
   Speaking: the device's own voices (Web Speech API), Claude's voice when the page runs inside Claude,
   or the showroom computer's local voice service. Listening: Claude dictation, the browser's recogniser
   (only after the visitor agrees, because Apple or Google process that audio), the showroom computer's
   local recogniser, or the iPad keyboard's own dictation as the fallback.
   Hands-free is opt-in. Public transcription uses Whisper only with separate consent.
   Every animation follows a real state or a real audio signal. */
(function (E) {
  'use strict';
  const S = E.S, t = (k, v) => E.t(k, v), esc = E.esc, ic = (k, c) => E.ic(k, c), ACT = E.ACT, money = n => E.m(n);
  Object.assign(E.IC, { keyboard: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01M11 10h.01M15 10h.01M7 14h10"/>', replay: '<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v5h5"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>' });
  const $ = s => document.querySelector(s), local = () => E.ENV && E.ENV.mode === 'local', api = () => (E.ENV && E.ENV.api) || '/api';

  /* ---------- settings (management) and per-visitor preferences (reset with the kiosk session) ---------- */
  const VD = { engine: 'auto', voiceEn: '', voiceAr: '', claudeVoice: '', rate: 1, pitch: 1, volume: 1, autoSpeak: true, maxChars: 260, stt: 'auto', browserSTT: 'ask', silenceMs: 1500, maxListenS: 30, autoLang: true, online: false, stream: true, retain: 'none', recLangAr: 'ar-JO', recLangEn: 'en-GB' };
  const VS = () => Object.assign({}, VD, (S.settings && S.settings.voice) || {});
  const freshVisitor = () => ({ muted: false, auto: null, rate: null, vol: null, consent: false, activated: false, voiceEn: '', voiceAr: '' });
  S.vx = S.vx || freshVisitor();
  const V = E.Voice = { state: 'ready', mode: 'text', level: 0, token: 0, speakingId: null, paused: false, lastSpoken: null, srv: null };

  // Consent and hands-free playback belong to the current visitor only.
  E.cloudConsent = () => {
    if (!S.vx.cloud) S.vx.cloud=confirm(S.lang==='ar'
      ? 'هل تسمح بإرسال المحادثة والتصميم إلى كلاودفلير خلال هذه الجلسة؟ لا تُدخل معلومات شخصية.'
      : 'Share this conversation and design with Cloudflare for this session? Please leave out personal information.');
    return S.vx.cloud;
  };
  const cloudMic=()=>E.ENV.conversation && E.CAP.local?.legacy && E.AI9.pick()==='local' && navigator.mediaDevices?.getUserMedia && (window.AudioContext||window.webkitAudioContext);
  const ua = navigator.userAgent;
  V.device = () => /iPad|Macintosh/.test(ua) && navigator.maxTouchPoints > 1 ? 'iPad' : /iPhone/.test(ua) ? 'iPhone' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : /Android/.test(ua) ? 'Android' : 'Other';
  V.browser = () => /Edg\//.test(ua) ? 'Edge' : /CriOS|Chrome/.test(ua) ? 'Chrome' : /FxiOS|Firefox/.test(ua) ? 'Firefox' : /Safari/.test(ua) ? 'Safari' : 'Browser';

  /* ================= pronunciation ================= */
  const dinarAr = n => { const r = n % 100; return n === 1 ? 'دينار واحد' : n === 2 ? 'ديناران' : (r >= 3 && r <= 10) ? n + ' دنانير' : (r >= 11 && r <= 99) ? n + ' ديناراً أردنياً' : n + ' دينار أردني'; };
  // Match explicit JOD currency labels only; keep ordinary measurements and numbers untouched.
  const jodAmount = /(^|[^\w\d,.+−-])(?:([+−-])\s*)?(?:JOD\s*([\d]+(?:,\d{3})*(?:\.\d+)?)|([\d]+(?:,\d{3})*(?:\.\d+)?)\s*(?:JOD|د\.أ)|د\.أ\s*([\d]+(?:,\d{3})*(?:\.\d+)?))(?![\w\d])/gi;
  const arabicDinarAmount = raw => {
    const [whole, decimal = ''] = raw.replace(/,/g, '').split('.');
    const fraction = decimal.replace(/0+$/, '');
    const dinars = Number(whole);
    if (!fraction) return dinarAr(dinars);
    if (fraction.length > 3) return whole + ' فاصلة ' + decimal.split('').join(' ') + ' دينار أردني';
    const fils = Number(fraction.padEnd(3, '0'));
    return (dinars ? dinarAr(dinars) + ' و' : '') + fils + ' فلس';
  };
  V.prep = (text, lang) => {
    let s = String(text || '').replace(/\s*\n+\s*/g, ' . ').replace(/[•▪◦●]/g, ', ').replace(/\s*·\s*/g, ', ').replace(/ ?— ?/g, ', ').replace(/±/g, '');
    if (lang === 'ar') {
      s = s.replace(jodAmount, (m, boundary, sign, prefix, suffix, arabicPrefix) => boundary + (sign === '-' || sign === '−' ? 'ناقص ' : sign === '+' ? 'زائد ' : '') + arabicDinarAmount(prefix || suffix || arabicPrefix))
        .replace(/(\d+(?:\.\d+)?)\s?سم/g, '$1 سنتيمتر').replace(/(\d+(?:\.\d+)?)\s?مم/g, '$1 مليمتر').replace(/(\d+(?:\.\d+)?)\s?م(?=[\s،.؟!)]|$)/g, '$1 متر')
        .replace(/(\d)\s?[×x]\s?(\d)/g, '$1 في $2').replace(/ELKA/g, 'إلكا').replace(/(\d),(?=\d{3})/g, '$1').replace(/−/g, 'ناقص ');
    } else {
      s = s.replace(jodAmount, (m, boundary, sign, prefix, suffix, arabicPrefix) => { const n = prefix || suffix || arabicPrefix; return boundary + (sign === '-' || sign === '−' ? 'minus ' : sign === '+' ? 'plus ' : '') + n + (Number(n.replace(/,/g, '')) === 1 ? ' Jordanian dinar' : ' Jordanian dinars'); })
        .replace(/(\d+(?:\.\d+)?)\s?cm\b/g, (m, n) => n + (n === '1' ? ' centimetre' : ' centimetres')).replace(/(\d+(?:\.\d+)?)\s?mm\b/g, '$1 millimetres')
        .replace(/(\d+(?:\.\d+)?)\s?m²/g, '$1 square metres').replace(/(\d+(?:\.\d+)?)\s?m\b/g, (m, n) => n + (n === '1' ? ' metre' : ' metres'))
        .replace(/(\d)\s?[×x]\s?(\d)/g, '$1 by $2').replace(/\bELKA\b/g, 'Elka').replace(/\b2020 Design\b/g, 'twenty twenty Design').replace(/\be\.g\./g, 'for example').replace(/&/g, ' and ').replace(/−/g, 'minus ');
    }
    return s.replace(/\s*\.\s*\.\s*/g, '. ').replace(/\s{2,}/g, ' ').trim();
  };
  /* a short spoken version: the screen keeps the details, tables and lists are never read aloud */
  V.summary = (m, lang) => {
    if (!m || !m.text) return '';
    const max = VS().maxChars, paras = String(m.text).split(/\n{2,}/);
    let out = [], listSkipped = false;
    for (const p of paras) {
      const lines = p.split('\n'); const body = lines.filter(l => !/^\s*[•\-*\d]+[.)]?\s/.test(l));
      if (body.length < lines.length) listSkipped = true;
      let tx = body.join(' ').trim(); if (!tx) continue;
      if (/:$/.test(tx)) { listSkipped = true; continue; }
      out.push(tx); if (out.join(' ').length > max) break;
    }
    let s = out.join(' ');
    if (s.length > max) { const sent = s.match(/[^.!?؟]+[.!?؟]+/g) || [s]; s = ''; for (const x of sent) { if ((s + x).length > max && s) break; s += x; } }
    const c = m.card;
    if (c && c.type === 'change' && c.before && c.after !== c.before) { const d = c.after - c.before; s += ' ' + t(d > 0 ? 'vo.say.up' : 'vo.say.down', { total: money(c.after), d: money(Math.abs(d)) }); }
    else if (c && c.type === 'design' && c.total) s += ' ' + t('vo.say.total', { total: money(c.total) });
    if ((m.products || []).length) s += ' ' + t('vo.say.products', { n: m.products.length });
    if (listSkipped || (s.length < m.text.length * 0.6 && m.text.length > max)) s += ' ' + t('vo.say.screen');
    return V.prep(s, lang);
  };
  const isAr = s => (String(s).match(/[؀-ۿ]/g) || []).length > String(s).replace(/\s/g, '').length * 0.3;
  const chunks = s => { const out = []; (s.match(/[^.!?؟،,;]+[.!?؟،,;]*\s*/g) || [s]).forEach(x => { if (out.length && (out[out.length - 1] + x).length < 170) out[out.length - 1] += x; else out.push(x); }); return out.map(x => x.trim()).filter(Boolean); };

  /* ================= speaking ================= */
  const hasDev = () => 'speechSynthesis' in window && !!window.SpeechSynthesisUtterance;
  const claudeTTS = () => !local() && E.CAP.tts && typeof E.CAP.tts.onState === 'function' ? E.CAP.tts : null;
  V.devVoices = () => { if (!hasDev()) return []; try { return speechSynthesis.getVoices().filter(v => VS().online || S.vx.remoteVoices || v.localService !== false); } catch (e) { return []; } };
  const voiceFor = lang => { const vs = V.devVoices(), want = (lang === 'ar' ? S.vx.voiceAr || VS().voiceAr : S.vx.voiceEn || VS().voiceEn);
    const named = want && vs.find(v => v.name === want); if (named) return named;
    const L = vs.filter(v => v.lang && v.lang.toLowerCase().startsWith(lang)); if (!L.length) return null;
    const pref = lang === 'ar' ? ['ar-jo', 'ar-sa', 'ar-ae', 'ar-eg'] : ['en-gb', 'en-us', 'en-au', 'en-ie'];
    const score = v => (pref.indexOf(v.lang.toLowerCase().replace('_', '-')) + 1 || 9) * 10 - (/enhanced|premium|natural|neural/i.test(v.name) ? 5 : 0) - (v.localService ? 1 : 0);
    return L.sort((a, b) => score(a) - score(b))[0]; };
  V.engineFor = lang => { const st = VS(); if (st.engine === 'off') return null;
    if (local()) { if ((st.engine === 'auto' || st.engine === 'local') && V.srv && V.srv.tts && V.srv.tts[lang]) return 'local'; return voiceFor(lang) ? 'device' : null; }
    if (st.engine === 'claude') return claudeTTS() ? 'claude' : (voiceFor(lang) ? 'device' : null);
    if (st.engine === 'device') return voiceFor(lang) ? 'device' : null;
    return voiceFor(lang) ? 'device' : claudeTTS() ? 'claude' : null; };
  V.canSpeak = () => !!(V.engineFor(S.lang) || V.engineFor(S.lang === 'ar' ? 'en' : 'ar'));
  const rate = () => E.clamp(S.vx.rate || VS().rate || 1, 0.7, 1.5), vol = () => E.clamp(S.vx.vol != null ? S.vx.vol : VS().volume, 0, 1);

  function devSpeak(parts, lang, tok) {
    return new Promise((res, rej) => {
      const ss = speechSynthesis, v = voiceFor(lang);
      let i = 0, watchdog;
      ss.cancel();
      const finish = (status, error) => {
        clearTimeout(watchdog);
        if (error) rej({ code: error });
        else res(status);
      };
      const next = () => {
        if (V.token !== tok) return finish('stopped');
        if (i >= parts.length) return finish('done');
        const u = new SpeechSynthesisUtterance(parts[i]); const idx = i++; u.lang = v ? v.lang : (lang === 'ar' ? 'ar-JO' : 'en-GB'); if (v) u.voice = v;
        u.rate = rate(); u.pitch = E.clamp(VS().pitch || 1, 0.5, 1.5); u.volume = vol();
        u.onstart = () => {
          if (V.token !== tok) return;
          clearTimeout(watchdog);
          V.onChunk(idx);
        };
        u.onboundary = () => { if (V.token === tok) V.pulse(0.8); };
        u.onend = next;
        u.onerror = e => {
          if (V.token !== tok || e.error === 'interrupted' || e.error === 'canceled') finish('stopped');
          else finish(null, e.error || 'error');
        };
        watchdog = setTimeout(() => {
          if (V.token !== tok) return finish('stopped');
          finish(null, 'not-allowed');
          ss.cancel();
        }, 4500);
        ss.speak(u);
      };
      next();
    });
  }
  let audio = null, actx = null, ana = null;
  function levelLoop(an, tok) { const buf = new Uint8Array(an.fftSize); const f = () => { if (V.token !== tok || !an) return; an.getByteTimeDomainData(buf); let s = 0; for (let i = 0; i < buf.length; i++) { const x = (buf[i] - 128) / 128; s += x * x; } V.level = Math.max(V.level * 0.85, Math.min(1, Math.sqrt(s / buf.length) * 4)); requestAnimationFrame(f); }; f(); }
  async function localSpeak(text, lang, tok) {
    const r = await fetch(api() + '/voice/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, lang, voice: lang === 'ar' ? VS().voiceAr : VS().voiceEn, rate: rate() }) });
    if (!r.ok) throw { code: 'local_' + r.status }; const b = await r.blob(); if (V.token !== tok) return 'stopped';
    audio = new Audio(URL.createObjectURL(b)); audio.volume = vol();
    try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const src = actx.createMediaElementSource(audio); ana = actx.createAnalyser(); ana.fftSize = 512; src.connect(ana); ana.connect(actx.destination); levelLoop(ana, tok); } catch (e) { }
    V.onChunk(0);
    await new Promise((res, rej) => { audio.onended = res; audio.onerror = () => rej({ code: 'audio' }); audio.play().catch(e => rej({ code: e.name === 'NotAllowedError' ? 'not-allowed' : 'audio' })); });
    return 'done';
  }
  let ctWired = false;
  function claudeSpeak(text, lang, tok) { const c = claudeTTS();
    if (!ctWired) { ctWired = true; c.onState(({ state }) => { if (state === 'paused') V.set('paused'); else if (state === 'speaking' && V.state === 'paused') V.set('speaking'); }); if (c.onPosition) c.onPosition(() => V.pulse(0.35)); }
    const o = { language: lang, rate: rate() }; if (VS().claudeVoice) o.voice = VS().claudeVoice; V.onChunk(0);
    return c.speak(text.slice(0, 2000), o).then(() => 'done'); }

  V.speak = (text, o = {}) => {
    const lang = o.lang || (isAr(text) ? 'ar' : 'en'), eng = V.engineFor(lang);
    if (!eng) { V.set('novoice'); V.note(t('vo.noVoiceLang', { l: t('vo.lang.' + lang) })); return Promise.resolve('unavailable'); }
    if(rec||cap||V.state==='listening')V.stopListening(true);
    V.stopSpeaking(true); const tok = ++V.token; V.speakAt = Date.now(); V.log('speak', (o.id || '') + ' ' + String(text).slice(0, 40)); V.speakingId = o.id || null; V.paused = false; V.lastSpoken = { text, lang, id: o.id };
    V.parts = eng === 'device' ? chunks(text) : [text]; V.engine = eng; V.set('speaking'); paintCaption();
    const p = eng === 'device' ? devSpeak(V.parts, lang, tok) : eng === 'local' ? localSpeak(text, lang, tok) : claudeSpeak(text, lang, tok);
    return p.then(r => { if (V.token === tok) { V.speakingId = null; V.afterSpeak();
      if(r==='done' && o.id && V.state==='ready' && S.vx.loop && !E.Talk) {
        const session=V.sess;
        setTimeout(()=>{
          if(session===V.sess && tok===V.token && S.vx.loop && !S.vx.muted && !document.hidden &&
             V.mode!=='text' && V.state==='ready' && !E.Agent.busy()) V.listen();
        },480);
      }
    } return r; }).catch(e => { if (V.token !== tok) return 'stopped'; V.speakingId = null;
      const code = (e && (e.code || e.error)) || 'error';
      if (code === 'not-allowed' || code === 'not_granted') { V.set('ready'); V.note(t(code === 'not_granted' ? 'vo.err.granted' : 'vo.err.autoplay')); V.blocked = true; }
      else if (code === 'busy') V.note(t('vo.err.busy')); else if (code === 'rate_limited') V.note(t('vo.err.rate')); else { V.set('ready'); V.note(t('vo.err.speak')); }
      paintControls(); return 'error'; });
  };
  V.stopSpeaking = quiet => { V.token++; V.speakingId = null; V.paused = false; try { if (hasDev()) speechSynthesis.cancel(); } catch (e) { } try { const c = claudeTTS(); if (c && V.engine === 'claude') c.stop(); } catch (e) { } if (audio) { try { audio.pause(); } catch (e) { } audio = null; } if (!quiet && ['speaking', 'paused'].includes(V.state)) V.set('ready'); };
  V.pause = () => { if (V.state !== 'speaking') return; try { if (V.engine === 'device') speechSynthesis.pause(); else if (V.engine === 'claude') claudeTTS().pause(); else if (audio) audio.pause(); V.paused = true; V.set('paused'); } catch (e) { V.note(t('vo.err.pause')); } };
  V.resume = () => { if (!V.paused) return; try { if (V.engine === 'device') speechSynthesis.resume(); else if (V.engine === 'claude') claudeTTS().resume(); else if (audio) audio.play(); V.paused = false; V.set('speaking'); } catch (e) { } };
  V.canPause = () => V.engine === 'claude' || V.engine === 'local' || (V.engine === 'device' && !/iPhone|iPad/.test(V.device()));
  V.afterSpeak = () => { const m = lastBot(); V.set(m && needsConfirm(m) ? 'confirm' : 'ready'); };
  V.speakMsg = (id, user) => { const m = S.chat.find(x => x.id === id); if (!m) return; if (V.speakingId === id && V.state === 'speaking') { V.stopSpeaking(); return; } if (user) S.vx.activated = true;
    const lang = m.src === 'guided' ? S.lang : (isAr(m.text) ? 'ar' : 'en'); return V.speak(V.summary(m, lang), { lang, id }); };
  V.replay = () => { const l = V.lastSpoken; if (l) V.speak(l.text, { lang: l.lang, id: l.id }); else { const m = lastBot(); if (m) V.speakMsg(m.id, true); } };
  const lastBot = () => { for (let i = S.chat.length - 1; i >= 0; i--) if (S.chat[i].role === 'assistant' && !S.chat[i].pending) return S.chat[i]; return null; };
  const needsConfirm = m => !!(m.card && ['proposal', 'opts'].includes(m.card.type)) || (m.chips || []).some(c => c[0] === 'vconfirm');

  V.feedStart = m => { if (!(autoOn() && S.vx.activated)) return false; const lang = S.lang, eng = V.engineFor(lang); if (eng !== 'device') return false; if(rec||cap||V.state==='listening')V.stopListening(true); V.stopSpeaking(true); V.fs = { id: m.id, said: 0, q: [], lang, tok: ++V.token, busy: false }; V.speakingId = m.id; V.engine = 'device'; return true; };
  V.feed = (m, text, done) => { const f = V.fs; if (!f || f.id !== m.id || f.tok !== V.token) return; const rest = text.slice(f.said), sent = rest.match(/^[\s\S]*?[.!?؟](?=\s|$)/); let cut = sent ? sent[0] : done ? rest : '';
    while (cut) { f.said += cut.length; const sp = V.prep(cut.trim(), f.lang); if (sp) f.q.push(sp); const r2 = text.slice(f.said).match(/^[\s\S]*?[.!?؟](?=\s|$)/); cut = r2 ? r2[0] : done ? text.slice(f.said) : ''; if (!text.slice(f.said)) break; }
    if (done) f.done = true; pump(); };
  function pump() { const f = V.fs; if (!f || f.busy || f.tok !== V.token) return; if (!f.q.length) { if (f.done) { V.fs = null; V.speakingId = null; V.afterSpeak(); } return; }
    f.busy = true; V.parts = f.q.slice(); V.set('speaking'); devSpeak([f.q.shift()], f.lang, f.tok).then(() => { if(V.fs!==f||f.tok!==V.token)return; f.busy = false; pump(); }).catch(() => { if(V.fs!==f||f.tok!==V.token)return; f.busy = false; V.fs = null; V.set('ready'); }); }
  /* auto-speak only after the visitor has touched the page (Safari and Chrome block sound before that) */
  const autoOn = () => !S.vx.muted && (S.vx.auto != null ? S.vx.auto : (V.mode !== 'text' && VS().autoSpeak));
  V.spokenIds = new Set();
  V.onReply = (m, o = {}) => {
    if (!m || m.role !== 'assistant' || m.pending || !m.id || V.spokenIds.has(m.id)) { V.log('dup-reply', m && m.id); return; } V.spokenIds.add(m.id); if (V.spokenIds.size > 300) V.spokenIds = new Set([...V.spokenIds].slice(-100));
    if (V.fs && V.fs.id === m.id) { V.feed(m, m.text, true); paintCards(m); return; }
    if (m.diff && m.diff.length) V.set('updating');
    paintCards(m); paintTranscript();
    if (!document.hidden && autoOn() && S.vx.activated && V.canSpeak()) V.speakMsg(m.id); else V.set(needsConfirm(m) ? 'confirm' : 'ready');
  };
  /* iOS needs one utterance started inside a tap before later replies can be spoken */
  document.addEventListener('pointerdown', () => { if (S.vx.activated) return; S.vx.activated = true;
    try { if (hasDev() && /iPhone|iPad|Mac/.test(V.device())) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch (e) { } }, { capture: true });
  if (hasDev()) try { speechSynthesis.onvoiceschanged = () => { if (S.route === 'staff' && S.staff && S.staff.tab === 'voice') E.render(); paintControls(); }; } catch (e) { }

  /* ================= listening ================= */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  V.sttKind = () => { const st = VS().stt;
    if (st === 'keyboard') return 'keyboard';
    if (local()) return (st === 'auto' || st === 'local') && V.srv && V.srv.stt ? 'local' : (st === 'browser' && SR ? 'browser' : 'keyboard');
    if ((st === 'auto' || st === 'dictation') && E.CAP.dict && E.CAP.dict.start) return 'dictation';
    if ((st === 'auto' || st === 'browser') && SR && !S.vx.failedSR && VS().browserSTT !== 'never') return 'browser';
    if(st==='auto' && cloudMic()) return 'cloud';
    return 'keyboard'; };
  let rec = null, dWired = false, silenceT = null, maxT = null, cap = null;
  const partial = txt => { V.heard = txt; V.pulse(0.6); paintCaption(); armSilence(); };
  const armSilence = () => { clearTimeout(silenceT); silenceT = setTimeout(() => { if (V.state === 'listening') V.stopListening(); }, S.vx.silenceMs || VS().silenceMs); };
  V.listen = () => {
    V.stopSpeaking(true); V.cancelPending(); const k = V.sttKind(); V.heard = ''; V.sttUsed = k; const sess = ++V.sess; V.delivered = 0; V.finalText=''; V.listenAt = Date.now();
    if(k==='cloud' && !S.vx.audioCloud){
      S.vx.audioCloud=confirm(S.lang==='ar'?'إرسال كل مقطع صوتي إلى كلاودفلير لتحويله إلى نص خلال هذه الجلسة؟':'Send voice clips to Cloudflare for transcription during this session?');
      if(!S.vx.audioCloud){ V.openKeyboard(true); return; }
    }
    if (k === 'keyboard') { V.set('nomic'); V.openKeyboard(true); return; }
    if (k === 'browser' && VS().browserSTT === 'ask' && !S.vx.consent) { consentModal(); return; }
    clearTimeout(maxT); maxT = setTimeout(() => { if (V.state === 'listening') V.stopListening(); }, VS().maxListenS * 1000);
    if (k === 'dictation') { const d = E.CAP.dict;
      if (!dWired) { dWired = true; d.onPartial(({ text }) => partial(text)); d.onFinal(({ text }) => { V.finalText = V.merge([V.finalText, text]); V.heard = V.finalText; paintCaption(); armSilence(); });
        d.onState(({ state, reason }) => { if (state === 'listening') V.set('listening'); else if (V.state === 'listening') { V.set('ready'); deliver(V.sess); } if (reason === 'not_granted') { V.set('nomic'); V.note(t('vo.err.micDenied')); } }); }
      V.finalText = ''; V.set('listening');
      d.start().catch(e => { V.set(e && e.code === 'not_granted' ? 'nomic' : 'ready'); V.note(t(e && e.code === 'not_granted' ? 'vo.err.micDenied' : 'vo.err.mic')); });
      return; }
    if (k === 'browser') { if (rec) { try { rec.abort(); } catch (e) { } rec = null; } try { rec = new SR(); } catch (e) { V.set('nomic'); return; }
      rec.lang = S.lang === 'ar' ? VS().recLangAr : VS().recLangEn; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1; V.finalText = '';
      rec.onstart = () => { if (sess === V.sess) V.set('listening'); };
      rec.onresult = e => { if (sess !== V.sess) return; const fins = [], parts = []; for (let i = 0; i < e.results.length; i++) { const r = e.results[i]; (r.isFinal ? fins : parts).push(String(r[0].transcript || '').trim()); } V.finalText = V.merge(fins); partial((V.finalText + ' ' + parts.join(' ')).trim()); };
      rec.onerror = e => { if(sess!==V.sess)return; const c = e.error;
        if(cloudMic() && ['language-not-supported','network','service-not-allowed'].includes(c)){
          S.vx.failedSR=true;
          V.note(S.lang==='ar'?'اضغط الميكروفون لتجربة التفريغ السحابي':'Tap the mic again to try cloud transcription.'); return;
        } V.note(t(c === 'not-allowed' || c === 'service-not-allowed' ? 'vo.err.micDenied' : c === 'no-speech' ? 'vo.err.noSpeech' : c === 'network' ? 'vo.err.network' : c === 'language-not-supported' ? 'vo.err.lang' : 'vo.err.mic')); if (['not-allowed', 'service-not-allowed', 'audio-capture'].includes(c)) {
          S.vx.loop = false;
          V.stopListening(true);
          V.set('nomic');
          V.openKeyboard(false);
        } };
      rec.onend = () => { if (sess !== V.sess) return; rec = null; if (V.state === 'listening') V.set('ready'); deliver(sess); };
      try { rec.start(); V.set('listening'); } catch (e) { V.set('ready'); V.note(t('vo.err.mic')); }
      return; }
    if (k === 'local' || k==='cloud') capStart(sess);
  };
  V.stopListening = cancel => { clearTimeout(silenceT); clearTimeout(maxT); if (cancel) { ++V.sess; V.finalText = ''; V.cancelPending(); }
    if (V.sttUsed === 'dictation' && E.CAP.dict) { if (cancel) { V.finalText = ''; V.heard = ''; } E.CAP.dict.stop().catch(() => { }); }
    else if (rec) { try { cancel ? rec.abort() : rec.stop(); } catch (e) { } if(cancel)rec=null; }
    else if (cap) capStop(cancel);
    else if(V.state==='listening'){ ++V.sess; V.set('ready'); }
    if (cancel) { V.set('ready'); V.heard = ''; paintCaption(); } };
  function deliver(sess) {
    if (sess != null && sess !== V.sess) return; if (V.delivered === V.sess) return; V.delivered = V.sess;
    const fin = (V.finalText || '').trim(), heard = (V.heard || '').trim(); V.finalText = '';
    if (!fin) { if (heard.length > 2) V.offer(heard, 'partial'); else paintCaption(); return; }
    if (V.isEcho(fin)) { V.heard = ''; paintCaption(); V.note(t('v7.echo')); V.log('echo', fin); return; }
    V.heard = fin; paintCaption(); V.offer(fin, V.looksIncomplete(fin) ? 'incomplete' : 'final');
  }

  /* showroom computer: audio is captured here, sent only to the local server, transcribed on that computer and discarded */
  async function capStart(sess) {
    let ac; try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { V.set('nomic'); return; }
    V.set('listening'); let stream; ac.resume().catch(()=>{});
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } }); }
    catch (e) { ac.close(); if(sess!==V.sess)return; V.set('nomic'); V.note(t('vo.err.micDenied')); return; }
    if(sess!==V.sess || V.state!=='listening'){stream.getTracks().forEach(t=>t.stop()); ac.close(); return;}
    const src = ac.createMediaStreamSource(stream), proc = ac.createScriptProcessor(4096, 1, 1), bufs = []; let noise = 0.01, n = 0, voiced = 0, quietMs = 0;
    proc.onaudioprocess = e => { const d = e.inputBuffer.getChannelData(0); bufs.push(new Float32Array(d)); let s = 0; for (let i = 0; i < d.length; i++) s += d[i] * d[i]; const rms = Math.sqrt(s / d.length);
      n++; if (n < 4) noise = Math.max(noise, rms); const thr = Math.max(0.015, noise * 2.2); V.level = Math.max(V.level * 0.8, Math.min(1, rms * 8));
      const ms = d.length / ac.sampleRate * 1000; if (rms > thr) { voiced += ms; quietMs = 0; } else quietMs += ms;
      if (voiced > 250 && quietMs > VS().silenceMs) V.stopListening(); };
    src.connect(proc); proc.connect(ac.destination); cap = { ac, stream, src, proc, bufs, sess, cloud:V.sttUsed==='cloud' };
  }
  async function capStop(cancel) { const c = cap; cap = null; if (!c) return; try { c.proc.disconnect(); c.src.disconnect(); c.stream.getTracks().forEach(tr => tr.stop()); } catch (e) { }
    const rate0 = c.ac.sampleRate; c.ac.close(); if (cancel) { V.set('ready'); return; }
    const wav = toWav(c.bufs, rate0); c.bufs.length = 0; V.set('processing');
    try { const r = await fetch((c.cloud?E.ENV.conversation:api()) + '/voice/stt?lang=' + (VS().autoLang ? 'auto' : S.lang), { method: 'POST', headers: { 'Content-Type': 'audio/wav' }, signal:AbortSignal.timeout(30000), body: wav });
      const j = await r.json(); if(c.sess!==V.sess)return; if (!r.ok) throw new Error(j.error || r.status); if (j.lang && VS().autoLang && j.lang !== S.lang && ['en', 'ar'].includes(j.lang)) E.setLang(j.lang);
      V.finalText = (j.text || '').trim(); V.set('ready'); if (!V.finalText) V.note(t('vo.err.noSpeech')); deliver(); }
    catch (e) { if(c.sess!==V.sess)return; V.set('ready'); V.note(c.cloud?(S.lang==='ar'?'تعذّر التفريغ. اكتب رسالتك.':'Transcription unavailable. Please type instead.'):t('vo.err.localStt')); } }
  function toWav(bufs, sr) { const len = bufs.reduce((a, b) => a + b.length, 0), ratio = sr / 16000, out = new Int16Array(Math.floor(len / ratio)); let pos = 0, acc = [];
    const all = new Float32Array(len); bufs.forEach(b => { all.set(b, pos); pos += b.length; });
    for (let i = 0; i < out.length; i++) { const a = Math.floor(i * ratio), b = Math.min(len, Math.floor((i + 1) * ratio)); let s = 0; for (let j = a; j < b; j++) s += all[j]; const v = s / Math.max(1, b - a); out[i] = Math.max(-1, Math.min(1, v)) * 32767; }
    const h = new DataView(new ArrayBuffer(44)), w = (o, s) => [...s].forEach((c, i) => h.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); h.setUint32(4, 36 + out.length * 2, true); w(8, 'WAVE'); w(12, 'fmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true); h.setUint32(24, 16000, true); h.setUint32(28, 32000, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); w(36, 'data'); h.setUint32(40, out.length * 2, true);
    return new Blob([h, out], { type: 'audio/wav' }); }

  /* what the visitor said: voice controls are handled here, everything else goes to the same tools as typing */
  const VCTL = [[V.RX_STOP = /^(?:please )?(?:stop(?: speaking| talking)?|be quiet|quiet|cancel|enough|that'?s enough|اسكت|توقف(?: عن الكلام)?|خلص|بس|إلغاء|الغاء|وقف)[.!]?$/i, () => V.stopSpeaking()], [V.RX_REPEAT = /^(?:please )?(?:repeat(?: (?:your|the|that))?(?: last)?(?: answer| reply)?|say (?:that|it) again|again|what did you say|أعد|عيد|كرر|شو قلت)/i, () => V.replay()],
    [/(?:speak|talk) (?:more )?slow(?:er|ly)|أبطأ|ببطء|على مهل/i, () => { S.vx.rate = E.clamp(rate() - 0.15, 0.7, 1.5); V.note(t('vo.slower')); V.replay(); }], [/(?:speak|talk) (?:more )?fast(?:er)?|quicker|أسرع/i, () => { S.vx.rate = E.clamp(rate() + 0.15, 0.7, 1.5); V.note(t('vo.faster')); V.replay(); }],
    [/(?:speak|talk|reply|answer) (?:in )?arabic|(?:تكلم|احكي|كلمني) (?:بال)?عربي/i, () => { E.setLang('ar'); V.rerender(); }], [/(?:speak|talk|reply|answer) (?:in )?english|(?:تكلم|احكي|كلمني) (?:بال)?(?:انجليزي|إنجليزي|انكليزي)/i, () => { E.setLang('en'); V.rerender(); }],
    [/^(?:mute|silence)$|كتم الصوت/i, () => { S.vx.muted = true; V.stopSpeaking(); paintControls(); }]];
  V.final = async txt => {
    if (V.micTest) { V.micTest = false; V.set('ready'); E.modal(`<h3 class="mdl-t">${t('vo.micQ')}</h3><p class="vo-heard" dir="auto">“${esc(txt)}”</p><p class="mute">${esc(V.device())} · ${esc(V.browser())} · ${esc(t('vo.stt.' + V.sttUsed))}</p><div class="row end wrap"><button class="btn ghost" data-act="vmicok" data-v="0">${t('vo.heardNo')}</button><button class="btn" data-act="vmicok" data-v="1">${t('vo.micYes')}</button></div>`, 'small'); return; }
    const c = VCTL.find(([rx]) => rx.test(txt.trim())); if (c) { c[1](); return; }
    if (VS().autoLang && isAr(txt) && S.lang !== 'ar') { E.setLang('ar'); V.note(t('vo.switchedAr')); }
    else if (VS().autoLang && !/[؀-ۿ]/.test(txt) && /[a-z]{3,}/i.test(txt) && S.lang === 'ar' && txt.split(/\s+/).length > 2) { E.setLang('en'); V.note(t('vo.switchedEn')); }
    if (V.mode === 'text' && !V.sendNow) { const ta = $('#w12-in') || $('#ai-in'); if (ta) { ta.value = (ta.value ? ta.value + ' ' : '') + txt; ta.focus(); } V.set('ready'); return; }
    V.set('processing'); const n0 = S.chat.length,epoch=S.aiContextEpoch||0;
    try { const m = await E.Agent.send(txt); if((S.aiContextEpoch||0)!==epoch)return; if (!m) { V.set('ready'); return; } if (V.mode === 'voice') paintTranscript(); }
    catch (e) { if((S.aiContextEpoch||0)!==epoch)return; V.set('ready'); V.note(t('vo.err.reply')); }
    if (S.chat.length === n0) V.set('ready');
  };

  /* ================= states, orb and interface ================= */
  const STATES = ['ready', 'listening', 'processing', 'speaking', 'paused', 'updating', 'confirm', 'nomic', 'novoice'];
  V.set = (s, quiet) => { if (!STATES.includes(s)) s = 'ready'; V.state = s; document.body.dataset.vstate = s; document.querySelectorAll('.v-state').forEach(el => { el.textContent = t('vo.st.' + s); });
    if (['processing', 'listening', 'speaking'].includes(s)) startLoop(); paintControls(); drawOrbs(); };
  V.pulse = k => { V.level = Math.min(1, Math.max(V.level, k)); };
  V.onChunk = i => { V.chunkIdx = i; paintCaption(); };
  let noteT = null; V.note = msg => { document.querySelectorAll('.v-note').forEach(el => { el.textContent = msg; el.hidden = !msg; }); clearTimeout(noteT); if (msg) noteT = setTimeout(() => document.querySelectorAll('.v-note').forEach(el => { el.hidden = true; }), 7000); };

  let loopOn = false, ph = 0;
  function startLoop() { if (loopOn) return; loopOn = true; const f = () => { ph += 0.016; V.level *= 0.94; drawOrbs(); if (['processing', 'listening', 'speaking', 'updating'].includes(V.state) || V.level > 0.02) requestAnimationFrame(f); else { loopOn = false; drawOrbs(); } }; requestAnimationFrame(f); }
  function drawOrbs() { document.querySelectorAll('canvas.v-orb').forEach(drawOrb); }
  function drawOrb(cv) {
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth || 120, H = cv.clientHeight || W; if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.34, st = V.state, still = E.reducedMotion && E.reducedMotion(), lv = still ? 0 : V.level;
    const dim = st === 'nomic' || st === 'novoice';
    /* halo: listening and speaking only, sized by the real signal */
    if ((st === 'listening' || st === 'speaking') && !dim) { const hr = R * (1.12 + lv * 0.35); const hg = g.createRadialGradient(cx, cy, R * 0.8, cx, cy, hr * 1.15); hg.addColorStop(0, st === 'listening' ? 'rgba(201,169,110,.35)' : 'rgba(176,132,84,.28)'); hg.addColorStop(1, 'rgba(201,169,110,0)'); g.fillStyle = hg; g.beginPath(); g.arc(cx, cy, hr * 1.15, 0, 7); g.fill(); }
    /* body: walnut to champagne, the outline moves only with real audio level */
    g.beginPath(); const N = 96;
    for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, wob = lv * R * 0.06 * (Math.sin(a * 3 + ph * 4) + 0.6 * Math.sin(a * 5 - ph * 3)), r = R * (1 + lv * 0.08) + wob; const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; i ? g.lineTo(x, y) : g.moveTo(x, y); }
    const bg = g.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R * 1.1);
    if (dim) { bg.addColorStop(0, '#efe9df'); bg.addColorStop(1, '#bfb4a4'); } else { bg.addColorStop(0, '#f6ead4'); bg.addColorStop(0.35, '#c9a96e'); bg.addColorStop(0.75, '#7a4e2f'); bg.addColorStop(1, '#4a2e1b'); }
    g.fillStyle = bg; g.fill();
    g.strokeStyle = dim ? 'rgba(120,110,100,.5)' : 'rgba(246,234,212,.7)'; g.lineWidth = 1.5; g.stroke();
    /* state marks: a steady ring while listening, a turning arc only while a reply is really being prepared */
    if (st === 'listening') { g.strokeStyle = '#c9a96e'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, R * 1.22, 0, 7); g.stroke(); }
    if (st === 'processing' || st === 'updating') { g.strokeStyle = '#f6ead4'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); const a0 = still ? 0 : ph * 3; g.arc(cx, cy, R * 1.2, a0, a0 + 1.3); g.stroke(); }
    if (st === 'confirm') { g.strokeStyle = '#c9a96e'; g.setLineDash([4, 6]); g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R * 1.2, 0, 7); g.stroke(); g.setLineDash([]); }
    if(!dim){
      const moving=!still && ['listening','speaking','processing'].includes(st);
      g.strokeStyle='#fff3db'; g.lineCap='round'; g.lineWidth=R*.046;
      for(let i=-9;i<=9;i++){
        const x=cx+i*R*.083;
        const amp=moving ? .16+lv*.24 : .08;
        const h=R*(.035+amp*Math.cos(i*.15)*Math.abs(Math.cos(i*.86+(moving?ph*6:0))));
        g.beginPath();g.moveTo(x,cy-h);g.lineTo(x,cy+h);g.stroke();
      }
    }
    if (dim) { g.strokeStyle = '#8a7f72'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - R * 0.5, cy + R * 0.5); g.lineTo(cx + R * 0.5, cy - R * 0.5); g.stroke(); }
  }

  /* ---------- markup ---------- */
  V.modeSwitchHTML = cls => `<div class="vmode ${cls || ''}" role="radiogroup" aria-label="${t('vo.modes')}">${['text', 'voice', 'live'].map(m => `<button type="button" role="radio" aria-checked="${V.mode === m}" class="${V.mode === m ? 'on' : ''}" data-act="vmode" data-v="${m}">${ic(m === 'text' ? 'chat' : m === 'voice' ? 'mic' : 'cube')}<span>${t('vo.m.' + m)}</span></button>`).join('')}</div>`;
  V.micHTML = () => `<button type="button" class="ib v-mic" id="ai-mic" data-act="vmic" aria-label="${t('vo.micL')}" aria-pressed="${V.state === 'listening'}">${ic('mic')}</button>`;
  /* V13: the voice conversation (voice13.js) supplies its own state-driven controls with the same classes */
  const ctrlHTML = big => E.Talk && E.Talk.ctrlHTML ? E.Talk.ctrlHTML(big) : ctrlHTML0(big);
  const ctrlHTML0 = big => { const sp = V.state === 'speaking' || V.state === 'paused';
    return `<button type="button" class="vbtn" data-act="vkeys" aria-label="${t('vo.type')}" title="${t('vo.type')}">${ic('keyboard')}</button>
      <button type="button" class="vbtn mic${V.state === 'listening' ? ' rec' : ''}${big ? ' big' : ''}" data-act="vmic" aria-pressed="${V.state === 'listening'}" aria-label="${t(V.state === 'listening' ? 'vo.stopL' : 'vo.micL')}">${ic(V.state === 'listening' ? 'stop' : 'mic')}${big ? `<span>${t(V.state === 'listening' ? 'vo.tapSend' : V.sttKind() === 'keyboard' ? 'vo.tapType' : 'vo.tapTalk')}</span>` : ''}</button>
      ${sp && V.canPause() ? `<button type="button" class="vbtn" data-act="vpause" aria-label="${t(V.paused ? 'vo.resume' : 'vo.pause')}">${ic(V.paused ? 'play' : 'pause')}</button>` : ''}
      ${sp ? `<button type="button" class="vbtn" data-act="vstop" aria-label="${t('vo.stop')}">${ic('stop')}</button>` : `<button type="button" class="vbtn" data-act="vreplay" aria-label="${t('vo.replay')}"${lastBot() && V.canSpeak() ? '' : ' disabled'}>${ic('replay')}</button>`}
      <button type="button" class="vbtn" data-act="vmute" aria-pressed="${S.vx.muted}" aria-label="${t(S.vx.muted ? 'vo.unmute' : 'vo.mute')}">${ic(S.vx.muted ? 'muted' : 'speaker')}</button>`; };
  const loopHTML = () => `<button type="button" class="loop12" data-loop aria-pressed="${!!S.vx.loop}">${S.lang==='ar'?'متابعة تلقائية':'Hands-free'} <span>${S.vx.loop?'●':'○'}</span></button>`;
  document.addEventListener('click',e=>{
    if(!e.target.closest('[data-loop]')) return;
    S.vx.loop=!S.vx.loop;
    if(S.vx.loop && ['ready','novoice','confirm'].includes(V.state)) ACT.vmic();
    else if(!S.vx.loop && V.state==='listening') V.stopListening(true);
    paintControls();
  });
  const privHTML = () => V.sttKind()==='cloud' ? `<p class="v-priv">Cloudflare · Whisper</p>` : `<p class="v-priv">${ic('lock')}<span>${t(V.sttKind() === 'local' ? 'vo.privLocal' : V.sttKind() === 'browser' ? 'vo.privBrowser' : V.sttKind() === 'dictation' ? 'vo.privDict' : 'vo.privKeys')}</span></p>`;

  function overlayHTML() { const m = lastBot();
    return `<div class="vo-in"><header class="vo-h">${E.logoHTML ? E.logoHTML(true) : '<b>ELKA</b>'}${V.modeSwitchHTML('dark')}
        ${E.Talk ? E.Talk.headExtra() : ''}<div class="vo-ht"><button type="button" class="vbtn sm" data-act="vlang">${S.lang === 'ar' ? 'English' : 'العربية'}</button><button type="button" class="vbtn sm" data-act="vprefs" aria-label="${t('vo.prefs')}">${ic('sliders')}</button><button type="button" class="vbtn sm" data-act="vclose" aria-label="${t('vo.close')}">${ic('x')}</button></div></header>
      <div class="vo-main"><div class="vo-stage"><canvas class="v-orb" aria-hidden="true"></canvas><p class="v-state" role="status" aria-live="polite">${t('vo.st.' + V.state)}</p><p class="v-note" hidden></p>${E.Talk ? E.Talk.stageExtra() : ''}</div>
        <div class="vo-cap" aria-live="polite"><p class="vo-you"></p><p class="vo-ai"></p></div>
        <div class="vo-card">${m ? cardsFor(m) : `<p class="vo-hello">${t('vo.hello')}</p><div class="chips">${['vo.ex1', 'vo.ex2', 'vo.ex3'].map(k => `<button class="chip" data-act="vsay" data-v="${esc(t(k))}">${esc(t(k))}</button>`).join('')}</div>`}</div>
        <details class="vo-tr"><summary>${t('vo.transcript')}</summary><div class="vo-log"></div></details></div>
      <footer class="vo-f"><div class="vo-ctl">${ctrlHTML(true)}</div>
        <form class="vo-type" data-vtype hidden><label class="sr" for="vo-in">${t('vo.typeL')}</label><input id="vo-in" autocomplete="off" placeholder="${t('vo.typeL')}" enterkeyhint="send"><button class="btn" type="submit" aria-label="${t('ai.send')}">${ic('send')}</button></form>
        ${E.Talk ? E.Talk.footExtra() : ''}${privHTML()}<p class="vo-label">${t(E.Agent.modeOn() === 'guided' ? 'vo.labelGuided' : 'vo.labelAI')}</p></footer></div>`; }
  const cardsFor = m => `${E.msgCards ? E.msgCards(m) : ''}${(m.chips || []).length && E.chipsHTML ? E.chipsHTML(m) : ''}`;
  function dockHTML() { return `<canvas class="v-orb sm" aria-hidden="true"></canvas><div class="vd-t">${E.Talk ? E.Talk.footExtra() : loopHTML()}<b class="v-state" role="status" aria-live="polite">${t('vo.st.' + V.state)}</b><span class="vd-cap"></span><span class="v-note" hidden></span></div><div class="vd-ctl">${ctrlHTML(false)}<button type="button" class="vbtn" data-act="vmode" data-v="voice" aria-label="${t('vo.m.voice')}">${ic('expand')}</button><button type="button" class="vbtn" data-act="vmode" data-v="text" aria-label="${t('vo.close')}">${ic('x')}</button></div>`; }

  function paintControls() { document.querySelectorAll('[data-loop]').forEach(el=>el.outerHTML=loopHTML()); const fa = document.activeElement && document.activeElement.closest && document.activeElement.closest('.vo-ctl, .vd-ctl') ? document.activeElement.dataset.act : null;
    document.querySelectorAll('.vo-ctl').forEach(el => { el.innerHTML = ctrlHTML(true); }); const d = $('#vdock .vd-ctl'); if (d) d.innerHTML = ctrlHTML(false) + `<button type="button" class="vbtn" data-act="vmode" data-v="voice" aria-label="${t('vo.m.voice')}">${ic('expand')}</button><button type="button" class="vbtn" data-act="vmode" data-v="text" aria-label="${t('vo.close')}">${ic('x')}</button>`;
    document.querySelectorAll('.v-mic').forEach(b => { b.classList.toggle('rec', V.state === 'listening'); b.setAttribute('aria-pressed', V.state === 'listening'); });
    if (fa) { const b = document.querySelector(`.vo-ctl [data-act="${fa}"], .vd-ctl [data-act="${fa}"]`); if (b) b.focus(); } }
  function paintCaption() { const you = V.heard || '', ai = V.state === 'speaking' || V.state === 'paused' ? (V.parts ? V.parts.slice(V.chunkIdx || 0).join(' ') : '') : '';
    const y = $('.vo-you'), a = $('.vo-ai'); if (y) { y.textContent = you; y.hidden = !you; } if (a) { a.textContent = ai; a.hidden = !ai; a.dir = isAr(ai) ? 'rtl' : 'ltr'; }
    const d = $('#vdock .vd-cap'); if (d) d.textContent = V.state === 'listening' ? you : ai ? ai.slice(0, 140) : ''; }
  function paintCards(m) { const c = $('.vo-card'); if (c && m) c.innerHTML = cardsFor(m); }
  function paintTranscript() { const l = $('.vo-log'); if (!l) return; l.innerHTML = S.chat.filter(m => m.text && !m.pending).slice(-16).map(m => `<p class="${m.role === 'user' ? 'me' : 'bot'}" dir="auto">${esc(m.text)}</p>`).join(''); }
  V.paintControls = () => paintControls(); V.paintCaption = () => paintCaption(); V.drawOrbs = () => drawOrbs();
  V.rerender = () => { if (V.mode === 'voice') { const o = $('#vo'); if (o) { o.innerHTML = overlayHTML(); drawOrbs(); paintTranscript(); } } if (V.mode === 'live') { const d = $('#vdock'); if (d) d.innerHTML = dockHTML(); drawOrbs(); } };

  V.setMode = m => {
    if (!['text', 'voice', 'live'].includes(m)) m = 'text'; const prev = V.mode; V.mode = m; document.body.dataset.vmode = m;
    let o = $('#vo'); if (m === 'voice') { if (!o) { o = document.createElement('div'); o.id = 'vo'; o.className = 'vo'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', t('vo.title')); document.body.appendChild(o); } o.innerHTML = overlayHTML(); o.hidden = false; document.body.classList.add('vo-open'); paintTranscript(); setTimeout(() => { const b = o.querySelector('.vbtn.mic'); if (b) b.focus(); }, 60); }
    else if (o) { o.hidden = true; document.body.classList.remove('vo-open'); }
    let d = $('#vdock'); if (m === 'live') { if (!E.inStudio() && !E.W12UI?.active()) E.go('studio'); if (!d) { d = document.createElement('div'); d.id = 'vdock'; d.className = 'vdock'; d.setAttribute('role', 'region'); d.setAttribute('aria-label', t('vo.m.live')); document.body.appendChild(d); } d.innerHTML = dockHTML(); d.hidden = false;
      if (!E.W12UI?.active() && window.innerWidth < 1024 && E.Studio) setTimeout(() => E.Studio.show('design'), 50); setTimeout(placeDock, 80); }
    else if (d) d.hidden = true;
    document.querySelectorAll('.vmode button').forEach(b => { const on = b.dataset.v === m; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    if (m === 'text' && prev !== 'text') { S.vx.loop=false; V.stopSpeaking(); V.stopListening(true); }
    if (V.sttKind() === 'keyboard' && m !== 'text') V.set('nomic', true); else if (!V.canSpeak() && m !== 'text') V.set('novoice', true); else drawOrbs();
    if (m !== 'text' && !V.canSpeak()) V.note(t('vo.noVoice'));
  };
  /* on wide screens the live-design bar sits over the 3D view, clear of the conversation and the composer */
  function placeDock() { const d = $('#vdock'); if (!d || d.hidden) return; const c = $('.ws-canvas'), r = c && c.getBoundingClientRect();
    if (r && r.width > 0 && window.innerWidth >= 1024) { d.style.left = (r.left + r.width / 2) + 'px'; d.style.width = Math.min(720, r.width - 24) + 'px'; d.style.bottom = Math.max(12, window.innerHeight - r.bottom + 12) + 'px'; }
    else { d.style.left = ''; d.style.width = ''; d.style.bottom = ''; } }
  window.addEventListener('resize', () => placeDock()); window.addEventListener('hashchange', () => { if (V.state === 'speaking' && Date.now() - (V.speakAt || 0) > 1500) V.stopSpeaking(); V.cancelPending(); }); window.addEventListener('hashchange', () => setTimeout(() => { if (V.mode === 'live' && !E.inStudio() && !E.W12UI?.active()) V.setMode('text'); else placeDock(); }, 120));
  V.openKeyboard = fromMic => { if (V.mode === 'voice') { const f = $('[data-vtype]'); if (f) { f.hidden = false; const i = f.querySelector('input'); i.focus(); } if (fromMic) V.note(t('vo.keysHint')); return; }
    const ta = $('#w12-in') || $('#ai-in'); if (ta) { ta.focus(); if (fromMic) V.note(t('vo.keysHint')); if (!$('.v-note:not([hidden])') && fromMic) E.toast(t('vo.keysHint')); } };

  /* ---------- consent for the browser's speech service ---------- */
  function consentModal() { E.modal(`<h3 class="mdl-t">${t('vo.consentT')}</h3><p>${t('vo.consent', { b: V.browser() })}</p><p class="help">${t('vo.consentNote')}</p>
    <div class="row end wrap"><button class="btn ghost" data-act="vconsentno">${t('vo.consentNo')}</button><button class="btn" data-act="vconsentyes">${ic('mic')}${t('vo.consentYes')}</button></div>`, 'small'); }
  ACT.vconsentyes = () => { S.vx.consent = true; E.closeModal(); V.listen(); };
  ACT.vconsentno = () => { E.closeModal(); V.openKeyboard(true); };

  /* ---------- visitor preferences: voice, speed, volume, automatic speech ---------- */
  function prefsHTML() { const vs = V.devVoices(), en = vs.filter(v => /^en/i.test(v.lang)), ar = vs.filter(v => /^ar/i.test(v.lang)), eng = V.engineFor(S.lang);
    const sel = (lang, list) => `<label class="fld"><span>${t('vo.voice.' + lang)}</span><select data-vpref="voice${lang === 'ar' ? 'Ar' : 'En'}"><option value="">${t('vo.voiceAuto')}</option>${list.map(v => `<option value="${esc(v.name)}"${(lang === 'ar' ? S.vx.voiceAr : S.vx.voiceEn) === v.name ? ' selected' : ''}>${esc(v.name)} · ${esc(v.lang)}</option>`).join('')}</select></label>`;
    return `<h3 class="mdl-t">${t('vo.prefs')}</h3><p class="mute sm">${t('vo.engine.' + (eng || 'none'))}</p>
      ${!local() && hasDev() && !VS().online && speechSynthesis.getVoices().some(v=>v.localService===false) ? `<label class="check"><input type="checkbox" data-vpref="remoteVoices" ${S.vx.remoteVoices?'checked':''}> ${S.lang==='ar'?'السماح بأصوات الإنترنت خلال هذه الجلسة. قد يستلم مزوّد الصوت نص الرد.':'Allow online voices this session. Your voice provider may receive reply text.'}</label>`:''}
      ${hasDev() && (en.length || ar.length) ? sel('en', en) + sel('ar', ar) : `<p class="help">${t(eng === 'claude' ? 'vo.claudeVoices' : 'vo.noDevVoices')}</p>`}
      <label class="fld"><span>${t('vo.rate')} <b data-vrate>${rate().toFixed(2)}×</b></span><input type="range" min="0.7" max="1.5" step="0.05" value="${rate()}" data-vpref="rate"></label>
      ${eng !== 'claude' ? `<label class="fld"><span>${t('vo.volume')}</span><input type="range" min="0" max="1" step="0.05" value="${vol()}" data-vpref="vol"></label>` : `<p class="help">${t('vo.noVolume')}</p>`}
      <label class="check"><input type="checkbox" data-vpref="auto"${autoOn() ? ' checked' : ''}> <span>${t('vo.autoSpeak')}</span></label>
      <label class="check"><input type="checkbox" data-vpref="autoSend"${V.autoSend && V.autoSend() ? ' checked' : ''}> <span>${t('v7.autoSend')}</span></label>
      <label class="fld"><span>${t('v7.pause')}</span><select data-vpref="silence">${[[900, 'v7.p.short'], [1500, 'v7.p.normal'], [2300, 'v7.p.long']].map(([v, k]) => `<option value="${v}"${(S.vx.silenceMs || VS().silenceMs) == v ? ' selected' : ''}>${t(k)}</option>`).join('')}</select></label>
      <div class="row end wrap"><button class="btn ghost" data-act="vtest">${ic('speaker')}${t('vo.test')}</button><button class="btn" data-act="mclose">${t('vo.done')}</button></div>`; }
  ACT.vprefs = () => E.modal(prefsHTML(), 'small');
  document.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.vpref; if (!k) return; const el = e.target;
    if (k === 'rate') { S.vx.rate = +el.value; const b = $('[data-vrate]'); if (b) b.textContent = (+el.value).toFixed(2) + '×'; } else if (k === 'vol') { S.vx.vol = +el.value; if (audio) audio.volume = +el.value; }
    else if (k === 'auto') S.vx.auto = el.checked; else if (k === 'voiceEn' || k === 'voiceAr') S.vx[k] = el.value; });
  document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.vpref; if(k==='remoteVoices'){ S.vx.remoteVoices=e.target.checked; ACT.vprefs(); } if (k === 'auto') S.vx.auto = e.target.checked; if (k === 'voiceEn' || k === 'voiceAr') S.vx[k] = e.target.value; });

  /* a real device test: the visitor or a staff member confirms what they actually heard */
  ACT.vtest = () => { S.vx.activated = true; const lang = S.lang; V.speak(V.prep(t('vo.testLine'), lang), { lang }).then(r => {
    E.modal(`<h3 class="mdl-t">${t('vo.testQ')}</h3><p class="mute">${esc(V.device())} · ${esc(V.browser())} · ${esc(t('vo.engine.' + (V.engine || 'none')))}</p><div class="row end wrap"><button class="btn ghost" data-act="vheard" data-v="0">${t('vo.heardNo')}</button><button class="btn" data-act="vheard" data-v="1">${t('vo.heardYes')}</button></div>`, 'small'); V.testRes = { r, lang }; }); };
  ACT.vheard = el => { const ok = el.dataset.v === '1', v = voiceFor(V.testRes ? V.testRes.lang : S.lang); const rec0 = { kind: 'tts', ok, device: V.device(), browser: V.browser(), engine: V.engine || 'none', lang: V.testRes ? V.testRes.lang : S.lang, voice: v ? v.name : '', at: Date.now() };
    S.settings.voiceChecks = [rec0].concat((S.settings.voiceChecks || []).filter(c => !(c.kind === rec0.kind && c.device === rec0.device && c.browser === rec0.browser && c.lang === rec0.lang && c.engine === rec0.engine))).slice(0, 12); E.Store.saveSettings(); E.closeModal(); E.toast(t(ok ? 'vo.recorded' : 'vo.recordedNo')); };
  ACT.vmictest = () => { S.vx.activated = true; V.micTest = true; V.listen(); };
  ACT.vmicok = el => { const rec0 = { kind: 'stt', ok: el.dataset.v === '1', device: V.device(), browser: V.browser(), engine: V.sttUsed || 'none', lang: S.lang, voice: '', at: Date.now() };
    S.settings.voiceChecks = [rec0].concat((S.settings.voiceChecks || []).filter(c => !(c.kind === 'stt' && c.device === rec0.device && c.browser === rec0.browser && c.lang === rec0.lang && c.engine === rec0.engine))).slice(0, 12); E.Store.saveSettings(); E.closeModal(); E.toast(t(rec0.ok ? 'vo.recorded' : 'vo.recordedNo')); };

  /* ---------- actions ---------- */
  ACT.vmode = el => V.setMode(el.dataset.v);
  ACT.vmic = () => { if(V.state==='processing'||E.Agent.busy())return; S.vx.activated = true; if (V.state === 'listening') V.stopListening(); else V.listen(); };
  ACT.vstop = () => { S.vx.loop=false; V.stopSpeaking(); V.stopListening(true); };
  ACT.vpause = () => V.paused ? V.resume() : V.pause();
  ACT.vreplay = () => { S.vx.activated = true; V.replay(); };
  ACT.vmute = () => { S.vx.muted = !S.vx.muted; if (S.vx.muted) V.stopSpeaking(); paintControls(); };
  ACT.vkeys = () => { S.vx.loop=false; V.stopSpeaking(); V.stopListening(true); if(V.mode==='live'){V.setMode('text');if(!E.W12UI?.active())E.Studio.show('chat');} V.openKeyboard(false); };
  ACT.vclose = () => V.setMode('text');
  ACT.vlang = () => { E.setLang(S.lang === 'ar' ? 'en' : 'ar'); V.rerender(); };
  ACT.vsay = el => { S.vx.activated = true; V.heard = el.dataset.v; paintCaption(); V.final(el.dataset.v); };
  ACT['ai-mic'] = ACT.vmic;
  ACT['ai-speak'] = el => V.speakMsg(el.dataset.mid, true);
  document.addEventListener('submit', e => { const f = e.target.closest && e.target.closest('[data-vtype]'); if (!f) return; e.preventDefault(); const i = f.querySelector('input'), v = (i.value || '').trim(); if (!v) return; i.value = ''; V.heard = v; paintCaption(); S.vx.activated = true; V.final(v); }, true);
  /* typing interrupts speech, Escape stops everything */
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && (V.state === 'speaking' || V.state === 'listening' || V.state === 'paused')) { V.stopSpeaking(); V.stopListening(true); }
    else if (e.target && (e.target.id === 'ai-in' || e.target.id === 'vo-in') && V.state === 'speaking' && e.key.length === 1) V.stopSpeaking(); }, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { S.vx.loop=false; V.stopListening(true); } });

  /* replies created by buttons (chips, keep or undo, options) are spoken the same way */
  ['ai-chip', 'cardundo', 'cardkeep', 'propapply', 'propkeep', 'o4apply', 'styleapply', 'vgo'].forEach(k => { const f = ACT[k]; if (!f) return; ACT[k] = (el, ev) => { const n0 = S.chat.length,epoch=S.aiContextEpoch||0; const r = f(el, ev); const done = () => { if ((S.aiContextEpoch||0)===epoch&&S.chat.length > n0) { const m = S.chat[S.chat.length - 1]; if (m.role === 'assistant') V.onReply(m); } };
    if (r && r.then) r.then(done); else setTimeout(done, 0); return r; }; });

  /* ---------- kiosk: a new visitor starts with nothing from the previous one ---------- */
  if (E.Kiosk) { const r0 = E.Kiosk.reset.bind(E.Kiosk); E.Kiosk.reset = function () { V.stopSpeaking(); V.stopListening(true); S.vx = freshVisitor(); V.lastSpoken = null; V.heard = ''; V.setMode('text'); return r0(); }; }

  /* ---------- showroom computer: which local voice services are installed ---------- */
  V.probe = () => { if (!local()) return Promise.resolve(null); return fetch(api() + '/voice/status').then(r => r.json()).then(j => { V.srv = j; paintControls(); return j; }).catch(() => { V.srv = null; return null; }); };
  if (local()) setTimeout(V.probe, 400);
  document.body.dataset.vmode = 'text';
})(window.ELKA);
