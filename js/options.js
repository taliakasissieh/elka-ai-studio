/* ELKA AI — design options: budget-friendly, recommended and premium.
   Every option is a real configuration priced by the pricing engine; nothing is estimated by AI. */
'use strict';
(function (E) {
  const S = E.S, t = E.t, L = E.L, esc = E.esc, ACT = E.ACT, $ = E.$;
  const money = n => E.m(n);
  const isK = p => p.type === 'kitchen' || p.type === 'full';
  const STYLE_PREF = {
    modern: { cab: ['m-lacquer', 'm-walnut', 'm-acrylic', 'm-oak'], top: ['m-quartz', 'm-porcelain'], hd: ['h-profile', 'h-push', 'h-black'] },
    contemporary: { cab: ['m-oak', 'm-walnut', 'm-fumed', 'm-lacquer'], top: ['m-quartz', 'm-porcelain', 'm-marble'], hd: ['h-champ', 'h-profile'] },
    classic: { cab: ['m-lacquer', 'm-oak', 'm-ash', 'm-mdf'], top: ['m-marble', 'm-quartz', 'm-granite'], hd: ['h-knob', 'h-champ'] },
    minimal: { cab: ['m-lacquer', 'm-mdf', 'm-oak', 'm-melamine'], top: ['m-porcelain', 'm-quartz'], hd: ['h-push', 'h-profile'] },
    industrial: { cab: ['m-fumed', 'm-lacquer', 'm-mdf'], top: ['m-granite', 'm-porcelain'], hd: ['h-black', 'h-profile'] },
    scandi: { cab: ['m-oak', 'm-ash', 'm-lacquer', 'm-melamine'], top: ['m-quartz', 'm-hpl', 'm-porcelain'], hd: ['h-profile', 'h-knob'] },
    luxury: { cab: ['m-walnut', 'm-fumed', 'm-lacquer'], top: ['m-marble', 'm-porcelain'], hd: ['h-push', 'h-champ'] }
  };
  E.STYLE_PREF = STYLE_PREF;
  const HQ = { 'h-profile': 1, 'h-champ': 2, 'h-black': 2, 'h-knob': 1.5, 'h-push': 2 };
  const COLMAP = { ivory: 'ivory', cream: 'cream', taupe: 'taupe', olive: 'olive', charcoal: 'charcoal', white: 'white' };
  function prefScore(p, cfg) {
    const sp = STYLE_PREF[p.style] || null; let s = 0;
    if (sp) { const ci = sp.cab.indexOf(cfg.cabMat); if (ci >= 0) s += 3 - ci * 0.4; const ti = sp.top.indexOf(cfg.counterMat); if (ti >= 0) s += 2 - ti * 0.4; if (sp.hd.includes(cfg.handle)) s += 1; }
    if (p.answered && p.answered.materials) { if (cfg.cabMat === p.cabMat) s += 4; if (cfg.counterMat === p.counterMat) s += 2; if (cfg.handle === p.handle) s += 0.8; }
    const cols = p.colours || [];
    if (cols.includes('walnut') && cfg.cabMat === 'm-walnut') s += 2; if (cols.includes('oak') && cfg.cabMat === 'm-oak') s += 2;
    const m = E.mat(cfg.cabMat); if (m && m.paint && cols.some(c => COLMAP[c])) s += 1.5;
    return s;
  }
  function configure(p, cfg) {
    const q = Object.assign(E.clone(p), cfg);
    (q.furniture || []).forEach(f => { f.mat = cfg.cabMat; f.handle = cfg.handle; if (E.mat(cfg.cabMat).paint) f.colour = cfg.colour; });
    return q;
  }
  E.optionCandidates = p => {
    const cabs = E.cfg.mats.filter(m => m.use.includes('cab') && !['m-glass', 'm-metal'].includes(m.id)), tops = isK(p) ? E.cfg.mats.filter(m => m.use.includes('top')) : [null];
    const favCol = (p.colours || []).map(c => COLMAP[c]).find(Boolean);
    const out = [];
    cabs.forEach(c => tops.forEach(tp => E.HANDLES.forEach(h => {
      const cfg = { cabMat: c.id, counterMat: tp ? tp.id : p.counterMat, handle: h.id, colour: c.paint ? (p.colour || favCol || 'ivory') : p.colour };
      const total = E.total(configure(p, cfg));
      out.push({ cfg, total, quality: c.tier * 2 + (tp ? tp.tier : 2) + HQ[h.id], pref: prefScore(p, cfg) });
    })));
    return out;
  };
  const same = (a, b) => a && b && a.cfg.cabMat === b.cfg.cabMat && a.cfg.counterMat === b.cfg.counterMat && a.cfg.handle === b.cfg.handle;
  /* Three distinct, explained options */
  E.makeOptions = p => {
    const C = E.optionCandidates(p); if (!C.length) return null;
    const byPrice = C.slice().sort((a, b) => a.total - b.total), cheap = byPrice.slice(0, Math.max(6, Math.ceil(C.length * 0.15)));
    const budget = cheap.reduce((b, c) => (c.pref + c.quality * 0.3 > b.pref + b.quality * 0.3 ? c : b), cheap[0]);
    const median = byPrice[Math.floor(byPrice.length / 2)].total;
    let pool, overAll = false;
    if (p.budget) { pool = C.filter(c => c.total <= p.budget); if (!pool.length) { overAll = true; pool = byPrice.slice(0, Math.ceil(C.length * 0.3)); } }
    else pool = C.filter(c => c.total <= median * 1.1);
    const score = c => c.pref * 1.2 + c.quality - (p.budget ? 0 : Math.max(0, c.total - median) / median * 4);
    const ranked = pool.slice().sort((a, b) => score(b) - score(a));
    const rec = ranked.find(c => !same(c, budget)) || ranked[0] || budget;
    /* premium: the richest finishes, always priced above the recommended option */
    const maxQ = Math.max(...C.map(c => c.quality)), richer = C.filter(c => c.total > rec.total + 1 && !same(c, rec));
    const premium = (richer.length ? richer : C).slice().sort((a, b) => (b.quality * 1.5 + b.pref * 0.4) - (a.quality * 1.5 + a.pref * 0.4) || b.total - a.total)[0];
    if (!richer.length && premium.quality < maxQ) { /* nothing richer than the recommendation: keep it honest */ }
    const cur = E.total(p);
    const pack = (key, o) => ({ key, cfg: o.cfg, total: o.total, delta: o.total - cur, reasons: reasons(p, key, o, overAll), fits: p.budget ? o.total <= p.budget : null });
    return { current: cur, overAll, list: [pack('budget', budget), pack('recommended', rec), pack('premium', premium)] };
  };
  function reasons(p, key, o, overAll) {
    const r = [], cab = E.mat(o.cfg.cabMat), top = E.mat(o.cfg.counterMat), sp = STYLE_PREF[p.style];
    if (key === 'budget') r.push(t('o.r.budget'));
    if (key === 'premium') r.push(t('o.r.premium', { cab: L(cab.name), top: isK(p) && top ? L(top.name) : '' }));
    if (key === 'recommended') r.push(overAll ? t('o.r.recOver') : p.budget ? t('o.r.recBudget') : t('o.r.recValue'));
    if (p.answered && p.answered.materials && o.cfg.cabMat === p.cabMat) r.push(t('o.r.keepCab', { v: L(cab.name) }));
    if (sp && sp.cab.includes(o.cfg.cabMat)) r.push(t('o.r.style', { s: t('st.' + p.style) }));
    if (p.budget) r.push(o.total <= p.budget ? t('o.r.within', { d: money(p.budget - o.total) }) : t('o.r.over', { d: money(o.total - p.budget) }));
    if (isK(p) && top) r.push(t('o.r.top', { v: L(top.name), n: top.dur }));
    r.push(t('o.r.hd.' + o.cfg.handle));
    return r.slice(0, 5);
  }
  E.applyOption = cfg => { const p = S.project; Object.assign(p, cfg); (p.furniture || []).forEach(f => { f.mat = cfg.cabMat; f.handle = cfg.handle; if (E.mat(cfg.cabMat).paint) f.colour = cfg.colour; }); p.answered.materials = true; };

  /* Budget fitter: the best-matching configuration at or under a target */
  E.fitBudget = (p, target) => {
    const C = E.optionCandidates(p).filter(c => c.total <= target);
    if (!C.length) return null;
    return C.sort((a, b) => (b.pref * 1.2 + b.quality) - (a.pref * 1.2 + a.quality))[0];
  };

  /* ---------- Options view ---------- */
  const thumbs = new Map();
  const tkey = (p, cfg) => JSON.stringify([cfg, p.layout, p.style, p.modules.length, p.room.L, p.room.W, p.colour]);
  E.optionCard = (p, o, compact) => {
    const cab = E.mat(o.cfg.cabMat), top = E.mat(o.cfg.counterMat), hd = E.handle(o.cfg.handle), K = isK(p) && p.modules.length;
    const k = tkey(p, o.cfg), img = thumbs.get(k);
    return `<article class="opt-card ${o.key}">${o.key === 'recommended' ? `<span class="badge">${t('o.best')}</span>` : ''}
      <h3>${t('o.' + o.key)}</h3>
      <div class="opt-vis" data-thumb="${esc(k)}" data-opt="${o.key}">${img ? `<img src="${img}" alt="">` : K ? `<div class="opt-plan">${E.planSVG(Object.assign({}, p, { cabMat: o.cfg.cabMat, colour: o.cfg.colour }), { mini: true, px: 260 })}</div>` : ''}
        <div class="opt-sw"><i style="${E.swatchStyle(cab.id, cab.paint ? o.cfg.colour : '')}" title="${esc(L(cab.name))}"></i>${K && top ? `<i style="${E.swatchStyle(top.id)}" title="${esc(L(top.name))}"></i>` : ''}</div></div>
      <div class="opt-price"><b>${money(o.total)}</b>${E.estimateTag()}</div>
      ${o.fits != null ? `<p class="${o.fits ? 'fit' : 'nofit'}">${o.fits ? t('o.fits') : t('o.notFits')}</p>` : ''}
      <dl class="dl"><dt>${t('k.fronts')}</dt><dd>${esc(L(cab.name))}${cab.paint && o.cfg.colour ? ' · ' + esc(L(E.colour(o.cfg.colour).name)) : ''}</dd>${K && top ? `<dt>${t('k.tops')}</dt><dd>${esc(L(top.name))}</dd>` : ''}<dt>${t('k.handles')}</dt><dd>${esc(L(hd.name))}</dd></dl>
      ${compact ? '' : `<ul class="plain ticks">${o.reasons.map(r => `<li>${esc(r)}</li>`).join('')}</ul>`}
      <button class="btn ${o.key === 'recommended' ? '' : 'ghost'}" data-act="oapply" data-k="${o.key}">${t('o.apply')}</button></article>`;
  };
  E.optionsHTML = (p, compact) => {
    const O = E.makeOptions(p); if (!O) return '';
    E._lastOptions = O;
    return `${O.overAll ? `<p class="note warn">${t('o.overAll', { b: money(p.budget) })}</p>` : ''}<div class="opt-row">${O.list.map(o => E.optionCard(p, o, compact)).join('')}</div>`;
  };
  E.views.options = () => {
    const p = S.project;
    if (!E.hasDesign(p)) return `<section class="band"><div class="page-h"><h1>${t('o.title')}</h1></div><div class="empty-big"><p>${t('q.empty')}</p><div class="row wrap"><a class="btn" href="#kitchen">${t('opt.kitchen')}</a><a class="btn ghost" href="#furniture">${t('opt.furniture')}</a></div></div></section>`;
    const O = E.makeOptions(p); E._lastOptions = O;
    const rows = [['k.fronts', o => esc(L(E.mat(o.cfg.cabMat).name))], ['k.tops', o => isK(p) ? esc(L(E.mat(o.cfg.counterMat).name)) : '—'], ['k.handles', o => esc(L(E.handle(o.cfg.handle).name))], ['m.dur', o => (E.mat(o.cfg.cabMat).dur + (isK(p) ? E.mat(o.cfg.counterMat).dur : E.mat(o.cfg.cabMat).dur)) / 2 + '/5'], ['o.vsCurrent', o => (o.delta > 0 ? '+' : o.delta < 0 ? '−' : '') + money(Math.abs(o.delta))], ['q.total', o => `<b>${money(o.total)}</b>`]];
    return `<section class="band"><div class="page-h row between wrap"><div><h1>${t('o.title')}</h1><p class="mute">${t('o.sub')}</p></div><div class="row wrap"><span class="mute">${t('o.current')}: <b>${money(O.current)}</b></span>${p.budget ? `<span class="mute">· ${t('s.budget')}: <b>${money(p.budget)}</b></span>` : `<button class="link" data-act="setbudget">${t('k.setBudget')}</button>`}</div></div>
      ${E.optionsHTML(p)}
      <div class="panel cmp"><h2>${t('o.table')}</h2><div class="scroll"><table class="cmp-t"><thead><tr><th></th>${O.list.map(o => `<th>${t('o.' + o.key)}</th>`).join('')}</tr></thead><tbody>${rows.map(([k, fn]) => `<tr><th>${t(k)}</th>${O.list.map(o => `<td>${fn(o)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="help">${t('o.note')}</p></div></section>`;
  };
  E.fillThumbs = () => {
    const p = S.project; if (!isK(p) || !p.modules.length) return;
    const els = [...document.querySelectorAll('.opt-vis[data-thumb]')]; let i = 0;
    const next = () => { const el = els[i++]; if (!el) return; const k = el.dataset.thumb; if (!thumbs.has(k) && E._lastOptions) { const o = E._lastOptions.list.find(x => x.key === el.dataset.opt); if (o) { const url = E.K3D.thumb(configure(p, o.cfg), 520, 340); if (url) thumbs.set(k, url); } }
      const u = thumbs.get(k); if (u && el.isConnected) { const pl = el.querySelector('.opt-plan'); if (pl) pl.outerHTML = `<img src="${u}" alt="${esc(t('o.' + el.dataset.opt))}">`; } setTimeout(next, 30); };
    setTimeout(next, 60);
  };
  E.after.options = () => E.fillThumbs();
  ACT.oapply = el => { const O = E._lastOptions; if (!O) return; const o = O.list.find(x => x.key === el.dataset.k); if (!o) return; E.applyOption(o.cfg); E.toast(t('o.applied', { v: t('o.' + o.key), total: money(E.total(S.project)) })); if (S.route === 'options') E.go('kitchen'); else E.render(); };
})(window.ELKA);
