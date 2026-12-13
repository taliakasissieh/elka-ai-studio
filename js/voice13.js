/* ELKA AI Studio V13 — two-way voice conversation.
   A single state machine (idle → listening → processing → thinking → speaking, plus interrupted, muted and error)
   drives every indicator and control, on top of the existing voice engine (voice.js, voice7.js):
   · hands-free: after each spoken reply the microphone opens once more, if the browser allows it; silence ends the turn
   · half duplex: the microphone is never open while ELKA speaks (no echo loops); tapping during speech interrupts
   · one microphone session, one delivery and one spoken reply per turn; Stop really stops, including late replies
   · the waveform moves only with real signals: the live microphone level where the browser can share it, otherwise
     recognised speech and spoken word boundaries — never a decorative animation
   · everything stops when the visitor leaves the conversation, switches app or locks the screen. */
(function (E) {
  'use strict';
  const S = E.S, V = E.Voice, t = (k, v) => E.t(k, v), esc = E.esc, ACT = E.ACT, ic = (k, c) => E.ic(k, c);
  if (!V) return;
  const $ = s => document.querySelector(s);
  Object.assign(E.IC, { micoff: '<path d="M9 9v3a3 3 0 0 0 5.1 2.1M15 9.3V5a3 3 0 0 0-5.7-1.3"/><path d="M19 11a7 7 0 0 1-1.2 3.9M5 11a7 7 0 0 0 11.3 5.5M12 18v3M3 3l18 18"/>', pause: '<path d="M8 5v14M16 5v14"/>', play: '<path d="M7 5l12 7-12 7z"/>', expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', plan: E.IC.plan || '<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 9h18M9 21V9"/>' });

  const STATES = ['idle', 'listening', 'processing', 'thinking', 'speaking', 'interrupted', 'muted', 'error'];
  const ALLOWED = {
    idle: ['listening', 'processing', 'thinking', 'speaking', 'muted', 'error'],
    listening: ['processing', 'thinking', 'idle', 'muted', 'error', 'interrupted'],
    processing: ['thinking', 'idle', 'error', 'speaking', 'listening'],
    thinking: ['speaking', 'idle', 'error', 'muted', 'interrupted'],
    speaking: ['idle', 'interrupted', 'muted', 'listening', 'thinking', 'error'],
    interrupted: ['listening', 'idle', 'thinking', 'muted', 'error'],
    muted: ['idle', 'thinking', 'speaking', 'listening', 'error'],
    error: ['idle', 'listening', 'muted', 'thinking']
  };
  const T = E.Talk = { state: 'idle', history: [], handsfree: S.vx.handsfree !== false, micMuted: false, auto: false, suppress: false, interrupted: false, empties: 0, levels: new Array(48).fill(0), anomalies: 0 };
  T.isOpen = () => V.mode === 'voice' || V.mode === 'live';
  T.go = (next, why) => {
    if (!STATES.includes(next)) return;
    const prev = T.state; if (prev === next) return;
    if (!ALLOWED[prev].includes(next)) { T.anomalies++; T.history.push({ at: Date.now(), from: prev, to: next, why: 'unexpected:' + (why || '') }); }
    else T.history.push({ at: Date.now(), from: prev, to: next, why: why || '' });
    if (T.history.length > 120) T.history.shift();
    T.state = next; document.body.dataset.tstate = next; paint();
    if (next === 'listening') meterStart(); else meterStop();
  };

  /* ---------- the voice engine's states, mapped onto the conversation's states ---------- */
  let inFinal = false;
  const derive = vs => {
    if (vs === 'listening') return 'listening';
    if (vs === 'processing' || vs === 'updating') return inFinal || vs === 'updating' ? 'thinking' : 'processing';
    if (vs === 'speaking' || vs === 'paused') return 'speaking';
    if (vs === 'nomic') return V.sttKind() === 'keyboard' ? (T.micMuted ? 'muted' : 'idle') : 'error';
    if (T.interrupted) return 'interrupted';
    return T.micMuted ? 'muted' : 'idle';
  };
  const set0 = V.set;
  V.set = (s, quiet) => {
    const prev = T.state;
    set0(s, quiet);
    const next = derive(V.state);
    T.go(next, 'voice:' + V.state);
    // hands-free: after ELKA has finished answering, open the microphone once more
    if (T.isOpen() && (prev === 'speaking' || prev === 'thinking') && (next === 'idle')) autoListen(prev === 'speaking' ? 550 : 300);
  };
  const final0 = V.final;
  V.final = async txt => { inFinal = true; T.empties = 0; try { return await final0(txt); } finally { inFinal = false; if (T.state === 'thinking' && !['speaking', 'updating', 'processing'].includes(V.state)) T.go(derive(V.state), 'final-done'); } };
  /* a reply that arrives after Stop is shown but never spoken */
  const onReply0 = V.onReply;
  V.onReply = (m, o) => {
    if (T.suppress && m && m.role === 'assistant' && !m.pending) { T.suppress = false; if (m.id) V.spokenIds.add(m.id); V.set('ready'); return; }
    return onReply0(m, o);
  };
  /* Arabic recognition: some browsers know only Saudi Arabic; switch once instead of failing */
  const note0 = V.note; let langRetry = false;
  V.note = msg => {
    if (msg === t('vo.err.lang') && S.lang === 'ar' && !langRetry) { const v = S.settings.voice || (S.settings.voice = {}); if (v.recLangAr !== 'ar-SA') { langRetry = true; v.recLangAr = 'ar-SA'; setTimeout(() => { if (T.isOpen()) T.listen(true); }, 200); return; } }
    if (msg === t('vo.err.noSpeech') && T.auto) { T.auto = false; return note0(t('tk.tapAgain')); }
    return note0(msg);
  };

  /* ---------- listening ---------- */
  let autoTimer = null, autoTok = 0;
  function autoListen(ms) {
    clearTimeout(autoTimer); const tok = ++autoTok;
    if (!T.handsfree || T.micMuted || T.stoppedByUser || document.visibilityState === 'hidden' || V.sttKind() === 'keyboard') return;
    autoTimer = setTimeout(() => { if (tok !== autoTok || !T.isOpen() || T.state !== 'idle' || (E.Agent.busy && E.Agent.busy())) return; T.empties++; if (T.empties > 2) return; T.listen(false, true); }, ms);
  }
  const cancelAuto = () => { clearTimeout(autoTimer); autoTok++; };
  let lastTap = 0;
  T.listen = (user, auto) => {
    cancelAuto();
    if (T.state === 'listening' || (E.Agent.busy && E.Agent.busy())) return false;
    if (user) { T.stoppedByUser = false; T.empties = 0; S.vx.activated = true; }
    if (T.micMuted) { if (!user) return false; T.micMuted = false; }
    T.interrupted = false; T.auto = !!auto;
    V.listen();
    return true;
  };
  /* the big button: speak, finish speaking, interrupt, or stop waiting — always what the label says */
  T.primary = () => {
    const now = Date.now(); if (now - lastTap < 350) return; lastTap = now;
    const s = T.state;
    if (s === 'speaking') { T.interrupt(); return; }
    if (s === 'listening') { if (T.auto && !(V.heard || '').trim()) { V.stopListening(true); T.auto = false; setTimeout(() => T.listen(true), 120); } else V.stopListening(); return; }
    if (s === 'thinking' || s === 'processing') { T.stop(); return; }
    T.listen(true);
  };
  T.interrupt = () => { cancelAuto(); T.interrupted = true; V.stopSpeaking(); V.set('ready'); T.interrupted = false; T.listen(true); };
  T.stop = () => {
    cancelAuto(); T.stoppedByUser = true;
    if (T.state === 'thinking' || inFinal || (E.Agent.busy && E.Agent.busy())) T.suppress = true;
    V.cancelPending && V.cancelPending(); V.stopListening(true); V.stopSpeaking(); V.set('ready');
  };
  T.mute = () => {
    T.micMuted = !T.micMuted; cancelAuto();
    if (T.micMuted) { if (T.state === 'listening') V.stopListening(true); }
    T.go(T.state === 'speaking' || T.state === 'thinking' ? T.state : T.micMuted ? 'muted' : 'idle', 'mute');
    paint();
  };
  T.close = () => { cancelAuto(); T.stoppedByUser = true; V.cancelPending && V.cancelPending(); V.stopListening(true); V.stopSpeaking(); meterStop(); T.micMuted = false; V.set('ready'); };

  /* ---------- real level meter (only where the browser can share the microphone alongside recognition) ---------- */
  let meter = null;
  T.canMeter = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && !/iPhone|iPad/.test(V.device()) && V.sttKind() === 'browser' && !S.settings.voiceNoMeter;
  async function meterStart() {
    if (meter || !T.canMeter() || !T.isOpen()) return;
    const tok = {}; meter = tok;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (meter !== tok || T.state !== 'listening') { stream.getTracks().forEach(x => x.stop()); if (meter === tok) meter = null; return; }
      const ac = new (window.AudioContext || window.webkitAudioContext)(), an = ac.createAnalyser(); an.fftSize = 512; ac.createMediaStreamSource(stream).connect(an);
      Object.assign(tok, { stream, ac, an, buf: new Uint8Array(an.fftSize) }); T.meterLive = true; paintMeterLine();
      const loop = () => { if (meter !== tok) return; an.getByteTimeDomainData(tok.buf); let s = 0; for (let i = 0; i < tok.buf.length; i++) { const x = (tok.buf[i] - 128) / 128; s += x * x; } V.level = Math.max(V.level * 0.8, Math.min(1, Math.sqrt(s / tok.buf.length) * 5)); requestAnimationFrame(loop); };
      loop();
    } catch (e) { if (meter === tok) meter = null; T.meterLive = false; paintMeterLine(); }
  }
  function meterStop() { const m = meter; meter = null; if (m && m.stream) { try { m.stream.getTracks().forEach(x => x.stop()); m.ac.close(); } catch (e) { } } }

  /* ---------- waveform: drawn from the level history, flat when nothing is heard or said ---------- */
  let drawing = false;
  function drawLoop() {
    if (drawing) return; drawing = true;
    const f = () => {
      const cvs = document.querySelectorAll('canvas.tk-wave'); if (!cvs.length || !T.isOpen()) { drawing = false; return; }
      const active = ['listening', 'speaking'].includes(T.state), still = E.reducedMotion && E.reducedMotion();
      T.levels.push(active && !still ? Math.min(1, V.level) : 0); T.levels.shift();
      cvs.forEach(draw); requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  }
  function draw(cv) {
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth || 240, H = cv.clientHeight || 48;
    if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const n = T.levels.length, gap = 2, bw = Math.max(2, (W - gap * (n - 1)) / n), mid = H / 2;
    const col = T.state === 'listening' ? '#e3c58d' : T.state === 'speaking' ? '#c9a96e' : 'rgba(246,234,212,.28)';
    g.fillStyle = col;
    for (let i = 0; i < n; i++) { const v = T.levels[i], h = Math.max(2, v * (H - 4)); const x = i * (bw + gap); g.beginPath(); if (g.roundRect) g.roundRect(x, mid - h / 2, bw, h, bw / 2); else g.rect(x, mid - h / 2, bw, h); g.fill(); }
  }

  /* ---------- markup hooks used by voice.js ---------- */
  T.headExtra = () => `<button type="button" class="ai13mini" data-ai13-mini data-act="ai13chip"></button>`;
  T.stageExtra = () => `<canvas class="tk-wave" aria-hidden="true"></canvas><p class="tk-meter mute sm" id="tkMeter">${meterLine()}</p>`;
  T.footExtra = () => `<label class="tk-hf"><input type="checkbox" data-act="tkhf"${T.handsfree ? ' checked' : ''}><span>${t('tk.handsfree')}</span></label>`;
  const meterLine = () => T.meterLive ? t('tk.meter.real') : t('tk.meter.events');
  function paintMeterLine() { const m = $('#tkMeter'); if (m) m.textContent = meterLine(); }
  const LBL = { idle: 'tk.mic', muted: 'tk.unmute', error: 'tk.mic', interrupted: 'tk.mic', listening: 'tk.done', processing: 'tk.cancel', thinking: 'tk.cancel', speaking: 'tk.interrupt' };
  const ICO = { listening: 'check', processing: 'x', thinking: 'x', speaking: 'mic', muted: 'micoff' };
  T.ctrlHTML = big => {
    const s = T.state, lastBot = S.chat.slice().reverse().find(m => m.role === 'assistant' && !m.pending), canStop = !['idle', 'muted', 'error'].includes(s);
    return `<button type="button" class="vbtn" data-act="vkeys" aria-label="${t('tk.type')}" title="${t('tk.type')}">${ic('keyboard')}</button>
      <button type="button" class="vbtn tk-mute${T.micMuted ? ' on' : ''}" data-act="tkmute" aria-pressed="${T.micMuted}" aria-label="${t(T.micMuted ? 'tk.unmute' : 'tk.mute')}" title="${t(T.micMuted ? 'tk.unmute' : 'tk.mute')}">${ic(T.micMuted ? 'micoff' : 'mic')}</button>
      <button type="button" class="vbtn mic${s === 'listening' ? ' rec' : ''}${s === 'speaking' ? ' int' : ''}${big ? ' big' : ''}" data-act="tkmic" data-tstate="${s}" aria-pressed="${s === 'listening'}" aria-label="${t(LBL[s])}">${ic(ICO[s] || 'mic')}${big ? `<span>${t(LBL[s])}</span>` : ''}</button>
      ${s === 'speaking' && V.canPause() ? `<button type="button" class="vbtn" data-act="vpause" aria-label="${t(V.paused ? 'vo.resume' : 'vo.pause')}">${ic(V.paused ? 'play' : 'pause')}</button>` : ''}
      <button type="button" class="vbtn" data-act="tkstop" aria-label="${t('tk.stop')}" title="${t('tk.stop')}"${canStop ? '' : ' disabled'}>${ic('stop')}</button>
      <button type="button" class="vbtn" data-act="vreplay" aria-label="${t('tk.replay')}" title="${t('tk.replay')}"${lastBot && V.canSpeak() && s !== 'speaking' ? '' : ' disabled'}>${ic('replay')}</button>
      <button type="button" class="vbtn" data-act="vmute" aria-pressed="${!!S.vx.muted}" aria-label="${t(S.vx.muted ? 'tk.soundOff' : 'tk.sound')}" title="${t(S.vx.muted ? 'tk.soundOff' : 'tk.sound')}">${ic(S.vx.muted ? 'muted' : 'speaker')}</button>
      ${big ? `<button type="button" class="vbtn" data-act="tkdesign" aria-label="${t('tk.design')}" title="${t('tk.design')}">${ic('plan')}</button>` : ''}`;
  };
  function paint() {
    document.querySelectorAll('.v-state').forEach(el => { if (T.isOpen()) el.textContent = t('tk.st.' + T.state); });
    if (V.paintControls) V.paintControls();
    if (E.AI13 && E.AI13.paintChips) E.AI13.paintChips();
    if (T.isOpen()) drawLoop();
  }
  T.paint = paint;

  /* ---------- actions ---------- */
  ACT.tkmic = () => T.primary();
  ACT.tkstop = () => T.stop();
  ACT.tkmute = () => T.mute();
  ACT.tkhf = el => { T.handsfree = !!el.checked; S.vx.handsfree = T.handsfree; if (!T.handsfree) cancelAuto(); };
  ACT.tkdesign = () => { V.setMode('live'); if (E.Studio) setTimeout(() => E.Studio.show('design'), 60); };
  document.addEventListener('change', e => { if (e.target && e.target.dataset && e.target.dataset.act === 'tkhf') ACT.tkhf(e.target); });
  /* opening the conversation: Gemini's notice first (if it will answer), then the microphone */
  const vmode0 = ACT.vmode;
  ACT.vmode = el => {
    const v = el.dataset.v;
    if ((v === 'voice' || v === 'live') && E.AIP && E.AIP.needsConsent() && E.Agent.modeOn() === 'local') { E.AIP.ensureConsent().then(() => vmode0(el)); return; }
    if (v === 'text') T.close();
    T.stoppedByUser = false; return vmode0(el);
  };
  const close0 = ACT.vclose; ACT.vclose = () => { T.close(); return close0(); };
  const setMode0 = V.setMode;
  V.setMode = m => { const r = setMode0(m); if (m === 'text') { T.close(); } else { T.go(derive(V.state), 'open'); drawLoop(); } paint(); return r; };

  /* ---------- cleanup: nothing keeps listening or speaking after the visitor leaves ---------- */
  const halt = why => { if (!T.isOpen() && T.state === 'idle') return; cancelAuto(); T.stoppedByUser = true; V.cancelPending && V.cancelPending(); V.stopListening(true); V.stopSpeaking(); meterStop(); V.set('ready'); T.history.push({ at: Date.now(), from: T.state, to: 'idle', why }); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') halt('hidden'); });
  window.addEventListener('pagehide', () => halt('pagehide'));
  window.addEventListener('hashchange', () => {
    const r = location.hash.slice(1);
    if (T.isOpen() && !['studio', 'ai', 'kitchen', 'furniture'].includes(r)) { halt('route'); V.setMode('text'); E.toast && E.toast(t('tk.left')); }
  });
  /* a proposal that waits for a yes: say so after the reply */
  const summary0 = V.summary;
  V.summary = (m, lang) => { let s = summary0(m, lang); if (m && m.confirm && S.aiPending && S.aiPending.msgId === m.id) s += ' ' + V.prep(t('tk.confirmAsk'), lang); return s; };
})(window.ELKA);
