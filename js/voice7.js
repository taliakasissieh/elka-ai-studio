/* ELKA AI V7 — reliable voice turns.
   One microphone session at a time, one delivery per session, one spoken reply per message.
   Automatic sending is optional: the transcript is shown first with a short cancel window, incomplete speech is
   held for the visitor, and the assistant's own voice picked up by the microphone is discarded.
   The microphone only opens when the visitor presses it; nothing records continuously. */
(function (E) {
  'use strict';
  const S = E.S, V = E.Voice, t = (k, v) => E.t(k, v), esc = E.esc, ACT = E.ACT;
  if (!V) return;
  V.sess = 0; V.delivered = -1; V.events = [];
  V.log = (k, v) => { V.events.push({ at: Date.now(), k, v: String(v == null ? '' : v).slice(0, 90) }); if (V.events.length > 80) V.events.shift(); };
  const VS = () => Object.assign({ autoSend: true, sendDelayMs: 1200 }, S.settings.voice || {});
  V.autoSend = () => S.vx.autoSend != null ? S.vx.autoSend : VS().autoSend;
  const norm = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();

  /* finals from browsers arrive as separate pieces, as growing versions of one sentence, or repeated:
     keep the longest version of each piece and drop exact repeats */
  V.merge = list => {
    const out = [];
    (list || []).map(x => String(x || '').trim()).filter(Boolean).forEach(x => {
      const nx = norm(x), last = out.length ? norm(out[out.length - 1]) : '';
      if (!last) { out.push(x); return; }
      if (nx === last || last.endsWith(nx)) return;
      if (nx.startsWith(last)) { out[out.length - 1] = x; return; }
      out.push(x);
    });
    /* "make it bigger make it bigger" → "make it bigger" */
    let s = out.join(' ').replace(/\s+/g, ' ').trim();
    const w = s.split(' '); for (let n = Math.floor(w.length / 2); n >= 2; n--) { const a = w.slice(-2 * n, -n).join(' '), b = w.slice(-n).join(' '); if (norm(a) === norm(b)) { s = w.slice(0, w.length - n).join(' '); break; } }
    return s;
  };
  /* the assistant's own speech heard by the microphone */
  V.isEcho = txt => {
    const l = V.lastSpoken; if (!l || !l.text) return false;
    if (Date.now() - (V.speakAt || 0) > 60000) return false;
    const a = new Set(norm(txt).split(' ').filter(x => x.length > 2)), b = new Set(norm(l.text).split(' ').filter(x => x.length > 2));
    if (a.size < 3) return false; let hit = 0; a.forEach(x => { if (b.has(x)) hit++; });
    return hit / a.size >= 0.7;
  };
  const TAIL = /(?:^|\s)(?:and|with|but|or|the|a|an|to|of|in|for|so|because|و|مع|بس|او|أو|في|من|على|عشان|لأن)$/i;
  V.looksIncomplete = txt => { const s = norm(txt); return !s || s.length < 3 || TAIL.test(s); };

  /* ---------- transcript preview and sending ---------- */
  let pend = null;
  const bar = () => { let b = document.getElementById('vsend'); if (!b) { b = document.createElement('div'); b.id = 'vsend'; b.className = 'vsend'; b.setAttribute('role', 'status'); b.setAttribute('aria-live', 'polite'); document.body.appendChild(b); } return b; };
  V.cancelPending = () => { if (pend) { clearTimeout(pend.timer); pend = null; } const b = document.getElementById('vsend'); if (b) { b.hidden = true; b.innerHTML = ''; } };
  V.offer = (txt, kind) => {
    V.cancelPending(); const auto = kind === 'final' && V.autoSend(), ms = E.clamp(+VS().sendDelayMs || 1200, 0, 5000);
    pend = { txt, kind, sess: V.sess };
    const b = bar(); b.hidden = false; b.dataset.kind = kind;
    b.innerHTML = `<p class="vs-q" dir="auto">“${esc(txt)}”</p><p class="vs-h">${t(kind === 'final' ? (auto ? 'v7.sending' : 'v7.ready') : kind === 'incomplete' ? 'v7.incomplete' : 'v7.partial')}</p>
      <div class="vs-a">${auto ? `<i class="vs-bar" style="animation-duration:${ms}ms"></i>` : ''}<button class="btn sm" data-act="vsnow">${t('v7.send')}</button><button class="btn ghost sm" data-act="vsedit">${t('v7.edit')}</button><button class="btn quiet sm" data-act="vscancel">${t('cancel')}</button></div>`;
    V.log('offer', kind + ' ' + txt);
    if (auto) pend.timer = setTimeout(() => V.submit(txt), ms);
  };
  let lastSub={n:'',at:0,sess:-1,kind:null};
  V.submit = txt => {
    const p = pend; V.cancelPending(); txt = String(txt || (p && p.txt) || '').trim(); if (!txt) return;
    const n=norm(txt),kind=E.historyCommandKind?.(txt)||null;const duplicate=kind?lastSub.kind===kind&&lastSub.sess===V.sess:n===lastSub.n; if (duplicate && Date.now() - lastSub.at < 6000) { V.log('dup-submit', txt); return; }
    if (E.Agent && E.Agent.busy && E.Agent.busy()) { V.note(t('v7.busy')); V.log('busy', txt); return; }
    lastSub={n,at:Date.now(),sess:V.sess,kind}; V.log('submit', txt);
    V.sendNow = true; try { return V.final(txt); } finally { V.sendNow = false; }
  };
  ACT.vsnow = () => { if (pend) V.submit(pend.txt); };
  ACT.vscancel = () => { V.log('cancel', pend && pend.txt); V.cancelPending(); V.heard = ''; V.set('ready'); };
  ACT.vsedit = () => { const txt = pend ? pend.txt : ''; V.cancelPending(); V.openKeyboard(false); const ta = document.querySelector('#vo:not([hidden]) #vo-in') || document.getElementById('w12-in') || document.getElementById('ai-in'); if (ta) { ta.value = txt; ta.focus(); } else if (V.openKeyboard) V.openKeyboard(true, txt); V.set('ready'); };
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && pend) ACT.vscancel(); });
  document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.vpref; if (k === 'autoSend') S.vx.autoSend = e.target.checked; if (k === 'silence') S.vx.silenceMs = E.clamp(+e.target.value || 1500, 600, 4000); });

  /* typed "stop speaking" / "repeat your last answer" work like the spoken commands */
  V.control = txt => { const s = String(txt || '').trim(); if (V.RX_STOP && V.RX_STOP.test(s)) { V.stopSpeaking(); return 'stop'; } if (V.RX_REPEAT && V.RX_REPEAT.test(s)) { V.replay(); return 'repeat'; } return null; };
})(window.ELKA);
