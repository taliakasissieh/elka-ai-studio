/* ELKA AI V12 — parametric wardrobe and case-furniture engine.
   One authoritative model per piece (millimetres), used by the planner, the editor, the AI tools, validation, pricing,
   the 3D view, the 2D elevation and the ELKA Design File. Every change goes through W.apply(): it is made on a copy,
   validated deterministically, and only then committed (with undo). Impossible geometry is refused with a reason.
   Model:  { v, cat, W, H, D, t, back, plinth, doors, handle, light, mirror, sections: [{ id, w, owner, items: [...] }] }
   Item y is measured in mm from the top of the bottom panel (the interior floor) to the underside of the item.
   Items: shelf {th} · rail {use} · drawers {n, h} · shoe {n} · trouser · bag {n, h}                                   */
'use strict';
(function (E) {
  const KB = () => E.KB, uid = p => (E.uid ? E.uid(p) : p + Math.random().toString(36).slice(2, 8));
  const clone = o => JSON.parse(JSON.stringify(o));
  const R5 = v => Math.round(v / 5) * 5;
  const W = E.W12 = {};
  const H_ = { drawer: 180, shoe: 180, trouser: 90, bagRow: 300 };
  W.ITEM_H = it => it.k === 'shelf' ? (it.th || 18) : it.k === 'rail' ? 30 : it.k === 'drawers' ? (it.h || (it.n || 3) * H_.drawer) : it.k === 'shoe' ? (it.n || 2) * H_.shoe : it.k === 'trouser' ? H_.trouser : it.k === 'bag' ? (it.h || H_.bagRow) : 18;
  /* furniture categories on the same engine: base (plinth or legs), worktop, which compartments have doors, and their default arrangement */
  W.CAT = {
    wardrobe: { W: 2400, H: 2400, D: 600, plinth: 80, legs: 0, doors: 'hinged', secs: null },
    tv: { W: 2400, H: 520, D: 450, plinth: 60, legs: 0, doors: 'hinged', secs: [['pedestal', 0.2], ['media', 0.3], ['media', 0.3], ['cupboard', 0.2]] },
    shelving: { W: 1600, H: 2200, D: 350, plinth: 60, legs: 0, doors: 'open', secs: [['books', 0.5], ['books', 0.5]] },
    dining: { W: 2000, H: 850, D: 480, plinth: 0, legs: 150, top: { th: 25, over: 10 }, doors: 'hinged', secs: [['cupboard', 0.25], ['pedestal', 0.25], ['pedestal', 0.25], ['cupboard', 0.25]] },
    office: { W: 1600, H: 750, D: 700, plinth: 0, legs: 0, top: { th: 25, over: 0 }, doors: 'open', secs: [['pedestal', 0.3], ['knee', 0.7]] },
    dressing: { W: 1200, H: 760, D: 450, plinth: 0, legs: 0, top: { th: 25, over: 0 }, doors: 'open', mirror: true, secs: [['pedestal', 0.38], ['knee', 0.62]] },
    bedroom: { W: 550, H: 520, D: 400, plinth: 0, legs: 120, top: { th: 25, over: 5 }, doors: 'open', secs: [['pedestal', 1]] },
    living: { W: 2000, H: 900, D: 450, plinth: 60, legs: 0, doors: 'glass', secs: [['display', 0.33], ['cupboard', 0.34], ['display', 0.33]] },
    storage: { W: 1200, H: 2000, D: 500, plinth: 60, legs: 0, doors: 'hinged', secs: [['cupboard', 0.5], ['cupboard', 0.5]] },
    custom: { W: 1500, H: 2000, D: 600, plinth: 60, legs: 0, doors: 'hinged', secs: [['cupboard', 0.34], ['pedestal', 0.33], ['cupboard', 0.33]] }
  };
  W.CASE = Object.keys(W.CAT).concat(['dressing']).filter((v, i, a) => a.indexOf(v) === i);
  if (E.FCATS && !E.FCATS.dressing) E.FCATS.dressing = { w: 120, h: 76, d: 45, rng: [80, 200, 70, 85, 35, 60], sections: 2, doors: 'open', drawers: 3, shelves: 0, rail: false };
  if (E.FNAME && !E.FNAME.dressing) E.FNAME.dressing = { en: 'Dressing table', ar: 'تسريحة' };
  const OPEN_KINDS = ['media', 'books', 'knee', 'pedestal'];
  W.frontOf = (w, s) => s.front || (OPEN_KINDS.includes(s.kind) || w.doors === 'open' ? 'none' : 'door');
  W.base = w => (w.legs || 0) || w.plinth;
  W.topTh = w => (w.top ? w.top.th : w.t);
  W.innerH = w => w.H - W.base(w) - w.t - W.topTh(w);
  W.innerD = w => w.D - w.back - (w.doors === 'hinged' || w.doors === 'glass' ? 19 : w.doors === 'sliding' ? 90 : 0) - (w.top ? w.top.over || 0 : 0);
  W.doorDepth = w => (w.doors === 'hinged' || w.doors === 'glass' ? 19 : 0);
  W.secX = (w, i) => { let x = w.t; for (let k = 0; k < i; k++) x += w.sections[k].w + w.t; return x; };
  W.fitWidths = w => { const n = w.sections.length, free = w.W - (n + 1) * w.t, cur = w.sections.reduce((a, s) => a + s.w, 0) || 1; let acc = 0; w.sections.forEach((s, i) => { s.w = i === n - 1 ? free - acc : R5(s.w * free / cur); acc += s.w; }); };
  W.find = (w, id) => { for (const s of w.sections) { if (s.id === id) return { sec: s, item: null }; const it = s.items.find(x => x.id === id); if (it) return { sec: s, item: it }; } return null; };
  W.sorted = s => s.items.slice().sort((a, b) => a.y - b.y);
  W.railDrop = it => it.use === 'child' ? 750 : KB().drop(it.use || 'shirts');
  W.doorsOf = w => { const out = []; if (w.doors === 'open') return out;
    if (w.doors === 'sliding') { const n = Math.max(2, Math.ceil(w.W / 1100)), pw = (w.W - 2 * w.t) / n + 30; for (let i = 0; i < n; i++) out.push({ id: 'door-' + i, k: 'slide', i, n, w: Math.round(pw), track: i % 2 }); return out; }
    w.sections.forEach((s, si) => { if (W.frontOf(w, s) !== 'door') return; const n = s.w > 620 ? 2 : 1, dw = (s.w + w.t) / n; for (let j = 0; j < n; j++) out.push({ id: 'door-' + s.id + '-' + j, k: 'door', sec: s.id, si, j, n, w: Math.round(dw), hinge: n === 2 ? (j === 0 ? 'left' : 'right') : (s.hinge || (si % 2 ? 'right' : 'left')) }); });
    return out; };

  /* ---------------- planner: storage needs → sections ---------------- */
  const blankProfile = () => ({ who: 'adult', items: { shirts: 0, jackets: 0, trousers: 0, shortDresses: 0, coats: 0, longDresses: 0, abayas: 0 }, folded: 0, shoes: 0, bags: 0, accessories: false, jewellery: false, seasonal: true });
  W.blankProfile = blankProfile;
  // Catalogue hardware IDs are shared by the legacy quote and editable model.
  const HANDLE_IDS = ['h-profile', 'h-champ', 'h-black', 'h-knob', 'h-push'];
  W.validHandle = id => HANDLE_IDS.includes(id);
  W.normalizeHandle = id => W.validHandle(id) ? id : 'h-profile';
  W.newModel = (o = {}) => { const c = W.CAT[o.cat || 'wardrobe'] || W.CAT.custom; return { v: 1, cat: o.cat || 'wardrobe', W: o.W || c.W, H: o.H || c.H, D: o.D || c.D, t: 18, back: 8, plinth: o.plinth != null ? o.plinth : c.plinth, legs: c.legs || 0, top: c.top ? Object.assign({}, c.top) : null, doors: o.doors || c.doors, handle: W.normalizeHandle(o.handle), light: !!o.light, mirror: o.mirror != null ? !!o.mirror : !!c.mirror, sections: [], profile: null, notes: [] }; };
  /* the default arrangement of a category, scaled to the given size */
  W.preset = (cat, dims = {}, opts = {}) => { const c = W.CAT[cat] || W.CAT.custom, w = W.newModel(Object.assign({ cat }, dims, opts)); if (!c.secs) return W.plan({ W: w.W, H: w.H, D: w.D }, null, opts);
    const ih = W.innerH(w), free = w.W - (c.secs.length + 1) * w.t; w.sections = c.secs.map(([k, f]) => ({ id: uid('sec'), w: R5(free * f), kind: k, items: [] })); W.fitWidths(w); w.sections.forEach(s => { s.items = secLayout(w, s.kind, ih, s.w, {}); }); return w; };
  function secLayout(w, kind, ih, sw, opt = {}) {
    const t = w.t, items = [], sh = y => items.push({ id: uid('sh'), k: 'shelf', y: R5(y), th: t }), rail = (y, use) => items.push({ id: uid('rl'), k: 'rail', y: R5(y), use }), drw = (y, n) => items.push({ id: uid('dr'), k: 'drawers', y: R5(y), n, h: n * H_.drawer });
    const gap = KB().val('rail.topGap', 60), top = ih - 380;
    if (kind === 'long' || kind === 'medium') { const use = opt.use || (kind === 'long' ? 'longDresses' : 'shortDresses'), drop = KB().drop(use);
      const hasTop = top - gap - 30 >= drop + 20; const ry = hasTop ? top - gap - 30 : ih - gap - 30; if (hasTop) sh(top); rail(ry, use);
      const free = ry - drop; if (free >= 2 * H_.drawer + 20 && kind === 'medium') drw(0, Math.min(3, Math.floor((free - 20) / H_.drawer))); else if (free >= H_.shoe + 20 && opt.shoesBelow) items.push({ id: uid('so'), k: 'shoe', y: 0, n: Math.min(2, Math.floor((free - 20) / H_.shoe)) }); }
    else if (kind === 'double') { const d = KB().drop(opt.use || 'shirts'), r1 = d + 50, r2 = Math.max(r1 + 30 + gap + t + d + 10, Math.min(ih - gap - 30 - (ih - (r1 + 2 * d + 200) > 400 ? 380 : 0), r1 + 30 + gap + t + d + 10)); rail(r1, opt.use || 'shirts'); sh(r1 + 30 + gap); rail(r2, opt.use2 || opt.use || 'shirts'); if (ih - r2 > 400) sh(ih - 380); }
    else if (kind === 'short') { const n = opt.drawers == null ? 3 : opt.drawers, bank = n * H_.drawer, d = KB().drop(opt.use || 'shirts'); if (n) drw(0, n); const s0 = n ? bank + 10 : 0; if (n) sh(s0); const ry = Math.min(ih - gap - 30 - 380, (n ? s0 + t : 0) + d + 60); rail(ry, opt.use || 'shirts'); if (opt.trouser) items.push({ id: uid('tr'), k: 'trouser', y: R5((n ? s0 + t : 0) + 20) }); for (let y = ry + 30 + gap; y < ih - 200; y += 380) sh(y); }
    else if (kind === 'child') { drw(0, 2); sh(2 * H_.drawer + 10); const ry = Math.max(2 * H_.drawer + 10 + t + 760, KB().val('reach.childRail', 1200) - 150); rail(ry, 'child'); sh(ry + 30 + gap); for (let y = ry + 30 + gap + 380; y < ih - 250; y += 380) sh(y); }
    else if (kind === 'shoes') { const n = Math.max(2, Math.min(5, opt.shoeTiers || 3)); items.push({ id: uid('so'), k: 'shoe', y: 0, n }); const b = n * H_.shoe + 10; for (let y = b; y < ih - 200; y += 330) sh(y); }
    else if (kind === 'bags') { drw(0, 3); const b0 = 3 * H_.drawer + 10; sh(b0); for (let y = b0 + 330; y < ih - 380; y += 330) sh(y); items.push({ id: uid('bg'), k: 'bag', y: R5(Math.max(b0 + 340, ih - 380)), n: Math.max(2, Math.round(sw / 300)), h: 360 }); }
    else if (kind === 'books') { const g = opt.gap || 300; for (let y = 0; y < ih - 150; y += g + t) sh(y); }
    else if (kind === 'media') { if (ih > 460) sh(Math.round(ih / 2)); }
    else if (kind === 'knee') { }
    else if (kind === 'pedestal') { const n = Math.max(1, Math.min(6, opt.drawers || Math.floor(ih / 170))); items.push({ id: uid('dr'), k: 'drawers', y: 0, n, h: Math.min(ih, Math.round(ih / n) * n), ext: true }); }
    else if (kind === 'cupboard' || kind === 'display') { const n = Math.max(0, Math.round(ih / 350) - 1); for (let k = 1; k <= n; k++) sh(Math.round(ih * k / (n + 1))); }
    else { const n = opt.drawers == null ? 4 : opt.drawers; if (n) drw(0, n); const b0 = n ? n * H_.drawer + 10 : 0; for (let y = b0; y < ih - 150; y += opt.gap || 330) sh(y); }
    return items.filter(it => it.y >= 0 && it.y + W.ITEM_H(it) <= ih);
  }
  /* profiles: one per person (shared wardrobes get one zone each); returns the model and the reasons for each choice */
  W.plan = (dims, profiles, opts = {}) => {
    const w = W.newModel(Object.assign({}, dims, opts)), ih = W.innerH(w), why = [];
    const ps = (Array.isArray(profiles) ? profiles : [profiles]).filter(Boolean).map(p => Object.assign(blankProfile(), p, { items: Object.assign(blankProfile().items, (p || {}).items) }));
    if (!ps.length) ps.push(blankProfile());
    const nMin = Math.max(ps.length > 1 ? 2 : 1, Math.ceil(w.W / 1000)), nMax = Math.max(nMin, Math.floor(w.W / 600)), est = Math.round(w.W / 800), per = KB().val('rail.perItem', {});
    const groups = p => [['longDresses', 'abayas'], ['shortDresses', 'coats'], ['shirts', 'jackets', 'trousers']].filter(g => g.some(k => p.items[k] > 0)).length;
    const wants = ps.map(p => groups(p) + (p.shoes > 0) + (p.bags > 0) + ((p.folded > 0 || p.accessories || p.jewellery) ? 1 : 0) + (p.who === 'child'));
    let pool = []; const nSec = E.clamp(Math.max(est, wants.reduce((a, b) => a + b, 0)), nMin, nMax), sw = (w.W - (nSec + 1) * w.t) / nSec;
    const share = ps.map((p, i) => Math.round(nSec * (i + 1) / ps.length) - Math.round(nSec * i / ps.length));
    ps.forEach((p, pi) => {
      const n = Math.max(1, share[pi]), it = p.items, list = [];
      const railMm = g => (it[g] || 0) * (per[g] || 40);
      const longMm = railMm('longDresses') + railMm('abayas') + (it.coats > 0 && (it.longCoats || p.longCoats) ? railMm('coats') : 0);
      const medMm = railMm('shortDresses') + (it.coats > 0 && !(it.longCoats || p.longCoats) ? railMm('coats') : 0);
      const shortMm = railMm('shirts') + railMm('jackets') + railMm('trousers');
      if (p.who === 'child') { list.push(['child', {}]); why.push({ k: 'child' }); }
      if (longMm > 0) { const k = Math.max(1, Math.round(longMm / sw)); for (let j = 0; j < k; j++) list.push(['long', { use: it.abayas >= (it.longDresses || 0) ? 'abayas' : 'longDresses', shoesBelow: p.shoes > 0 }]); why.push({ k: 'long', mm: longMm }); }
      if (medMm > 0) { list.push(['medium', { use: it.shortDresses ? 'shortDresses' : 'coats' }]); why.push({ k: 'medium', mm: medMm }); }
      if (shortMm > 0) { const dbl = ih >= KB().val('rail.doubleMinH', 2100) && (it.jackets || 0) + (it.shirts || 0) > 0 && shortMm > sw * 1.2; const k = Math.max(1, Math.round(shortMm / (dbl ? 2 * sw : sw)));
        for (let j = 0; j < k; j++) list.push(dbl ? ['double', { use: it.jackets > it.shirts ? 'jackets' : 'shirts', use2: 'shirts' }] : ['short', { use: it.jackets > it.shirts ? 'jackets' : 'shirts', trouser: it.trousers > 0, drawers: 3 }]); why.push({ k: dbl ? 'double' : 'short', mm: shortMm }); }
      if (p.shoes > 0) { list.push(['shoes', { shoeTiers: Math.ceil(p.shoes / Math.max(2, Math.floor(sw / 220))) }]); why.push({ k: 'shoes', n: p.shoes }); }
      if (p.bags > 0) { list.push(['bags', {}]); why.push({ k: 'bags', n: p.bags }); }
      if (p.folded > 0 || p.accessories || p.jewellery || !list.length) { list.push(['shelves', { drawers: p.jewellery || p.accessories ? 4 : 3 }]); why.push({ k: 'shelves' }); }
      if (p.who !== 'child' && !longMm && !medMm && !shortMm) list.unshift(['short', { drawers: 2 }]);
      while (list.length > n) { const i = list.findIndex(x => x[0] === 'shelves' || x[0] === 'bags'); if (i >= 0 && list.length > 1) list.splice(i, 1); else list.pop(); }
      while (list.length < n) list.push(list.length % 2 ? ['shelves', {}] : ['short', { drawers: 3 }]);
      pool = pool.concat(list.map(x => x.concat([ps.length > 1 ? pi : null])));
    });
    w.sections = pool.slice(0, nSec).map(([k, o, owner]) => ({ id: uid('sec'), w: R5(sw), kind: k, owner, items: secLayout(w, k, ih, sw, o) }));
    W.fitWidths(w); w.profile = ps; w.planWhy = why; return w;
  };
  /* a model for a piece first configured in the older configurator (cm fields) */
  W.fromLegacy = c => { if (c.cat !== 'wardrobe') return W.preset(W.CAT[c.cat] ? c.cat : 'custom', { W: (c.w || 150) * 10, H: (c.h || 200) * 10, D: (c.d || 50) * 10 }, { doors: c.doors === 'open' ? undefined : c.doors, handle: c.handle }); const w = W.newModel({ cat: c.cat, W: (c.w || 240) * 10, H: (c.h || 250) * 10, D: (c.d || 60) * 10, doors: c.doors === 'glass' ? 'glass' : c.doors || 'hinged', light: !!c.led, handle: c.handle });
    const n = E.clamp(c.sections || 3, 1, 8), sw = (w.W - (n + 1) * w.t) / n, ih = W.innerH(w);
    w.sections = Array.from({ length: n }, (_, i) => ({ id: uid('sec'), w: R5(sw), kind: c.rail && i % 2 === 0 ? 'short' : 'shelves', items: secLayout(w, c.rail && i % 2 === 0 ? 'short' : 'shelves', ih, sw, { drawers: i === n - 1 ? Math.min(6, c.drawers || 0) : 0 }) }));
    W.fitWidths(w); return w; };
  // Exact new-wardrobe layout for review AI. No automatic drawer banks,
  // invented garment capacities or dropped sections. This is a proposal,
  // not a mutation of the supplied furniture record.
  W.layoutFromLegacy = (c, modes, ctx = {}) => {
    if (!c || c.cat !== 'wardrobe' || c.drawers !== 0 || !Array.isArray(modes) || modes.length < 1 || modes.length > 8 ||
        modes.some(k=>!['long','short','shelves'].includes(k))) return {ok:false,reason:'layout'};
    if ([c.w,c.h,c.d].some(n=>!Number.isFinite(n)||n<=0)) return {ok:false,reason:'dimensions'};
    const base=W.fromLegacy({...c,sections:modes.length,drawers:0});
    const ops=base.sections.map((s,i)=>({op:'presetSection',sec:s.id,kind:modes[i],
      opt:{drawers:0,use:modes[i]==='long'?'longDresses':'shirts'}}));
    const r=W.apply(base,ops,ctx);
    if(!r.ok)return r;
    const w=r.model;
    if(w.W!==c.w*10||w.H!==c.h*10||w.D!==c.d*10||w.doors!==c.doors||
       w.sections.length!==modes.length||w.sections.some((s,i)=>s.kind!==modes[i]||
          s.items.some(it=>it.k==='drawers')||
          !s.items.some(it=>modes[i]==='shelves'?it.k==='shelf':it.k==='rail'&&it.use===(modes[i]==='long'?'longDresses':'shirts'))))
      return {ok:false,reason:'layout'};
    const errs=W.errors(w,ctx);
    if(errs.length)return {ok:false,reason:'invalid',errors:errs};
    return {ok:true,model:w,checks:W.validate(w,ctx)};
  };
  /* design reasoning for the other categories: a few questions about real use set the arrangement and sizes (values from kb12.js; assumptions are marked there) */
  W.CATQ = { tv: [['tvIn', 55, 32, 98], ['devices', 2, 0, 6], ['closed', 1, 0, 1]], office: [['monitors', 1, 1, 3], ['drawers', 3, 0, 6], ['printer', 0, 0, 1]], shelving: [['bookType', 1, 0, 2], ['books', 150, 0, 2000], ['display', 0, 0, 1]],
    dressing: [['jewellery', 1, 0, 1], ['mirror', 1, 0, 1], ['drawers', 3, 1, 5]], dining: [['crockery', 1, 0, 1], ['glass', 1, 0, 1], ['cutlery', 1, 0, 1]], bedroom: [['mattress', 55, 30, 80], ['drawers', 2, 1, 3]],
    living: [['display', 1, 0, 1], ['closed', 1, 0, 1]], storage: [['tall', 1, 0, 1], ['drawers', 0, 0, 6]], custom: [['drawers', 2, 0, 6], ['display', 0, 0, 1]] };
  W.planCat = (cat, dims, a = {}) => { const why = [], q = k => a[k] != null ? +a[k] : ((W.CATQ[cat] || []).find(x => x[0] === k) || [0, 0])[1];
    let w = W.newModel(Object.assign({ cat }, dims)); const secs = [];
    if (cat === 'tv') { const tvW = Math.round(q('tvIn') * 25.4 * 0.872); w.W = Math.max(w.W, R5(tvW * 1.4)); why.push({ k: 'tv', mm: tvW }); secs.push(['pedestal', 0.2, { drawers: 2 }]); for (let i = 0; i < Math.max(1, Math.ceil(q('devices') / 2)); i++) secs.push(['media', 0.6 / Math.max(1, Math.ceil(q('devices') / 2))]); secs.push([q('closed') ? 'cupboard' : 'media', 0.2]); }
    else if (cat === 'office') { const need = [0, 1200, 1400, 1800][q('monitors')] || 1400; w.W = Math.max(w.W, need); w.H = E.clamp(w.H, KB().val('desk.hMin', 700), KB().val('desk.hMax', 780)); why.push({ k: 'desk', mm: need }); const ped = q('printer') ? 2 : 1; secs.push(['pedestal', 0.28, { drawers: q('drawers') || 3 }]); secs.push(['knee', ped === 2 ? 0.44 : 0.72]); if (ped === 2) secs.push(['cupboard', 0.28]); }
    else if (cat === 'shelving') { const gap = [230, 300, 380][q('bookType')] || 300, per = 0.028 * 1000; const rowsPerSec = Math.max(1, Math.floor((W.innerH(w) + 18) / (gap + 18))), secW = 800; const runMm = q('books') * per, n = E.clamp(Math.max(Math.ceil(runMm / (rowsPerSec * secW)), Math.ceil((w.W - 18) / (secW + 18))), 1, 8); w.W = Math.max(w.W, n * secW + (n + 1) * 18); why.push({ k: 'books', mm: gap, n }); for (let i = 0; i < n; i++) secs.push(['books', 1 / n, { gap }]); if (q('display')) secs.push(['display', 0.25]); }
    else if (cat === 'dressing') { w.mirror = !!q('mirror'); w.H = E.clamp(w.H, KB().val('desk.hMin', 700), KB().val('desk.hMax', 780)); secs.push(['pedestal', 0.38, { drawers: q('drawers') }]); secs.push(['knee', 0.62]); why.push({ k: 'dressing' }); }
    else if (cat === 'dining') { if (q('glass')) secs.push(['display', 0.25]); secs.push(['pedestal', 0.25, { drawers: q('cutlery') ? 3 : 2 }]); if (q('crockery')) secs.push(['cupboard', 0.25]); secs.push(['cupboard', 0.25]); why.push({ k: 'sideboard' }); }
    else if (cat === 'bedroom') { w.H = R5(q('mattress') * 10 + 20); secs.push(['pedestal', 1, { drawers: q('drawers') }]); why.push({ k: 'bedside', mm: w.H }); }
    else { const c = W.CAT[cat] || W.CAT.custom; (c.secs || []).forEach(([k, f]) => secs.push([k, f, {}])); if (q('display')) secs.push(['display', 0.3]); if (q('drawers')) secs.push(['pedestal', 0.3, { drawers: q('drawers') }]); }
    const ih = W.innerH(w), free = w.W - (secs.length + 1) * w.t, tot = secs.reduce((x, y) => x + y[1], 0);
    w.sections = secs.map(([k, f, o]) => ({ id: uid('sec'), w: R5(free * f / tot), kind: k, items: [], o: o || {} })); W.fitWidths(w); w.sections.forEach(se => { se.items = secLayout(w, se.kind, ih, se.w, se.o); delete se.o; }); w.planWhy = why; return w; };
  /* keep the legacy configurator fields (used by existing pricing, summaries and exports) in step with the model */
  W.syncLegacy = (c, w) => { c.w = w.W / 10; c.h = w.H / 10; c.d = w.D / 10; c.sections = w.sections.length; c.doors = w.doors; c.led = !!w.light; c.handle = W.normalizeHandle(w.handle);
    c.drawers = w.sections.reduce((a, s) => a + s.items.filter(i => i.k === 'drawers').reduce((b, i) => b + (i.n || 0), 0), 0);
    c.shelves = Math.round(w.sections.reduce((a, s) => a + s.items.filter(i => i.k === 'shelf').length, 0) / Math.max(1, w.sections.length));
    c.rail = w.sections.some(s => s.items.some(i => i.k === 'rail')); c.shoe = w.sections.some(s => s.items.some(i => i.k === 'shoe')); c.mirror = !!w.mirror; return c; };

  /* ---------------- deterministic validation ---------------- */
  W.validate = (w, ctx = {}) => {
    const out = [], v = (sev, code, p, id, kb) => out.push({ sev, code, p: p || {}, id: id || null, kb: kb || null });
    const ih = W.innerH(w), idp = W.innerD(w), kb = KB();
    if (w.W < 400 || w.W > 6000) v('err', 'size.w', { v: w.W }); if (w.H < ((w.cat || 'wardrobe') === 'wardrobe' ? 600 : 300) || w.H > 3000) v('err', 'size.h', { v: w.H }); if (w.D < 300 || w.D > 800) v('err', 'size.d', { v: w.D });
    if (ctx.ceiling && w.H > ctx.ceiling - 20) v('err', 'size.ceiling', { h: w.H, c: ctx.ceiling }, null, 'ceiling.gap');
    if (ctx.wall && w.W > ctx.wall) v('err', 'size.wall', { w: w.W, wall: ctx.wall });
    const sum = w.sections.reduce((a, s) => a + s.w, 0) + (w.sections.length + 1) * w.t; if (Math.abs(sum - w.W) > 2) v('err', 'sec.sum', { sum, W: w.W });
    const hangs = w.sections.some(s => s.items.some(i => i.k === 'rail'));
    if (hangs && idp < kb.val('depth.hangMin', 550)) v('err', 'depth.hang', { d: idp, min: kb.val('depth.hangMin') }, null, 'depth.hangMin');
    else if (hangs && idp < kb.val('depth.hangRec', 600) && w.sections.some(s => s.items.some(i => i.k === 'rail' && ['jackets', 'coats'].includes(i.use)))) v('warn', 'depth.coats', { d: idp, rec: kb.val('depth.hangRec') }, null, 'depth.hangRec');
    if (w.doors === 'sliding') { const ds = W.doorsOf(w), mx = kb.val('sliding.panelMax', 1200); ds.forEach(d => { if (d.w > mx) v('warn', 'door.slideW', { w: d.w, max: mx }, d.id, 'sliding.panelMax'); }); }
    if (w.doors === 'hinged' || w.doors === 'glass') W.doorsOf(w).forEach(d => { const dh = w.H - w.plinth, mx = kb.val('hinge.maxDoorW', 600); if (d.w > mx + 50) v('err', 'door.wide', { w: d.w, max: mx }, d.id, 'hinge.maxDoorW'); else if (d.w > mx) v('warn', 'door.wideHinge', { w: d.w }, d.id, 'hinge.maxDoorW'); if (d.w > dh && dh > 900) v('err', 'door.proportion', { w: d.w, h: dh }, d.id, 'hinge.maxDoorW'); });
    w.sections.forEach((s, si) => {
      if (s.w < 150) v('err', 'sec.narrow', { w: s.w, n: si + 1 }, s.id);
      const its = W.sorted(s);
      its.forEach((it, i) => { const top = it.y + W.ITEM_H(it);
        if (it.y < 0 || top > ih + 0.5) v('err', 'item.outside', { k: it.k, n: si + 1 }, it.id);
        const nx = its[i + 1]; if (nx && nx.y < top - 0.5 && !(it.k === 'rail' && nx.k === 'rail' && false)) v('err', 'item.overlap', { a: it.k, b: nx.k, n: si + 1 }, it.id);
        if (it.k === 'shelf') { const span = s.w, th = it.th || 18; if (th <= 19 && span > kb.val('shelf.spanMax', 1000)) v('err', 'shelf.span', { w: span, th }, it.id, 'shelf.spanMax'); else if (th <= 19 && span > kb.val('shelf.spanWarn', 800)) v('warn', 'shelf.spanW', { w: span, th }, it.id, 'shelf.spanWarn');
          if (nx && nx.k === 'shelf' && nx.y - top < kb.val('shelf.minGap', 120)) v('warn', 'shelf.tight', { g: Math.round(nx.y - top) }, nx.id, 'shelf.minGap'); }
        if (it.k === 'rail') { const drop = W.railDrop(it), below = its.slice(0, i).reduce((m, x) => Math.max(m, x.y + W.ITEM_H(x)), 0), clear = it.y - below;
          if (clear < drop - 1) v('err', 'rail.drop', { use: it.use, need: drop, have: Math.round(clear), n: si + 1 }, it.id, 'drop.' + (it.use === 'child' ? 'shirts' : it.use));
          if (nx && nx.y - (it.y + 30) < kb.val('rail.topGap', 60)) v('err', 'rail.top', { g: Math.round(nx.y - it.y - 30), need: kb.val('rail.topGap', 60) }, it.id, 'rail.topGap');
          if (s.w > kb.val('rail.maxSpan', 1000)) v('warn', 'rail.span', { w: s.w }, it.id, 'rail.maxSpan');
          const hFloor = W.base(w) + w.t + it.y; if (s.owner == null && it.use !== 'child' && hFloor > kb.val('reach.adultMax', 1900) + 150) v('warn', 'rail.high', { h: Math.round(hFloor) }, it.id, 'reach.adultMax');
          if (it.use === 'child' && hFloor > kb.val('reach.childRail', 1200) + 100) v('warn', 'rail.child', { h: Math.round(hFloor) }, it.id, 'reach.childRail'); }
        if (it.k === 'drawers') { const nl = kb.drawerNL(idp); if (!nl) v('err', 'drawer.depth', { d: idp }, it.id, 'drawer.nl'); if (s.w < kb.val('drawer.minW', 200)) v('err', 'drawer.narrow', { w: s.w }, it.id, 'drawer.minW');
          if (w.doors === 'sliding') v('info', 'drawer.slide', {}, it.id); if ((it.h || 0) / Math.max(1, it.n) < 100) v('err', 'drawer.low', { h: Math.round(it.h / it.n) }, it.id); }
        if (it.k === 'shoe') { const above = its.slice(i + 1).find(x => x.k === 'rail'); if (above && s.items.some(x => x.k === 'rail' && x.y < it.y)) v('warn', 'shoe.above', {}, it.id, 'shelf.shoes'); }
      });
    });
    const cat = w.cat || 'wardrobe', hasStore = cat === 'shelving' || w.sections.some(s => s.items.some(i => i.k === 'drawers') || W.frontOf(w, s) === 'door');
    if (['office', 'dressing'].includes(cat) && (w.H < kb.val('desk.hMin', 700) || w.H > kb.val('desk.hMax', 780))) v('warn', 'desk.height', { h: w.H }, null, 'desk.height');
    w.sections.forEach((s, i) => { if (s.kind === 'knee' && s.w < kb.val('desk.knee', 600)) v('err', 'desk.knee', { w: s.w, need: kb.val('desk.knee', 600) }, s.id, 'desk.knee');
      if (s.kind === 'books') { const sh = W.sorted(s).filter(x => x.k === 'shelf'); for (let k = 1; k < sh.length; k++) { const g = sh[k].y - sh[k - 1].y - (sh[k - 1].th || 18); if (g < kb.val('books.minGap', 230)) v('warn', 'books.gap', { g }, sh[k].id, 'books.gap'); }
        if ((s.items.find(x => x.k === 'shelf') || {}).th <= 19 && s.w > kb.val('books.span', 800)) v('warn', 'books.span', { w: s.w }, s.id, 'books.span'); }
      if (s.kind === 'media' && W.innerH(w) < 120) v('warn', 'media.low', {}, s.id); });
    if (W.innerD(w) < 250 && w.sections.some(s => s.kind === 'books')) v('warn', 'books.depth', { d: W.innerD(w) }, null, 'books.depth');
    if (w.H >= kb.val('tip.h', 686) && hasStore && !w.wallHung && !['office', 'dressing', 'bedroom'].includes(cat)) v('info', 'tip', {}, null, 'tip.h');
    if (!out.some(x => x.sev === 'err')) v('info', 'review', {});
    return out;
  };
  W.errors = (w, ctx) => W.validate(w, ctx).filter(x => x.sev === 'err');

  /* ---------------- operations (AI, natural language and manual editor all use these) ---------------- */
  const OPS = {
    moveItem(w, a) { const f = W.find(w, a.id); if (!f || !f.item) throw 'noitem'; f.item.y = Math.round(f.item.y + (a.dy || 0)); },
    setItemY(w, a) { const f = W.find(w, a.id); if (!f || !f.item) throw 'noitem'; f.item.y = R5(a.y); },
    setGap(w, a) { const f = W.find(w, a.id); if (!f || !f.item) throw 'noitem'; const its = W.sorted(f.sec), i = its.indexOf(f.item), top = f.item.y + W.ITEM_H(f.item);
      if (a.dir === 'below') { const b = its[i - 1]; if (!b) throw 'nobelow'; f.item.y = Math.round(b.y + W.ITEM_H(b) + a.gap); } else { const nx = its[i + 1]; if (!nx) throw 'noabove'; const dy = Math.round(top + a.gap) - nx.y; its.slice(i + 1).forEach(x => { if (x.k === 'shelf' && (x === nx || a.cascade)) x.y += dy; }); } },
    spaceShelves(w, a) { const s = W.find(w, a.sec).sec, sh = W.sorted(s).filter(i => i.k === 'shelf'); if (sh.length < 2) throw 'noshelves'; for (let i = 1; i < sh.length; i++) sh[i].y = Math.round(sh[i - 1].y + (sh[i - 1].th || 18) + a.gap); },
    addItem(w, a) { const s = W.find(w, a.sec).sec, it = Object.assign({ id: uid(a.k.slice(0, 2)), k: a.k, y: 0 }, a.k === 'shelf' ? { th: w.t } : a.k === 'drawers' ? { n: a.n || 2, h: (a.n || 2) * H_.drawer } : a.k === 'rail' ? { use: a.use || 'shirts' } : a.k === 'shoe' ? { n: a.n || 2 } : a.k === 'bag' ? { n: 2, h: H_.bagRow } : {});
      it.y = a.y != null ? R5(a.y) : W.freeSlot(w, s, W.ITEM_H(it), a.k === 'rail' ? W.railDrop(it) : 0); if (it.y == null) throw 'nospace'; s.items.push(it); return it.id; },
    removeItem(w, a) { const f = W.find(w, a.id); if (!f || !f.item) throw 'noitem'; f.sec.items = f.sec.items.filter(x => x !== f.item); },
    duplicateItem(w, a) { const f = W.find(w, a.id); if (!f || !f.item) throw 'noitem'; const c = clone(f.item); c.id = uid(c.k.slice(0, 2)); const y = W.freeSlot(w, f.sec, W.ITEM_H(c), c.k === 'rail' ? W.railDrop(c) : 0, f.item.y); if (y == null) throw 'nospace'; c.y = y; f.sec.items.push(c); return c.id; },
    setRailUse(w, a) { const f = W.find(w, a.id); if (!f || f.item.k !== 'rail') throw 'norail'; f.item.use = a.use; },
    makeLong(w, a) { const f = W.find(w, a.id || a.sec); const s = f.sec, ih = W.innerH(w), use = a.use || 'longDresses', drop = KB().drop(use), gap = KB().val('rail.topGap', 60);
      let rail = (f.item && f.item.k === 'rail') ? f.item : W.sorted(s).filter(i => i.k === 'rail').pop(); if (!rail) { rail = { id: uid('rl'), k: 'rail', use, y: 0 }; s.items.push(rail); }
      s.items.filter(i => i.k === 'rail' && i !== rail).forEach(i => { s.items = s.items.filter(x => x !== i); });
      const above = W.sorted(s).filter(i => i.y > rail.y && i.k === 'shelf'); const topSh = above.length ? above[0] : null;
      let ry = (topSh && topSh.y - gap - 30 >= drop) ? topSh.y - gap - 30 : null; if (ry == null) { s.items = s.items.filter(i => !(i.k === 'shelf' && i.y > drop && i.y < ih - 300)); const t2 = W.sorted(s).filter(i => i.k === 'shelf' && i.y >= ih - 400)[0]; ry = t2 ? t2.y - gap - 30 : ih - gap - 30; }
      rail.y = R5(ry); rail.use = use; const bottom = rail.y - drop; s.items = s.items.filter(i => i === rail || i.y >= rail.y || i.y + W.ITEM_H(i) <= bottom); s.kind = 'long'; },
    addDrawers(w, a) { const f = W.find(w, a.id || a.sec), s = f.sec, n = a.n || 3, h = n * H_.drawer, its = W.sorted(s), rail = f.item && f.item.k === 'rail' ? f.item : its.find(i => i.k === 'rail');
      if (rail) { const bottom = rail.y - W.railDrop(rail), floorItems = its.filter(i => i.y < rail.y); const occ = floorItems.reduce((m, x) => Math.max(m, x.y + W.ITEM_H(x)), 0); const y0 = occ ? occ + 10 : 0;
        if (y0 + h > bottom) { const lift = y0 + h - bottom; const room = (its.find(i => i.y > rail.y) || { y: W.innerH(w) }).y - (rail.y + 30) - KB().val('rail.topGap', 60); if (lift > room) throw { code: 'drawers.noroom', need: Math.round(lift), room: Math.max(0, Math.round(room)) }; rail.y = R5(rail.y + lift); }
        s.items.push({ id: uid('dr'), k: 'drawers', y: R5(y0), n, h }); }
      else { const y = W.freeSlot(w, s, h, 0, 0); if (y == null) throw 'nospace'; s.items.push({ id: uid('dr'), k: 'drawers', y, n, h }); } },
    setDrawers(w, a) { const f = W.find(w, a.id); if (!f || f.item.k !== 'drawers') throw 'nodrawers'; if (a.n != null) f.item.n = E.clamp(Math.round(a.n), 1, 8); f.item.h = a.h != null ? R5(a.h) : f.item.n * H_.drawer; },
    setShelfTh(w, a) { const f = W.find(w, a.id); f.item.th = a.th; },
    moveSection(w, a) { const i = w.sections.findIndex(s => s.id === a.sec), j = i + (a.dir < 0 ? -1 : 1); if (i < 0 || j < 0 || j >= w.sections.length) throw 'edge'; const s = w.sections; [s[i], s[j]] = [s[j], s[i]]; },
    setSectionW(w, a) { const i = w.sections.findIndex(s => s.id === a.sec); if (i < 0) throw 'nosec'; const n = w.sections.length; if (n === 1) throw 'onesec'; const d = R5(a.w) - w.sections[i].w, j = i < n - 1 ? i + 1 : i - 1; w.sections[i].w += d; w.sections[j].w -= d; },
    addSection(w, a) { const s = { id: uid('sec'), w: 600, kind: a.kind || 'shelves', items: [] }; w.sections.splice(a.at == null ? w.sections.length : a.at, 0, s); W.fitWidths(w); s.items = secLayout(w, s.kind, W.innerH(w), s.w, {}); },
    removeSection(w, a) { if (w.sections.length < 2) throw 'onesec'; w.sections = w.sections.filter(s => s.id !== a.sec); W.fitWidths(w); },
    duplicateSection(w, a) { const i = w.sections.findIndex(s => s.id === a.sec); const c = clone(w.sections[i]); c.id = uid('sec'); c.items.forEach(x => { x.id = uid(x.k.slice(0, 2)); }); w.sections.splice(i + 1, 0, c); W.fitWidths(w); },
    presetSection(w, a) { const f = W.find(w, a.sec), s = f.sec; s.kind = a.kind; s.items = secLayout(w, a.kind, W.innerH(w), s.w, a.opt || {}); },
    setSize(w, a) { const oldIH = W.innerH(w); if (a.W) { w.W = R5(a.W); W.fitWidths(w); } if (a.D) w.D = R5(a.D); if (a.H) { w.H = R5(a.H); const ih = W.innerH(w), d = ih - oldIH; w.sections.forEach(s => s.items.forEach(i => { if (i.y > oldIH * 0.55) i.y = R5(i.y + d); })); } },
    set(w, a) { if (a.handle !== undefined && !W.validHandle(a.handle)) throw 'invalidHandle'; ['doors', 'handle', 'light', 'mirror', 'plinth', 't'].forEach(k => { if (a[k] !== undefined) w[k] = a[k]; }); if (a.hinge && a.sec) W.find(w, a.sec).sec.hinge = a.hinge; }
  };
  W.OPS = Object.keys(OPS);
  /* lowest free vertical slot of height h in a section (optionally needing `drop` clear below, starting near `near`) */
  W.freeSlot = (w, s, h, drop, near) => { const ih = W.innerH(w), its = W.sorted(s), dr = drop || 0;
    const free = y => y >= dr - 0.5 && y + h <= ih + 0.5 && its.every(i => { const a = i.y, b = i.y + W.ITEM_H(i); return b <= y - dr + 0.5 || a >= y + h - 0.5; });
    const c = [0, dr].concat(near != null ? [near + 40, near - 40 - h] : []).concat(its.map(i => i.y + W.ITEM_H(i) + 10), its.map(i => i.y - h - 10 - (i.k === 'rail' ? KB().val('rail.topGap', 60) : 0))).map(R5).filter(free);
    c.sort((a, b) => Math.abs(a - (near || 0)) - Math.abs(b - (near || 0))); return c.length ? c[0] : null; };
  /* apply a list of operations: copy → apply → validate → commit; errors are returned, never written into the model */
  W.apply = (w, ops, ctx) => { const before = W.errors(w, ctx).map(e => e.code + e.id), c = clone(w), res = [];
    try { (Array.isArray(ops) ? ops : [ops]).forEach(o => { if (!Object.hasOwn(OPS,o.op)) throw 'unknown:' + o.op; res.push(OPS[o.op](c, o)); }); }
    catch (e) { return { ok: false, reason: typeof e === 'string' ? e : (e && e.code) || 'error', detail: typeof e === 'object' ? e : null }; }
    const errs = W.errors(c, ctx).filter(e => !before.includes(e.code + e.id));
    if (errs.length) return { ok: false, reason: 'invalid', errors: errs, model: c };
    return { ok: true, model: c, results: res, checks: W.validate(c, ctx) };
  };

  // One preliminary LED kit per enclosed storage bay; a desk knee opening is not a cabinet.
  // The visual diffuser is surface mounted, not a factory routing or electrical specification.
  W.lightLayout = w => {
    if (!w.light || !Array.isArray(w.sections)) return [];
    const h = W.innerH(w) - 30, d = W.innerD(w), base = W.base(w) + w.t;
    if (!(h > 0 && d > 60)) return [];
    return w.sections.flatMap((sec, i) => sec.kind === 'knee' || sec.w < 30 ? [] : [{
      sec: sec.id, x: W.secX(w, i) + 2, centerX: W.secX(w, i) + sec.w / 2,
      y: base + W.innerH(w) / 2, z: w.back + d - 35, h
    }]);
  };

  // Manual starter plans replace interiors only. Existing width, height, depth,
  // finishes and door hardware remain intact. Every result is strictly validated.
  W.STARTERS = Object.freeze(['dress','balanced','hanging']);
  W.starter = (w, key, ctx) => {
    if (!w || w.cat !== 'wardrobe' || !W.STARTERS.includes(key)) return {ok:false,reason:'unknown'};
    let c = clone(w);
    while (c.sections.length < 3) {
      const r = W.apply(c,{op:'addSection',kind:'shelves'},ctx);
      if (!r.ok) return r;
      c = r.model;
    }
    const n=c.sections.length;
    const kinds=Array.from({length:n},(_,i)=>{
      if(key==='dress')return i===Math.floor(n/2)?'long':'shelves';
      if(key==='balanced')return i===0?'shelves':i===1?'long':i===2?'short':'shelves';
      return i===0?'long':'short';
    });
    const r=W.apply(c,c.sections.map((s,i)=>({op:'presetSection',sec:s.id,kind:kinds[i],opt:{drawers:0}})),ctx);
    if(!r.ok)return r;
    const errors=W.errors(r.model,ctx);
    return errors.length?{ok:false,reason:'invalid',errors}:r;
  };

  /* ---------------- 3D geometry (called by the shared WebGL renderer, kind 'w12') ---------------- */
  E.W12G = (B, M, o) => {
    const w = o.w12, mm = v => v / 1000, ID = M.ID, Wm = mm(w.W), Hm = mm(w.H), Dm = mm(w.D), t = mm(w.t), pl = mm(W.base(w)), legs = mm(w.legs || 0), tt = mm(W.topTh(w)), ov = mm(w.top ? w.top.over || 0 : 0), dd = mm(W.doorDepth(w)), hid = new Set(o.hidden || []), sel = o.sel;
    const zb = -Dm / 2, zf = Dm / 2 - dd, cd = zf - zb, lin = M.lin;
    const inner = { key: 'w12in', color: lin('#e9e1d3'), rough: 0.62, spec: 0.35 }, mirrorM = { key: 'w12mir2', color: lin('#dfe3e3'), metal: 1, rough: 0.03, spec: 1 }, selM = { key: 'w12sel', color: lin('#c79a5b'), rough: 0.35, spec: 0.8 };
    const metal = { key: 'w12m', color: lin('#b8b2a6'), metal: 1, rough: 0.28, spec: 0.9 }, led = { key: 'w12led', color: lin('#f7dcaf'), emis: [1.6, 1.2, 0.75], rough: 1, cast: false, recv: false };
    // Visual placeholders for the selected catalogue pull, not factory hardware or drilling geometry.
    // For sliding fronts use a shallow, flush-face representation to avoid protrusions between tracks.
    const style = W.normalizeHandle(w.handle), pullMat = { key: 'w12handle-' + style,
      color: lin(({ 'h-profile': '#4c4b48', 'h-champ': '#b89a6c', 'h-black': '#262422', 'h-knob': '#a8834f' })[style] || '#4c4b48'), rough: 0.33, metal: 0.85 };
    const pullOn = (x, y, z, length, vertical, flush = false) => {
      if (style === 'h-push') return;
      if (style === 'h-profile') {
        // An understated edge-grip strip with negligible projection.
        B.box(pullMat, ID, x, y, z + 0.001, vertical ? 0.016 : length, vertical ? length : 0.016, 0.002);
      } else if (style === 'h-knob') {
        B.cyl(pullMat, ID, x, y, z + (flush ? 0.001 : 0.008), 0.008, flush ? 0.002 : 0.016, 16, 'z');
        if (!flush) B.cyl(pullMat, ID, x, y, z + 0.022, 0.014, 0.014, 16, 'z');
      } else {
        const breadth = 0.012, depth = flush ? 0.002 : 0.012, pz = z + (flush ? 0.001 : 0.022);
        B.rbox(pullMat, ID, x, y, pz, vertical ? breadth : length, vertical ? length : breadth, depth, 0.001, 2);
        if (!flush) for (const sign of [-1, 1]) B.box(pullMat, ID, x + (vertical ? 0 : sign * length * 0.38), y + (vertical ? sign * length * 0.38 : 0), z + 0.009, 0.009, 0.009, 0.018);
      }
    };
    const mat = (id, m) => (sel && id === sel ? selM : m);
    const gcol = ['#53627a', '#7b5b4b', '#d7cfc2', '#2f3a33', '#8c7a63', '#a3484a', '#e5dfd3', '#3c3c44'];
    const garm = gcol.map((h, i) => ({ key: 'w12g' + i, tex: M.linen.tex, color: lin(h).map(c => c * 1.6), rough: 0.95, uvs: 0.3 }));
    let gi = 0; const grp = () => (gi = Math.min(63, gi + 1));
    B.G = 0;
    /* carcass */
    /* base: recessed plinth or legs */
    if (legs) [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => B.box(M.leg && M.leg.key ? M.leg : M.gap, ID, sx * (Wm / 2 - 0.05), legs / 2, zb + cd / 2 + sz * (cd / 2 - 0.05), 0.03, legs, 0.03));
    else if (pl > 0) B.box(M.gap, ID, 0, pl / 2, zb + cd / 2 - 0.03, Wm - 0.04, pl, cd - 0.06);
    const sideH = Hm - pl - (w.top ? tt : 0), knees = w.sections.map(sx => sx.kind === 'knee');
    if (!hid.has('carcass')) { [-1, 1].forEach(sx => { const knee = knees[sx < 0 ? 0 : knees.length - 1], y0s = knee ? 0 : pl; B.box(M.wood, ID, sx * (Wm / 2 - t / 2), (y0s + pl + sideH) / 2 + (pl - y0s) / 2 - (pl - y0s) / 2, zb + cd / 2, t, pl + sideH - y0s, cd); });
      if (w.top) B.box(M.wood, ID, 0, Hm - tt / 2, zb + cd / 2 + ov / 2, Wm + 2 * ov, tt, cd + ov); else B.box(M.wood, ID, 0, Hm - t / 2, zb + cd / 2, Wm - 2 * t, t, cd);
      w.sections.forEach((se, si) => { const x0 = -Wm / 2 + mm(W.secX(w, si)), sw = mm(se.w), cx = x0 + sw / 2, ih2 = sideH - t;
        if (se.kind === 'knee') { B.box(inner, ID, cx, Hm - tt - 0.15, zb + mm(w.back) / 2 + 0.02, sw, 0.3, mm(w.back) + 0.01); return; }
        B.box(inner, ID, cx, pl + t / 2, zb + cd / 2, sw + 0.002, t, cd); B.box(inner, ID, cx, pl + t + ih2 / 2, zb + mm(w.back) / 2, sw + 0.002, ih2, mm(w.back)); }); }
    if (w.mirror && ['dressing'].includes(w.cat)) { B.box(M.wood, ID, 0, Hm + 0.5, zb + 0.012, Math.min(0.9, Wm * 0.7) + 0.04, 0.84, 0.02); B.box(mirrorM, ID, 0, Hm + 0.5, zb + 0.024, Math.min(0.9, Wm * 0.7), 0.8, 0.006); }
    if (w.cat === 'tv' && o.clothes !== false) { const tw = Math.min(1.45, Wm * 0.6); B.box({ key: 'w12tv', color: lin('#0d0e10'), rough: 0.12, spec: 1 }, ID, 0, Hm + 0.55, zb + 0.03, tw, tw * 0.5625, 0.03); }
    B.pick('carcass', ID, 0, Hm / 2, zb + cd / 2, Wm, Hm, cd, { kind: 'carcass', pri: 2 });
    const lightLayout = hid.has('carcass') ? [] : W.lightLayout(w);
    for (const strip of lightLayout) {
      const x = mm(strip.x) - Wm / 2, y = mm(strip.y), z = mm(strip.z) + zb;
      B.box(metal, ID, x - 0.001, y, z, 0.003, mm(strip.h), 0.016);
      B.box(led, ID, x + 0.001, y, z, 0.002, mm(strip.h) - 0.004, 0.01);
    }
    const y0 = pl + t, idz = W.innerD(w), zi0 = zb + mm(w.back), zi1 = zi0 + mm(idz);
    w.sections.forEach((s, si) => {
      const x0 = -Wm / 2 + mm(W.secX(w, si)), sw = mm(s.w), cx = x0 + sw / 2;
      if (si > 0 && !hid.has('carcass')) { const kn = s.kind === 'knee' || w.sections[si - 1].kind === 'knee', yb = kn ? 0 : pl + t; B.box(kn ? M.wood : inner, ID, x0 - t / 2, (yb + Hm - tt) / 2, zb + cd / 2, t, Hm - tt - yb, cd); }
      B.pick(s.id, ID, cx, y0 + mm(W.innerH(w)) / 2, (zi0 + zi1) / 2, sw, mm(W.innerH(w)), zi1 - zi0, { kind: 'section', pri: 0.7 });
      s.items.forEach(it => { if (hid.has(it.id)) return; const y = y0 + mm(it.y), h = mm(W.ITEM_H(it)), dep = zi1 - zi0 - 0.02, zc = (zi0 + zi1) / 2 + 0.01;
        if (it.k === 'shelf') { B.box(mat(it.id, s.kind === 'books' || s.kind === 'display' ? M.wood : inner), ID, cx, y + h / 2, zc, sw - 0.002, h, dep);
          if (s.kind === 'books' && o.clothes !== false) { let bx = x0 + 0.02, q = (it.y * 7 + si * 13) % 97; while (bx < x0 + sw - 0.06 && q % 11 !== 3) { q = (q * 31 + 17) % 997; const bw = 0.018 + (q % 5) * 0.006, bh = 0.17 + (q % 7) * 0.016; B.box(garm[q % garm.length], ID, bx + bw / 2, y + h + bh / 2, zc - dep / 2 + 0.12, bw - 0.002, bh, Math.min(0.22, dep - 0.04)); bx += bw; } } B.pick(it.id, ID, cx, y + h / 2, zc, sw, Math.max(h, 0.03), dep, { kind: 'shelf', pri: 0 }); }
        else if (it.k === 'rail') { const ry = y + 0.015; B.cyl(mat(it.id, metal), ID, cx, ry, zc, 0.0125, sw - 0.004, 14, 'x'); [-1, 1].forEach(sx => B.box(metal, ID, cx + sx * (sw / 2 - 0.006), ry + 0.01, zc, 0.012, 0.04, 0.03));
          B.pick(it.id, ID, cx, ry, zc, sw, 0.05, 0.08, { kind: 'rail', pri: 0 });
          if (o.clothes !== false) { const drop = mm(W.railDrop(it)) * 0.92, step = { shirts: 0.045, jackets: 0.07, trousers: 0.05, coats: 0.09, child: 0.045 }[it.use] || 0.055, n = Math.max(1, Math.floor((sw - 0.08) / step));
            for (let k = 0; k < n; k++) { const gx = x0 + 0.05 + k * step + step / 2; if (gx > x0 + sw - 0.04) break; const g = garm[(k * 3 + si * 5 + (it.use || '').length) % garm.length]; B.box(metal, ID, gx, ry - 0.02, zc, 0.004, 0.03, 0.42); B.box(g, ID, gx, ry - 0.04 - drop / 2, zc, Math.min(0.03, step * 0.6), drop, 0.4 - (k % 3) * 0.02); } } }
        else if (it.k === 'drawers') { const n = it.n || 1, fh = h / n, ext = it.ext || W.frontOf(w, s) === 'none', fz = ext ? zf + 0.0095 : zi1 - 0.01, fw = ext ? sw + t - 0.004 : sw - 0.006; for (let k = 0; k < n; k++) { const g = grp(), yy = y + fh * k, did = it.id + ':' + k; B.G = g; B.anim(2, ID, 0, 0, Math.min(mm(KB().drawerNL(idz) || 400) * 0.9, 0.5));
            B.box(mat(it.id, M.wood), ID, cx, yy + fh / 2 + (ext && k === 0 ? -t / 2 : 0) + (ext && k === n - 1 ? t / 2 : 0), fz, fw, fh - 0.004 + (ext && (k === 0 || k === n - 1) ? t : 0), 0.018);
            const drawerW = sw - 0.04, drawerD = dep - 0.04, drawerZ = zi1 - 0.02 - drawerD / 2;
            const wall = 0.014, boxH = Math.min(fh * 0.7, 0.14);
            if (drawerW > 2 * wall && drawerD > 2 * wall) {
              B.box(inner, ID, cx, yy + 0.012, drawerZ, drawerW, wall, drawerD);
              for (const side of [-1, 1]) {
                B.box(inner, ID, cx + side * (drawerW - wall) / 2, yy + boxH / 2 + 0.012, drawerZ, wall, boxH, drawerD);
                B.box(inner, ID, cx, yy + boxH / 2 + 0.012, drawerZ + side * (drawerD - wall) / 2, drawerW - 2 * wall, boxH, wall);
              }
              if (o.clothes !== false && drawerW > 0.08 && drawerD > 0.08) {
                B.box(garm[(k + si) % garm.length], ID, cx, yy + 0.019 + boxH * 0.18, drawerZ, drawerW - 0.06, boxH * 0.36, drawerD - 0.07);
              }
            }
            pullOn(cx, yy + fh - Math.min(0.03, fh / 2), fz + 0.009, Math.min(0.16, sw * 0.4), false);
            B.anim(0); B.G = 0; B.pick(did, ID, cx, yy + fh / 2, fz - 0.02, sw, fh, 0.06, { kind: 'drawer', g, item: it.id, pri: 0 }); } }
        else if (it.k === 'shoe') { const n = it.n || 2, th = mm(H_.shoe); for (let k = 0; k < n; k++) { const yy = y + th * k; B.box(mat(it.id, inner), ID, cx, yy + 0.06, zc, sw - 0.004, 0.016, dep * 0.9); B.box(metal, ID, cx, yy + 0.09, zi1 - 0.05, sw - 0.01, 0.008, 0.008);
            if (o.clothes !== false) for (let q = 0; q < Math.floor(sw / 0.2); q++) B.box(garm[(q + k) % 4 + 3], ID, x0 + 0.1 + q * 0.2, yy + 0.11, zc, 0.09, 0.08, 0.26); } B.pick(it.id, ID, cx, y + h / 2, zc, sw, h, dep, { kind: 'shoe', pri: 0 }); }
        else if (it.k === 'trouser') { const g = grp(); B.G = g; B.anim(2, ID, 0, 0, 0.32); for (let q = 0; q < 8; q++) B.box(metal, ID, cx - sw / 2 + 0.04 + q * (sw - 0.08) / 7, y + 0.05, zc, 0.01, 0.01, dep * 0.8); B.box(metal, ID, cx, y + 0.03, zi1 - 0.03, sw - 0.04, 0.03, 0.01); B.anim(0); B.G = 0; B.pick(it.id, ID, cx, y + h / 2, zc, sw, h, dep, { kind: 'trouser', g, pri: 0 }); }
        else if (it.k === 'bag') { const n = it.n || 2; B.box(mat(it.id, inner), ID, cx, y + 0.009, zc, sw - 0.004, 0.018, dep); for (let q = 1; q < n; q++) B.box(inner, ID, x0 + sw * q / n, y + h / 2, zc, 0.016, h, dep); if (o.clothes !== false) for (let q = 0; q < n; q++) B.box(garm[(q + 1) % garm.length], ID, x0 + sw * (q + 0.5) / n, y + 0.12, zc, sw / n * 0.6, 0.2, 0.16); B.pick(it.id, ID, cx, y + h / 2, zc, sw, h, dep, { kind: 'bag', pri: 0 }); }
      });
    });
    /* doors */
    const dh = Hm - pl - (w.top ? tt : 0) - 0.004, dy = pl + dh / 2 + 0.002;
    W.doorsOf(w).forEach(d=>{if(hid.has(d.id)||hid.has('doors'))return;
      const g=grp(),glassDoor=w.doors==='glass'||(d.sec&&W.find(w,d.sec)?.sec?.kind==='display'),
        front=mat(d.id,d.k==='slide'&&w.mirror&&d.i%2===0?{key:'w12mir',color:lin('#d9dcdc'),metal:1,rough:.04,spec:1}:M.wood);
      // Real visual frame and glass pane move with the same editable leaf. The
      // manufacturing envelope stays preliminary until supplier profiles are approved.
      const leaf=(cx,cy,z,pw,ph,depth)=>{
        if(!glassDoor){B.box(front,ID,cx,cy,z,pw,ph,depth);return;}
        const r=Math.min(.052,pw*.20,ph*.15),frame=mat(d.id,{key:'w12-glass-frame',color:lin('#453f36'),rough:.32,metal:.75});
        B.box(frame,ID,cx-(pw-r)/2,cy,z,r,ph,depth);B.box(frame,ID,cx+(pw-r)/2,cy,z,r,ph,depth);
        for(const sign of [-1,1])B.box(frame,ID,cx,cy+sign*(ph-r)/2,z,pw-2*r,r,depth);
        B.box({key:'w12gl',color:lin('#cfd8d6'),rough:.08,spec:1,alpha:.30,cast:false,recv:false},ID,cx,cy,z,pw-2*r,ph-2*r,.006);
      };
      if (d.k === 'slide') { const pw = mm(d.w), n = d.n, cxp = -Wm / 2 + t + (Wm - 2 * t) * (d.i + 0.5) / n, z = zf - 0.025 - d.track * 0.03, dir = d.i < n / 2 ? 1 : -1; B.G = g; B.anim(5, ID, 0, 0, dir * pw * 0.92);
        leaf(cxp,dy,z,pw,dh,.02); pullOn(cxp - dir * (pw / 2 - Math.min(0.04, pw / 2)), dy, z + 0.01, Math.min(0.32, dh * 0.65), true, true); B.anim(0); B.G = 0; B.pick(d.id, ID, cxp, dy, z, pw, dh, 0.03, { kind: 'slide', g, door: true, pri: 0 });
        if (d.i === 0) { B.box(metal, ID, 0, Hm - t - 0.01, zf - 0.04, Wm - 2 * t, 0.02, 0.07); B.box(metal, ID, 0, pl + 0.006, zf - 0.04, Wm - 2 * t, 0.012, 0.07); } return; }
      const si = d.si, s = w.sections[si], x0 = -Wm / 2 + mm(W.secX(w, si)) - t / 2, dw = mm(d.w), xl = x0 + dw * d.j, left = d.hinge === 'left', z = zf + 0.0095;
      B.G = g; B.anim(left ? 1 : -1, ID, left ? xl + 0.002 : xl + dw - 0.002, zf); leaf(xl+dw/2,dy,z,dw-.004,dh,.019);
      // Decorative hinge plates travel with the door, never drilling instructions.
      const inset=glassDoor?.028:.035,hingeX=left?xl+inset:xl+dw-inset;
      for(const y of [dy-dh/2+0.105,dy+dh/2-0.105]){
        B.box(metal,ID,hingeX,y,z-0.013,0.046,0.034,0.007);
        B.box(metal,ID,hingeX+(left?-0.015:0.015),y,z-0.022,0.018,0.026,0.016);
      }
      const hx = left ? xl + dw - Math.min(0.04, dw / 2) : xl + Math.min(0.04, dw / 2); pullOn(hx, dy, z + 0.0095, Math.min(0.32, dh * 0.65), true);
      B.anim(0); B.G = 0; B.pick(d.id, ID, xl + dw / 2, dy, z, dw, dh, 0.03, { kind: 'door', g, door: true, sec: s.id, pri: 0 }); });
    /* warm LED strips light the inside (up to four point lights spread across the width) */
    // Keep the renderer's existing point-light budget; choose real bay centers, never dividers.
    const nL = Math.min(4, lightLayout.length), lights = Array.from({ length: nL }, (_, i) => {
      const strip = lightLayout[Math.floor((i + 0.5) * lightLayout.length / nL)];
      return [mm(strip.centerX) - Wm / 2, mm(strip.y), zb + mm(strip.z) - 0.025, 0.9, 0.72, 0.45];
    });
    return { W: Wm, D: Dm, H: Hm, lights };
  };
  /* the same model as panels in millimetres: Blender scene, ELKA Design File and manufacturing hand-off all read this */
  W.panels = w => { const out = [], t = w.t, base = W.base(w), tt = W.topTh(w), dd = W.doorDepth(w), cd = w.D - dd, P = (id, m, x, y, z, sx, sy, sz) => out.push({ id, m, x: Math.round(x), y: Math.round(y), z: Math.round(z), sx: Math.round(sx), sy: Math.round(sy), sz: Math.round(sz) });
    P('SIDE-L', 'carcass', t / 2, base + (w.H - base - (w.top ? tt : 0)) / 2, cd / 2, t, w.H - base - (w.top ? tt : 0), cd); P('SIDE-R', 'carcass', w.W - t / 2, base + (w.H - base - (w.top ? tt : 0)) / 2, cd / 2, t, w.H - base - (w.top ? tt : 0), cd);
    if (w.top) P('TOP', 'top', w.W / 2, w.H - tt / 2, (cd + (w.top.over || 0)) / 2, w.W + 2 * (w.top.over || 0), tt, cd + (w.top.over || 0)); else P('TOP', 'carcass', w.W / 2, w.H - t / 2, cd / 2, w.W - 2 * t, t, cd);
    if (w.plinth && !w.legs) P('PLINTH', 'carcass', w.W / 2, base / 2, cd - 40, w.W - 40, base, t);
    const ih = W.innerH(w);
    w.sections.forEach((s, i) => { const x0 = W.secX(w, i), cx = x0 + s.w / 2, y0 = base + t;
      if (i > 0) P('DIV-' + i, 'carcass', x0 - t / 2, y0 + ih / 2, cd / 2, t, ih, cd);
      if (s.kind !== 'knee') { P('BOT-' + (i + 1), 'carcass', cx, base + t / 2, cd / 2, s.w, t, cd); P('BACK-' + (i + 1), 'back', cx, y0 + ih / 2, w.back / 2, s.w, ih, w.back); }
      s.items.forEach(it => { const y = y0 + it.y, h = W.ITEM_H(it);
        if (it.k === 'shelf') P('SH-' + it.id, 'carcass', cx, y + h / 2, cd / 2 + 10, s.w, h, cd - w.back - 20);
        else if (it.k === 'rail') P('RAIL-' + it.id, 'carcass', cx, y + 15, cd / 2, s.w, 25, 25);
        else if (it.k === 'drawers') for (let k = 0; k < (it.n || 1); k++) P('DF-' + it.id + '-' + k, 'front', cx, y + h / (it.n || 1) * (k + 0.5), (it.ext || W.frontOf(w, s) === 'none') ? cd + 9 : cd - 30, s.w + ((it.ext || W.frontOf(w, s) === 'none') ? t : -4), h / (it.n || 1) - 4, 18);
        else P(it.k.toUpperCase() + '-' + it.id, 'carcass', cx, y + h / 2, cd / 2, s.w, h, cd - w.back - 20); }); });
    W.doorsOf(w).forEach(d => { const dh = w.H - base - (w.top ? tt : 0) - 4; if (d.k === 'slide') { const pw = d.w, cx = t + (w.W - 2 * t) * (d.i + 0.5) / d.n; P('SD-' + d.i, 'front', cx, base + dh / 2, cd - 25 - d.track * 30, pw, dh, 20); return; }
      const x0 = W.secX(w, d.si) - t / 2 + d.w * d.j; P('DR-' + d.id, 'front', x0 + d.w / 2, base + dh / 2, cd + 9.5, d.w - 4, dh, 19); });
    return out; };
  W.blenderScene = (w, c) => { const r3 = v => Math.round(v * 10000) / 10000, ox = 0.5, slot = id => ((E.TEXF || {})[id] || '').replace(/^tex\//, '').replace(/\.jpg$/, '');
    const pulls=Object.fromEntries(W.doorsOf(w).filter(d=>d.k==='door').map(d=>['DR-'+d.id,d.hinge]));
    return { schema: 'elka-blender/1', ref: (c && c.id) || 'furniture', kind: 'furniture', category: w.cat, room: [r3(w.W / 1000 + 1), r3(Math.max(2.5, w.D / 1000 + 2)), r3(Math.max(2.7, w.H / 1000 + 0.6))],
      boxes: W.panels(w).map(p => ({ id: p.id, m: p.m, hinge:pulls[p.id], c: [r3(ox + p.x / 1000), r3(-p.z / 1000), r3(p.y / 1000)], s: [r3(p.sx / 1000), r3(p.sz / 1000), r3(p.sy / 1000)] })),
      tex: { front: c && E.mat && E.mat(c.mat) && !E.mat(c.mat).paint ? slot(c.mat) : '', top: c && slot(c.mat) }, colours: { front: (c && E.mat && E.mat(c.mat) && (E.mat(c.mat).c || [])[0]) || '#6b4a32', top: (c && E.mat && E.mat(c.mat) && (E.mat(c.mat).c || [])[0]) || '#6b4a32' } }; };
})(window.ELKA);
