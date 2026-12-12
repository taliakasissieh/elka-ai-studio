/* ELKA AI V7 — the agent runtime.
   One customer request becomes a short plan of real tool steps (understand → check the room → evaluate layouts →
   check walkways and collisions → materials → estimate → budget → 3D), executed in order with the same deterministic
   engines as the rest of the app. Each step is shown while it actually runs; nothing is delayed for effect.
   In the guided (scripted) mode the planner is rules, not a language model, and it says so.
   Customer locks ("don't change the island", "keep the walnut") are respected by every automatic change.
   Nothing consequential (booking, order, discount, production, messages) is ever executed from here. */
(function (E) {
  'use strict';
  const S = E.S, t = (k, v) => E.t(k, v), L = o => E.L(o), money = n => E.m(n), esc = E.esc;
  const A = E.Agent, send0 = A.send, Tools = A.Tools;
  const R = E.Run = { last: { n: '', at: 0 }, running: false };
  const isK = p => p.type === 'kitchen' || p.type === 'full';
  const frame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
  const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const locks = p => (p.locks = p.locks || {});
  const hasIsl = q => q.modules.some(m => m.type === 'island' && !m.pen);
  const islW = q => (q.modules.find(m => m.type === 'island' && !m.pen) || {}).w || 0;

  const RX = R.RX = {
    lockIsland: /(?:don'?t|do not|never|please don'?t) (?:change|touch|remove|move|resize|alter) (?:the |my )?island|keep (?:the |my )?island(?: as it is| the same)?|leave (?:the |my )?island|لا (?:تغير|تغيّر|تشيل|تحرك)(?:ي)? (?:ال)?جزيرة|خلي (?:ال)?جزيرة|خلّي (?:ال)?جزيرة|اترك (?:ال)?جزيرة/i,
    lockCab: /keep (?:the |my )?(?:walnut|oak|ash|fumed oak|lacquer|white|cream|fronts?|cabinets?(?: colou?r)?|doors?|colou?r|finish)|خل(?:ي|ّي) (?:ال)?(?:جوز|سنديان|خزائن|واجهات|لون)/i,
    lockTop: /keep (?:the |my )?(?:counter ?tops?|worktops?|tops?|marble|quartz|granite|porcelain)|خل(?:ي|ّي) (?:ال)?(?:سطح|رخام|كوارتز)/i,
    lockLayout: /keep (?:the |my )?layout|don'?t change (?:the )?layout|خل(?:ي|ّي) (?:ال)?(?:مخطط|توزيع)|لا تغير(?:ي)? (?:ال)?(?:مخطط|توزيع)/i,
    unlock: /unlock|you can change (?:the )?(?:island|layout|fronts|countertop)|غير(?:ي)? (?:ال)?جزيرة عادي/i,
    changeTop: /(?:change|swap|different|another|new|other) (?:the )?(?:counter ?top|worktop)|(?:counter ?top|worktop) (?:in|to) something (?:else|different)|غير(?:ي)? (?:ال)?(?:سطح|رخام)|سطح (?:ثاني|آخر|مختلف)/i,
    another: /(?:another|different|other|alternative|new) (?:kitchen )?(?:layout|arrangement|plan)|show me (?:another|a different|other) (?:design|option|kitchen)|try (?:a )?different layout|مخطط (?:ثاني|آخر|تاني|مختلف)|توزيع (?:ثاني|آخر|مختلف)|تصميم (?:ثاني|آخر|تاني)/i,
    inside: /from (?:the )?inside|inside view|look(?:s)? like (?:from|inside)|eye[- ]level|standing in (?:it|the kitchen)|as if i(?:'m| am) (?:standing|inside)|من (?:ال)?داخل|كأني (?:واقف|جوا)|على مستوى النظر/i,
    storageCap: /(?:more|extra|additional|add(?:ing)?) storage.{0,40}(?:without|not|no|but not) (?:increas|rais|go(?:ing)? over|chang|add)[a-z]* (?:the |my )?(?:budget|price|cost|total|estimate)|(?:زيد|زوّد|زود|أضف|ضيف|ضيّف|بدي) (?:ال)?(?:تخزين|خزائن).{0,30}(?:بدون|بلا|من غير|دون)|(?:تخزين|خزائن) (?:أكثر|اكثر|زيادة).{0,30}(?:بدون|بلا|من غير|دون) (?:ما )?(?:ي?زيد|زيادة|نزيد|تزيد) (?:ال)?(?:سعر|ميزانية|تكلفة)/i,
    islandTalk: /island|جزيرة/i, sameIsland: /(?:same|current|this|exact)\s+(?:size|width|island)|island\s+(?:as it is|the same|unchanged)|(?:don'?t|do not|never)\s+(?:change|touch|resize|shrink)\s+(?:the |my )?island|نفس (?:حجم|مقاس) (?:ال)?جزيرة|(?:ال)?جزيرة (?:كما هي|بنفس)|لا (?:تغير|تغيّر|تصغر|تصغّر) (?:ال)?جزيرة/i, explicitIsland: /(?:remove|delete|bigger|larger|smaller|resize|move|change|no|without) (?:the |an |my )?island|island (?:bigger|larger|smaller)|(?:شيل|كبر|صغر|غير|بدون|بلا) (?:ال)?جزيرة/i,
    dims: /(\d+(?:[.,]\d+)?)\s*(m|cm|metres?|meters?|متر|م|سم)?\s*(?:x|×|by|\*|في|ب)\s*(\d+(?:[.,]\d+)?)/i,
    kitchenish: /kitchen|مطبخ|island|جزيرة|cabinet|خزائن|countertop|سطح/i
  };

  /* ================= locks respected by every automatic change ================= */
  const oc0 = E.optionCandidates;
  if (oc0) E.optionCandidates = p => { const lk = (p && p.locks) || {}; let C = oc0(p); if (lk.cabMat) C = C.filter(c => c.cfg.cabMat === p.cabMat); if (lk.counterMat) C = C.filter(c => c.cfg.counterMat === p.counterMat); if (lk.handle) C = C.filter(c => c.cfg.handle === p.handle); return C; };
  const step0 = Tools.step;
  Tools.step = dir => {
    const p = S.project, lk = locks(p), keep = { cabMat: p.cabMat, colour: p.colour, counterMat: p.counterMat, handle: p.handle };
    const r = step0(dir); if (!r) return r;
    if (lk.cabMat) { p.cabMat = keep.cabMat; p.colour = keep.colour; } if (lk.counterMat) p.counterMat = keep.counterMat; if (lk.handle) p.handle = keep.handle;
    if (lk.cabMat || lk.counterMat || lk.handle) { r.after = E.quoteOf(p).total; r.cab = L(E.mat(p.cabMat).name); r.top = E.mat(p.counterMat) ? L(E.mat(p.counterMat).name) : ''; }
    return r;
  };
  const setLocks = (p, s) => {
    const lk = locks(p), set = [];
    if (RX.unlock.test(s)) { Object.keys(lk).forEach(k => delete lk[k]); return ['unlock']; }
    if (RX.lockIsland.test(s)) { if (hasIsl(p)) { lk.island = islW(p); set.push('island'); } else set.push('noIsland'); }
    if (RX.lockCab.test(s)) { lk.cabMat = true; set.push('cabMat'); }
    if (RX.lockTop.test(s)) { lk.counterMat = true; set.push('counterMat'); }
    if (RX.lockLayout.test(s)) { lk.layout = p.layout; set.push('layout'); }
    return set;
  };
  /* after any automatic regeneration, a locked island is put back exactly as it was */
  const keepIsland = p => { const w = locks(p).island; if (!w || !isK(p)) return false; if (hasIsl(p) && islW(p) === w) return false;
    if (!hasIsl(p)) Tools.island({ action: 'add' }); if (hasIsl(p) && islW(p) !== w) Tools.island({ action: 'resize', widthCm: w }); return true; };

  /* ================= tools used by the plans ================= */
  const build = (p, cfg) => { const q = E.clone(p); delete q.history; Object.assign(q, cfg); q.manual = false; q.modules = E.generateLayout(q); return q; };
  const errors = q => E.validate(q, 0).filter(x => x.sev === 'err');
  const store = q => { const lm = lv => q.modules.filter(m => (E.MOD[m.type] || {}).level === lv && m.type !== 'island').reduce((a, m) => a + m.w, 0) / 100; return { base: lm('base'), wall: lm('wall'), tall: q.modules.filter(m => ['tall', 'coffee'].includes(m.type)).length, drawers: q.modules.filter(m => m.type === 'drawer').length }; };
  const storeScore = q => { const s = store(q); return s.base + s.wall * 0.8 + s.tall * 0.9 + s.drawers * 0.3; };
  /* evaluate real candidate layouts for the room; returns them scored, invalid ones removed */
  R.layouts = (p, opts = {}) => {
    const requiredIsland = !!locks(p).island;
    const wantIsl = requiredIsland || (opts.island != null ? opts.island : (p.islandOn || p.layout === 'island' || hasIsl(p)));
    const types = opts.only ? [opts.only] : ['L', 'U', 'galley', 'straight', 'peninsula'].filter(x => !opts.exclude || !opts.exclude.includes(x));
    const pref = { low: 0.6, medium: 1, high: 1.5 }[p.storage] || 1, out = [];
    types.forEach(layout => (requiredIsland ? [true] : [wantIsl, false]).filter((v, i, a) => a.indexOf(v) === i).forEach(isl => {
      if (layout === 'peninsula' && isl) return; const q = build(p, { layout, islandOn: !!isl }); if (!q.modules.length) return;
      const err = errors(q); if (err.length) return; if (isl && !hasIsl(q)) return;
      if (requiredIsland && islW(q) < locks(p).island) return;
      const warn = E.validate(q, 0).filter(x => x.sev === 'warn').length, total = E.total(q), minTotal = cheapest(q);
      let score = storeScore(q) * pref - warn * 1.5 + (layout === p.layout ? 0.5 : 0);
      if (p.budget) score += minTotal <= p.budget ? 8 : -((minTotal - p.budget) / p.budget) * 30;
      out.push({ layout, island: !!isl, q, total, minTotal, warn, score, st: store(q) });
    }));
    const withIsl = out.filter(c => c.island === !!wantIsl), pool = wantIsl && withIsl.length ? withIsl : out;
    return pool.sort((a, b) => b.score - a.score);
  };
  const cheapest = q => { const lk = q.locks || {}, cab = lk.cabMat ? q.cabMat : (E.cfg.mats.filter(m => m.use.includes('cab') && !['m-glass', 'm-metal'].includes(m.id)).sort((a, b) => a.factor - b.factor)[0] || {}).id, top = lk.counterMat ? q.counterMat : (E.cfg.mats.filter(m => m.use.includes('top')).sort((a, b) => a.top - b.top)[0] || {}).id;
    const c = E.clone(q); c.cabMat = cab || q.cabMat; if (isK(q)) c.counterMat = top || q.counterMat; c.handle = lk.handle ? q.handle : 'h-profile'; c.lighting = {}; return E.total(c); };
  const applyQ = (p, c) => { E.pushUndo(); p.layout = c.layout; p.islandOn = c.island; p.modules = E.clone(c.q.modules); p.manual = false; p.draft = false; p.answered.layout = true; };
  /* most luxurious finishes at or under a total, keeping what the customer stated or locked */
  const fitWithin = (p, goal, stated) => {
    if (!E.Opt) return null; const lk = locks(p), keep = { cabMat: lk.cabMat, counterMat: lk.counterMat };
    const tries = [[stated.cab, stated.top], [stated.cab, false], [false, false]];
    for (const [c, tp] of tries) { if (c) lk.cabMat = true; if (tp) lk.counterMat = true;
      const r = E.Opt.luxuryUnder(p, goal); lk.cabMat = keep.cabMat; lk.counterMat = keep.counterMat; if (!keep.cabMat) delete lk.cabMat; if (!keep.counterMat) delete lk.counterMat;
      if (r && r.fits) { if (r.cfg) E.Opt.apply(r); return Object.assign(r, { relaxed: !c && stated.cab ? 'cab' : !tp && stated.top ? 'top' : '' }); } }
    return E.Opt.luxuryUnder(p, goal);
  };

  /* ================= plan execution ================= */
  const steps0 = E.msgCards;
  E.msgCards = m => {
    const inner = steps0 ? steps0(m) : '';
    if (!m.steps || !m.steps.length) return inner;
    const run = m.steps.some(s => s.s === 'run'), li = m.steps.map(s => `<li class="${s.s}">${esc(t('r7.s.' + s.k, s.v || {}))}${s.note ? ` <span class="mute">— ${esc(s.note)}</span>` : ''}</li>`).join('');
    return (run ? `<ol class="steps7 live" aria-live="polite">${li}</ol>` : `<details class="steps7"><summary>${t('r7.did', { n: m.steps.length })}${m.src === 'guided' ? ' · ' + t('r7.scripted') : ''}</summary><ol>${li}</ol></details>`) + inner;
  };
  async function step(msg, k, fn, v) { const st = { k, s: 'run', v }; msg.steps.push(st); A.paintMsg(msg); await frame(); try { const r = await fn(st); st.s = 'done'; return r; } catch (e) { st.s = 'fail'; st.note = e && e.message; throw e; } finally { A.paintMsg(msg); } }

  async function execute(text, plan) {
    const p = S.project; if (E.Hist) E.Hist.ensureBase();
    const before = A.snap(p); R.running = true;
    S.chat.push({ id: E.uid('c'), role: 'user', text });
    const msg = { id: E.uid('c'), role: 'assistant', src: 'guided', text: '', steps: [], chips: [] }; S.chat.push(msg); A.paint();
    let out = { text: '', chips: [] };
    try { out = await PLANS[plan.k](text, msg, plan) || out; }
    catch (e) { console.error(e); out = { text: t('r7.err') }; }
    finally { R.running = false; }
    msg.text = out.text; msg.chips = out.chips || []; if (E._card) { msg.card = E._card; E._card = null; } if (E._products) { msg.products = E._products; E._products = null; }
    msg.diff = A.diff(before, A.snap(S.project)); if (E.Cards) E.Cards.attach(msg, before); if (msg.diff.length && E.Hist) E.Hist.push(text);
    A.paint(); if (E.Studio) E.Studio.refresh(msg.diff.length > 0); if (E.VCmd) E.VCmd.note(msg);
    if (out.after) setTimeout(out.after, 40);
    if (E.Voice) E.Voice.onReply(msg); return msg;
  }
  const show3d = async () => { S.k3 = true; if (!E.inStudio() && S.route !== 'demo') E.go('studio'); const p = S.project; if (E.texReady) await E.texReady([p.cabMat, p.counterMat, 'floor', 'wall']).catch(() => { }); };
  const storedTop = p => E.mat(p.counterMat) && E.mat(p.counterMat).use.includes('top');

  const PLANS = {
    async budgetRevision(text, msg) {
      const p = S.project;
      const previous = E.total(p);
      await step(msg, 'understand', () => A.guided(text, true));
      const goal = p.budget;
      const result = await step(msg, 'budget', st => {
        let fit = fitWithin(p, goal, { cab: true });
        /* V12: keep the island but let its size come down (never below the customer's minimum) before touching finishes */
        if (fit && !fit.fits && hasIsl(p) && !locks(p).island && E.Opt) { const w0 = islW(p), mn = Math.max(180, locks(p).islandMin || 0), snap = E.clone(p);
          for (const w of [240, 210, 180].filter(v => v < w0 && v >= mn)) { Tools.island({ action: 'resize', widthCm: w }); const f = E.Opt.luxuryUnder(p, goal); if (f && f.fits) { if (f.cfg) E.Opt.apply(f); fit = Object.assign(f, { islandFrom: w0, islandTo: w }); break; } }
          if (!(fit && fit.fits)) { Object.keys(p).forEach(k => delete p[k]); Object.assign(p, snap); } }
        if (fit && !fit.fits) {
          const options = E.optionCandidates(p).sort((a, b) => a.total - b.total);
          const lowest = options[0];
          if (lowest && lowest.total < E.total(p)) {
            const from = { cabMat: p.cabMat, counterMat: p.counterMat, handle: p.handle };
            E.applyOption(lowest.cfg);
            fit = Object.assign({}, fit, { from, cfg: lowest.cfg });
          }
        }
        st.note = money(E.total(p));
        return fit;
      });
      await step(msg, 'render', show3d);
      const total = E.total(p);
      const ar = S.lang === 'ar';
      const islTxt = result && result.islandTo ? (ar ? `صغّرت الجزيرة من ${result.islandFrom} إلى ${result.islandTo} سم لتبقى الجزيرة ضمن الميزانية. ` : `I reduced the island from ${result.islandFrom} cm to ${result.islandTo} cm so you keep an island within budget. `) : '';
      const detail = islTxt + (result && result.cfg ? (ar ? 'التغييرات لتخفيض التكلفة: ' : 'To reduce the cost, I selected ') + tradeoff(result) + '.' : (ar ? 'أبقيت التشطيبات الحالية.' : 'I kept the current finishes.'));
      const reason = total > goal
        ? (ar ? `الفرق عن ميزانيتك ${money(total - goal)}. خيارات التشطيب التي جرّبتها مع الجوز والجزيرة لم تحقق الميزانية. يمكننا مراجعة توزيع الخزائن لتقليل التكلفة.` : `The estimate is ${money(total - goal)} over budget. The finish options I checked with walnut and the island did not reach your target. We can review the cabinet layout for savings.`)
        : (ar ? 'التقدير ضمن الميزانية.' : 'The estimate is within budget.');
      return { text: [
        ar ? `احتفظت بالجزيرة واعتمدت قشرة الجوز الطبيعي. الميزانية ${money(goal)}، والتقدير الآن ${money(total)} مقارنةً بـ ${money(previous)}.`
          : `I kept the island and specified natural walnut veneer. Your target is ${money(goal)}. The revised estimate is ${money(total)}, compared with ${money(previous)}.`,
        detail, reason
      ].filter(Boolean).join(' '), chips: [['go', 'quote', t('o6.c.quote')]] };
    },
    /* a complete brief: design it end to end */
    async design(text, msg) {
      const p = S.project; let g, stated, assum = [], best, fit = null, before = 0;
      await step(msg, 'understand', () => { const a0 = Object.assign({}, p.answered); g = A.guided(text, true); E._card = null;
        stated = { cab: /walnut|oak|ash|lacquer|melamine|acrylic|veneer|جوز|سنديان|لاكر/i.test(text) && !!p.answered.materials, top: /counter|worktop|quartz|marble|granite|porcelain|cream (?:stone|top)|سطح|رخام|كوارتز|جرانيت/i.test(text) };
        /* V12: "keep the island" keeps an island; only "same size / as it is" fixes its width (V11 fixed the width on any mention) */
        if (RX.islandTalk.test(text) && !RX.explicitIsland.test(text) && hasIsl(p)) { if (RX.sameIsland.test(text)) locks(p).island = islW(p); else locks(p).islandWanted = true; }
        return a0; });
      await step(msg, 'room', st => { if (!p.answered.dims) assum.push(t('r7.a.dims', { l: p.room.L / 100, w: p.room.W / 100 })); if (!p.answered.ceiling) assum.push(t('r7.a.ceiling', { h: p.room.H }));
        if (!(p.room.doors || []).length && !(p.room.windows || []).length) assum.push(t('r7.a.open')); st.note = E.ltr((p.room.L / 100) + ' × ' + (p.room.W / 100) + ' m'); });
      const stLayout = /\b(?:l[- ]shaped?|u[- ]shaped?|galley|straight|one wall|peninsula)\b|حرف|مستقيم|متوازي/i.test(text) ? p.layout : null;
      const C = await step(msg, 'layouts', st => { const c = R.layouts(p, { only: stLayout && stLayout !== 'island' ? stLayout : null }); st.v = { n: c.length }; return c; });
      const bigIsl = /(?:large|big|bigger|generous)(?:\w*)? island|island (?:large|big)|جزيرة كبيرة|جزيرة كبيره/i.test(text);
      await step(msg, 'check', st => { best = C[0]; if (!best) { st.note = t('r7.noValid'); return; } applyQ(p, best); keepIsland(p); if (bigIsl && hasIsl(p)) Tools.island({ action: 'resize', widthCm: Math.max(islW(p), 240) }); const w = E.validate(p, 0).filter(x => x.sev === 'warn').length; st.note = w ? t('r7.warn', { n: w }) : t('r7.clear'); });
      await step(msg, 'materials', st => { st.note = L(E.mat(p.cabMat).name) + (storedTop(p) ? ' · ' + L(E.mat(p.counterMat).name) : ''); });
      await step(msg, 'estimate', st => { before = E.total(p); st.note = money(before); });
      let swapped = null;
      if (p.budget) await step(msg, 'budget', st => { if (before <= p.budget) { st.note = t('r7.within', { d: money(p.budget - before) }); return; }
        if ((stated.cab || stated.top) && hasIsl(p)) { const lk = locks(p), k0 = { c: lk.cabMat, t: lk.counterMat }, w0 = islW(p);
          for (const [lc, lt] of [[stated.cab, stated.top], [stated.cab, false]].filter(([a, b]) => a || b)) { lk.cabMat = !!lc || k0.c; lk.counterMat = !!lt || k0.t;
            for (const w of [w0, 240, 210, 180].filter((v, i, a) => a.indexOf(v) === i && v <= w0 && v >= (locks(p).islandMin || 0))) { if (lk.island && w !== lk.island) continue; if (w !== islW(p)) Tools.island({ action: 'resize', widthCm: w }); const f = E.Opt ? E.Opt.luxuryUnder(p, p.budget) : null; if (f && f.fits) { if (f.cfg) E.Opt.apply(f); fit = Object.assign(f, { islandTo: w !== w0 ? w : 0 }); break; } }
            if (fit && fit.fits) break; if (islW(p) !== w0) Tools.island({ action: 'resize', widthCm: w0 }); }
          lk.cabMat = k0.c; lk.counterMat = k0.t; if (!k0.c) delete lk.cabMat; if (!k0.t) delete lk.counterMat; if (!(fit && fit.fits) && islW(p) !== w0) Tools.island({ action: 'resize', widthCm: w0 }); }
        if (!(fit && fit.fits)) fit = fitWithin(p, p.budget, stated);
        for (const c of C.slice(1, 5)) { if (fit && fit.fits) break; if (locks(p).layout) break; if (c.minTotal > p.budget) continue; const keep = E.clone(p); applyQ(p, c); keepIsland(p); if (bigIsl && hasIsl(p)) Tools.island({ action: 'resize', widthCm: Math.max(islW(p), 220) }); const f = fitWithin(p, p.budget, stated); if (f && f.fits) { fit = f; swapped = c.layout; } else Object.assign(p, keep); }
        st.note = fit && fit.fits ? money(E.total(p)) : t('r7.over'); });
      await step(msg, 'render', show3d);
      const total = E.total(p), isl = hasIsl(p), parts = [];
      const changedMats = fit && fit.fits && fit.cfg && fit.from && (fit.cfg.cabMat !== fit.from.cabMat || fit.cfg.counterMat !== fit.from.counterMat);
      parts.push(t(changedMats ? 'r7.d.leadShort' : 'r7.d.lead', { lay: layName(p.layout), isl: isl ? t('r7.d.isl', { w: islW(p) }) : '', l: p.room.L / 100, w: p.room.W / 100, fr: L(E.mat(p.cabMat).name), top: storedTop(p) ? t('r7.d.top', { v: L(E.mat(p.counterMat).name) }) : '' }));
      if (p.budget) {
        if (before <= p.budget) parts.push(t('r7.d.inBudget', { total: money(total), b: money(p.budget) }));
        else if (fit && fit.fits) parts.push(t(changedMats ? 'r7.d.fitted' : 'r7.d.fittedKeep', { total: money(total), b: money(p.budget), was: money(before), first: fit.from ? L(E.mat(fit.from.cabMat).name) : '', what: [swapped ? t('r7.t.lay', { v: layName(p.layout) }) : '', fit.islandTo ? t('r7.t.isl', { w: fit.islandTo }) : '', changedMats ? tradeoff(fit) : ''].filter(Boolean).join(t('r7.and')) || t('r7.noTrade') }));
        else parts.push(S.lang === 'ar'
          ? `التقدير ${money(total)}، أي أعلى من ميزانيتك بمقدار ${money(total - p.budget)}. يمكننا تجربة تقليل عدد الخزائن الطويلة مع الاحتفاظ بالتشطيبات والجزيرة المطلوبة.`
          : `The estimate is ${money(total)}, ${money(total - p.budget)} over your target. We can try fewer tall cabinets while retaining the requested finish and island.`);
      } else parts.push(t('r7.d.total', { total: money(total) }));
      if (assum.length) parts.push(t('r7.d.assume', { v: assum.slice(0, 2).join(t('r7.and')) }));
      else parts.push(t('r7.d.next'));
      return { text: parts.join(' '), chips: [['say', t('r7.c.inside'), t('r7.c.inside')], ['say', t('r7.c.another'), t('r7.c.another')], ['go', 'quote', t('o6.c.quote')]] };
    },
    /* a genuinely different valid layout, same finishes and locks */
    async another(text, msg) {
      const p = S.project; if (!isK(p) || !p.modules.length) return { text: t('g.needDesign') };
      if (locks(p).layout) return { text: t('r7.layoutLocked') };
      const cur = { layout: p.layout, total: E.total(p), st: store(p) }, wantIsl = !!locks(p).island || hasIsl(p);
      const C = await step(msg, 'layouts', st => { const c = R.layouts(p, { island: wantIsl, exclude: [p.layout === 'island' ? 'L' : p.layout] }).filter(c => c.layout !== cur.layout || c.island !== hasIsl(p)); st.v = { n: c.length }; return c; });
      const c = C[0]; if (!c) return { text: t('r7.noOther') };
      await step(msg, 'check', st => { applyQ(p, c); keepIsland(p); st.note = t('r7.clear'); });
      await step(msg, 'estimate', st => { st.note = money(E.total(p)); });
      await step(msg, 'render', show3d);
      const s2 = store(p), d = E.total(p) - cur.total, why = s2.base + s2.wall > cur.st.base + cur.st.wall + 0.3 ? t('r7.why.more', { n: (s2.base + s2.wall - cur.st.base - cur.st.wall).toFixed(1) }) : s2.base + s2.wall < cur.st.base + cur.st.wall - 0.3 ? t('r7.why.open') : t('r7.why.flow');
      return { text: t('r7.another', { lay: layName(p.layout), why, total: money(E.total(p)), d: (d >= 0 ? '+' : '−') + money(Math.abs(d)) }) + (locks(p).island ? ' ' + t('r7.keptIsland') : '') + (p.budget && E.total(p) > p.budget ? ' ' + t('r7.overNote', { d: money(E.total(p) - p.budget) }) : ''), chips: [['say', t('r7.c.back'), t('r7.c.back')], ['say', t('r7.c.inside'), t('r7.c.inside')]] };
    },
    /* eye-level view from the entrance */
    async inside(text, msg) {
      const p = S.project; if (!isK(p) || !p.modules.length) return { text: t('g.needDesign') };
      await step(msg, 'render', show3d);
      return { text: t('r7.inside'), after: () => { if (E.K3D && E.K3D.preset) E.K3D.preset('eye'); if (E.Studio) E.Studio.refresh(false); } };
    },
    /* "more storage without increasing the budget" */
    async storageCap(text, msg) {
      const p = S.project; if (!isK(p) || !p.modules.length) return { text: t('g.needDesign') };
      const cap = E.total(p), snap = E.clone(p); let added = 0, r = null;
      await step(msg, 'storage', st => { const n0 = store(p); p.storage = 'high'; p.extraTall = Math.min(2, (p.extraTall || 0) + 1); E.regen('force'); keepIsland(p); const n1 = store(p); added = Math.round((n1.base + n1.wall - n0.base - n0.wall) * 10) / 10 + (n1.tall - n0.tall) * 0.6; st.note = t('r7.addedSt', { t: n1.tall - n0.tall, m: Math.max(0, Math.round((n1.base + n1.wall - n0.base - n0.wall) * 100)) }); });
      let viaLayout = null;
      if (added <= 0) { Object.assign(p, snap); if (locks(p).layout) return { text: t('r7.noRoom') };
        const s0 = storeScore(p), C = R.layouts(p, { island: !!locks(p).island || hasIsl(p) }).filter(c => storeScore(c.q) > s0 + 0.5 && c.minTotal <= cap);
        for (const c of C.slice(0, 4)) { const k = E.clone(p); applyQ(p, c); keepIsland(p); if (E.total(p) <= cap) { viaLayout = c.layout; break; } const f = E.Opt.luxuryUnder(p, cap); if (f && f.fits) { if (f.cfg) E.Opt.apply(f); r = f; viaLayout = c.layout; break; } Object.assign(p, k); }
        if (!viaLayout) return { text: t('r7.noRoom') };
        await step(msg, 'render', show3d);
        return { text: t('r7.storageLay', { lay: layName(viaLayout), total: money(E.total(p)), cap: money(cap), what: r && r.cfg ? tradeoff(r) : t('r7.noTrade') }) + (locks(p).island ? ' ' + t('r7.keptIsland') : ''), chips: [['say', t('r7.c.back'), t('r7.c.back')]] }; }
      await step(msg, 'budget', st => { if (E.total(p) <= cap) { st.note = t('r7.within', { d: money(cap - E.total(p)) }); return; } r = E.Opt ? E.Opt.luxuryUnder(p, cap) : null; if (r && r.fits && r.cfg) { E.Opt.apply(r); st.note = money(E.total(p)); } else st.note = t('r7.over'); });
      if (E.total(p) > cap) { const extra = E.total(p) - cap; S.project = Object.assign(p, snap); return { text: t('r7.storageNo', { d: money(extra) }) }; }
      await step(msg, 'render', show3d);
      return { text: t('r7.storageOk', { total: money(E.total(p)), cap: money(cap), what: r && r.cfg ? tradeoff(r) : t('r7.noTrade') }) };
    },
    /* "make it cheaper": the best version under a lower target, keeping locks; the layout changes only if finishes cannot reach it */
    async cheaper(text, msg) {
      const p = S.project, now = E.total(p), goal = p.budget && now > p.budget ? p.budget : Math.round(now * 0.88 / 10) * 10; let r = null, swapped = null;
      await step(msg, 'budget', st => {
        r = E.Opt ? E.Opt.luxuryUnder(p, goal) : null; if (r && r.fits && r.cfg) E.Opt.apply(r);
        if (!(r && r.fits) && !locks(p).layout) { const C = R.layouts(p, { island: !!locks(p).island || hasIsl(p) }).filter(c => c.minTotal <= goal && c.layout !== p.layout);
          for (const c of C.slice(0, 4)) { const k = E.clone(p); applyQ(p, c); keepIsland(p); const f = E.Opt.luxuryUnder(p, goal); if (f && f.fits) { if (f.cfg) E.Opt.apply(f); r = f; swapped = c.layout; break; } Object.assign(p, k); } }
        if (!(r && r.fits)) { Tools.step(-1); r = { fits: false }; }
        st.note = money(E.total(p)); });
      await step(msg, 'render', show3d);
      const b = E.total(p), bud = p.budget ? (b <= p.budget ? t('r7.c2.inB', { b: money(p.budget) }) : t('r7.c2.overB', { d: money(b - p.budget) })) : '';
      if (r.fits && swapped) return { text: t('r7.c2.swap', { a: money(now), z: money(b), lay: layName(swapped), what: r.cfg ? tradeoff(r) : t('r7.noTrade') }) + bud, chips: [['say', t('r7.c.back'), t('r7.c.back')]] };
      if (r.fits) return { text: t('r7.c2.ok', { a: money(now), z: money(b), what: r.cfg ? tradeoff(r) : t('r7.noTrade') }) + bud };
      return { text: t('r7.c2.min', { a: money(now), z: money(b), g: money(goal) }), chips: [['say', t('r7.c.simpler'), t('r7.c.simpler')]] };
    },
    /* "keep the walnut but change the countertop" */
    async keepChange(text, msg) {
      const p = S.project; if (!isK(p) || !p.modules.length) return { text: t('g.needDesign') };
      const nc = [[/walnut|جوز/i, 'm-walnut'], [/fumed|smoked|مدخن/i, 'm-fumed'], [/\boak\b|سنديان|بلوط/i, 'm-oak'], [/\bash\b|دردار/i, 'm-ash'], [/lacquer|لاكر/i, 'm-lacquer']].find(([rx]) => rx.test(text)); if (nc && E.mat(nc[1]) && p.cabMat !== nc[1]) { p.cabMat = nc[1]; (p.furniture || []).forEach(f => f.mat = nc[1]); }
      locks(p).cabMat = true; const cur = p.counterMat, before = E.total(p), cap = p.budget && before <= p.budget ? p.budget : Math.max(before, p.budget || 0);
      const nm = [[/marble|رخام/i, 'm-marble'], [/quartz|كوارتز/i, 'm-quartz'], [/granite|جرانيت|غرانيت/i, 'm-granite'], [/porcelain|بورسلان|سيراميك/i, 'm-porcelain'], [/laminate|hpl|لامينيت/i, 'm-hpl']].find(([rx, id]) => rx.test(text) && id !== cur && E.mat(id)), named = nm ? E.mat(nm[1]) : null;
      const top = await step(msg, 'materials', st => {
        const tops = E.cfg.mats.filter(m => m.use.includes('top') && m.id !== cur); const warm = E.mat(p.cabMat).cat === 'wood';
        const pick = named || (tops.map(m => { const tot = E.total(Object.assign(E.clone(p), { counterMat: m.id })); return { m, s: (warm && /quartz|marble|porcelain/.test(m.id) ? 2 : 0) + m.tier - (tot > cap ? 6 + (tot - cap) / 300 : 0) }; }).sort((a, b) => b.s - a.s)[0] || {}).m;
        if (pick) { p.counterMat = pick.id || pick; st.note = L(E.mat(p.counterMat).name); } return pick; });
      await step(msg, 'estimate', st => { st.note = money(E.total(p)); });
      if (!top) return { text: t('g.needDesign') };
      const d = E.total(p) - before;
      const bst = p.budget && E.total(p) > p.budget ? ' ' + t('r7.overNote', { d: money(E.total(p) - p.budget) }) : '';
      return { text: t('r7.keepTop', { cab: L(E.mat(p.cabMat).name), top: L(E.mat(p.counterMat).name), total: money(E.total(p)), d: (d >= 0 ? '+' : '−') + money(Math.abs(d)) }) + bst, chips: [['say', t('r7.c.otherTop'), t('r7.c.otherTop')]].concat(bst ? [['say', t('r7.c.savings'), t('r7.c.savings')]] : []) };
    }
  };
  const layName = l => t('r7.lay.' + l) !== 'r7.lay.' + l ? t('r7.lay.' + l) : t('lay.' + l);
  const tradeoff = r => { const f = r.from || {}, c = r.cfg || {}, out = [];
    if (c.cabMat && c.cabMat !== f.cabMat) out.push(t('r7.t.cab', { v: L(E.mat(c.cabMat).name) }));
    if (c.counterMat && c.counterMat !== f.counterMat && E.mat(c.counterMat)) out.push(t('r7.t.top', { v: L(E.mat(c.counterMat).name) }));
    if (c.handle && c.handle !== f.handle) out.push(t('r7.t.hd', { v: L(E.handle(c.handle).name) }));
    return !out.length ? t('r7.noTrade') : out.length === 1 ? out[0] : out.slice(0, -1).join(t('r7.comma')) + t('r7.and') + out[out.length - 1]; };

  /* which plan a request needs (null = an ordinary guided turn) */
  R.planFor = text => {
    const p = S.project, s = text;
    if (isK(p) && p.modules.length && !RX.dims.test(s) && E.budgetIntent(s, p.budget) !== null &&
        /walnut|جوز/i.test(s) && RX.islandTalk.test(s)) return { k: 'budgetRevision' };
    if (RX.storageCap.test(s)) return { k: 'storageCap' };
    if (/cheaper|less expensive|lower (?:the )?(?:price|cost)|reduce (?:the )?(?:price|cost)|too expensive|find savings|save (?:some )?money|أرخص|ارخص|أوفر|اوفر|غالي|خفض|توفير|وفّر|وفر/i.test(s) && isK(p) && p.modules.length && !E.quoteOf(p).empty && !RX.dims.test(s)) return { k: 'cheaper' };
    if (RX.another.test(s)) return { k: 'another' };
    if (RX.inside.test(s) && !RX.dims.test(s)) return { k: 'inside' };
    if (RX.changeTop.test(s) && (RX.lockCab.test(s) || /but|بس|لكن/.test(s))) return { k: 'keepChange' };
    const fresh = !isK(p) || !p.modules.length || (E.isDraft && E.isDraft(p));
    const facts = [RX.dims.test(s), /walnut|oak|ash|lacquer|white|cream|marble|quartz|جوز|سنديان|رخام|كوارتز|كريمي|أبيض/i.test(s), /budget|jod|jd|dinar|ميزاني|دينار/i.test(s), /island|جزيرة|storage|تخزين|modern|classic|minimal|مودرن|كلاسيك/i.test(s)].filter(Boolean).length;
    if (RX.kitchenish.test(s) && ((fresh && facts >= 2) || facts >= 3)) return { k: 'design' };
    return null;
  };

  /* polish ordinary guided replies: the change card already lists what was recorded, so do not read it back */
  R.polish = (m) => { if (!m || m.src !== 'guided' || !(m.diff || []).length) return; const pre = t('g.noted'); const paras = String(m.text || '').split(/\n{2,}/); if (paras.length > 1 && paras[0].startsWith(pre)) m.text = paras.slice(1).join('\n\n'); else if (paras.length === 1 && paras[0].startsWith(pre)) m.text = t('r7.updated'); };

  R.beforeDiff = m => { if (m && m.src === 'guided' && keepIsland(S.project)) m.text += ' ' + t('r7.keptIsland'); };
  /* ================= the public entry point ================= */
  A.send = async (txt, opts) => {
    const ta = document.getElementById('ai-in'); const text = String(txt != null ? txt : (ta ? ta.value : '')).trim().slice(0, 800);
    if (!text) return null;
    if (R.running || (A.busy && A.busy())) { E.toast(t('v7.busy')); return null; }
    if (norm(text) === R.last.n && Date.now() - R.last.at < 2500) return null; R.last = { n: norm(text), at: Date.now() };
    if (E.Voice && E.Voice.control && E.Voice.control(text)) { if (ta && txt == null) ta.value = ''; return null; }
    const p = S.project, lk = setLocks(p, text), md = (opts && opts.force) || A.modeOn();
    if (lk.length && md === 'guided' && text.split(/\s+/).length <= 10 && !RX.changeTop.test(text) && !RX.another.test(text) && !RX.storageCap.test(text) && !/cheaper|أرخص|ارخص/i.test(text)) {
      if (ta && txt == null) ta.value = ''; S.chat.push({ id: E.uid('c'), role: 'user', text });
      const real = lk.filter(k => k !== 'noIsland'), m = { id: E.uid('c'), role: 'assistant', src: 'guided', text: lk[0] === 'unlock' ? t('r7.unlocked') : real.length ? t('r7.locked', { v: real.map(k => t('r7.lk.' + k)).join(t('r7.and')) }) + (lk.includes('noIsland') ? ' ' + t('r7.noIslandNow') : '') : t('r7.noIslandNow') }; S.chat.push(m); A.paint(); if (E.Voice) E.Voice.onReply(m); return m; }
    if (locks(p).island && RX.explicitIsland.test(text)) { delete locks(p).island; }
    if (md === 'guided') { const plan = R.planFor(text); if (plan) { if (ta && txt == null) ta.value = ''; return execute(text, plan); } }
    return send0(txt, opts);
  };
})(window.ELKA);
