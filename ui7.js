/* ELKA AI V7 — a calmer customer experience.
   Customers see the consultant, their design, options, the estimate and next steps; the manual tools live in an
   optional professional mode. The 3D view always says which visualisation level it is. The home page leads with
   type and the customer's own words instead of generated imagery; ELKA's own photography replaces it when uploaded.
   A device-check page tests what this device really supports and stores the results for staff. */
(function (E) {
  'use strict';
  const S = E.S, t = (k, v) => E.t(k, v), esc = E.esc, ACT = E.ACT, ic = (k, c) => E.ic(k, c), $ = s => document.querySelector(s);
  /* ---------- professional mode ---------- */
  const applyPro = () => { document.body.dataset.pro = S.pro ? '1' : '0'; if (!S.pro) S.wsLeft = 'chat'; };
  if (S.pro == null) S.pro = false;
  applyPro();
  ACT.pro7 = () => { S.pro = !S.pro; applyPro(); E.toast(t(S.pro ? 'pro7.onT' : 'pro7.offT')); if (E.Studio) E.Studio.refresh(false); };
  /* staff signing in get professional mode */
  setInterval(() => { const st = !!(S.staff && S.staff.authed); if (st && !S._proStaff) { S._proStaff = true; S.pro = true; applyPro(); } }, 2000);

  /* ---------- visualisation level, always visible on the canvas ---------- */
  const levelOf = () => !S.k3 ? 1 : 3;
  const paintLevel = () => {
    const fig = $('.ws-fig') || $('.ws-canvas'); if (!fig) return;
    let el = fig.querySelector('.lv7'); if (!el) { el = document.createElement('button'); el.type = 'button'; el.className = 'lv7'; el.dataset.act = 'lv7'; fig.appendChild(el); }
    el.textContent = t('lv7.' + levelOf()).split(' — ')[0]; el.title = t('lv7.' + levelOf());
  };
  ACT.lv7 = () => E.modal(`<h2>${t('lv7.title')}</h2><ol class="lv7-list">${[1, 2, 3, 4].map(n => `<li class="${n === levelOf() ? 'on' : ''}"><b>${t('lv7.' + n).split(' — ')[0]}</b><span>${t('lv7.' + n).split(' — ')[1] || ''}</span>${n === 4 ? `<small>${t('lv7.4n')}</small>` : ''}</li>`).join('')}</ol><div class="row end"><button class="btn" data-act="mclose">${t('close')}</button></div>`);
  const as0 = E.after.studio; E.after.studio = () => { if (as0) as0(); paintLevel(); };
  ['ai', 'kitchen'].forEach(k => { E.after[k] = E.after.studio; });
  if (E.Studio) { const r0 = E.Studio.refresh.bind(E.Studio); E.Studio.refresh = c => { r0(c); paintLevel(); }; }

  /* ---------- home: editorial hero; ELKA photography is used only when staff have uploaded it ---------- */
  const w0 = E.views.welcome;
  const heroPhoto = () => (S.settings.media || []).find(x => x && x.data && (x.kind === 'hero' || (x.kind === 'reference' && x.source && x.licence))) || null;
  E.views.welcome = () => {
    const html = w0(), ph = heroPhoto();
    return html.replace('<section class="home4">', `<section class="home4 home7${ph ? ' has-photo' : ''}">`);
  };

  /* ---------- progress dashboard: V7 quality rows ---------- */
  if (E.PROG3 && !E.PROG3.find(r => r[0] === 14)) { const at = E.PROG3.findIndex(r => r[0] === 0); E.PROG3.splice(at < 0 ? E.PROG3.length : at, 0,
    [14, [['q7dup', 'verified'], ['q7auto', 'device'], ['q7agent', 'verified'], ['q7conv', 'verified'], ['q7simple', 'verified'], ['q7render', 'partial'], ['q7tex', 'device'], ['q7home', 'verified'], ['q7diag', 'verified'], ['q7voices', 'device']]]); }

  /* ---------- device check ---------- */
  if (E.ROUTES && !E.ROUTES.includes('check')) E.ROUTES.push('check');
  const R = () => (S.diag7 = S.diag7 || {});
  const row = (k, st, note) => `<li class="dg7-${st || 'idle'}"><b>${t('dg7.' + k)}</b><span>${st ? t('dg7.' + (st === 'ok' ? 'yes' : st === 'no' ? 'no' : 'ask')) : '—'}</span>${note ? `<small>${esc(note)}</small>` : ''}</li>`;
  E.views.check = () => { const r = R(); return `<section class="band check7"><div class="page-h"><h1>${t('dg7.title')}</h1><p class="mute">${t('dg7.sub')}</p></div>
    <p class="help">${t('dg7.steps')}</p><div class="row wrap"><button class="btn" data-act="dg7run">${t('dg7.run')}</button></div>
    <ul class="plain dg7">${['mic', 'stt', 'voices', 'play', 'auto', 'dup', 'gl', 'touch'].map(k => row(k, (r[k] || {}).st, (r[k] || {}).note)).join('')}</ul>
    <div class="dg7-touch" data-act="dg7touch">${t((r.touch || {}).st === 'ok' ? 'dg7.touched' : 'dg7.touchHint')}</div>
    <p class="mute sm">${esc(E.Voice ? E.Voice.device() + ' · ' + E.Voice.browser() : navigator.userAgent)}</p></section>`; };
  const set = (k, st, note) => { R()[k] = { st, note: note || '' }; if (S.route === 'check') E.render(); };
  ACT.dg7touch = () => set('touch', 'ok', 'pointer: ' + (matchMedia('(pointer:coarse)').matches ? 'coarse' : 'fine'));
  ACT.dg7run = async () => {
    const V = E.Voice, SRc = window.SpeechRecognition || window.webkitSpeechRecognition;
    set('mic', navigator.mediaDevices && navigator.mediaDevices.getUserMedia ? 'ok' : 'no');
    set('stt', SRc || (E.CAP && E.CAP.dict) ? 'ok' : 'no', SRc ? (window.SpeechRecognition ? 'SpeechRecognition' : 'webkitSpeechRecognition') : E.CAP && E.CAP.dict ? 'Claude dictation' : t('dg7.sttNo'));
    set('auto', SRc || (E.CAP && E.CAP.dict) ? 'ask' : 'no', SRc || (E.CAP && E.CAP.dict) ? t('dg7.speakNow') : t('dg7.autoNo'));
    let vs = []; try { vs = 'speechSynthesis' in window ? speechSynthesis.getVoices() : []; } catch (e) { }
    set('voices', vs.length ? 'ok' : 'no', t('dg7.voicesN', { en: vs.filter(v => /^en/i.test(v.lang)).length, ar: vs.filter(v => /^ar/i.test(v.lang)).length }));
    /* one reply, spoken once: count actual speak calls for a single test message */
    if (V) { S.vx.activated = true; const n0 = V.events.filter(e => e.k === 'speak').length, m = { id: E.uid('c'), role: 'assistant', src: 'guided', text: t('vo.testLine') };
      V.onReply(m); V.onReply(m); await new Promise(r => setTimeout(r, 400)); const n = V.events.filter(e => e.k === 'speak').length - n0;
      set('dup', n === 1 ? 'ok' : n === 0 ? 'ask' : 'no', n === 1 ? t('dg7.dupOk') : n === 0 ? t('dg7.dupNa') : n + ' × speak'); set('play', n >= 1 ? 'ask' : 'no', t('dg7.heard')); }
    if (E.K3D && E.K3D.available && E.K3D.available()) { const st = E.K3D.stats ? E.K3D.stats() : null; set('gl', 'ok', st && st.fps ? t('dg7.fps', { f: Math.round(st.fps) }) : (E.K3D.rendererName || 'WebGL')); } else set('gl', 'no');
    S.settings.diag7 = Object.assign({ at: Date.now(), device: V ? V.device() : '', browser: V ? V.browser() : '' }, R()); try { E.Store.saveSettings(); } catch (e) { }
    if (V && (SRc || (E.CAP && E.CAP.dict))) { V.micTest = true; V.listen(); }
  };
  if (E.Voice) { const mt = E.ACT.vmicok; E.ACT.vmicok = el => { if (S.route === 'check') set('auto', el.dataset.v === '1' ? 'ok' : 'no', el.dataset.v === '1' ? '' : t('dg7.autoNo')); if (mt) mt(el); }; }
})(window.ELKA);
