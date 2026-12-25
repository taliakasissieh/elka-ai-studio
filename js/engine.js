/* ELKA AI — deterministic engines: layout generator, design validation, pricing, quotation.
   No language model is ever allowed to set a price: every figure comes from these functions. */
'use strict';
(function (E) {
  /* Live configuration (staff can edit; starts from demo data) */
  E.cfg = { rules: E.clone(E.RULES_DEFAULT), products: E.clone(E.PRODUCTS_DEFAULT), mats: E.clone(E.MATERIALS) };
  E.mat = id => E.cfg.mats.find(m => m.id === id);
  E.handle = id => E.HANDLES.find(h => h.id === id) || E.HANDLES[0];
  E.prod = id => E.cfg.products.find(p => p.id === id);
  E.appl = id => E.APPLIANCES.find(a => a.id === id);
  E.colour = id => E.COLOURS.find(c => c.id === id);
  E.nm = (o, lang) => (o && (o[lang] || o.en)) || '';
  E.money = (n, lang) => { const v = Math.round(n || 0).toLocaleString('en-US'); return lang === 'ar' ? v + ' د.أ' : 'JOD ' + v; };
  const r0 = n => Math.round(n);
  const r2 = n => Math.round(n * 100) / 100;

  /* ---------- Module types ---------- */
  E.MOD = {
    base: { level: 'base', d: 60, code: 'B' }, drawer: { level: 'base', d: 60, code: 'D' },
    sink: { level: 'base', d: 60, code: 'S' }, dw: { level: 'base', d: 60, code: 'DW' },
    hob: { level: 'base', d: 60, code: 'H' }, corner: { level: 'base', d: 60, code: 'C' },
    filler: { level: 'base', d: 60, code: 'F' }, tall: { level: 'tall', d: 60, code: 'T' },
    fridge: { level: 'tall', d: 60, code: 'FR' }, oven: { level: 'tall', d: 60, code: 'OV' },
    wall: { level: 'wall', d: 35, code: 'W' }, glass: { level: 'wall', d: 35, code: 'WG' },
    hood: { level: 'wall', d: 50, code: 'HD' }, island: { level: 'base', d: 90, code: 'IS' },
    coffee: { level: 'tall', d: 60, code: 'CF' }
  };
  E.fp = m => (m.rot % 180 === 0) ? { x: m.x, y: m.y, w: m.w, h: m.d } : { x: m.x, y: m.y, w: m.d, h: m.w };
  const inter = (a, b) => { const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y), x2 = Math.min(a.x + a.w, b.x + b.w), y2 = Math.min(a.y + a.h, b.y + b.h); return (x2 - x > 1 && y2 - y > 1) ? { x, y, w: x2 - x, h: y2 - y } : null; };
  E.inter = inter;
  const doorZone = (room, o) => { const { L, W } = room, w = o.w || 90, p = o.pos || 0; return ({ N: { x: p, y: 0, w, h: w }, S: { x: p, y: W - w, w, h: w }, W: { x: 0, y: p, w, h: w }, E: { x: L - w, y: p, w, h: w } })[o.wall]; };
  E.doorZone = doorZone;
  const runRect = (room, wall, a, b, d) => { const { L, W } = room; return ({ N: { x: a, y: 0, w: b - a, h: d }, S: { x: a, y: W - d, w: b - a, h: d }, W: { x: 0, y: a, w: d, h: b - a }, E: { x: L - d, y: a, w: d, h: b - a } })[wall]; };
  const along = (wall, r, m) => (wall === 'N' || wall === 'S') ? [r.x - m, r.x + r.w + m] : [r.y - m, r.y + r.h + m];
  const ovl = (s, e, iv) => iv.some(([a, b]) => s < b && e > a);
  const wallPos = (room, wall, s, d) => ({ N: { x: s, y: 0, rot: 0 }, S: { x: s, y: room.W - d, rot: 180 }, W: { x: 0, y: s, rot: 90 }, E: { x: room.L - d, y: s, rot: 270 } })[wall];
  E.wallLen = (room, wall) => (wall === 'N' || wall === 'S') ? room.L : room.W;

  /* greedy width packing in standard module widths */
  const STD = [60, 80, 90, 50, 45, 40, 30];
  E.pack = len => { const out = []; let rem = Math.round(len); while (rem >= 30) { let w = STD.find(x => x <= rem && (rem - x === 0 || rem - x >= 30)); if (!w) w = [90, 80, 60, 50, 45, 40, 30].find(x => x <= rem); out.push(w); rem -= w; } return { widths: out, rest: rem }; };

  /* ---------- Deterministic layout generator ---------- */
  const genLayout = function (p, endRot, opt) {
    opt = opt || {};
    const room = p.room, { L, W } = room, D = 60, lay = p.layout, A = p.appliances || {};
    const runs = [];
    const mk = (wall, a, b, corners) => ({ wall, a, b, occ: [], corners: corners || [] });
    if (lay === 'straight' || lay === 'island') runs.push(mk('N', 0, L));
    if (lay === 'L' || lay === 'peninsula') { runs.push(mk('N', 0, L, ['a'])); runs.push(mk('W', D, W)); }
    if (lay === 'U') { runs.push(mk('N', 0, L, ['a', 'b'])); runs.push(mk('W', D, W)); runs.push(mk('E', D, W)); }
    if (lay === 'galley') { runs.push(mk('N', 0, L)); runs.push(mk('S', 0, L)); }
    runs.forEach(r => {
      const rr = runRect(room, r.wall, r.a, r.b, D);
      r.block = []; (room.doors || []).forEach(o => { const z = doorZone(room, o); const ix = z && inter(rr, z); if (ix) r.block.push(along(r.wall, ix, 5)); });
      r.win = (room.windows || []).filter(o => o.wall === r.wall).map(o => [o.pos - 5, o.pos + o.w + 5]);
    });
    const free = (r, s, w, tall) => s >= r.a && s + w <= r.b && !ovl(s, s + w, r.block) && !ovl(s, s + w, r.occ.map(o => [o.s, o.e])) && (!tall || !ovl(s, s + w, r.win));
    const put = (r, type, s, w, extra) => { const o = Object.assign({ s, e: s + w, w, type }, extra || {}); r.occ.push(o); return o; };
    const search = (r, c, w, test) => { for (let k = 0; k <= (r.b - r.a) / 5 + 2; k++) for (const sg of [1, -1]) { const s = Math.round((c - w / 2 + sg * k * 5) / 5) * 5; if (test(s)) return s; } return null; };
    if (!runs.length) return [];
    const main = runs[0];
    /* corners */
    if (main.corners.includes('a') && free(main, 0, 100)) put(main, 'corner', 0, 100);
    if (main.corners.includes('b') && free(main, L - 100, 100)) put(main, 'corner', L - 100, 100);
    /* tall bank: fridge, oven stack, pantries */
    const talls = []; if (A.fridge) talls.push('fridge'); if (A.oven && A.micro) talls.push('oven'); if (p.coffee) talls.push('coffee');
    const pantries = { low: 0, medium: 0, high: 1 }[p.storage || 'medium'] + (p.extraTall || 0);
    for (let i = 0; i < pantries; i++) talls.push('tall');
    const ends = [];
    const byW = w => runs.find(r => r.wall === w);
    if (lay === 'U') { ends.push([byW('W'), 'b'], [byW('E'), 'b']); }
    else if (lay === 'galley') { ends.push([byW('S'), 'b'], [byW('N'), 'b'], [byW('S'), 'a']); }
    else if (lay === 'L' || lay === 'peninsula') { ends.push([main, 'b'], [byW('W'), 'b']); }
    else ends.push([main, 'b'], [main, 'a']);
    /* side runs can also start their tall bank just past the corner (used only when it gives a better plan) */
    runs.filter(r => r !== main && (r.wall === 'W' || r.wall === 'E')).forEach(r => { if (!ends.some(([x, e]) => x === r && e === 'a')) ends.push([r, 'a']); });
    for (let i = 0; i < (endRot || 0) % Math.max(1, ends.length); i++) ends.push(ends.shift());
    const sinkRun = runs.find(r => r.wall === p.room.plumbing) || runs.find(r => r.win.length) || main;
    const sw = (sinkRun.b - sinkRun.a) >= 300 ? 90 : (sinkRun.b - sinkRun.a) >= 200 ? 80 : 60;
    const win = (room.windows || []).find(o => o.wall === sinkRun.wall && o.pos + o.w / 2 > sinkRun.a && o.pos + o.w / 2 < sinkRun.b);
    const sc = win ? win.pos + win.w / 2 : (sinkRun.a + sinkRun.b) / 2;
    let tallRun = null;
    /* large rooms: the tall bank can stand beside the sink zone (after the dishwasher and a 45 cm landing) to keep the work triangle compact */
    if (opt.near && talls.length) {
      const n = talls.length, gap = (A.dw ? 60 : 0) + 45, r = sinkRun;
      const right = Math.round((sc + sw / 2 + gap) / 5) * 5, left = Math.round((sc - sw / 2 - gap - 60 * n) / 5) * 5;
      for (const s0 of [right, left]) {
        const end = s0 + 60 * n, rest = r.b - end, before = s0 - r.a;
        if (s0 < r.a || end > r.b || (rest > 0 && rest < 30) || (before > 0 && before < 30)) continue;
        let ok = true; for (let i = 0; i < n; i++) if (!free(r, s0 + 60 * i, 60, true)) ok = false;
        if (!ok) continue;
        talls.slice().forEach((t, i) => put(r, t, s0 + 60 * i, 60)); talls.length = 0; tallRun = r; break;
      }
    }
    for (const [r, end] of ends) {
      if (!talls.length) break;
      const s0 = end === 'b' ? r.b - 60 : r.a;
      if (!free(r, s0, 60, true)) continue;
      tallRun = r; let s = s0;
      for (const t of talls.slice()) { if (!free(r, s, 60, true)) break; put(r, t, s, 60); talls.shift(); s += end === 'b' ? -60 : 60; if ((r.b - r.a) - r.occ.reduce((a, o) => a + o.w, 0) < 200) break; }
      break;
    }
    /* sink: on the plumbing wall, under a window if possible (position chosen above) */
    let sinkS = search(sinkRun, sc, sw, s => free(sinkRun, s, sw));
    let sink = sinkS != null ? put(sinkRun, 'sink', sinkS, sw) : null;
    if (sink && A.dw) { if (free(sinkRun, sink.e, 60)) put(sinkRun, 'dw', sink.e, 60); else if (free(sinkRun, sink.s - 60, 60)) put(sinkRun, 'dw', sink.s - 60, 60); }
    /* hob: on a second run where one exists, else on the sink run at a working distance */
    if (A.hob) {
      const hw = (p.style === 'luxury' && (L >= 400)) ? 90 : 60;
      const tallNear = (r, s, w) => r.occ.some(o => (E.MOD[o.type].level === 'tall') && (s < o.e + 30 && s + w > o.s - 30));
      const ok = (r, s, w) => free(r, s, w, true) && !tallNear(r, s, w) && (!sink || r !== sinkRun || (s >= sink.e + 40 || s + w <= sink.s - 40));
      const pt = (r, c) => ({ N: { x: c, y: 30 }, S: { x: c, y: W - 30 }, W: { x: 30, y: c }, E: { x: L - 30, y: c } })[r.wall];
      const sc0 = sink ? pt(sinkRun, (sink.s + sink.e) / 2) : null;
      let hobRun = opt.same ? null : runs.find(r => r !== sinkRun && (r.b - r.a) >= 180), hs = null;
      if (hobRun) {
        const cand = [];
        for (let s = hobRun.a; s + hw <= hobRun.b; s += 5) if (ok(hobRun, s, hw)) cand.push(s);
        const score = s => { if (!sc0) return Math.abs(s + hw / 2 - (hobRun.a + hobRun.b) / 2); const q = pt(hobRun, s + hw / 2); return Math.abs(Math.hypot(q.x - sc0.x, q.y - sc0.y) - 190); };
        cand.sort((x, y) => score(x) - score(y)); hs = cand.length ? cand[0] : null;
      }
      if (hs == null) {
        hobRun = sinkRun; const c0 = sink ? (sink.s + sink.e) / 2 : (sinkRun.a + sinkRun.b) / 2;
        const cand = [];
        for (let s = sinkRun.a; s + hw <= sinkRun.b; s += 5) if (ok(sinkRun, s, hw)) cand.push(s);
        cand.sort((x, y) => Math.abs(Math.abs(x + hw / 2 - c0) - 150) - Math.abs(Math.abs(y + hw / 2 - c0) - 150));
        hs = cand.length ? cand[0] : null;
        if (hs == null) for (let s = sinkRun.a; s + hw <= sinkRun.b; s += 5) if (free(sinkRun, s, hw)) { hs = s; break; } // relaxed: validation will flag clearances
      }
      if (hs != null) put(hobRun, 'hob', hs, hw, { oven: A.oven && !A.micro });
    }
    /* fill remaining gaps */
    runs.forEach(r => {
      const iv = r.occ.map(o => [o.s, o.e]).concat(r.block.map(([a, b]) => [Math.max(r.a, a), Math.min(r.b, b)])).filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
      let cur = r.a; const gaps = [];
      iv.forEach(([a, b]) => { if (a > cur) gaps.push([cur, a]); cur = Math.max(cur, b); });
      if (r.b > cur) gaps.push([cur, r.b]);
      const hob = r.occ.find(o => o.type === 'hob');
      gaps.forEach(([a, b]) => {
        const { widths, rest } = E.pack(b - a); let s = a;
        const nearHobEnd = hob && Math.abs(hob.s - b) < 1; // gap ends at hob → drawers next to hob
        widths.forEach((w, i) => {
          const adj = hob && ((Math.abs(s - hob.e) < 1) || (nearHobEnd && i === widths.length - 1));
          const type = (adj || (p.storage === 'high' && w >= 60) || (w >= 80 && i % 2 === 1)) ? 'drawer' : 'base';
          put(r, type, s, w); s += w;
        });
        if (rest >= 3) put(r, 'filler', s, rest);
      });
    });
    /* wall cabinets and hood */
    const wallMods = [];
    if ((room.H || 270) >= 220) runs.forEach(r => {
      const a0 = (r.wall === 'W' || r.wall === 'E') && r.a === D ? 35 : r.a;
      const base = r.occ.filter(o => E.MOD[o.type].level === 'base').map(o => [Math.max(a0, o.s === r.a ? a0 : o.s), o.e]).sort((x, y) => x[0] - y[0]);
      const cover = []; base.forEach(([a, b]) => { const l = cover[cover.length - 1]; if (l && a <= l[1] + 1) l[1] = Math.max(l[1], b); else cover.push([a, b]); });
      const blocks = [];
      (room.doors || []).filter(o => o.wall === r.wall).forEach(o => blocks.push([o.pos - 5, o.pos + o.w + 5]));
      r.win.forEach(w => blocks.push(w));
      r.occ.filter(o => E.MOD[o.type].level === 'tall').forEach(o => blocks.push([o.s, o.e]));
      const hob = r.occ.find(o => o.type === 'hob');
      if (hob && A.hood) { wallMods.push({ r, type: 'hood', s: hob.s, w: hob.w }); blocks.push([hob.s, hob.e]); }
      cover.forEach(([a, b]) => {
        const bl = blocks.filter(([x, y]) => y > a && x < b).sort((x, y) => x[0] - y[0]);
        let cur = a; const gaps = [];
        bl.forEach(([x, y]) => { if (x > cur) gaps.push([cur, x]); cur = Math.max(cur, y); });
        if (b > cur) gaps.push([cur, b]);
        gaps.forEach(([ga, gb]) => { const { widths } = E.pack(gb - ga); let s = ga; widths.forEach(w => { wallMods.push({ r, type: 'wall', s, w }); s += w; }); });
      });
    });
    /* convert to plan modules */
    const mods = [];
    runs.forEach(r => r.occ.forEach(o => { const d = E.MOD[o.type].d; mods.push(Object.assign({ id: E.uid('m'), type: o.type, w: o.w, d, run: r.wall }, wallPos(room, r.wall, o.s, d), o.oven ? { oven: true } : {})); }));
    wallMods.forEach(o => { const d = E.MOD[o.type].d; mods.push(Object.assign({ id: E.uid('m'), type: o.type, w: o.w, d, run: o.r.wall }, wallPos(room, o.r.wall, o.s, d))); });
    /* free-standing island: the 'island' layout, or an island added to an existing layout (p.islandOn), with 100 cm walkways */
    const isl = lay === 'island' ? 'straight' : (p.islandOn && ['straight', 'L', 'galley'].includes(lay) ? lay : '');
    if (isl) {
      const x0 = isl === 'L' ? D + 100 : 95, x1 = L - 95, y = D + 105, IL = E.clamp(Math.floor((x1 - x0) / 10) * 10, 0, 300);
      const room4 = isl === 'galley' ? W - D - 100 >= y + 90 : W - 100 >= y + 90;
      if (IL >= 120 && room4) mods.push({ id: E.uid('m'), type: 'island', w: IL, d: 90, x: Math.round(x0 + (x1 - x0 - IL) / 2), y, rot: 180, run: 'I' });
    }
    if (lay === 'peninsula') {
      const PL = E.clamp(Math.round((W - D - 110) / 10) * 10, 0, 200);
      const x = Math.min(L - 90, Math.max(D + 100, L - 190));
      if (PL >= 90 && x >= D + 100) mods.push({ id: E.uid('m'), type: 'island', pen: true, w: PL, d: 90, x, y: D, rot: 90, run: 'I' });
    }
    return mods;
  };
  /* Try each place for the tall bank (fridge, ovens, pantry) and keep the plan that checks best:
     fewest problems first, then the most compact work triangle. Ties keep the original order. */
  E.generateLayout = function (p) {
    let best = null;
    const tries = [[0, {}, 0], [1, {}, 1], [2, {}, 3], [3, {}, 5], [0, { near: true }, 25], [0, { same: true }, 30], [0, { near: true, same: true }, 40], [2, { same: true }, 35], [3, { same: true }, 35]];
    for (const [rot, opt, pen] of tries) {
      const mods = genLayout(p, rot, opt); if (!mods.length) return mods;
      const v = E.validate(Object.assign({}, p, { modules: mods }));
      const tri = v.find(x => /^v\.triangle/.test(x.k)), tot = tri ? tri.v.cm : 0;
      const score = pen + v.reduce((a, x) => a + (({ err: 1000, warn: 100, info: 10 })[x.sev] || 0), 0) + (tot > 0 ? Math.max(0, tot - 600) / 100 : 0);
      if (!best || score < best.score - 0.01) best = { mods, score };
    }
    return best.mods;
  };

  /* ---------- Validation ---------- */
  const layers = m => ({ base: ['floor'], wall: ['upper'], tall: ['floor', 'upper'] })[E.MOD[m.type].level];
  const ctr = m => { const f = E.fp(m); return { x: f.x + f.w / 2, y: f.y + f.h / 2 }; };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  E.validate = function (p, total) {
    const out = [], { L, W, H } = p.room, M = p.modules;
    if (L < 150 || W < 150) out.push({ sev: 'err', k: 'v.small' });
    M.forEach(m => { const f = E.fp(m); if (f.x < -1 || f.y < -1 || f.x + f.w > L + 1 || f.y + f.h > W + 1) out.push({ sev: 'err', k: 'v.outside', v: { m: [m.type, m.w] }, ids: [m.id] }); });
    for (let i = 0; i < M.length; i++) for (let j = i + 1; j < M.length; j++) {
      const a = M[i], b = M[j];
      if (!layers(a).some(l => layers(b).includes(l))) continue;
      if (inter(E.fp(a), E.fp(b))) out.push({ sev: 'err', k: 'v.collide', v: { a: [a.type, a.w], b: [b.type, b.w] }, ids: [a.id, b.id] });
    }
    (p.room.doors || []).forEach(o => { const z = doorZone(p.room, o); M.filter(m => layers(m).includes('floor')).forEach(m => { if (z && inter(E.fp(m), z)) out.push({ sev: 'err', k: 'v.door', v: { m: [m.type, m.w] }, ids: [m.id] }); }); });
    (p.room.windows || []).forEach(o => {
      M.filter(m => layers(m).includes('upper')).forEach(m => {
        const f = E.fp(m); const touch = { N: f.y < 5, S: f.y + f.h > W - 5, W: f.x < 5, E: f.x + f.w > L - 5 }[o.wall];
        const s = (o.wall === 'N' || o.wall === 'S') ? f.x : f.y, e = s + ((o.wall === 'N' || o.wall === 'S') ? f.w : f.h);
        if (touch && s < o.pos + o.w && e > o.pos) out.push({ sev: 'warn', k: 'v.window', v: { m: [m.type, m.w] }, ids: [m.id] });
      });
    });
    /* aisles between facing runs and islands */
    const fl = M.filter(m => layers(m).includes('floor')), seen = {};
    for (let i = 0; i < fl.length; i++) for (let j = i + 1; j < fl.length; j++) {
      const a = fl[i], b = fl[j]; if (a.run === b.run) continue;
      if (!(a.run === 'I' || b.run === 'I' || ({ N: 'S', S: 'N', W: 'E', E: 'W' })[a.run] === b.run)) continue;
      const fa = E.fp(a), fb = E.fp(b); let gap = null;
      const ox = Math.min(fa.x + fa.w, fb.x + fb.w) - Math.max(fa.x, fb.x), oy = Math.min(fa.y + fa.h, fb.y + fb.h) - Math.max(fa.y, fb.y);
      if (ox > 20) gap = Math.max(fb.y - (fa.y + fa.h), fa.y - (fb.y + fb.h));
      else if (oy > 20) gap = Math.max(fb.x - (fa.x + fa.w), fa.x - (fb.x + fb.w));
      if (gap != null && gap > 1 && gap < 100) { const key = [a.run, b.run].sort().join(''); if (!seen[key] || seen[key].gap > gap) seen[key] = { gap, ids: [a.id, b.id] }; }
    }
    Object.values(seen).forEach(s => out.push({ sev: s.gap < 80 ? 'err' : 'warn', k: 'v.aisle', v: { cm: Math.round(s.gap) }, ids: s.ids }));
    /* work triangle */
    const sk = M.find(m => m.type === 'sink'), hb = M.find(m => m.type === 'hob'), fr = M.find(m => m.type === 'fridge');
    if (sk && hb && fr && !(sk.run === hb.run && hb.run === fr.run)) {
      const legs = [dist(ctr(sk), ctr(hb)), dist(ctr(hb), ctr(fr)), dist(ctr(fr), ctr(sk))], tot = legs.reduce((a, b) => a + b, 0);
      if (legs.some(l => l < 120) || tot > 790) out.push({ sev: 'warn', k: 'v.triangle', v: { cm: Math.round(tot) } });
      else if (legs.some(l => l > 270)) out.push({ sev: 'info', k: 'v.triangleLong', v: { cm: Math.round(tot) } });
      else out.push({ sev: 'ok', k: 'v.triangleOk', v: { cm: Math.round(tot) } });
    }
    if (sk && hb && sk.run === hb.run) {
      const a = E.fp(sk), b = E.fp(hb); const g = (sk.run === 'N' || sk.run === 'S') ? Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w)) : Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
      if (g < 40) out.push({ sev: 'warn', k: 'v.sinkHob', ids: [sk.id, hb.id] });
    }
    if (hb) M.filter(m => E.MOD[m.type].level === 'tall' && m.run === hb.run).forEach(t => {
      const a = E.fp(hb), b = E.fp(t); const g = (hb.run === 'N' || hb.run === 'S') ? Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w)) : Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
      if (g < 30) out.push({ sev: 'warn', k: 'v.hobTall', ids: [hb.id, t.id] });
    });
    ['sink', 'hob', 'fridge'].forEach(k => { const need = k === 'sink' ? p.type !== 'furniture' : (p.appliances || {})[k]; if (need && M.length && !M.some(m => m.type === k)) out.push({ sev: 'warn', k: 'v.missing', v: { what: k } }); });
    if (H < 230) out.push({ sev: 'warn', k: 'v.ceilingLow', v: { cm: H } });
    if (H > 300) out.push({ sev: 'info', k: 'v.ceilingHigh', v: { cm: H } });
    if (p.budget && total) out.push(total > p.budget ? { sev: 'warn', k: 'v.overBudget', v: { d: Math.round(total - p.budget) } } : { sev: 'ok', k: 'v.inBudget' });
    if (!out.some(o => o.sev === 'err')) out.push({ sev: 'ok', k: 'v.noCollisions' });
    return out;
  };

  /* ---------- Pricing ---------- */
  const Lbl = (en, ar) => ({ en, ar });
  function lineBook() {
    const m = new Map();
    return {
      add(key, label, qty, unit, rate, grp) { if (!(qty > 0) || !(rate >= 0)) return; const l = m.get(key); if (l) l.qty = r2(l.qty + qty); else m.set(key, { key, label, qty: r2(qty), unit, rate: r2(rate), grp: grp || 'goods' }); },
      lines() { return [...m.values()].map(l => Object.assign(l, { amount: r0(l.qty * l.rate) })); }
    };
  }
  // One provisional front/runner configuration for the drawing, quote and cut list.
  E.kitchenFrontConfig = (m,p,R=E.Mfg?.rules?.()||{}) => {
    const w=Math.round(m.w*10), limit=Math.max(150,Number(R.maxDoorW)||600), islandMax=Math.max(150,Number(R.islandUnitMax)||900);
    const n=Math.max(1,m.w>=80?2:1,Math.ceil(w/limit)), banks=Math.max(1,Math.floor(w/600),Math.ceil(w/islandMax));
    const type=m.type, config={leaves:n,banks:1,doors:0,drawers:0};
    if(type==='island'){config.banks=banks;config.drawers=3*banks;}
    else if(type==='drawer')config.drawers=3;
    else if(type==='hob')config.drawers=m.oven?0:2;
    else if(['base','sink','corner','wall','glass'].includes(type))config.doors=n;
    else if(['tall','coffee'].includes(type))config.doors=2*n;
    else if(type==='oven'){config.doors=n;config.drawers=1;}
    else if(type==='fridge')config.doors=p.hidden?.fridge?2:n;
    else if(type==='dw')config.doors=1;
    return config;
  };
  E.kitchenLines = function (p) {
    const R = E.cfg.rules, cab = E.mat(p.cabMat) || E.cfg.mats[0], top = E.mat(p.counterMat), hd = E.handle(p.handle), f = cab.factor || 1, b = lineBook();
    const cn = cab.name, tn = top ? top.name : Lbl('Countertop', 'سطح العمل');
    let fronts = 0, drawers = 0, cut = 0, area = 0;
    p.modules.forEach(m => {
      const w = m.w / 100, t = m.type;
      if (['base', 'drawer', 'sink', 'hob', 'corner'].includes(t)) b.add('base', Lbl('Base cabinets, ' + cn.en, 'خزائن سفلية، ' + cn.ar), w, 'lm', R.baseLm * f);
      if (t === 'dw') b.add('dwp', Lbl('Dishwasher door panel', 'واجهة جلاية مدمجة'), 1, 'pc', R.dwPanel * f);
      if (['wall', 'glass'].includes(t)) b.add('wall', Lbl('Wall cabinets, ' + cn.en, 'خزائن علوية، ' + cn.ar), w, 'lm', R.wallLm * f);
      if (['tall', 'fridge', 'oven', 'coffee'].includes(t)) b.add('tall' + m.w, Lbl('Tall units ' + m.w + ' cm, ' + cn.en, 'وحدات طويلة ' + m.w + ' سم، ' + cn.ar), 1, 'pc', R.tallUnit * f * (m.w / 60));
      if (t === 'coffee') b.add('coffee', Lbl('Coffee station fit-out: pocket doors, pull-out shelf, socket prep', 'تجهيز ركن القهوة: أبواب منزلقة جانبية، رف منزلق، تمديد مقبس'), 1, 'pc', R.coffeeUnit);
      if (t === 'fridge' && p.hidden && p.hidden.fridge) b.add('frp', Lbl('Integrated fridge door panels', 'واجهات ثلاجة مدمجة'), 1, 'pc', R.fridgePanel * f);
      if (t === 'hood' && p.hidden && p.hidden.hood) b.add('hdp', Lbl('Concealed hood housing', 'تغليف شفاط مخفي'), 1, 'pc', R.hoodHousing * f);
      if (t === 'island') b.add('island', Lbl((m.pen ? 'Peninsula' : 'Island') + ', ' + cn.en, (m.pen ? 'بار متصل' : 'جزيرة') + '، ' + cn.ar), w, 'lm', R.islandLm * f);
      if (t === 'corner') b.add('cmech', Lbl('Corner carousel mechanism', 'آلية زاوية دوّارة'), 1, 'pc', R.cornerMech);
      if (t === 'filler') b.add('filler', Lbl('Filler panels', 'ألواح تعبئة'), 1, 'pc', R.filler);
      const config=E.kitchenFrontConfig(m,p); fronts+=config.doors; drawers+=config.drawers;
      if (['base', 'drawer', 'sink', 'hob', 'corner', 'dw', 'filler'].includes(t)) area += w * 0.62;
      if (t === 'island') area += w * (m.d + 5) / 100;
      if (t === 'sink' || t === 'hob') cut++;
    });
    if (drawers) b.add('drawers', Lbl('Soft-close drawer runners', 'سكك أدراج هادئة الإغلاق'), drawers, 'pc', R.drawer);
    if (fronts + drawers) b.add('handles', Lbl('Handles: ' + hd.name.en, 'المقابض: ' + hd.name.ar), fronts + drawers, 'pc', hd.price);
    if (area && top) b.add('top', Lbl('Countertop, ' + tn.en, 'سطح العمل، ' + tn.ar), r2(area), 'm2', top.top || 0);
    if (cut) b.add('cut', Lbl('Sink and hob cut-outs', 'فتحات المغسلة والموقد'), cut, 'pc', R.cutout);
    /* lighting package (only when the customer adds it) */
    const lt = p.lighting || {}, runLm = r2(p.modules.filter(m => ['base', 'drawer', 'sink', 'hob', 'corner', 'dw', 'filler', 'tall', 'fridge', 'oven', 'coffee'].includes(m.type)).reduce((a, m) => a + m.w, 0) / 100);
    if (lt.plinth && runLm) b.add('lplinth', Lbl('Plinth LED lighting with sensor', 'إضاءة LED سفلية مع حساس'), runLm, 'lm', R.plinthLedLm);
    if (lt.inside) { const n = p.modules.filter(m => ['glass', 'tall', 'coffee'].includes(m.type)).length; if (n) b.add('linside', Lbl('In-cabinet LED lighting', 'إضاءة LED داخل الخزائن'), n, 'pc', R.cabinetLed); }
    if (lt.pendants) { const isl = p.modules.find(m => m.type === 'island'); if (isl) b.add('lpend', Lbl('Pendant lights over the island (supply only)', 'إضاءة معلّقة فوق الجزيرة (توريد فقط)'), Math.max(2, Math.round(isl.w / 70)), 'pc', R.pendant); }
    if (p.supplyAppliances) Object.keys(p.appliances || {}).filter(k => p.appliances[k]).forEach(k => { const a = E.appl(k); if (a) b.add('ap-' + k, a.name, 1, 'pc', a.price, 'appliance'); });
    return b.lines();
  };

  /* Furniture categories and their sensible ranges (cm) */
  E.FCATS = {
    wardrobe: { w: 240, h: 250, d: 60, rng: [80, 400, 180, 290, 45, 70], sections: 4, doors: 'hinged', drawers: 2, shelves: 3, rail: true },
    tv: { w: 240, h: 50, d: 45, rng: [120, 400, 30, 260, 30, 60], sections: 4, doors: 'hinged', drawers: 2, shelves: 1, rail: false },
    bedroom: { w: 55, h: 50, d: 40, rng: [40, 120, 40, 90, 30, 50], sections: 1, doors: 'open', drawers: 2, shelves: 1, rail: false },
    living: { w: 200, h: 90, d: 45, rng: [100, 320, 60, 220, 30, 60], sections: 3, doors: 'glass', drawers: 0, shelves: 2, rail: false },
    dining: { w: 220, h: 85, d: 50, rng: [120, 300, 70, 110, 40, 60], sections: 4, doors: 'hinged', drawers: 2, shelves: 1, rail: false },
    shelving: { w: 160, h: 220, d: 35, rng: [60, 400, 80, 290, 25, 45], sections: 4, doors: 'open', drawers: 0, shelves: 5, rail: false },
    storage: { w: 120, h: 200, d: 50, rng: [60, 300, 80, 290, 35, 65], sections: 2, doors: 'hinged', drawers: 0, shelves: 4, rail: false },
    custom: { w: 150, h: 200, d: 60, rng: [40, 400, 40, 290, 25, 70], sections: 3, doors: 'hinged', drawers: 2, shelves: 3, rail: false },
    office: { w: 160, h: 75, d: 70, rng: [100, 240, 72, 78, 55, 80], sections: 2, doors: 'open', drawers: 3, shelves: 0, rail: false }
  };
  E.newFurniture = cat => { const c = E.FCATS[cat] || E.FCATS.custom; return { id: E.uid('f'), cat, w: c.w, h: c.h, d: c.d, sections: c.sections, doors: c.doors, drawers: c.drawers, shelves: c.shelves, rail: c.rail, shoe: false, led: false, mat: 'm-walnut', colour: '', handle: 'h-profile' }; };
  E.furnitureLines = function (c) {
    const R = E.cfg.rules, F = R.f, m = E.mat(c.mat) || E.cfg.mats[0], f = m.factor || 1, hd = E.handle(c.handle), b = lineBook();
    const [width,height,depth]=c.w12&&[c.w12.W,c.w12.H,c.w12.D].every(v=>Number.isFinite(v)&&v>0)?[c.w12.W/10,c.w12.H/10,c.w12.D/10]:[c.w,c.h,c.d];
    const area = r2(width * height / 1e4), depthF = 0.6 + 0.4 * (depth / 60), tag = c.id.slice(-4);
    const nm = Lbl(E.FNAME[c.cat].en, E.FNAME[c.cat].ar);
    if (c.cat === 'office') {
      b.add('desk' + tag, Lbl('Desk top and frame, ' + m.name.en, 'سطح المكتب والهيكل، ' + m.name.ar), r2(width / 100), 'lm', F.desk * f);
    } else b.add('car' + tag, Lbl(nm.en + ' carcass, ' + m.name.en, 'هيكل ' + nm.ar + '، ' + m.name.ar), area, 'm2', r2(F.carcassM2 * f * depthF));
    // W12 quote follows actual door-panel geometry, excluding open bays and drawer fronts.
    let solidArea = 0, glassArea = 0;
    if (c.w12 && E.W12?.doorsOf && E.W12?.panels) {
      const w = c.w12, panels = new Map(E.W12.panels(w).map(x => [x.id, x]));
      for (const door of E.W12.doorsOf(w)) {
        const panel = panels.get(door.k === 'slide' ? 'SD-' + door.i : 'DR-' + door.id);
        if (!panel || ![panel.sx,panel.sy].every(v=>Number.isFinite(v)&&v>0)) throw new Error('Invalid W12 door panel geometry');
        const panelArea = panel.sx * panel.sy / 1e6;
        const section = w.sections.find(s => s.id === door.sec);
        if (w.doors === 'glass' || section?.kind === 'display') glassArea += panelArea;
        else solidArea += panelArea;
      }
    } else {
      const drawerArea = c.drawers * (width / Math.max(1, c.sections)) * 22 / 1e4;
      const doorArea = Math.max(0, area - drawerArea);
      if (c.doors === 'hinged' || c.doors === 'sliding') solidArea = doorArea;
      if (c.doors === 'glass') glassArea = doorArea;
    }
    if (solidArea) b.add('door' + tag, Lbl('Doors, ' + m.name.en, 'أبواب، ' + m.name.ar), r2(solidArea), 'm2', F.doorM2 * f);
    if (glassArea) b.add('glass' + tag, Lbl('Glass doors in slim frames', 'أبواب زجاجية بإطار رفيع'), r2(glassArea), 'm2', F.glassM2);
    if (c.doors === 'sliding') b.add('slide' + tag, Lbl('Soft-close sliding track', 'سكة أبواب منزلقة هادئة'), Math.max(1, Math.ceil(c.sections / 2)), 'pc', F.slidingKit);
    if (c.drawers) b.add('drw' + tag, Lbl('Soft-close drawers', 'أدراج هادئة الإغلاق'), c.drawers, 'pc', R.drawer);
    const shelfCount = Array.isArray(c.w12?.sections) && c.w12.sections.every(s=>Array.isArray(s.items)) ? c.w12.sections.reduce((n,s)=>n+s.items.filter(i=>i.k==='shelf').length,0) : c.shelves * c.sections;
    if (shelfCount && c.cat !== 'office') b.add('sh' + tag, Lbl('Adjustable shelves', 'رفوف قابلة للتعديل'), shelfCount, 'pc', F.shelf);
    if (c.rail) b.add('rail' + tag, Lbl('Hanging rails', 'قضبان تعليق'), Math.max(1, Math.round(c.sections / 2)), 'pc', F.rail);
    if (c.shoe) b.add('shoe' + tag, Lbl('Pull-out shoe rack', 'رف أحذية منزلق'), 1, 'pc', 65);
    const ledCount = c.w12 && E.W12?.lightLayout ? E.W12.lightLayout(c.w12).length : (c.led ? c.sections : 0);
    if (ledCount) b.add('led' + tag, Lbl('LED section lighting', 'إضاءة LED للأقسام'), ledCount, 'pc', F.led);
    const fronts = c.w12&&E.W12?.doorsOf?E.W12.doorsOf(c.w12).length+c.w12.sections.flatMap(s=>s.items).filter(i=>i.k==='drawers').reduce((n,i)=>n+(i.n||1),0):(c.doors === 'open' ? 0 : c.doors === 'sliding' ? Math.max(2, Math.ceil(c.sections / 2)) : c.sections) + c.drawers;
    if (fronts) b.add('hd' + tag, Lbl('Handles: ' + hd.name.en, 'المقابض: ' + hd.name.ar), fronts, 'pc', hd.price);
    return b.lines();
  };
  E.FNAME = {
    wardrobe: { en: 'Wardrobe', ar: 'خزانة ملابس' }, tv: { en: 'TV unit', ar: 'وحدة تلفاز' }, bedroom: { en: 'Bedside table', ar: 'كومودينو' },
    living: { en: 'Living room cabinet', ar: 'خزانة غرفة معيشة' }, dining: { en: 'Dining sideboard', ar: 'بوفيه سفرة' }, shelving: { en: 'Shelving', ar: 'رفوف' },
    storage: { en: 'Storage unit', ar: 'وحدة تخزين' }, custom: { en: 'Custom cabinetry', ar: 'خزائن حسب الطلب' }, office: { en: 'Home office desk', ar: 'مكتب منزلي' }
  };

  /* Whole-project estimate: one delivery charge, installation on goods only, capped discount, configurable tax */
  E.buildQuote = function (p, opt) {
    opt = opt || {}; const R = E.cfg.rules, sections = [];
    if (p.modules && p.modules.length && opt.kitchen !== false) sections.push({ key: 'kitchen', title: Lbl('Kitchen', 'المطبخ'), lines: E.kitchenLines(p) });
    (p.furniture || []).forEach(c => {const dims=c.w12&&[c.w12.W,c.w12.H,c.w12.D].every(v=>Number.isFinite(v)&&v>0)?[c.w12.W/10,c.w12.H/10,c.w12.D/10]:[c.w,c.h,c.d]; sections.push({ key: c.id, title: Lbl(E.FNAME[c.cat].en + ' ' + dims.join('×') + ' cm', E.FNAME[c.cat].ar + ' ' + dims.join('×') + ' سم'), lines: E.furnitureLines(c) });});
    const ex = lineBook();
    (p.extras || []).forEach(x => { const pr = E.prod(x.pid); if (pr) ex.add('x-' + pr.id, pr.name, x.qty || 1, pr.unit === 'lm' ? 'lm' : 'pc', pr.price); });
    const exl = ex.lines(); if (exl.length) sections.push({ key: 'extras', title: Lbl('Selected products', 'منتجات مختارة'), lines: exl });
    const all = sections.flatMap(s => s.lines);
    const goods = all.reduce((a, l) => a + l.amount, 0);
    const appl = all.filter(l => l.grp === 'appliance').reduce((a, l) => a + l.amount, 0);
    const install = r0((goods - appl) * R.installPct / 100);
    const delivery = goods > 0 ? R.delivery : 0;
    const subtotal = goods + install + delivery;
    const discountPct = E.clamp(p.discountPct || 0, 0, R.maxDiscountPct);
    const discount = r0(subtotal * discountPct / 100);
    const net = subtotal - discount;
    const tax = r0(net * R.taxPct / 100);
    return { sections, goods, appl, install, installPct: R.installPct, delivery, subtotal, discountPct, discount, net, taxPct: R.taxPct, tax, total: net + tax, empty: goods <= 0 };
  };
  E.total = p => E.buildQuote(p).total;

  /* Budget and premium alternatives, computed (not invented) */
  E.TIERS = { budget: { cabMat: 'm-melamine', counterMat: 'm-hpl', handle: 'h-profile' }, premium: { cabMat: 'm-walnut', counterMat: 'm-marble', handle: 'h-push' } };
  E.alternatives = p => { const o = {}; ['budget', 'premium'].forEach(k => { const q = E.clone(p); Object.assign(q, E.TIERS[k]); (q.furniture || []).forEach(f => { f.mat = E.TIERS[k].cabMat === 'm-melamine' ? 'm-mdf' : 'm-walnut'; f.handle = E.TIERS[k].handle; }); o[k] = E.total(q); }); o.current = E.total(p); return o; };

  /* Transferable design specification for an ELKA designer / future 2020 Design connector */
  E.designSpec = function (p) {
    return {
      format: 'ELKA-AI design specification', version: 1, generated: new Date().toISOString(),
      notice: 'Conceptual layout from the ELKA AI prototype. Not a 2020 Design file. Must be reviewed and measured by an ELKA designer before manufacturing. Prices are demonstration estimates.',
      project: { ref: p.ref, type: p.type, style: p.style, layout: p.layout, budgetJOD: p.budget || null, timeline: p.timeline || null },
      room: { lengthCm: p.room.L, widthCm: p.room.W, ceilingCm: p.room.H, doors: p.room.doors, windows: p.room.windows, plumbingWall: p.room.plumbing, electrical: p.room.electrical, wallKey: 'N=top wall (length), S=bottom, W=left, E=right; positions measured in cm from the left/top corner' },
      finishes: { cabinet: p.cabMat, colour: p.colour || null, countertop: p.counterMat, handle: p.handle },
      appliances: Object.keys(p.appliances || {}).filter(k => p.appliances[k]),
      cabinetSchedule: (p.modules || []).map((m, i) => ({ n: i + 1, code: E.MOD[m.type].code + m.w, type: m.type, widthCm: m.w, depthCm: m.d, level: E.MOD[m.type].level, wall: m.run, xCm: Math.round(m.x), yCm: Math.round(m.y), rotationDeg: m.rot, catalogue2020Ref: null })),
      furniture: (p.furniture || []).map(f => ({ category: f.cat, widthCm: f.w, heightCm: f.h, depthCm: f.d, sections: f.sections, doors: f.doors, drawers: f.drawers, shelvesPerSection: f.shelves, hangingRail: f.rail, material: f.mat, handle: f.handle })),
      extras: p.extras || []
    };
  };
  /* DXF (R12, millimetres) floor plan: walls, openings, cabinet footprints. 2020 Design can import DWG/DXF
     as a tracing underlay; it is not a 2020 Design project file. */
  E.planDXF = function (p) {
    const o = [], g = (c, v) => o.push(String(c), String(v)), mm = v => Math.round(v * 10), { L, W } = p.room, Y = y => mm(W - y), T = 12;
    const LAY = [['ELKA_WALLS', 7], ['ELKA_DOORS', 3], ['ELKA_WINDOWS', 5], ['ELKA_BASE', 30], ['ELKA_WALL_CAB', 1], ['ELKA_TALL', 6], ['ELKA_ISLAND', 2], ['ELKA_TEXT', 8]];
    const line = (l, x1, y1, x2, y2) => { g(0, 'LINE'); g(8, l); g(10, mm(x1)); g(20, Y(y1)); g(30, 0); g(11, mm(x2)); g(21, Y(y2)); g(31, 0); };
    const rect = (l, x, y, w, h) => { line(l, x, y, x + w, y); line(l, x + w, y, x + w, y + h); line(l, x + w, y + h, x, y + h); line(l, x, y + h, x, y); };
    const text = (l, x, y, h, s) => { g(0, 'TEXT'); g(8, l); g(10, mm(x)); g(20, Y(y)); g(30, 0); g(40, mm(h)); g(1, String(s).replace(/[^\x20-\x7e]/g, '')); };
    g(0, 'SECTION'); g(2, 'HEADER'); g(9, '$ACADVER'); g(1, 'AC1009'); g(0, 'ENDSEC');
    g(0, 'SECTION'); g(2, 'TABLES'); g(0, 'TABLE'); g(2, 'LAYER'); g(70, LAY.length); LAY.forEach(([n, c]) => { g(0, 'LAYER'); g(2, n); g(70, 0); g(62, c); g(6, 'CONTINUOUS'); }); g(0, 'ENDTAB'); g(0, 'ENDSEC');
    g(0, 'SECTION'); g(2, 'ENTITIES');
    rect('ELKA_WALLS', 0, 0, L, W); rect('ELKA_WALLS', -T, -T, L + 2 * T, W + 2 * T);
    const op = (o2, lay) => { const r = { N: [o2.pos, -T, o2.w, T], S: [o2.pos, W, o2.w, T], W: [-T, o2.pos, T, o2.w], E: [L, o2.pos, T, o2.w] }[o2.wall]; if (r) rect(lay, r[0], r[1], r[2], r[3]); };
    (p.room.doors || []).forEach(d => op(d, 'ELKA_DOORS')); (p.room.windows || []).forEach(w => op(w, 'ELKA_WINDOWS'));
    (p.modules || []).forEach(m => { const f = E.fp(m), lv = E.MOD[m.type].level, lay = m.type === 'island' ? 'ELKA_ISLAND' : lv === 'wall' ? 'ELKA_WALL_CAB' : lv === 'tall' ? 'ELKA_TALL' : 'ELKA_BASE'; rect(lay, f.x, f.y, f.w, f.h); if (lv !== 'wall') text('ELKA_TEXT', f.x + 2, f.y + f.h / 2, 6, E.MOD[m.type].code + m.w); });
    text('ELKA_TEXT', 0, W + T + 20, 10, 'ELKA AI ' + (p.ref || '') + ' - conceptual plan, units mm - verify on site');
    g(0, 'ENDSEC'); g(0, 'EOF');
    return o.join('\r\n') + '\r\n';
  };
  E.scheduleCSV = function (p) {
    const rows = [['n', 'code', 'type', 'width_cm', 'depth_cm', 'level', 'wall', 'x_cm', 'y_cm', 'rotation_deg', 'cabinet_material', 'handle', '2020_catalogue_ref']];
    (p.modules || []).forEach((m, i) => rows.push([i + 1, E.MOD[m.type].code + m.w, m.type, m.w, m.d, E.MOD[m.type].level, m.run, Math.round(m.x), Math.round(m.y), m.rot, p.cabMat, p.handle, '']));
    return rows.map(r => r.map(v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v).join(',')).join('\n');
  };
})(window.ELKA);
