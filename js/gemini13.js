/* ELKA AI Studio V13 — Google Gemini as the primary genuine AI.
   The page never holds a key. It talks to a relay (a free Cloudflare Worker, or the showroom PC server) that keeps the
   Google AI Studio key in a server-side secret and speaks the same contract as the local Ollama relay.
   Gemini proposes; the page decides: every tool call is schema-checked and applied to a draft (transactions.js),
   validated against the engineering rules, and only then committed — with an in-app confirmation for destructive
   changes or large price increases, and a one-step undo for every AI change.
   The status shown is the real one: "Gemini connected" only after the relay verified the key with Google. */
(function (E) {
  'use strict';
  const S = E.S, t = (k, v) => E.t(k, v), esc = E.esc, ACT = E.ACT, A = E.Agent, AI = E.AI9, money = n => E.m(n);
  const $ = s => document.querySelector(s);
  const CFG = window.ELKA.AI_CONFIG || {};
  // Public browser sessions never require or use a staff access code.
  // This is a customer UX boundary only; the relay must enforce staff authorization.
  const publicCustomerMode = () => (CFG.publicSessions === true || CFG.isolated === true) && E.ENV?.mode !== 'local';
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { v == null || v === '' ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { } } };
  const ss = { get: k => { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch (e) { } } };
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  /* ================= connection state ================= */
  const P = E.AIP = { state: 'unconfigured', provider: null, model: '', reason: '', checkedAt: 0, lastOkAt: 0, lastModel: '', log: [], consented: ss.get('elka.ai13.consent') === 'yes', platformConsented: ss.get('elka.ai14.platform-consent') === 'yes' };
  const RELAY_RX = /^(https:\/\/[a-z0-9.-]+(?::\d+)?|http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?)(?:\/[\w./-]*)?$/i;
  P.relay = () => {
    if (E.ENV?.mode === 'local') return '';
    // An explicit isolated preview must never inherit a legacy relay from this device.
    const v = String((CFG.isolated === true ? CFG.relay : CFG.relay || ls.get('elka.ai13.relay')) || '').trim().replace(/\/+$/, '');
    return RELAY_RX.test(v) ? v : '';
  };
  // Only the exact protected V15 review host may receive its own Access cookie.
  // Cross-origin relays and ordinary dev/production builds remain credential-free.
  P.credentials = url => {
    const host = 'https://elka-gemini-v15.talia-kasissieh.workers.dev';
    if (CFG.sameOriginReview !== true || window.location?.origin !== host || P.relay() !== host) return 'omit';
    try { return new URL(url, host).origin === host ? 'same-origin' : 'omit'; }
    catch { return 'omit'; }
  };
  const ACCESS = 'elka.ai13.session-access';
  ls.set('elka.ai13.access', null);
  let publicSession = null;
  P.publicCustomerMode = publicCustomerMode;
  P.reviewMode = CFG.isolated === true && CFG.sameOriginReview === true;
  P.headers = () => {
    if (!publicCustomerMode()) {
      try {
        const entry = JSON.parse(ss.get(ACCESS) || 'null');
        if (entry?.relay === P.relay() && entry.code) return { 'X-ELKA-Access': entry.code };
      } catch { /* Ignore malformed session state. */ }
    }
    if (publicSession?.relay === P.relay() && publicSession.expiresAt > Date.now()) return { 'X-ELKA-Session': publicSession.token };
    return {};
  };
  // Read only the server-accounted ELKA review counters. Provider-wide token
  // balances are not available to us; never estimate them from the local caps.
  let usageGeneration = 0;
  P.usage = null;
  P.usageState = 'unknown';
  const usageCounter = value => value && Number.isSafeInteger(value.limit) && value.limit >= 0 &&
      Number.isSafeInteger(value.remaining) && value.remaining >= 0 && value.remaining <= value.limit &&
      Number.isSafeInteger(value.resetAt) && value.resetAt > 0 && value.resetAt <= 8640000000000000;
  const usageTime = value => new Intl.DateTimeFormat(S.lang === 'ar' ? 'ar-JO' : 'en-GB', {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short'
  }).format(new Date(value));
  const usageText = () => P.usageState === 'ready' && P.usage ? t('ai15.usage.remaining', P.usage) :
    t(P.usageState === 'loading' ? 'ai15.usage.loading' : 'ai15.usage.unknown');
  const usageHtml = () => {
    const value = P.usageState === 'ready' ? P.usage : null;
    return `<b>${t('ai15.usage.heading')}</b><p class="ai15-usage-count">${esc(usageText())}</p>${
      value ? `<p class="help">${esc(t('ai15.usage.reset', { at: usageTime(value.resetAt) }))}</p>
      <ul>${value.providers.map(row => `<li><b>${esc(({gemini:'Gemini',groq:'Groq','workers-ai':'Cloudflare Workers AI'})[row.provider])}</b>
        <span>${esc(t('ai15.usage.remaining', row))} · ${esc(t('ai15.usage.reset', { at: usageTime(row.resetAt) }))}</span></li>`).join('')}</ul>` : ''
    }<p class="help">${t('ai15.usage.providerUnknown')}</p><button type="button" class="btn ghost sm" data-act="ai15usageRefresh">${t('ai15.usage.refresh')}</button>`;
  };
  function paintUsage() {
    document.querySelectorAll('[data-ai15usage]').forEach(el => { el.innerHTML = usageHtml(); });
    const home = $('#designMode'); if (home) home.textContent = homeLine();
    paintChips();
  }
  P.refreshUsage = async () => {
    const relay = P.relay(), headers = P.headers();
    if (!P.reviewMode || !relay || P.credentials(relay) !== 'same-origin') return;
    const generation = ++usageGeneration;
    P.usage = null; P.usageState = 'loading'; paintUsage();
    try {
      if (!headers['X-ELKA-Session']) throw Error('session');
      const response = await fetch(relay + '/api/usage', { method: 'GET', cache: 'no-store', credentials: 'same-origin', redirect: 'error', headers, signal: AbortSignal.timeout(9000) });
      const value = response.ok ? await response.json() : null;
      if (generation !== usageGeneration) return;
      if (!value || value.scope !== 'elka' || !usageCounter(value) || value.providerUsage !== 'unknown' ||
          !Array.isArray(value.providers) || value.providers.length > 3 ||
          value.providers.some(row => !usageCounter(row) || !['gemini','groq','workers-ai'].includes(row.provider))) throw Error('usage');
      P.usage = value; P.usageState = 'ready';
    } catch { if (generation !== usageGeneration) return; P.usage = null; P.usageState = 'unknown'; }
    paintUsage();
  };
  ACT.ai15usageRefresh = () => P.refreshUsage();
  const usagePanel = () => P.reviewMode ? `<section class="ai15-usage" data-ai15usage aria-live="polite">${usageHtml()}</section>` : '';
  const quotaCodes = new Set(['quota', 'local_global_quota', 'local_visitor_quota', 'local_provider_quota', 'provider_quota']);
  const reviewInterrupted = () => P.reviewMode && P.platformInterrupted && !(S.aiModeChosen && S.aiMode === 'guided');
  P.set = (state, extra) => {
    Object.assign(P, { state }, extra || {}); P.log.push({ at: Date.now(), state, reason: P.reason || '' }); if (P.log.length > 40) P.log.shift();
    paintChips(); try { document.dispatchEvent(new CustomEvent('elka:ai-state', { detail: { state } })); } catch (e) { }
  };
  P.label = () => E.CAP.local?.platform || CFG.isolated === true ? 'ELKA AI' : P.provider === 'gemini' ? 'Gemini' : P.provider === 'groq' ? 'Groq' : P.provider === 'ollama' ? t('ai13.showroomAI') : 'Gemini';
  /* every failure is labelled honestly; quota and connection problems fall back to the labelled guided assistant */
  const FALLBACK = new Set(['quota', 'local_global_quota', 'local_visitor_quota', 'local_provider_quota', 'provider_quota', 'local_session_rate', 'provider_rate', 'rate', 'offline', 'timeout', 'provider_unavailable', 'not_configured', 'key_rejected', 'model_unavailable', 'region', 'access', 'session', 'origin', 'declined']);
  P.fallbackFor = code => FALLBACK.has(code);
  P.fail = code => {
    const quota = quotaCodes.has(code);
    if (E.CAP.local?.platform) P.platformInterrupted = true;
    if (code === 'session') publicSession = null;
    const rate = ['rate', 'local_session_rate', 'provider_rate'].includes(code);
    if (!rate && code !== 'declined') { if (E.CAP.local && E.CAP.local.relay) E.CAP.local = null; }
    P.set(quota ? 'quota' : rate ? P.state : 'offline', { reason: code });
    if (!S.aiModeChosen && !E.CAP.local) S.aiMode = 'guided';
    schedule(quota ? 300000 : 60000);
    void P.refreshUsage();
  };
  P.ok = () => { P.lastOkAt = Date.now(); if (P.reviewMode) P.platformInterrupted = false; if ((P.state !== 'connected' || P.reason) && E.CAP.local) P.set('connected', { reason: '' }); void P.refreshUsage(); };
  /* personal details are not needed to design furniture and must not reach an external free service */
  P.redact = text => String(text).replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email removed]').replace(/(?:\+|00)?\d[\d\s().-]{7,}\d/g, m => (m.replace(/\D/g, '').length >= 9 ? '[number removed]' : m));
  P.notApplied = code => t('ai13.na.' + (['invalid_response', 'blocked', 'invalid_proposal', 'too_many_steps', 'invalid_request'].includes(code) ? code : 'other'));

  /* ================= provider check ================= */
  let timer = null;
  function schedule(ms) { clearTimeout(timer); if (!P.relay() && !(E.ENV && E.ENV.mode === 'local')) return; timer = setTimeout(() => { if (document.visibilityState !== 'hidden' && !A.busy()) E.providerReady = E.checkProvider(); else schedule(ms); }, ms); }
  const codeErr = (code, provider) => Object.assign(new Error(code), { code, provider });
  async function refreshSession(relay = P.relay(), force = false) {
    if (relay && CFG.publicSessions && !P.headers()['X-ELKA-Access'] &&
        (force || publicSession?.relay !== relay || publicSession.expiresAt < Date.now() + 60000)) {
      const issued = await fetch(relay + '/api/session', { method: 'POST', cache: 'no-store', credentials: P.credentials(relay), redirect: 'error', signal: AbortSignal.timeout(9000) });
      const lease = await issued.json().catch(() => ({}));
      if (!issued.ok) throw codeErr(lease.code || 'offline');
      if (typeof lease.token !== 'string' || !Number.isFinite(lease.expiresAt) || lease.expiresAt <= Date.now()) throw codeErr('invalid_response');
      publicSession = { relay, token: lease.token, expiresAt: lease.expiresAt };
    }
  }
  P.refreshSession = refreshSession;
  E.checkProvider = async () => {
    const relay = P.relay(), local = E.ENV?.mode === 'local', legacy = !local && CFG.isolated !== true && !relay && E.ENV?.conversation;
    if (!relay && !legacy && !local) { E.CAP.local = null; P.set('unconfigured', { provider: null, model: '', reason: 'not_configured' }); return after(); }
    if (relay && CFG.relay && !CFG.publicSessions && !P.headers()['X-ELKA-Access']) {
      E.CAP.local = null;
      P.set('offline', { provider: 'gemini', model: '', reason: 'access', checkedAt: Date.now() });
      return after();
    }
    const base = relay ? relay + '/api' : (legacy || E.ENV?.api || '/api');
    P.set('connecting', { provider: relay ? (CFG.isolated === true ? null : 'gemini') : (P.provider || null) });
    try {
      await refreshSession(relay);
      let r;
      try { r = await fetch(base + '/health', { cache: 'no-store', credentials: P.credentials(base), redirect: 'error', headers: relay ? P.headers() : {}, signal: AbortSignal.timeout(9000) }); }
      catch (e) { throw codeErr(e && e.name === 'TimeoutError' ? 'timeout' : 'offline'); }
      const j = await r.json().catch(() => ({}));
      if (r.status === 451) throw codeErr('region');
      if (r.status === 401) {
        if (j.code === 'session') publicSession = null;
        throw codeErr(j.code === 'session' ? 'session' : 'access');
      }
      if (r.status === 403) throw codeErr('origin');
      if (!r.ok) throw codeErr('offline');
      const provider = (relay && j.platform === true) ? null : j.provider === 'gemini' ? 'gemini' : j.provider === 'groq' ? 'groq' : legacy ? 'cloudflare' : 'ollama';
      const ok = j.ollama && j.ollama.ok === true && typeof j.ollama.model === 'string';
      const platform = !!relay && j.platform === true;
      if (relay && CFG.isolated === true && !platform) throw codeErr('provider_unavailable', provider);
      if (!ok || (provider === 'gemini' && !platform && j.verified !== true)) throw codeErr(typeof j.reason === 'string' ? j.reason : provider === 'gemini' ? 'provider_unavailable' : 'local_down', provider);
      const model = String(provider === 'gemini' ? (j.model || '') : j.ollama.model).slice(0, 60);
      E.CAP.local = { provider, model, api: base, cloud: provider === 'groq', relay: !!relay, legacy: !!legacy, verified: platform ? false : provider !== 'gemini' || j.verified === true, platform };
      if (!S.aiModeChosen) S.aiMode = 'local';
      P.platformInterrupted = false;
      P.set('connected', { provider, model, reason: '', checkedAt: Date.now() });
    } catch (e) {
      E.CAP.local = null;
      const c = (e && e.code) || 'offline';
      P.set(quotaCodes.has(c) ? 'quota' : 'offline', { reason: c, provider: (e && e.provider) || (relay && CFG.isolated !== true ? 'gemini' : P.provider), checkedAt: Date.now() });
      if (!S.aiModeChosen && S.aiMode === 'local') S.aiMode = 'guided';
      schedule(c === 'quota' ? 300000 : 60000);
    }
    void P.refreshUsage();
    return after();
  };
  function after() {
    const label = $('#designMode'); if (label) label.textContent = homeLine();
    if (['ai', 'studio', 'kitchen'].includes(S.route) && !A.busy() && !($('#ai-in') && $('#ai-in').value)) { const n = $('#ai9-state'); if (n) n.outerHTML = AI.banner(); }
    paintChips();
  }
  const homeLine = () => {
    if (publicCustomerMode()) {
      if (reviewInterrupted()) return t(P.state === 'quota' ? 'ai15.usage.pausedQuota' : 'ai15.usage.paused') + ' · ' + usageText();
      if (S.aiModeChosen && S.aiMode === 'guided') return t('ai13.home.off');
      if (P.state === 'connected' && E.CAP.local) return t('ai14.available') + (P.reviewMode ? ' · ' + usageText() : '');
      if (P.state === 'connecting') return t('ai14.customer.connecting');
      return t(P.state === 'quota' ? 'ai14.customer.quota' : 'ai14.customer.guided');
    }
    return P.state === 'connected' && E.CAP.local?.platform ? t('ai14.available') : P.state === 'connected' ? t('ai13.home.on', { p: P.label(), m: P.model }) : P.state === 'connecting' ? t('ai13.st.connecting', { p: 'Gemini' }) : P.state === 'quota' ? t('ai13.st.quota') : t('ai13.home.off');
  };
  P.homeLine = homeLine;
  window.addEventListener('online', () => { E.providerReady = E.checkProvider(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ['offline', 'quota'].includes(P.state) && Date.now() - P.checkedAt > 60000) E.providerReady = E.checkProvider(); });

  /* which intelligence answers: genuine AI whenever it is connected and allowed, otherwise the labelled scripted assistant */
  const pick0 = AI.pick;
  AI.pick = () => { if (S.aiModeChosen) return S.aiMode === 'local' && !E.CAP.local ? 'guided' : S.aiMode; if (E.CAP.local) return 'local'; return pick0(); };

  /* ================= consent before the first message goes to the free Gemini service ================= */
  P.needsConsent = () => !!(E.CAP.local && (E.CAP.local.platform ? !P.platformConsented : E.CAP.local.provider === 'gemini' && !P.consented));
  let consentWait = null;
  P.ensureConsent = () => {
    if (!P.needsConsent()) return Promise.resolve(true);
    if (consentWait) return consentWait;
    consentWait = new Promise(res => {
      E._ai13c = ok => { E._ai13c = null; consentWait = null; E.closeModal();
        if (ok && E.CAP.local?.platform) { P.platformConsented = true; ss.set('elka.ai14.platform-consent', 'yes'); }
        else if (ok) { P.consented = true; ss.set('elka.ai13.consent', 'yes'); } else { S.aiMode = 'guided'; S.aiModeChosen = true; }
        paintChips(); res(ok); };
      E.modal(`<h3 class="mdl-t">${t(E.CAP.local?.platform ? 'ai14.consentT' : 'ai13.consentT')}</h3><p>${t(E.CAP.local?.platform ? 'ai14.consent' : 'ai13.consent')}</p><ul class="ai13-list"><li>${t(E.CAP.local?.platform ? 'ai14.consent1' : 'ai13.consent1')}</li><li>${t('ai13.consent2')}</li><li>${t('ai13.consent3')}</li></ul>
        <div class="row end wrap"><button class="btn ghost" data-act="ai13no">${t('ai13.useGuided')}</button><button class="btn" data-act="ai13yes">${t(E.CAP.local?.platform ? 'ai14.useAI' : 'ai13.useGemini')}</button></div>`, 'small');
    });
    return consentWait;
  };
  ACT.ai13yes = () => E._ai13c && E._ai13c(true);
  ACT.ai13no = () => E._ai13c && E._ai13c(false);

  /* ================= every message: pending confirmation, connection, consent ================= */
  const YES = /^\s*(?:yes|yeah|yep|ok(?:ay)?|sure|apply(?: it| them| the changes)?|go ahead|do it|confirm|please do|نعم|اه|أه|آه|ايوه|إيوه|ايوا|أيوا|تمام|طيب|أكيد|اكيد|طبّق|طبق|موافق|يلا|ماشي)\s*[.!]?\s*$/i;
  const NO = /^\s*(?:no|nope|don'?t|cancel|keep(?: it| the current(?: design)?| as it is)?|leave it|لا|لأ|خليه|خليها|لا تطبق|الغاء|إلغاء|بلاش)\s*[.!]?\s*$/i;
  E.historyCommandKind=raw=>{
    const s=String(raw||'').trim().toLowerCase().replace(/[.!?؟،؛]+$/u,'').trim();
    return /^(?:undo(?: (?:the )?last (?:edit|change))?|تراجع(?: عن (?:آخر|اخر) تعديل)?)$/u.test(s)?'undo':/^(?:redo(?: (?:the )?last (?:edit|change))?|(?:إعادة|اعادة) (?:التغيير|التعديل|(?:آخر|اخر) تعديل))$/u.test(s)?'redo':null;
  };
  E.runHistoryCommand=kind=>{
    const ar=S.lang==='ar',undo=kind==='undo';
    if(!['undo','redo'].includes(kind))return null;
    if(A.busy())return {ok:false,text:ar?'انتظر حتى يكتمل التعديل الحالي.':'Wait until the current change finishes.'};
    const fn=E.W12UI?.active?.()?ACT[undo?'w12undo':'w12redo']:['kitchen','full'].includes(S.project?.type)?ACT[undo?'kundo':'kredo']:null;
    const ok=fn?.()===true;
    return {ok,text:ok?(ar?(undo?'تم التراجع عن التعديل.':'تمت إعادة التعديل.'):(undo?'Undid the last edit.':'Redid the last edit.')):(ar?(undo?'لا يوجد تعديل متاح للتراجع.':'لا يوجد تعديل متاح للإعادة.'):(undo?'No edit is available to undo.':'No edit is available to redo.'))};
  };
  const send0 = A.send;
  A.send = async (txt, opts) => {
    const ta = $('#ai-in'), text = String(txt != null ? txt : (ta ? ta.value : '')).trim().slice(0, 800);
    const kind=E.historyCommandKind(text);
    if(kind){
      if(ta&&txt==null)ta.value='';
      const r=E.runHistoryCommand(kind);
      if(A.busy()){E.toast(r.text);return null;}
      S.chat.push({id:E.uid('c'),role:'user',text});
      const reply={id:E.uid('c'),role:'assistant',src:'system',provider:null,text:r.text,historyAction:kind,historyApplied:r.ok};
      S.chat.push(reply);A.paint();E.Voice?.onReply?.(reply);return reply;
    }

    if(S.aiPending&&!S.chat.some(x=>x.id===S.aiPending.msgId&&x.confirm&&!x.confirm.done))dropPending('superseded');
    if (S.aiPending && text && !(opts && opts.force) && (YES.test(text) || NO.test(text))) { if (ta && txt == null) ta.value = ''; return resolvePending(YES.test(text), text); }
    if (S.aiPending && text) dropPending('superseded');
    const epoch=S.aiContextEpoch||0;
    if (P.state === 'connecting' && E.providerReady) await Promise.race([E.providerReady, sleep(9000)]);
    if((S.aiContextEpoch||0)!==epoch)return null;
    // After an online turn fails, never silently interpret another design
    // request as guided mode. The user may retry or explicitly choose guidance.
    if (text && P.platformInterrupted && !E.CAP.local &&
        !(S.aiModeChosen && S.aiMode === 'guided') && !opts?.force) {
      if (A.busy()) return;
      if (ta && txt == null) ta.value = '';
      S.chat.push({ id: E.uid('c'), role: 'user', text });
      const reply = { id: E.uid('c'), role: 'assistant', src: 'system', provider: null,
        text: t('ai14.turnUnavailable'), errorCode: P.reason || 'provider_unavailable' };
      S.chat.push(reply); A.paint(); if (E.Voice) E.Voice.onReply(reply);
      return reply;
    }
    if (text && !(opts && opts.force) && A.modeOn() === 'local' && P.needsConsent()) {
      if (ta && txt == null) ta.value = '';
      const ok = await P.ensureConsent();
      if((S.aiContextEpoch||0)!==epoch)return null;
      const result=await send0(text,ok?opts:Object.assign({},opts,{force:'guided'}));if((S.aiContextEpoch||0)===epoch)E.W12UI?.reply?.(result);return result;
    }
    const result=await send0(txt,opts);if((S.aiContextEpoch||0)===epoch)E.W12UI?.reply?.(result);return result;
  };

  /* ================= confirmation of destructive or costly changes ================= */
  const reasonText = (r, c) => r.map(k => t('ai13.why.c.' + k, { a: money(c.before || 0), b: money(c.after || 0) })).join(' ');
  function dropPending(why) { const p = S.aiPending; if (!p) return; S.aiPending = null; const m = S.chat.find(x => x.id === p.msgId); if (m && m.confirm) m.confirm.done = why; }
  function resolvePending(yes, text) {
    const p=S.aiPending; if(!p || !S.chat.some(x=>x.id===p.msgId&&x.confirm&&!x.confirm.done)){S.aiPending=null;return Promise.resolve(null);}
    const before = A.snap(S.project); S.aiPending = null;
    S.chat.push({ id: E.uid('c'), role: 'user', text });
    const src = S.chat.find(x => x.id === p.msgId);
    let reply;
    if (!yes) { if (src && src.confirm) src.confirm.done = 'kept'; reply = { id: E.uid('c'), role: 'assistant', src: 'system', text: t('ai13.kept') }; }
    else {
      const oldId=S.project.id; const r = p.proposal.commit({ confirmed: true }) || {};
      if(r.applied && oldId!==S.project.id){const saved=S.records.find(x=>x.project?.id===S.project.id);S.chat=E.clone(saved?.dialogue||[]);}
      if (src && src.confirm) src.confirm.done = r.applied ? 'applied' : 'failed';
      if (r.stale) reply = { id: E.uid('c'), role: 'assistant', src: 'system', text: t('ai13.stale') };
      else if (r.refused) reply = { id: E.uid('c'), role: 'assistant', src: 'system', text: t('ai13.refusedNow', { p: (r.problems || []).join('; ') }) };
      else { reply = { id: E.uid('c'), role: 'assistant', src: 'system', text: t('ai13.applied') }; if (r.undoId) reply.aiUndo = r.undoId; }
    }
    S.chat.push(reply);
    reply.diff = A.diff(before, A.snap(S.project)); if (E.Cards) E.Cards.attach(reply, before);
    if (reply.diff.length && E.Hist) E.Hist.push(text);
    A.paint(); if (E.Studio) E.Studio.refresh(true); if(E.W12UI?.active())E.W12UI.reply(reply);
    if (E.Voice) E.Voice.onReply(reply);
    return Promise.resolve(reply);
  }
  ACT.ai13apply = () => { if (S.aiPending) A.send(S.lang === 'ar' ? 'نعم' : 'Yes'); };
  ACT.ai13keep = () => { if (S.aiPending) A.send(S.lang === 'ar' ? 'لا' : 'No'); };

  /* ================= undo / redo for AI changes ================= */
  const U = E.AIUndo = { stack: [], redo: [] };
  const sig = () => JSON.stringify([S.project, S.fur, S.furEdit], (k, v) => k === 'history' || k === 'updated' || k === 'req' ? undefined : v);
  U.push = (label, before) => { const id = E.uid('u'); U.stack.push({ id, label: String(label || '').slice(0, 80), before, after: sig() }); if (U.stack.length > 12) U.stack.shift(); U.redo = []; return id; };
  U.top = () => {const e=U.stack.at(-1);return e?.before?.project?.id===S.project.id?e:null;};
  U.drop = id => { U.stack = U.stack.filter(x => x.id !== id); };
  function restore(st) { Object.assign(S, structuredClone(st)); S.aiPending = null; refreshAll(); }
  function refreshAll() { if (E.W12UI && E.W12UI.active()) E.W12UI.paint(true); if (E.Studio) E.Studio.refresh(true); else E.render(); A.paint(); }
  U.undo = id => {
    const e = U.top(); if (!e || (id && e.id !== id)) return { error: 'Only the most recent AI change can be undone.' };
    const now = E.aiState(), afterSig = sig(); restore(e.before); U.stack.pop(); U.redo.push({ id: e.id, label: e.label, state: now, sig: afterSig, expected: sig() }); return { ok: true, undone: e.label };
  };
  U.redoLast = () => { const r = U.redo.at(-1); if (!r || r.state?.project?.id!==S.project.id || sig()!==r.expected) return { error: 'The current design changed, so this redo is no longer available.' }; U.redo.pop(); const before = E.aiState(); restore(r.state); U.stack.push({ id: r.id, label: r.label, before, after: sig() }); return { ok: true, redone: r.label }; };
  ACT.ai13undo = el => {
    const e = U.top(); if (!e || e.id !== el.dataset.id) return;
    const go = () => { const before = A.snap(S.project); U.undo(e.id); const m = { id: E.uid('c'), role: 'assistant', src: 'system', text: t('ai13.undone'), aiRedo: e.id }; m.diff = A.diff(before, A.snap(S.project)); S.chat.push(m); if (E.Hist && m.diff.length) E.Hist.push(t('ai13.undoL')); refreshAll(); };
    if (sig() !== e.after) { E._ai13u = go; E.modal(`<h3 class="mdl-t">${t('ai13.undoT')}</h3><p>${t('ai13.undoWarn')}</p><div class="row end wrap"><button class="btn ghost" data-act="mclose">${t('ai13.cancel')}</button><button class="btn" data-act="ai13undogo">${t('ai13.undoL')}</button></div>`, 'small'); return; }
    go();
  };
  ACT.ai13undogo = () => { E.closeModal(); const f = E._ai13u; E._ai13u = null; if (f) f(); };
  ACT.ai13redo = el => { if (!U.redo.length || U.redo[U.redo.length - 1].id !== el.dataset.id) return; const before = A.snap(S.project); const r=U.redoLast(); if(!r.ok){E.toast(S.lang==='ar'?'تغيّر التصميم؛ لا يمكن إعادة هذا التعديل.':'Design changed; this AI redo is no longer available.');return;} const m = { id: E.uid('c'), role: 'assistant', src: 'system', text: t('ai13.redone') }; m.diff = A.diff(before, A.snap(S.project)); S.chat.push(m); refreshAll(); };

  /* ================= extra tools: kitchen geometry, saved designs, undo ================= */
  const KTYPES = ['base', 'drawer', 'sink', 'dw', 'hob', 'corner', 'filler', 'tall', 'fridge', 'oven', 'wall', 'glass', 'hood', 'coffee'];
  const LEVEL = ty => (E.MOD[ty] || {}).level;
  const errCount = p => { try { return E.validate(p, 0).filter(v => v.sev === 'err').length + (E.Kit12 ? E.Kit12.analyse(p).issues.filter(v => v.sev === 'err').length : 0); } catch (e) { return 99; } };
  const errMsgs = p => { try { return [...E.validate(p, 0), ...(E.Kit12 ? E.Kit12.analyse(p).issues : [])].filter(v => v.sev === 'err').slice(0, 3).map(v => { try { return E.vmsg(v); } catch (e) { return v.k; } }); } catch (e) { return []; } };
  const grow = (f, n) => ({ x: f.x - n, y: f.y - n, w: f.w + 2 * n, h: f.h + 2 * n });
  const clash = (a, b) => { const la = LEVEL(a.type), lb = LEVEL(b.type); if ((la === 'wall' && lb === 'base') || (la === 'base' && lb === 'wall')) return false; return !!E.inter(E.fp(a), E.fp(b)); };
  const ROT = { N: 0, S: 180, W: 90, E: 270 };
  function place(p, m, wall) {
    const L = p.room.L, Wd = p.room.W, others = p.modules.filter(o => o !== m), along = wall === 'N' || wall === 'S', len = along ? L : Wd, out = [];
    for (let s = 0; s + m.w <= len; s += 5) {
      const c = Object.assign({}, m, { rot: ROT[wall], run: wall, x: along ? s : wall === 'W' ? 0 : L - m.d, y: along ? (wall === 'N' ? 0 : Wd - m.d) : s });
      if (others.some(o => clash(c, o))) continue;
      const touches = others.some(o => LEVEL(o.type) === LEVEL(c.type) && E.inter(grow(E.fp(c), 2), E.fp(o)));
      out.push({ c, score: touches ? 0 : 1, s });
    }
    out.sort((a, b) => a.score - b.score || a.s - b.s);
    return out[0] ? out[0].c : null;
  }
  const RANGE = ty => ty === 'island' ? [90, 360] : LEVEL(ty) === 'wall' ? [30, 120] : LEVEL(ty) === 'tall' ? [45, 120] : ty === 'filler' ? [5, 30] : [15, 120];
  const modCode = (p, m) => { try { const mdl = E.Mfg && E.Mfg.model(p); const c = mdl && mdl.cabs.find(x => x.id === m.id || x.mid === m.id); return c ? c.code : m.id; } catch (e) { return m.id; } };
  function kitchenEdit(ops) {
    const p = S.project; if (!(p.modules || []).length) return { ok: false, error: 'No kitchen cabinets yet: plan the layout first with plan_kitchen_layout.' };
    // Reject malformed operations, including unknown fields, before touching geometry.
    if (!Array.isArray(ops) || !ops.length || ops.length > 24) return {ok:false,error:'ops must be a non-empty array of at most 24 operations'};
    const fields = {resize:['id','widthCm','depthCm'],remove:['id'],move:['id','byCm','x','y'],swap:['id','with'],add:['type','wall','widthCm'],setType:['id','type'],islandSeating:['id','side']};
    for (const op of ops) {
      if (!op || typeof op !== 'object' || Array.isArray(op) || !Object.hasOwn(fields,op.op) ||
          Object.keys(op).some(k=>k!=='op'&&!fields[op.op].includes(k))) return {ok:false,error:'Unknown kitchen operation or argument'};
      for (const key of ['id','with']) if(Object.hasOwn(op,key)&&(typeof op[key]!=='string'||!op[key].length||op[key].length>160)) return {ok:false,error:'Component ids must be non-empty strings'};
      for (const key of ['widthCm','depthCm','byCm','x','y']) if(Object.hasOwn(op,key)&&!Number.isFinite(op[key])) return {ok:false,error:key+' must be a finite number'};
      if (Object.hasOwn(op,'wall')&&!['N','S','E','W'].includes(op.wall)) return {ok:false,error:'Invalid kitchen wall'};
      if (op.op==='move' && Object.hasOwn(op,'byCm') && (Object.hasOwn(op,'x')||Object.hasOwn(op,'y'))) return {ok:false,error:'Choose relative or absolute movement, not both'};
    }
    const snap = E.clone(p.modules), e0 = errCount(p), done = [];
    const fail = why => { p.modules = snap; return { ok: false, error: why }; };
    for (const o of ops) {
      if (!o || typeof o !== 'object' || typeof o.op !== 'string') return fail('Each operation needs an op.');
      const find = id => p.modules.find(x => x.id === id);
      const m = o.id != null ? find(o.id) : null;
      if (o.id != null && !m) return fail('Unknown component id ' + String(o.id).slice(0, 40) + '. Use ids from modulePositionsCm.');
      const num = (v, a, b, what) => { if (!Number.isFinite(v)) throw Error(what + ' must be a number'); if (v < a || v > b) throw Error(what + ' must be between ' + a + ' and ' + b + ' cm'); return Math.round(v); };
      try {
        if (o.op === 'resize') { if (!m) return fail('resize needs id'); const [a, b] = RANGE(m.type); const w = num(o.widthCm, a, b, 'widthCm'); done.push(`${m.type} ${m.w}→${w} cm`); m.w = w; if (o.depthCm != null) { m.d = num(o.depthCm, m.type === 'island' ? 60 : 30, m.type === 'island' ? 130 : 70, 'depthCm'); } }
        else if (o.op === 'remove') { if (!m) return fail('remove needs id'); p.modules = p.modules.filter(x => x !== m); done.push('removed ' + m.type); }
        else if (o.op === 'move') { if (!m) return fail('move needs id'); if (o.x != null || o.y != null) { if (o.x != null) m.x = num(o.x, 0, p.room.L, 'x'); if (o.y != null) m.y = num(o.y, 0, p.room.W, 'y'); } else { const by = num(o.byCm, -1500, 1500, 'byCm'); if (m.rot % 180 === 0) m.x += by; else m.y += by; } done.push('moved ' + m.type); }
        else if (o.op === 'swap') { const b = find(o.with); if (!m || !b) return fail('swap needs id and with (two existing ids)'); const pa = { x: m.x, y: m.y, rot: m.rot, run: m.run }, pb = { x: b.x, y: b.y, rot: b.rot, run: b.run }; Object.assign(m, pb); Object.assign(b, pa);
          if (m.rot === b.rot && m.run === b.run && m.w !== b.w) { const first = (m.rot % 180 === 0 ? Math.min(pa.x, pb.x) : Math.min(pa.y, pb.y)), [l, r] = (m.rot % 180 === 0 ? m.x < b.x : m.y < b.y) ? [m, b] : [b, m]; if (m.rot % 180 === 0) { l.x = first; r.x = first + l.w; } else { l.y = first; r.y = first + l.w; } }
          done.push('swapped ' + m.type + ' and ' + b.type); }
        else if (o.op === 'add') { const ty = o.type; if (!KTYPES.includes(ty)) return fail('add type must be one of ' + KTYPES.join(', ') + ' (use change_island for islands)'); const wall = ['N', 'S', 'E', 'W'].includes(o.wall) ? o.wall : (p.modules.find(x => x.run && x.run !== 'I') || { run: 'N' }).run;
          const [a, b] = RANGE(ty), w = o.widthCm != null ? num(o.widthCm, a, b, 'widthCm') : ty === 'sink' ? 80 : ty === 'filler' ? 10 : 60; const n = { id: E.uid('m'), type: ty, w, d: E.MOD[ty].d, x: 0, y: 0, rot: 0, run: wall };
          const c = place(p, n, wall); if (!c) return fail('No free space for a ' + w + ' cm ' + ty + ' on the ' + wall + ' wall. Remove or narrow a cabinet first.'); p.modules.push(c); done.push('added ' + ty + ' ' + w + ' cm on ' + wall + ' wall'); }
        else if (o.op === 'setType') { if (!m) return fail('setType needs id'); if (!KTYPES.includes(o.type) || LEVEL(o.type) !== LEVEL(m.type)) return fail('setType must keep the same level (base, wall or tall)'); done.push(m.type + '→' + o.type); m.type = o.type; m.d = E.MOD[o.type].d; }
        else if (o.op === 'islandSeating') { if (!m || m.type !== 'island') return fail('islandSeating needs an island id'); if (!['N', 'S', 'E', 'W'].includes(o.side)) return fail('side must be N, S, E or W'); const f = E.fp(m), cx = f.x + f.w / 2, cy = f.y + f.h / 2; m.rot = ({ N: 0, W: 90, S: 180, E: 270 })[o.side]; const g = E.fp(m); m.x = Math.round(cx - g.w / 2); m.y = Math.round(cy - g.h / 2); done.push('island seating on ' + o.side + ' side'); }
        else return fail('Unknown op ' + String(o.op).slice(0, 30));
      } catch (err) { return fail(err.message); }
    }
    if (errCount(p) > e0) { const probs = errMsgs(p); p.modules = snap; return { ok: false, rolledBack: true, error: 'Refused: this breaks design rules (' + probs.join('; ') + '). The kitchen is unchanged.', problems: probs }; }
    p.manual = true;
    return { ok: true, changes: done, modules: p.modules.map(x => ({ id: x.id, code: modCode(p, x), type: x.type, widthCm: x.w, x: x.x, y: x.y, rot: x.rot, wall: x.run })), estimateJOD: E.quoteOf(p).empty ? null : E.total(p) };
  }
  const mine = () => (S.records || []).filter(r => r.kind === 'design' && r.project && r.session === S.session);
  E.AI13 = {
    kitchenEdit, place,
    /* positions and other direct edits: refused when they add design errors */
    guard: fn => inp => { const p = S.project, snap = E.clone(p.modules), e0 = errCount(p); let r; try { r = fn(inp); } catch (e) { p.modules = snap; return { ok: false, error: e.message }; } if (r && r.ok !== false && errCount(p) > e0) { const probs = errMsgs(p); p.modules = snap; return { ok: false, rolledBack: true, error: 'Refused: ' + probs.join('; '), problems: probs }; } return r; },
    addTools(tools, chips) {
      tools.push(
        { name: 'kitchen_edit', description: 'Edit kitchen cabinets by id (ids and positions are in modulePositionsCm). ops is a JSON array, applied together and validated; anything that collides or breaks a rule is refused and nothing changes. Operations: {op:"resize",id,widthCm,depthCm?}, {op:"remove",id}, {op:"move",id,byCm} (slides along its wall; or x,y in cm), {op:"swap",id,with} (exchange two units, e.g. move the fridge to the other end), {op:"add",type:"base"|"drawer"|"sink"|"dw"|"hob"|"corner"|"filler"|"tall"|"fridge"|"oven"|"wall"|"glass"|"hood"|"coffee",wall?:"N"|"S"|"E"|"W",widthCm?}, {op:"setType",id,type} (same level: e.g. base→drawer), {op:"islandSeating",id,side:"N"|"S"|"E"|"W"}. Use change_island to add, remove or resize the island.', inputSchema: { type: 'object', properties: { ops: { type: 'string', description: 'JSON array of operations' } }, required: ['ops'] },
          execute: inp => { let ops; try { ops = JSON.parse(inp.ops); } catch (e) { return { ok: false, error: 'ops must be a JSON array' }; } if (!Array.isArray(ops) || !ops.length || ops.length > 16) return { ok: false, error: 'ops must be a JSON array of 1 to 16 operations' }; chips.push(['k3', '', t('g.c.3d')]); return kitchenEdit(ops); } },
        { name: 'list_saved_designs', description: 'Designs saved earlier in this visit (reference, type, total). For a design from an earlier visit, ask the customer for its reference code (e.g. ELKA-AB12C).', inputSchema: { type: 'object', properties: {} },
          execute: () => ({ designs: mine().slice(-12).map(r => ({ ref: r.project.ref, type: r.type, totalJOD: r.total || null, savedAt: new Date(r.updated || r.created || Date.now()).toISOString().slice(0, 16) })) }) },
        { name: 'open_saved_design', description: 'Open a saved design for editing by its exact reference code. Further tools then edit it; the customer confirms before it replaces the current design.', inputSchema: { type: 'object', properties: { ref: { type: 'string' } }, required: ['ref'] },
          execute: inp => { const ref = String(inp.ref || '').trim().toUpperCase(); const r = (S.records || []).filter(x => x.kind === 'design' && x.project && String(x.project.ref || '').toUpperCase() === ref).pop(); if (!r) return { ok: false, error: 'No saved design with reference ' + ref.slice(0, 20) + '.' };
            S.project = E.migrateProject ? E.migrateProject(E.clone(r.project)) : E.clone(r.project); S.sel = null; S.undo = []; S.redo = []; S.w12s = null; S.fur = null; S.furEdit = null;
            if (r.editor) for (const k of ['fur', 'furEdit']) if (r.editor[k] != null) S[k] = E.clone(r.editor[k]);
            return { ok: true, opened: ref, summary: A.Tools.summary() }; } },
        { name: 'save_design', description: 'Save the current design to My designs after the changes are applied.', inputSchema: { type: 'object', properties: {} }, execute: () => ({ ok: true }) },
        { name: 'undo_last_ai_change', description: 'Undo the most recent design change made by the assistant (the customer asked to go back).', inputSchema: { type: 'object', properties: {} },
          execute: () => { const e = U.top(); if (!e) return { ok: false, error: 'There is no assistant change to undo.' }; if(sig()!==e.after)return {ok:false,error:'The design changed after this AI action; automatic undo would discard later edits.'}; Object.assign(S, structuredClone(e.before)); return { ok: true, undone: e.id, label: e.label }; } }
      );
    }
  };

  /* luggage and seasonal items share the deep top storage the wardrobe planner already provides */
  const tools13 = AI.tools;
  AI.tools = (list, chips) => tools13(list, chips).map(x => x.name !== 'wardrobe_plan' ? x : Object.assign({}, x, {
    description: x.description.replace('seasonal}', 'seasonal, luggage}') + ' luggage (suitcases) is stored with seasonal items on the top shelves.',
    execute: inp => { try { const p = JSON.parse(inp.profiles); if (Array.isArray(p)) p.forEach(o => { if (o && Number.isInteger(o.luggage)) { o.seasonal = (o.seasonal || 0) + o.luggage; delete o.luggage; } }); inp = Object.assign({}, inp, { profiles: JSON.stringify(p) }); } catch (e) { } return x.execute(inp); } }));

  /* ================= what the model is told (on top of the V9 designer brief) ================= */
  const prompt0 = AI.prompt;
  AI.prompt = () => prompt0() + `
CONSULTANT MANNER: sound like a warm, experienced ELKA designer, never a form. Vary your wording; never open with filler such as "Noted", "Great", "Sure" or "Certainly" twice in a row, and never repeat the customer's request back word for word. Understand indirect requests ("it feels cramped", "my mother can't reach the top", "something less shiny"), corrections ("actually keep the previous countertop") and budgets, and act on them. Remember earlier preferences in this conversation and keep them unless the customer changes them.
LANGUAGE: reply in the language of the customer's latest message: English, Modern Standard Arabic, or Jordanian Arabic when they speak it (e.g. "بدّي", "هيك", "شو", "كتير"). Keep measurements as digits.
SAFE CHANGES: you change the design only through the tools. A result with rejected:true or ok:false means the design is unchanged: say so plainly, give the reason in simple words, and offer one or two alternatives that would work. Cabinet ids come from modulePositionsCm; wardrobe ids come from editablePiece; never invent ids. Changes that remove cabinets or storage, replace a layout, or raise the price noticeably are shown to the customer to confirm before they are applied: describe them as prepared, not done. If the customer wants to go back, use undo_last_ai_change.
PRIVACY: this conversation may be processed by a free external AI service. Never ask for or repeat names, phone numbers, e-mail or home addresses; offer request_consultation instead.
VOICE: replies may be read aloud: keep them short (2–4 sentences), natural, without lists unless asked.`;

  /* ================= compact, honest status ================= */
  const chipInfo = () => {
    const md = A.modeOn(), prov = E.CAP.local && E.CAP.local.provider;
    if (reviewInterrupted()) return { st: P.state === 'quota' ? 'quota' : 'off', title: t(P.state === 'quota' ? 'ai15.usage.pausedQuota' : 'ai15.usage.paused'), sub: usageText() };
    if (md === 'local' && E.CAP.local?.platform) return { st: 'on', title: t('ai14.available'), sub: P.reviewMode ? usageText() : t('ai9.lbl.gen') };
    if (md === 'local' && P.state === 'connected') return { st: 'on', title: t('ai13.st.connected', { p: P.label() }), sub: t('ai9.lbl.gen') + (P.model ? ' · ' + esc(P.model) : '') };
    if (md === 'local') return { st: 'on', title: t('ai13.st.connected', { p: prov === 'gemini' ? 'Gemini' : t('ai13.showroomAI') }), sub: t('ai9.lbl.gen') };
    if (md === 'claude') return { st: 'on', title: t('ai13.st.connected', { p: 'Claude' }), sub: t('ai9.lbl.gen') };
    const fb = t('ai13.sub.fb');
    if (P.state === 'connecting') return { st: 'wait', title: publicCustomerMode() ? t('ai14.customer.connecting') : t('ai13.st.connecting', { p: 'Gemini' }), sub: fb };
    if (P.state === 'quota') return { st: 'quota', title: t('ai13.st.quota'), sub: t('ai13.st.guided') + ' · ' + fb };
    if (P.state === 'connected' && S.aiModeChosen) return { st: 'off', title: t('ai13.st.guided'), sub: fb + ' · ' + t('ai13.sub.available', { p: P.label() }) };
    if (P.state === 'offline' && P.relay()) return { st: 'off', title: t('ai13.st.guided'), sub: t(publicCustomerMode() ? 'ai14.customer.down' : 'ai13.sub.down') + ' · ' + fb };
    return { st: 'off', title: t('ai13.st.guided'), sub: fb };
  };
  AI.banner = () => { const c = chipInfo(); return `<p id="ai9-state" class="ai9s ai13chip st-${c.st}"><button type="button" class="ai13c" data-act="ai13chip" aria-haspopup="dialog" aria-label="${esc(t('ai13.chipL'))}"><i class="dot" aria-hidden="true"></i><b>${c.title}</b><span class="ai9k">${c.sub}</span></button></p>`; };
  function paintChips() { const n = document.getElementById('ai9-state'); if (n) n.outerHTML = AI.banner(); document.querySelectorAll('[data-ai13-mini]').forEach(el => { const c = chipInfo(); el.className = 'ai13mini st-' + c.st; el.innerHTML = `<i class="dot" aria-hidden="true"></i>${c.title}`; }); }
  E.AI13.chipInfo = chipInfo; E.AI13.paintChips = paintChips;
  const REASONS = ['not_configured', 'key_rejected', 'model_unavailable', 'quota', 'provider_unavailable', 'offline', 'timeout', 'region', 'access', 'session', 'origin', 'local_down', 'rate'];
  ACT.ai13chip = () => {
    const c = chipInfo(), md = reviewInterrupted() ? 'paused' : A.modeOn(), can = !!E.CAP.local || !!E.CAP.sample;
    const why = P.reason && (P.state !== 'connected' || reviewInterrupted()) ? `<p class="help">${P.reviewMode ? t('ai15.error.' + (['quota','local_global_quota','local_visitor_quota','local_provider_quota','provider_quota','local_session_rate','provider_rate','rate','timeout','offline','provider_unavailable','review_required','origin','access','session'].includes(P.reason) ? (P.reason === 'quota' ? 'local_global_quota' : P.reason) : 'other')) : publicCustomerMode() ? t(P.reason === 'quota' || P.reason === 'rate' ? 'ai14.customer.quota' : 'ai14.customer.guided') : t('ai13.reason.' + (REASONS.includes(P.reason) ? P.reason : 'other'))}</p>` : '';
    E.modal(`<h3 class="mdl-t">${t('ai13.sheetT')}</h3><p class="ai13chip st-${c.st} big"><span class="ai13c"><i class="dot"></i><b>${c.title}</b><span class="ai9k">${c.sub}</span></span></p>${why}
      <p>${md === 'paused' ? t('ai15.usage.explicitChoice') : md === 'guided' ? t('ai13.about.guided') : publicCustomerMode() && E.CAP.local?.platform ? t('ai14.customer.about') : P.provider === 'gemini' && md === 'local' ? t('ai13.about.gemini') : t('ai13.about.ai')}</p>
      <div class="seg ai13seg" role="radiogroup" aria-label="${t('ai.mode')}"><button role="radio" aria-checked="${md !== 'guided'}" class="${md !== 'guided' ? 'on' : ''}" data-act="ai13mode" data-v="ai" ${can ? '' : 'disabled'}>${E.CAP.local ? P.label() : E.CAP.sample ? 'Claude' : publicCustomerMode() ? 'ELKA AI' : 'Gemini'}</button><button role="radio" aria-checked="${md === 'guided'}" class="${md === 'guided' ? 'on' : ''}" data-act="ai13mode" data-v="guided">${t('ai13.st.guided')}</button></div>
      ${usagePanel()}<p class="help">${t('ai13.limits')}</p>
      <div class="row end wrap">${P.relay() || (E.ENV && E.ENV.mode === 'local') ? `<button class="btn ghost" data-act="ai13retry">${t('ai13.retry')}</button>` : ''}${publicCustomerMode() || (E.ENV?.mode === 'local' && !staffOK()) ? '' : `<a class="btn quiet" href="#aisetup" data-act="mclose">${t('ai13.setup')}</a>`}<button class="btn" data-act="mclose">${t('close')}</button></div>`, 'small');
  };
  ACT.ai13retry = () => { E.closeModal(); E.providerReady = E.checkProvider(); };
  ACT.ai13mode = el => {
    E.closeModal();
    const refreshMode = () => { if (S.route === 'welcome') after(); else E.render(); };
    if (el.dataset.v === 'guided') { S.aiMode = 'guided'; S.aiModeChosen = true; S.chat.push({ id: E.uid('c'), role: 'assistant', src: 'system', text: t('ai13.switchedGuided') }); refreshMode(); return; }
    if (E.CAP.local) { S.aiModeChosen = false; S.aiMode = 'local'; P.ensureConsent().then(ok => { if (ok) S.chat.push({ id: E.uid('c'), role: 'assistant', src: 'system', text: t('ai13.switchedAI', { p: P.label() }) }); refreshMode(); }); return; }
    if (E.CAP.sample && ACT['ai-mode']) ACT['ai-mode']({ dataset: { v: 'claude' } });
  };

  /* the conversation screen: one compact status row instead of a mode switch, a notice and a banner */
  const compact = html => {
    let h = html.replace(/<details class="ws-note">[\s\S]*?<\/details>/, '');
    h = h.replace(/(<header class="ws-head">[\s\S]*?)<div class="seg sm" role="radiogroup"[^>]*>[\s\S]*?<\/div>(\s*<\/header>)/, (m, a, b) => a + `<button type="button" class="ai13mini" data-ai13-mini data-act="ai13chip"></button>` + b);
    const vm = h.match(/<div class="vmode ws-vmode"[\s\S]*?<\/div>/), ch = h.match(/<p id="ai9-state"[\s\S]*?<\/p>/);
    if (ch) { if (vm) h = h.replace(vm[0], ''); h = h.replace(ch[0], `<div class="ai13bar">${ch[0]}${vm ? vm[0] : ''}</div>`); }
    return h;
  };
  ['studio', 'ai', 'kitchen'].forEach(r => {
    const v0 = E.views[r]; if (v0) E.views[r] = () => { let h = v0(); if (!h.includes('id="ai9-state"')) h = h.replace('<div class="log" id="chatlog"', () => AI.banner() + '<div class="log" id="chatlog"'); return compact(h); };
    const a0 = E.after[r]; E.after[r] = () => { if (a0) a0(); paintChips(); };
  });

  /* ================= message cards: confirmation, undo, rejections ================= */
  // Budget evidence is a snapshot attached by the deterministic engine.
  // Never fill historical cards with the current live project's prices/preferences.
  const validJod = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
  const budgetAmount = value => validJod(value) ? esc(money(value)) : '—';
  const preferenceFields = {
    cabMat:'cabinet', cabinetMaterial:'cabinet', mat:'furnitureFinish', furniture:'furnitureDesign', counterMat:'counter', countertopMaterial:'counter',
    handle:'handle', colour:'colour', cabinetColour:'colour', layout:'layout', island:'island',
    islandWanted:'island', islandMin:'islandSize', islandSize:'islandSize', islandLengthCm:'islandSize',
    storage:'storage', style:'style', drawers:'drawers', appliances:'appliances', room:'room',
    roomLengthCm:'room', roomWidthCm:'room', ceilingHeightCm:'room', noIsland:'noIsland',
    'lighting.plinth':'plinth', 'lighting.inside':'interiorLight', 'lighting.pendants':'pendants'
  };
  const preferenceLabel = (key, furniture = false) => {
    const kind = Object.hasOwn(preferenceFields,key) ? preferenceFields[key] : 'other';
    return t('ai15.budget.field.' + (furniture && kind==='cabinet' ? 'furnitureFinish' : furniture && kind==='colour' ? 'furnitureColour' : kind));
  };
  const preferenceValue = (field, value) => {
    const kind = Object.hasOwn(preferenceFields,field) ? preferenceFields[field] : 'other';
    if (typeof value === 'boolean') return t(value ? 'yes' : 'no');
    if (typeof value === 'number' && Number.isFinite(value)) return kind === 'islandSize' || kind === 'room' ? value + ' cm' : String(value);
    if (typeof value !== 'string' || !value) return '—';
    if (kind === 'cabinet' || kind === 'counter' || kind === 'furnitureFinish') { const m = E.MATERIALS?.find(x => x.id === value); if (m) return E.L(m.name); }
    if (kind === 'handle') { const h = E.HANDLES?.find(x => x.id === value); if (h) return E.L(h.name); }
    if (kind === 'colour') { const c = E.COLOURS?.find(x => x.id === value); if (c) return E.L(c.name); }
    if (kind === 'layout' && ['L','U','straight','galley','island','peninsula'].includes(value)) return t('lay.'+value);
    // Bounded engine-provided values are text, never executable HTML.
    return value.slice(0,80);
  };
  const budgetCard = m => {
    const b = m.budgetReview;
    if (!b || !validJod(b.targetJOD) || b.targetJOD <= 0 || !validJod(b.estimateJOD)) return '';
    const livePending = m.confirm && S.aiPending?.msgId === m.id;
    const unapplied = livePending || !!(m.confirm && m.confirm.done !== 'applied') || (!m.confirm && b.requiresApproval === true) || m.src === 'system' || !!m.note;
    const heading = t(unapplied ? 'ai15.budget.proposed' : 'ai15.budget.actual');
    const over = validJod(b.gapJOD) && b.gapJOD > 0;
    const within = validJod(b.gapJOD) && b.gapJOD === 0 && b.estimateJOD <= b.targetJOD;
    const furniture = (m.engineResult?.furniture && !m.engineResult.modules) ||
      (Array.isArray(b.alternatives) && b.alternatives.some(a=>Array.isArray(a?.changes)&&a.changes.some(c=>c?.pieceId)));
    const locked = Array.isArray(b.locked) ? [...new Set(b.locked.filter(k=>typeof k === 'string').map(k=>preferenceLabel(k,furniture)))] : [];
    const selected = Array.isArray(b.changes) ? b.changes.filter(c=>c&&typeof c.field==='string').slice(0,10) : [];
    const changeLine = c => `<li>${esc(preferenceLabel(c.field,!!c.pieceId||furniture))}: ${esc(preferenceValue(c.field,c.from))} → ${esc(preferenceValue(c.field,c.to))}</li>`;
    const alternatives = Array.isArray(b.alternatives) ? b.alternatives.filter(a=>a && validJod(a.estimateJOD) && Array.isArray(a.changes) && a.changes.length).slice(0,3) : [];
    return `<section class="ai15-budget ${over ? 'over' : within ? 'within' : ''}" aria-label="${esc(heading)}">
      <b>${heading}</b><p class="ai15-budget-own">${t('ai15.budget.demonstration')}</p>
      <dl><div><dt>${t(b.costGoal?'ai15.budget.costTarget':'ai15.budget.target')}</dt><dd>${budgetAmount(b.targetJOD)}</dd></div>
      <div><dt>${t('ai15.budget.estimate')}</dt><dd>${budgetAmount(b.estimateJOD)}</dd></div>
      ${livePending && validJod(b.beforeJOD) && b.beforeJOD>0 ? `<div><dt>${t('ai15.budget.current')}</dt><dd>${budgetAmount(b.beforeJOD)}</dd></div>` : ''}
      ${b.costGoal&&validJod(b.customerBudgetJOD)?`<div><dt>${t('ai15.budget.target')}</dt><dd>${budgetAmount(b.customerBudgetJOD)}</dd></div>`:''}
      ${over ? `<div class="gap"><dt>${t(b.costGoal?'ai15.budget.costOver':'ai15.budget.over')}</dt><dd>${budgetAmount(b.gapJOD)}</dd></div>` : within ? `<div class="gap"><dt>${t(b.costGoal?'ai15.budget.costWithin':'ai15.budget.within')}</dt><dd>✓</dd></div>` : ''}
      ${validJod(b.minimumJOD) && over ? `<div><dt>${t('ai15.budget.minimum')}</dt><dd>${budgetAmount(b.minimumJOD)}</dd></div>` : ''}</dl>
      ${locked.length ? `<p><b>${t('ai15.budget.locked')}</b></p><ul class="ai15-budget-locks">${locked.map(k=>`<li>${esc(k)}</li>`).join('')}</ul>` : ''}
      ${selected.length ? `<div class="ai15-budget-alts"><b>${t(unapplied ? 'ai15.budget.selectedProposed' : 'ai15.budget.selectedApplied')}</b><ul>${selected.map(changeLine).join('')}</ul></div>` : ''}
      ${alternatives.length ? `<div class="ai15-budget-alts"><b>${t('ai15.budget.alternatives')}</b><ol>${alternatives.map(a=>`<li><b>${budgetAmount(a.estimateJOD)}</b>${validJod(a.savingsJOD) && a.savingsJOD>0 ? ` <span>${esc(t('ai15.budget.savings',{amount:money(a.savingsJOD)}))}</span>` : ''}<ul>${a.changes.filter(c=>c&&typeof c.field==='string').slice(0,8).map(changeLine).join('')}</ul>${a.requiresRelaxation?'<p class="help">'+esc(S.lang==='ar'?'يتطلب تغيير اختيار سابق بموافقتك.':'Requires your approval to change a stated preference.')+'</p>':''}</li>`).join('')}</ol><p class="help">${t('ai15.budget.altHint')}</p>${livePending ? `<p class="help">${t('ai15.budget.altConfirmHint')}</p>` : ''}</div>` : over ? `<p class="help">${t('ai15.budget.noCandidate')}</p>` : ''}
    </section>`;
  };
  const mc0 = E.msgCards;
  E.msgCards = m => {
    let h = mc0 ? mc0(m) : '';
    if (!m.pending && m.src === 'system' && m.errorCode) {
      const safeCodes = ['quota', 'rate', 'offline', 'timeout', 'provider_unavailable', 'not_configured', 'key_rejected', 'model_unavailable', 'region', 'access', 'session', 'origin', 'declined', 'invalid_response', 'blocked', 'invalid_proposal', 'too_many_steps', 'invalid_request', 'private_project', 'request_too_large', 'provider_busy', 'provider_quota', 'model_paid_only', 'review_required', 'local_global_quota', 'local_visitor_quota', 'local_provider_quota', 'local_session_rate', 'provider_rate'];
      const code = safeCodes.includes(m.errorCode) ? m.errorCode : 'other';
      const copyCode = P.reviewMode && code === 'quota' ? 'local_global_quota' : code;
      h += `<div class="ai15-error" role="status"><b>${t('ai15.error.title')}</b><p>${t('ai15.error.' + copyCode)}</p>${['invalid_proposal','invalid_request','invalid_response','too_many_steps'].includes(code) ? `<p class="help">${t('ai15.budget.rejectedHint')}</p>` : ''}<small>${esc(code)}${/^[a-z_]{1,40}$/.test(m.responseReason||'')?' · '+esc(m.responseReason):''}${/^[a-f0-9-]{36}$/i.test(m.requestId||'')?' · '+esc(m.requestId):''}</small><button type="button" class="btn ghost sm" data-act="ai13chip" aria-haspopup="dialog">${t('ai15.error.options')}</button></div>`;
    }
    h += budgetCard(m);
    if (m.rejected && m.rejected.length) h += `<div class="ai13rej"><b>${t('ai13.rejT')}</b><ul>${m.rejected.map(r => `<li>${esc(r.why)}</li>`).join('')}</ul><small>${t('ai13.rejNote')}</small><p class="help">${t('ai15.budget.rejectedHint')}</p></div>`;
    if (m.note) h += `<div class="ai13note"><p>${t('ai13.note.' + m.note)}${m.problems && m.problems.length ? ': ' + esc(m.problems.join('; ')) : ''}</p>${m.note==='refused' ? `<p class="help">${t('ai15.budget.rejectedHint')}</p>` : ''}</div>`;
    if (m.confirm) {
      const live = S.aiPending && S.aiPending.msgId === m.id;
      h += `<div class="ai13confirm${live ? ' live' : ''}"><b>${live ? t('ai13.pendingT') : t('ai13.done.' + (m.confirm.done || 'superseded'))}</b>${live ? `<p>${esc(reasonText(m.confirm.reasons, m.confirm))}</p><p class="help">${t('ai15.budget.confirmHint')}</p><div class="row wrap"><button class="btn sm" data-act="ai13apply">${t('ai13.apply')}</button><button class="btn ghost sm" data-act="ai13keep">${t('ai13.keep')}</button></div><small>${t('ai13.sayYes')}</small>` : ''}</div>`;
    }
    const top = U.top();
    if (m.aiUndo && top && top.id === m.aiUndo) h += `<div class="row ai13undo"><button class="btn quiet sm" data-act="ai13undo" data-id="${m.aiUndo}">${E.ic('undo')}${t('ai13.undoL')}</button></div>`;
    const rd = U.redo[U.redo.length - 1];
    if (m.aiRedo && rd && rd.id === m.aiRedo) h += `<div class="row ai13undo"><button class="btn quiet sm" data-act="ai13redo" data-id="${m.aiRedo}">${t('ai13.redoL')}</button></div>`;
    return h;
  };

  /* ================= staff setup and the live self-test ================= */
  if (!E.ROUTES.includes('aisetup')) E.ROUTES.push('aisetup');
  // The static demo staff PIN is deliberately not treated as staff authorization
  // in public mode. Legacy and the authenticated showroom-server setup are retained.
  const staffOK = () => !publicCustomerMode() && !!(S.staff?.authed && (E.ENV?.mode !== 'local' || S.staff.user));
  const canConnect = () => !publicCustomerMode() && ((E.ENV?.mode !== 'local' && !!CFG.relay) || staffOK());
  const setupText = (en, ar) => S.lang === 'ar' ? ar : en;
  E.views.aisetup = () => {
    if (publicCustomerMode()) {
      return `<section class="band ai13setup"><div class="page-h"><h1>${t('ai14.customer.status')}</h1><p class="mute">${t('ai14.customer.auto')}</p></div>
        <div class="panel"><p id="designMode" role="status" aria-live="polite">${esc(homeLine())}</p>
          <div class="row wrap"><a class="btn" href="#studio">${setupText('Open studio', 'افتح الاستوديو')}</a><button class="btn ghost" data-act="ai13retry">${t('ai13.retry')}</button></div>
          ${usagePanel()}<p class="help">${t('ai13.limits')}</p></div></section>`;
    }
    const relay = ls.get('elka.ai13.relay') || '', c = chipInfo(), res = E.AI13.results || [];
    return `<section class="band ai13setup"><div class="page-h"><h1>${t('ai13.setupT')}</h1><p class="mute">${t('ai13.setupSub')}</p></div>
      <div class="panel"><p class="ai13chip st-${c.st} big"><span class="ai13c"><i class="dot"></i><b>${c.title}</b><span class="ai9k">${c.sub}</span></span></p>
        <dl class="ai13dl"><dt>${t('ai13.relayFile')}</dt><dd><code>${esc(CFG.relay || '—')}</code></dd><dt>${t('ai13.relayUsed')}</dt><dd><code>${esc(P.relay() || (E.ENV && E.ENV.mode === 'local' ? (E.ENV.api || '/api') : '—'))}</code></dd><dt>${t('ai13.model')}</dt><dd>${esc(P.model || '—')}${P.lastModel && P.lastModel !== P.model ? ' (' + t('ai13.lastReply') + ' ' + esc(P.lastModel) + ')' : ''}</dd><dt>${t('ai13.checked')}</dt><dd>${P.checkedAt ? new Date(P.checkedAt).toLocaleTimeString() : '—'}</dd><dt>${t('ai13.lastOk')}</dt><dd>${P.lastOkAt ? new Date(P.lastOkAt).toLocaleTimeString() : '—'}</dd></dl>
        ${canConnect() ? `<form id="ai13form" class="ai13form">
          ${CFG.isolated !== true && E.ENV?.mode !== 'local' && !CFG.relay && staffOK() ? `<label class="fld"><span>${t('ai13.relayDevice')}</span><input id="ai13relay" inputmode="url" autocomplete="off" spellcheck="false" value="${esc(relay)}"></label>` : ''}
          ${P.relay() ? `<label class="fld"><span>${t('ai13.access')}</span><input id="ai13access" type="password" maxlength="256" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="go" required></label>` : ''}
          <p class="help">${P.relay() ? setupText('Enter the showroom code only. It stays in this tab’s session. Use fictional design details for Gemini testing.', 'أدخل رمز المعرض فقط. يُحفظ في جلسة علامة التبويب هذه. استخدم بيانات تصميم افتراضية لاختبار Gemini.') : setupText('Check the showroom AI connection. Use fictional details for testing.', 'تحقق من اتصال ذكاء المعرض. استخدم بيانات افتراضية للاختبار.')}</p>
          <div class="row wrap"><button class="btn" type="submit">${P.relay() ? setupText('Connect Gemini', 'اتصل بـ Gemini') : setupText('Check connection', 'تحقق من الاتصال')}</button>
          <button class="btn ghost" type="button" data-act="ai13ping"${E.CAP.local ? '' : ' disabled'}>${t('ai13.ping')}</button>
          <button class="btn ghost" type="button" data-act="ai13disconnect">${setupText('Disconnect', 'قطع الاتصال')}</button>
          ${staffOK() ? `<button class="btn ghost" type="button" data-act="ai13selftest"${E.CAP.local ? '' : ' disabled'}>${t('ai13.selftest')}</button>` : ''}
          <a class="btn quiet" href="#studio">${setupText('Open studio', 'افتح الاستوديو')}</a></div></form>` : `<p class="help">${t('ai13.staffOnly')} <a href="#staff">${t('ai13.signIn')}</a></p>`}
        <p id="ai13out" class="ai13out" role="status" aria-live="polite">${esc(E.AI13.pingText || '')}</p></div>
      ${res.length ? `<div class="panel"><h2>${t('ai13.resultsT')}</h2><p class="mute">${esc(E.AI13.resultsMeta || '')}</p><ol class="ai13res">${res.map(r => `<li class="${r.ok ? 'ok' : r.skip ? 'skip' : 'bad'}"><b>${esc(r.name)}</b> — ${r.ok ? 'PASS' : r.skip ? 'NOT RUN' : 'FAIL'} <small>${esc(r.kind)}</small><br><span class="mute">${esc(r.detail || '')}</span></li>`).join('')}</ol><button class="btn ghost sm" data-act="ai13copy">${t('ai13.copy')}</button></div>` : ''}
    </section>`;
  };
  let setupBusy = false;
  E.after.aisetup = () => {
    $('#ai13form')?.addEventListener('submit', async event => {
      event.preventDefault();
      if (!canConnect() || setupBusy) return;
      const field = $('#ai13relay');
      const v = (field?.value || '').trim().replace(/\/+$/, '');
      if (field && v && !RELAY_RX.test(v)) { $('#ai13out').textContent = t('ai13.badRelay'); return; }
      if (field && CFG.isolated !== true && !CFG.relay) ls.set('elka.ai13.relay', v);
      const input = $('#ai13access');
      if (input) {
        const code = input.value.trim();
        if (!code || /[\r\n]/.test(code) || !/^[\x20-\x7e]+$/.test(code)) {
          $('#ai13out').textContent = setupText('Enter a valid showroom code.', 'أدخل رمز معرض صالحًا.');
          return;
        }
        ss.set(ACCESS, JSON.stringify({ relay: P.relay(), code }));
        input.value = '';
      }
      E.AI13.pingText = '';
      setupBusy = true;
      event.submitter.disabled = true;
      $('#ai13out').textContent = t('ai13.checking');
      try {
        E.providerReady = E.checkProvider();
        await E.providerReady;
        if (E.CAP.local?.provider === 'gemini') { S.aiModeChosen = false; S.aiMode = 'local'; }
        else if (P.reason === 'access') ss.set(ACCESS, null);
        E.AI13.pingText = E.CAP.local ? setupText('Connection verified. Send a test message to verify inference.', 'تم التحقق من الاتصال. أرسل رسالة اختبار للتحقق من الاستجابة.') : t('ai13.reason.' + (REASONS.includes(P.reason) ? P.reason : 'other'));
      } finally {
        setupBusy = false;
        if (S.route === 'aisetup') E.render();
      }
    });
  };
  ACT.ai13disconnect = async () => {
    if (!canConnect() || setupBusy) return;
    ss.set(ACCESS, null);
    ss.set('elka.ai13.consent', null);
    P.consented = false; P.platformConsented = false; ss.set('elka.ai14.platform-consent', null);
    E.AI13.pingText = '';
    E.CAP.local = null;
    E.providerReady = E.checkProvider();
    await E.providerReady;
    if (S.route === 'aisetup') E.render();
  };
  /* a genuine end-to-end check: one tiny real request through the relay to Gemini */
  ACT.ai13ping = async () => {
    if (!canConnect()) return;
    const out = $('#ai13out'); if (!E.CAP.local) { if (out) out.textContent = t('ai13.notConnected'); return; }
    if (!(await P.ensureConsent())) return;
    if (out) out.textContent = t('ai13.pinging');
    const t0 = Date.now();
    try {
      const r = await fetch(E.CAP.local.api + '/agent/chat', { method: 'POST', credentials: P.credentials(E.CAP.local.api), redirect: 'error', headers: Object.assign({ 'Content-Type': 'application/json' }, E.CAP.local.relay ? P.headers() : {}), body: JSON.stringify({ messages: [{ role: 'system', content: 'Reply with exactly: ELKA OK' }, { role: 'user', content: 'Connection test' }], tools: [], cloudConsent: E.CAP.local.platform && P.platformConsented ? 'v14-multi-v1' : undefined }), signal: AbortSignal.timeout(E.CAP.local.platform ? 90000 : 60000) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || typeof j.message?.content !== 'string' || !j.message.content.trim()) throw Object.assign(Error(j.error || 'HTTP ' + r.status), { code: j.code || 'provider_unavailable' });
      P.ok(); if (j.model) P.lastModel = j.model;
      E.AI13.pingText = t('ai13.pingOk', { m: j.model || P.model, ms: Date.now() - t0, r: String(j.message.content || '').slice(0, 60) });
    } catch (e) { E.AI13.pingText = t('ai13.pingBad', { c: e.code || e.message }); if (e.code === 'quota') P.fail('quota'); }
    if (out) out.textContent = E.AI13.pingText;
  };
  ACT.ai13copy = () => { if (!staffOK()) return; const txt = (E.AI13.resultsMeta || '') + '\n' + (E.AI13.results || []).map((r, i) => `${i + 1}. ${r.name}: ${r.ok ? 'PASS' : r.skip ? 'NOT RUN' : 'FAIL'} (${r.kind}) ${r.detail || ''}`).join('\n'); try { navigator.clipboard.writeText(txt); E.toast(t('ai13.copied')); } catch (e) { } };
  ACT.ai13selftest = () => { if (staffOK() && E.AI13.selfTest) E.AI13.selfTest(); };

  /* a new visitor in the showroom starts with no consent, no pending proposal and no undo history from the last one */
  if (E.Kiosk) { const r0 = E.Kiosk.reset.bind(E.Kiosk); E.Kiosk.reset = function () { P.consented = false; P.platformConsented = false; ss.set('elka.ai14.platform-consent', null); ss.set('elka.ai13.consent', null); S.aiPending = null; U.stack = []; U.redo = []; if (!E.CAP.local) S.aiMode = 'guided'; S.aiModeChosen = false; return r0(); }; }

  // the first check, now that the relay configuration is known
  E.providerReady = E.checkProvider();
})(window.ELKA);
