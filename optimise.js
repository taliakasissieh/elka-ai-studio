/* ELKA AI V6 — "more luxurious, but within a budget".
   A deterministic search, not a language-model guess: every combination of cabinet fronts, countertop,
   handles and lighting package is priced by the same pricing engine as the estimate, and the most
   luxurious one at or under the limit is chosen. The layout and the number of cabinets never change here,
   so storage is kept. Prices stay demonstration prices until ELKA staff approve a quotation. */
(function (E) {
  'use strict';
  const S = E.S, t = (k, v) => E.t(k, v), L = o => E.L(o), money = n => E.m(n);
  const O = E.Opt = {};
  const isK = p => p.type === 'kitchen' || p.type === 'full';
  const HQ = { 'h-profile': 1, 'h-champ': 2, 'h-black': 2, 'h-knob': 1.5, 'h-push': 2 };

  /* lighting packages, in increasing order of luxury */
  const LIGHTS = p => {
    const isl = (p.modules || []).some(m => m.type === 'island'), inside = (p.modules || []).some(m => ['glass', 'tall', 'coffee'].includes(m.type));
    const out = [{ k: 'none', v: {} }, { k: 'plinth', v: { plinth: true } }];
    if (inside) out.push({ k: 'inside', v: { plinth: true, inside: true } });
    if (isl) out.push({ k: 'pendants', v: Object.assign({ plinth: true, pendants: true }, inside ? { inside: true } : {}) });
    return out;
  };
  const lightPts = v => (v.plinth ? 0.8 : 0) + (v.inside ? 0.8 : 0) + (v.pendants ? 1 : 0);
  const quality = (cfg, lv) => { const c = E.mat(cfg.cabMat), tp = E.mat(cfg.counterMat); return c.tier * 2 + (tp && tp.use.includes('top') ? tp.tier : 2) + (HQ[cfg.handle] || 1) + lightPts(lv || {}); };
  const withCfg = (p, cfg, lv) => { const q = E.clone(p); Object.assign(q, cfg); q.lighting = Object.assign({}, lv); (q.furniture || []).forEach(f => { f.mat = cfg.cabMat; f.handle = cfg.handle; }); return q; };
  const cur = p => ({ cabMat: p.cabMat, counterMat: p.counterMat, handle: p.handle, colour: p.colour });

  /* the search itself; returns a plan without changing the project */
  O.luxuryUnder = (p, goal) => {
    p = p || S.project;
    if (!goal || !(goal > 0)) return { error: 'noBudget' };
    if (E.quoteOf(p).empty || !E.optionCandidates) return { error: 'noDesign' };
    const before = E.total(p), curL = Object.assign({}, p.lighting || {}), curQ = quality(cur(p), curL);
    const base = E.optionCandidates(p), LS = isK(p) ? LIGHTS(p) : [{ k: 'none', v: {} }];
    /* lighting cost is additive, so price it once against the current finishes */
    const noL = E.total(withCfg(p, cur(p), {})), dL = LS.map(l => E.total(withCfg(p, cur(p), l.v)) - noL);
    /* c.total was priced with the project's current lighting; re-base it to "no lighting" */
    const curLd = E.total(withCfg(p, cur(p), curL)) - noL;
    const cands = [];
    base.forEach(c => LS.forEach((l, i) => cands.push({ cfg: c.cfg, lv: l.v, lk: l.k, approx: c.total - curLd + dL[i], q: quality(c.cfg, l.v), pref: c.pref || 0 })));
    cands.sort((a, b) => (b.q + b.pref * 0.15) - (a.q + a.pref * 0.15) || a.approx - b.approx);
    let best = null, tried = 0;
    for (const c of cands) { if (c.approx > goal * 1.02) continue; tried++; const exact = E.total(withCfg(p, c.cfg, c.lv)); if (exact <= goal) { best = Object.assign(c, { total: exact }); break; } if (tried > 60) break; }
    const minTotal = Math.min(...cands.map(c => c.approx));
    if (!best) return { fits: false, before, goal, minTotal: Math.round(minTotal), checked: cands.length };
    if (best.q <= curQ + 0.01 && before <= goal) return { fits: true, already: true, before, goal, spare: goal - before, checked: cands.length };
    return { fits: true, before, after: best.total, goal, spare: goal - best.total, cfg: best.cfg, lighting: best.lv, lk: best.lk, from: Object.assign(cur(p), { lighting: curL }), up: best.q > curQ + 0.01, checked: cands.length };
  };

  /* apply a plan to the live project (the conversation history keeps an undo step) */
  O.apply = r => { if (!r || !r.cfg) return false; const p = S.project; E.applyOption(r.cfg); p.lighting = Object.assign({}, r.lighting); return true; };

  /* explain in plain words, using only engine numbers */
  O.explain = (r, goal) => {
    if (r.error === 'noBudget') return t('o6.noBudget');
    if (r.error) return t('g.needDesign');
    if (!r.fits) return t('o6.cannot', { b: money(goal), m: money(r.minTotal) });
    if (r.already) return t('o6.already', { b: money(goal), a: money(r.before), d: money(r.spare) });
    const ch = [], f = r.from, c = r.cfg;
    if (c.cabMat !== f.cabMat) ch.push(t('o6.ch.cab', { a: L(E.mat(f.cabMat).name), b: L(E.mat(c.cabMat).name) }));
    if (c.counterMat !== f.counterMat && E.mat(c.counterMat)) ch.push(t('o6.ch.top', { a: E.mat(f.counterMat) ? L(E.mat(f.counterMat).name) : '—', b: L(E.mat(c.counterMat).name) }));
    if (c.handle !== f.handle) ch.push(t('o6.ch.hd', { a: L(E.handle(f.handle).name), b: L(E.handle(c.handle).name) }));
    const lOn = Object.keys(r.lighting).filter(k => r.lighting[k] && !(f.lighting || {})[k]);
    if (lOn.length) ch.push(t('o6.ch.light', { v: lOn.map(k => t('o6.l.' + k)).join(', ') }));
    return t('o6.done', { b: money(goal), a: money(r.before), z: money(r.after), d: money(r.spare), n: r.checked }) + (ch.length ? '\n• ' + ch.join('\n• ') : '') + '\n' + t('o6.keep');
  };
})(window.ELKA);
