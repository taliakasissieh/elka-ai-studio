/* ELKA AI V9 — engineering model and manufacturing preparation.
   ONE source: the project the customer designs (modules, room, materials). From one project revision this file derives,
   in millimetres: cabinet assemblies (sides, bottom, top/rails, back, shelves, dividers, doors, drawer fronts and boxes,
   plinths, fillers, end panels, countertops, hardware, appliance openings), the cabinet schedule, panel cut list, edge
   banding, bill of materials, hardware schedule, cutting layouts (guillotine strips with kerf, grain and rotation rules),
   dimensioned drawings, approvals and the factory work order. Change a cabinet and every output changes with it.
   Construction rules are DEMONSTRATION values until ELKA management enters the factory's real rules.
   No CNC/machine instructions are produced. */
(function (E) {
  'use strict';
  const S = E.S, t = (k, v) => E.t(k, v), L = o => E.L(o);
  const M9 = E.Mfg = {};
  /* ---------------- rules (configurable; demo until confirmed) ---------------- */
  M9.DEMO = { demo: true, carcassT: 18, backT: 8, backMode: 'groove', grooveDepth: 8, frontT: 19, shelfT: 18, edgeVisible: 1.0, edgeHidden: 0.4, edgeAllowance: 0.1,
    doorGap: 3, plinthH: 100, plinthSetback: 60, baseCarcassH: 720, baseCarcassD: 560, wallBottom: 1450, wallTopMax: 2170, wallCarcassD: 320, tallCarcassD: 560,
    worktopT: 30, worktopOverhang: 20, worktopMaxL: 3000, shelfSetback: 20, drawerSideClear: 13, drawerBoxT: 16, drawerBottomT: 8, railDepth: 100, maxDoorW: 600, islandUnitMax: 900,
    sheetL: 2800, sheetW: 2070, sheetMargin: 10, kerf: 4, rotateNoGrain: true, grainMats: ['m-walnut', 'm-oak', 'm-ash', 'm-fumed'],
    codes: { carcass: 'DEMO-MEL-WHT-18', back: 'DEMO-HDF-WHT-8', shelf: 'DEMO-MEL-WHT-18', drawerBox: 'DEMO-MEL-WHT-16', drawerBottom: 'DEMO-HDF-WHT-8', plinth: 'DEMO-MEL-ANT-18', edgeCarcass: 'DEMO-ABS-WHT', edgeFront: 'DEMO-ABS-FRONT' },
    hw: { push: 'Demo push-to-open mechanism (requires hardware selection)', hinge: 'Demo concealed hinge 110°', runner: 'Demo full-extension runner (pair)', leg: 'Demo adjustable leg 100–150 mm', hanger: 'Demo wall-cabinet hanger (pair)', support: 'Demo shelf support', corner: 'Demo corner mechanism' } };
  M9.rules = () => { const r = Object.assign({}, M9.DEMO, S.settings.mfgRules || {}); r.codes = Object.assign({}, M9.DEMO.codes, (S.settings.mfgRules || {}).codes || {}); r.hw = Object.assign({}, M9.DEMO.hw, (S.settings.mfgRules || {}).hw || {}); return r; };
  M9.who = () => (S.staff && S.staff.user && S.staff.user.username) || (S.staff && S.staff.authed ? t('m9.demoStaff') : 'staff');
  M9.isDemoRules = () => !(S.settings.mfgRules && S.settings.mfgRules.confirmedBy);
  const frontCode = (p, R) => 'FRONT-' + (p.cabMat || 'x').replace(/^m-/, '').toUpperCase() + (p.colour ? '-' + p.colour.toUpperCase() : '') + '-' + R.frontT;
  const grained = (p, R) => R.grainMats.includes(p.cabMat);
  const wallTop = (p, R) => Math.min(R.wallTopMax, (p.room.H || 270) * 10 - 40);

  /* ---------------- revision ---------------- */
  const hash = s => { let h1 = 0x811c9dc5, h2 = 0; for (let i = 0; i < s.length; i++) { h1 ^= s.charCodeAt(i); h1 = Math.imul(h1, 16777619) >>> 0; h2 = (h2 * 31 + s.charCodeAt(i)) >>> 0; } return (h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0')).slice(0, 12); };
  /* the revision covers rule VALUES; who confirmed them is a record, not a design change */
  const ruleValues = () => { const r = Object.assign({}, M9.rules()); delete r.confirmedBy; delete r.confirmedAt; delete r.demo; return r; };
  M9.rev = p => hash(JSON.stringify({ frontConfig:2, hidden:p.hidden||{}, r: p.room, m: (p.modules || []).map(m => [m.id, m.type, m.w, m.d, m.x, m.y, m.rot, m.run, m.pen || 0, ...(m.type === 'hob' && m.oven ? [true] : [])]), c: [p.cabMat, p.colour, p.counterMat, p.handle], l: p.lighting || {}, rules: ruleValues(), furniture: p.furniture?.length ? p.furniture : undefined }));

  /* ---------------- cabinet order and codes ---------------- */
  const along = m => { const f = E.fp(m); return m.run === 'N' || m.run === 'S' ? f.x : f.y; };
  M9.cabinets = p => { const R = M9.rules(), ord = { N: 0, E: 1, S: 2, W: 3 };
    const mods = (p.modules || []).filter(m => E.MOD[m.type]).slice().sort((a, b) => ((a.type === 'island') - (b.type === 'island')) || (ord[a.run] ?? 9) - (ord[b.run] ?? 9) || ({ tall: 0, base: 1, wall: 2 }[E.MOD[a.type].level] - { tall: 0, base: 1, wall: 2 }[E.MOD[b.type].level]) || along(a) - along(b));
    let n = 0; return mods.flatMap(m => { const Wm = Math.round(m.w * 10); if (m.type !== 'island') return [one(m, Wm, 0)];
      const k = E.kitchenFrontConfig(m,p,R).banks, base = Math.floor(Wm / k), out = []; let ox = 0; for (let i = 0; i < k; i++) { const w = i === k - 1 ? Wm - ox : base; out.push(one(m, w, ox, Wm)); ox += w; } return out; });
    function one(m, W, ox, mW) { const lv = E.MOD[m.type].level, wt = wallTop(p, R);
      const H = m.type === 'island' ? R.baseCarcassH : lv === 'wall' ? wt - R.wallBottom : lv === 'tall' ? wt - R.plinthH : R.baseCarcassH;
      const D = m.type === 'island' ? Math.round(m.d * 10) : lv === 'wall' ? R.wallCarcassD : lv === 'tall' ? R.tallCarcassD : R.baseCarcassD;
      const y0 = lv === 'wall' ? R.wallBottom : R.plinthH;
      return { code: 'C' + String(++n).padStart(2, '0'), mid: m.id, type: m.type, level: lv, run: m.run || (m.type === 'island' ? 'I' : '?'), W, H, D, y0, m, ox: ox || 0, mW: mW || W }; } };
  /* footprint of one cabinet in room millimetres (island units are slices of their module) */
  M9.rect = c => { const f = E.fp(c.m), r = ((c.m.rot || 0) % 360 + 360) % 360, X = f.x * 10, Y = f.y * 10;
    if (!c.ox && c.mW === c.W) return { x: X, y: Y, w: f.w * 10, h: f.h * 10 };
    return r % 180 === 0 ? { x: X + (r === 180 ? c.mW - c.ox - c.W : c.ox), y: Y, w: c.W, h: f.h * 10 } : { x: X, y: Y + (r === 90 ? c.mW - c.ox - c.W : c.ox), w: f.w * 10, h: c.W }; };

  /* ---------------- assemblies: every panel with id, parent, material, size, grain, edges and local position ---------------- */
  M9.assembly = (p, c, R) => {
    R = R || M9.rules(); const T = R.carcassT, BT = R.backT, out = [], hw = [], ops = [], fc = frontCode(p, R), gr = grained(p, R) ? 'H' : '';
    const add = (part, mat, L_, W_, T_, o) => { const id = `${c.code}-${part}`; out.push(Object.assign({ id, cab: c.code, part, mat, L: Math.round(L_), W: Math.round(W_), T: T_, qty: 1, grain: '', edges: '' }, o || {})); };
    const H = c.H, W = c.W, D = c.D, inW = W - 2 * T;
    const noCarcass = ['dw', 'hood', 'filler'].includes(c.type);
    let doorIndex = 0;
    const doors = (h, y, n) => { n = n || Math.max(1, Math.ceil(W / R.maxDoorW)); const dw = (W - R.doorGap * (n + 1)) / n, dh = h - R.doorGap;
      for (let i = 0; i < n; i++) { add('DR' + (++doorIndex), fc, dh, dw, R.frontT, { grain: gr ? 'L' : '', edges: 'L1 L2 W1 W2', band: R.codes.edgeFront, x: R.doorGap + i * (dw + R.doorGap), y, z: D, ex: 'z' });
        const nh = dh <= 900 ? 2 : dh <= 1500 ? 3 : 4; hw.push(['hinge', nh]); hw.push(['handle', 1]); } };
    const drawers = (hs, y) => { let yy = y; hs.forEach((h, i) => { const fh = h - R.doorGap; add('DF' + (i + 1), fc, W - 2 * R.doorGap, fh, R.frontT, { grain: gr ? 'L' : '', edges: 'L1 L2 W1 W2', band: R.codes.edgeFront, x: R.doorGap, y: yy, z: D, ex: 'z' });
        const bw = inW - 2 * R.drawerSideClear, bd = D - 60, bh = Math.max(70, fh - 60);
        add('DB' + (i + 1) + 'S', R.codes.drawerBox, bd, bh, R.drawerBoxT, { qty: 2, edges: 'L1', band: R.codes.edgeCarcass, note: t('m9.n.drawerSide'), x: T + R.drawerSideClear, y: yy + 20, z: 20, sy: bh, sz: bd, sx: R.drawerBoxT, ex: 'z' });
        add('DB' + (i + 1) + 'F', R.codes.drawerBox, bw - 2 * R.drawerBoxT, bh, R.drawerBoxT, { qty: 2, edges: 'L1', band: R.codes.edgeCarcass, x: T + R.drawerSideClear, y: yy + 20, z: 40 });
        add('DB' + (i + 1) + 'B', R.codes.drawerBottom, bw - 2 * R.drawerBoxT + 2 * 8, bd - 2 * 8, R.drawerBottomT, { x: T + R.drawerSideClear, y: yy + 12, z: 20 });
        hw.push(['runner', 1]); hw.push(['handle', 1]); yy += h; }); };
    if (c.type === 'dw') { add('DW', fc, H - R.doorGap, W - 2 * R.doorGap, R.frontT, { grain: gr ? 'L' : '', edges: 'L1 L2 W1 W2', band: R.codes.edgeFront, note: t('m9.n.dwPanel'), x: R.doorGap, y: 0, z: D }); hw.push(['handle', 1]); ops.push({ kind: 'dishwasher', w: W, h: H, d: D }); return { parts: out, hw, ops }; }
    if (c.type === 'hood') { ops.push({ kind: 'hood', w: W, h: H, d: D }); return { parts: out, hw, ops }; }
    if (c.type === 'filler') { add('FL', fc, H, W, R.frontT, { grain: gr ? 'L' : '', edges: 'L1 L2', band: R.codes.edgeFront, x: 0, y: 0, z: D }); return { parts: out, hw, ops }; }
    // An under-counter oven is rendered instead of the normal three drawers.
    // Until an approved appliance template is specified, do not invent a cut list.
    if (c.type === 'hob' && c.m.oven) {
      ops.push({ kind: 'hob', w: W, note: t('m9.n.hobCut') }, { kind: 'undercounterOven', note: t('m9.n.undercounterOven') });
      return { parts: out, hw, ops };
    }
    /* carcass */
    const sideL = H, sideW = D;
    add('SL', R.codes.carcass, sideL, sideW, T, { edges: 'L1', band: R.codes.edgeCarcass, x: 0, y: 0, z: 0, sx: T, sy: H, sz: D, ex: 'x-' });
    add('SR', R.codes.carcass, sideL, sideW, T, { edges: 'L1', band: R.codes.edgeCarcass, x: W - T, y: 0, z: 0, sx: T, sy: H, sz: D, ex: 'x+' });
    add('BT', R.codes.carcass, inW, D, T, { edges: 'L1', band: R.codes.edgeCarcass, x: T, y: 0, z: 0, sx: inW, sy: T, sz: D, ex: 'y-' });
    if (c.level === 'base' && c.type !== 'island') { add('RF', R.codes.carcass, inW, R.railDepth, T, { edges: 'L1', band: R.codes.edgeCarcass, note: t('m9.n.rail'), x: T, y: H - T, z: D - R.railDepth, sx: inW, sy: T, sz: R.railDepth, ex: 'y+' }); add('RB', R.codes.carcass, inW, R.railDepth, T, { x: T, y: H - T, z: 0, sx: inW, sy: T, sz: R.railDepth, ex: 'y+' }); }
    else add('TP', R.codes.carcass, inW, D, T, { edges: 'L1', band: R.codes.edgeCarcass, x: T, y: H - T, z: 0, sx: inW, sy: T, sz: D, ex: 'y+' });
    const bkW = R.backMode === 'groove' ? inW + 2 * R.grooveDepth : W, bkH = R.backMode === 'groove' ? H - 2 * T + 2 * R.grooveDepth : H;
    add('BK', R.codes.back, bkH, bkW, BT, { note: t('m9.n.back.' + R.backMode), x: T, y: T, z: 0, sx: inW, sy: H - 2 * T, sz: BT, ex: 'z-' });
    if (c.level !== 'wall') hw.push(['leg', c.W <= 600 ? 4 : 6]); else hw.push(['hanger', 1]);
    /* interior and fronts by type */
    const shelf = (n) => { if (n <= 0) return; const sl = inW - 2, sw = D - R.shelfSetback - BT; for (let i = 0; i < n; i++) add('SH' + (i + 1), R.codes.shelf, sl, sw, R.shelfT, { edges: 'L1', band: R.codes.edgeCarcass, x: T + 1, y: Math.round((H / (n + 1)) * (i + 1)), z: BT, sx: sl, sy: R.shelfT, sz: sw }); hw.push(['support', 4 * n]); };
    const tp = c.type, cfg=E.kitchenFrontConfig(c.m,p,R);
    if (tp === 'drawer' || tp === 'hob') { const hs = tp === 'hob' ? [Math.round(H * 0.40), H - Math.round(H * 0.40)] : [Math.round(H * 0.25), Math.round(H * 0.33), H - Math.round(H * 0.25) - Math.round(H * 0.33)]; drawers(hs, 0); if (tp === 'hob') ops.push({ kind: 'hob', w: W, note: t('m9.n.hobCut') }); }
    else if (tp === 'sink') { doors(H, 0, cfg.leaves); ops.push({ kind: 'sink', w: W, note: t('m9.n.sinkCut') }); }
    else if (tp === 'corner') { doors(H, 0, cfg.leaves); shelf(1); hw.push(['corner', 1]); }
    else if (tp === 'oven') { const ov=600, low=300, micro=400, top=low+ov+micro;
      drawers([low],0); ops.push({kind:'oven',w:inW,h:ov,y:low},{kind:'microwave',w:inW,h:micro,y:low+ov});
      if(H>top+R.doorGap){add('FX',R.codes.shelf,inW,D-BT,T,{edges:'L1',band:R.codes.edgeCarcass,note:t('m9.n.fixed'),x:T,y:top,z:BT});doors(H-top,top,cfg.leaves);}
    }
    else if (tp === 'fridge') { const fh=Math.min(1780,H-300);ops.push({kind:'fridge',w:inW,h:fh});add('FX',R.codes.shelf,inW,D-BT,T,{edges:'L1',band:R.codes.edgeCarcass,note:t('m9.n.fixed'),x:T,y:fh,z:BT});
      if(p.hidden?.fridge) {doors(fh,0,1);doors(H-fh,fh,1);}else doors(H-fh,fh,cfg.leaves);
    }
    else if (tp === 'tall') { const low=Math.round(H*.64);doors(low,0,cfg.leaves);doors(H-low,low,cfg.leaves);shelf(4); }
    else if (tp === 'coffee') { const low=Math.round(H*.39), niche=Math.min(580,Math.floor(H*.3)), top=low+niche;doors(low,0,cfg.leaves);doors(H-top,top,cfg.leaves);ops.push({kind:'coffee',w:inW,h:niche,y:low}); }
    else if (tp === 'wall' || tp === 'glass') { if (tp === 'glass') { const n = cfg.leaves, dw = (W - R.doorGap * (n + 1)) / n; for (let i = 0; i < n; i++) { add('GD' + (i + 1), 'GLASS-FRAME-' + (p.cabMat || '').replace(/^m-/, '').toUpperCase(), H - R.doorGap, dw, R.frontT, { edges: '', note: t('m9.n.glass'), x: R.doorGap + i * (dw + R.doorGap), y: 0, z: D }); hw.push(['hinge', 2]); hw.push(['handle', 1]); } } else doors(H, 0, cfg.leaves); shelf(2); }
    else if (tp === 'island') { /* working side: base units; seating side: finished back panel */ drawers([Math.round(H*.25),Math.round(H/3),H-Math.round(H*.25)-Math.round(H/3)],0); add('EP', fc, H, W, R.frontT, { grain: gr ? 'L' : '', edges: 'L1 L2 W1 W2', band: R.codes.edgeFront, note: t('m9.n.islandBack'), x: 0, y: 0, z: -R.frontT }); }
    else { doors(H, 0, cfg.leaves); shelf(1); }
    return { parts: out, hw, ops };
  };

  /* ---------------- runs: plinths and countertops ---------------- */
  M9.runs = (p, cabs, R) => { const out = { plinth: [], tops: [] }, base = cabs.filter(c => c.level === 'base' && c.type !== 'island'), by = {};
    base.forEach(c => (by[c.run] = by[c.run] || []).push(c));
    Object.keys(by).forEach(run => { const cs = by[run].sort((a, b) => along(a.m) - along(b.m)); let seg = [cs[0]];
      const flush = () => { const len = seg.reduce((a, c) => a + c.W, 0); out.plinth.push({ id: `P-${run}${out.plinth.length + 1}`, run, L: len, H: R.plinthH, mat: R.codes.plinth, cabs: seg.map(c => c.code) });
        const tops = seg.filter(c => !['dw'].includes(c.type) || true); out.tops.push({ id: `W-${run}${out.tops.length + 1}`, run, L: len, D: R.baseCarcassD + R.frontT + R.worktopOverhang, T: R.worktopT, mat: p.counterMat, cutouts: tops.flatMap(c => c.type === 'sink' ? [{ kind: 'sink', at: seg.slice(0, seg.indexOf(c)).reduce((a, x) => a + x.W, 0) + c.W / 2, w: c.W - 100 }] : c.type === 'hob' ? [{ kind: 'hob', at: seg.slice(0, seg.indexOf(c)).reduce((a, x) => a + x.W, 0) + c.W / 2, w: Math.min(c.W - 40, 780) }] : []), cabs: seg.map(c => c.code) }); };
      for (let i = 1; i < cs.length; i++) { const prev = cs[i - 1], cur = cs[i], gap = along(cur.m) * 10 - (along(prev.m) * 10 + prev.W); if (Math.abs(gap) > 5) { flush(); seg = [cur]; } else seg.push(cur); } flush(); });
    const isl = {}; cabs.filter(c => c.type === 'island').forEach(c => (isl[c.mid] = isl[c.mid] || []).push(c));
    Object.values(isl).forEach((cs, i) => { const W = cs.reduce((a, c) => a + c.W, 0), D = cs[0].D; out.plinth.push({ id: `P-I${i + 1}`, run: 'I', L: W, H: R.plinthH, mat: R.codes.plinth, cabs: cs.map(c => c.code) }); out.tops.push({ id: `W-I${i + 1}`, run: 'I', L: W + 2 * R.worktopOverhang, D: D + 300, T: R.worktopT, mat: p.counterMat, cutouts: [], cabs: cs.map(c => c.code), note: t('m9.n.islandTop') }); });
    return out; };

  /* ---------------- the full engineering model for one revision ---------------- */
  const cache = { rev: '', model: null };
  M9.model = (p) => { p = p || S.project; const rev = M9.rev(p); if (cache.rev === rev && cache.pid === p.id) { cache.model.demoRules = M9.isDemoRules(); return cache.model; }
    const R = M9.rules(), cabs = M9.cabinets(p), parts = [], hw = {}, ops = [];
    cabs.forEach(c => { const a = M9.assembly(p, c, R); c.parts = a.parts; c.ops = a.ops; a.parts.forEach(x => parts.push(x)); a.hw.forEach(([k, n]) => hw[k] = (hw[k] || 0) + n); a.ops.forEach(o => ops.push(Object.assign({ cab: c.code }, o))); });
    const runs = M9.runs(p, cabs, R);
    const maxL = R.sheetL - 2 * R.sheetMargin;
    runs.plinth.forEach(pl => { const k = Math.ceil(pl.L / maxL); for (let i = 0; i < k; i++) { const L_ = i === k - 1 ? pl.L - Math.floor(pl.L / k) * (k - 1) : Math.floor(pl.L / k);
      parts.push({ id: k > 1 ? pl.id + '-' + (i + 1) : pl.id, cab: pl.cabs.join(' '), part: 'PL', mat: pl.mat, L: L_, W: pl.H, T: R.carcassT, qty: 1, grain: '', edges: 'L1', band: R.codes.edgeCarcass, note: t('m9.n.plinth') + (k > 1 ? ' · ' + t('m9.n.joint') : '') }); } });
    if (p.handle === 'h-push' && hw.handle) {hw.push=hw.handle;delete hw.handle;}
    cabs.forEach(c => { if (!c.parts) c.parts = []; }); const valid = M9.check(p, cabs, R);
    runs.tops.forEach(w => { if (w.L > R.worktopMaxL) { w.joints = Math.ceil(w.L / R.worktopMaxL) - 1; valid.push({ sev: 'warn', cab: w.id, k: 'topJoint', v: w.L }); } });
    const model = { rev, pid: p.id, ref: p.ref, rules: R, demoRules: M9.isDemoRules(), cabs, parts, hw, ops, runs, valid, at: Date.now() };
    cache.rev = rev; cache.pid = p.id; cache.model = model; return model; };

  /* engineering checks (independent of the visual layout checks) */
  M9.check = (p, cabs, R) => { const out = [];
    cabs.forEach(c => { if (c.W < 150 && c.type !== 'filler') out.push({ sev: 'err', cab: c.code, k: 'tooNarrow', v: c.W }); if (c.W > 1200 && !['island', 'fridge'].includes(c.type)) out.push({ sev: 'warn', cab: c.code, k: 'wide', v: c.W });
      if (c.H <= 0) out.push({ sev: 'err', cab: c.code, k: 'height', v: c.H }); });
    for (const c of cabs) if (['oven','fridge','coffee','island','corner'].includes(c.type)) out.push({sev:'warn',cab:c.code,k:'templateReview',v:c.type});
    for (const c of cabs) if (c.type === 'hob' && c.m.oven) out.push({ sev: 'err', cab: c.code, k: 'undercounterOven', v: c.code });
    const ids = new Set();
    for (const x of M9.parts0(cabs)) { if (ids.has(x.id)) out.push({ sev: 'err', cab: x.cab, k: 'duplicatePanelId', v: x.id }); ids.add(x.id); }
    const oversize = M9.parts0(cabs).filter(x => Math.max(x.L, x.W) > R.sheetL - 2 * R.sheetMargin || Math.min(x.L, x.W) > R.sheetW - 2 * R.sheetMargin);
    oversize.forEach(x => out.push({ sev: 'err', cab: x.cab, k: 'oversize', v: x.id }));
    const v = E.validate ? E.validate(p, 0).filter(x => x.sev === 'err') : []; v.forEach(x => out.push({ sev: 'err', cab: '', k: 'layout', v: E.vmsg ? E.vmsg(x) : x.k }));
    return out; };
  M9.parts0 = cabs => cabs.flatMap(c => c.parts || []);

  /* ---------------- schedules, BOM, CSV ---------------- */
  const bandLen = x => { const e = x.edges || ''; let mm = 0; if (/L1/.test(e)) mm += x.L; if (/L2/.test(e)) mm += x.L; if (/W1/.test(e)) mm += x.W; if (/W2/.test(e)) mm += x.W; return mm * (x.qty || 1); };
  M9.bom = (mdl, nest) => { const R = mdl.rules, boards = {}, bands = {};
    mdl.parts.forEach(x => { const k = x.mat + '|' + x.T; const b = boards[k] = boards[k] || { mat: x.mat, T: x.T, n: 0, area: 0 }; b.n += x.qty; b.area += x.L * x.W * x.qty / 1e6;
      if (x.band && x.edges) { const bt = x.band === R.codes.edgeFront ? R.edgeVisible : R.edgeHidden, bk = x.band + '|' + bt; const bb = bands[bk] = bands[bk] || { code: x.band, T: bt, m: 0 }; bb.m += bandLen(x) / 1000; } });
    Object.values(bands).forEach(b => b.m = Math.ceil(b.m * (1 + R.edgeAllowance) * 10) / 10);
    if (nest) Object.values(boards).forEach(b => { const g = nest.groups.find(gg => gg.mat === b.mat && gg.T === b.T); if (g) { b.sheets = g.sheets.length; b.util = g.util; } });
    const tops = mdl.runs.tops.map(w => ({ id: w.id, mat: w.mat, L: w.L, D: w.D, T: w.T, area: Math.round(w.L * w.D / 1e4) / 100, cutouts: w.cutouts.length }));
    return { boards: Object.values(boards).sort((a, b) => b.area - a.area), bands: Object.values(bands), tops, hw: Object.entries(mdl.hw).map(([k, n]) => ({ k, name: mdl.rules.hw[k] || (k === 'handle' ? L(E.handle(S.project.handle).name) : k), n })), ops: mdl.ops }; };
  const csvCell = v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
  const csv = rows => rows.map(r => r.map(csvCell).join(',')).join('\n') + '\n';
  M9.cutCSV = mdl => csv([['panel_id', 'cabinet', 'part', 'material_code', 'thickness_mm', 'length_mm', 'width_mm', 'qty', 'grain', 'edge_banding', 'band_code', 'note', 'revision']].concat(mdl.parts.map(x => [x.id, x.cab, t('m9.p.' + x.part.replace(/\d+.*$/, '')) || x.part, x.mat, x.T, x.L, x.W, x.qty, x.grain === 'L' ? 'along length' : x.grain === 'W' ? 'along width' : 'none', x.edges || '', x.band || '', x.note || '', mdl.rev])));
  M9.schedCSV = mdl => csv([['cabinet', 'type', 'wall', 'width_mm', 'height_mm', 'depth_mm', 'bottom_from_floor_mm', 'panels', 'revision']].concat(mdl.cabs.map(c => [c.code, c.type, c.run, c.W, c.H, c.D, c.y0, (c.parts || []).reduce((a, x) => a + x.qty, 0), mdl.rev])));
  M9.hwCSV = (mdl, b) => csv([['item', 'quantity', 'revision']].concat(b.hw.map(h => [h.name, h.n, mdl.rev])));
  M9.bomCSV = (mdl, b) => csv([['kind', 'material_code', 'thickness_mm', 'pieces', 'area_m2', 'sheets', 'utilisation_pct', 'revision']].concat(b.boards.map(x => ['board', x.mat, x.T, x.n, x.area.toFixed(2), x.sheets || '', x.util ? Math.round(x.util * 100) : '', mdl.rev]), b.bands.map(x => ['edge band (m)', x.code, x.T, '', x.m, '', '', mdl.rev]), b.tops.map(x => ['countertop ' + x.id, x.mat, x.T, 1, x.area, '', '', mdl.rev])));

  /* ---------------- cutting optimisation: guillotine strips (3-stage), kerf, margins, grain, rotation ---------------- */
  M9.nest = mdl => { const R = mdl.rules, SL = R.sheetL - 2 * R.sheetMargin, SW = R.sheetW - 2 * R.sheetMargin, k = R.kerf, groups = {}, errors = [];
    mdl.parts.forEach(x => { for (let q = 0; q < x.qty; q++) (groups[x.mat + '|' + x.T] = groups[x.mat + '|' + x.T] || []).push({ id: x.qty > 1 ? x.id + '#' + (q + 1) : x.id, L: x.L, W: x.W, grain: !!x.grain, gdir: x.grain }); });
    const out = [];
    Object.entries(groups).forEach(([key, items]) => { const [mat, T] = key.split('|');
      /* orientation: grained panels keep the grain along the sheet length */
      const pre = items.map(it => { let w = it.grain && it.gdir === 'W' ? it.W : it.L, h = it.grain && it.gdir === 'W' ? it.L : it.W, fixed = it.grain || !R.rotateNoGrain; if (!fixed && h > w) [w, h] = [h, w];
        if (w > SL || h > SW) { if (!fixed && h <= SL && w <= SW) [w, h] = [h, w]; else { errors.push({ id: it.id, L: it.L, W: it.W }); return null; } } return Object.assign({}, it, { w, h, fixed }); }).filter(Boolean)
        .sort((a, b) => b.h - a.h || b.w - a.w);
      const sheets = [];
      pre.forEach(it => { let best = null;
        for (const sh of sheets) for (const st of sh.strips) { for (const [ww, hh, rot] of it.fixed ? [[it.w, it.h, false]] : [[it.w, it.h, false], [it.h, it.w, true]]) { if (hh <= st.h && st.used + ww <= SL) { const waste = st.h - hh; if (!best || waste < best.waste) best = { sh, st, ww, hh, rot, waste }; } } }
        if (!best) { for (const sh of sheets) { if (sh.usedH + it.h <= SW) { const st = { y: sh.usedH, h: it.h, used: 0, items: [] }; sh.strips.push(st); sh.usedH += it.h + k; best = { sh, st, ww: it.w, hh: it.h, rot: false }; break; } } }
        if (!best) { const sh = { strips: [], usedH: 0 }; sheets.push(sh); const st = { y: 0, h: it.h, used: 0, items: [] }; sh.strips.push(st); sh.usedH = it.h + k; best = { sh, st, ww: it.w, hh: it.h, rot: false }; }
        best.st.items.push({ id: it.id, x: best.st.used, y: best.st.y, w: best.ww, h: best.hh, rot: best.rot, grain: it.grain }); best.st.used += best.ww + k; });
      const area = SL * SW, used = pre.reduce((a, it) => a + it.w * it.h, 0);
      out.push({ mat, T: +T, sheets: sheets.map((sh, i) => ({ n: i + 1, items: sh.strips.flatMap(s => s.items), util: sh.strips.flatMap(s => s.items).reduce((a, it) => a + it.w * it.h, 0) / area })), util: sheets.length ? used / (sheets.length * area) : 0, waste: sheets.length ? 1 - used / (sheets.length * area) : 0, pieces: pre.length });
    });
    return { groups: out, errors, sheetL: R.sheetL, sheetW: R.sheetW, margin: R.sheetMargin, kerf: k, method: t('m9.nestMethod') }; };

  /* ---------------- approvals: stages tied to one revision ---------------- */
  M9.STAGES = ['prelim', 'customer', 'site', 'technical', 'mfgspec', 'released'];
  const canApprove = () => E.ENV?.mode === 'local' && E.Store?.mode === 'server' && !!S.staff?.user;
  const STAFF_STAGE = { site: true, technical: true, mfgspec: true, released: true };
  M9.state = p => { const rev = M9.rev(p), recs = p.approvals || []; let prev = true;
    return M9.STAGES.map(s => { const r = s === 'prelim' ? { rev, by: 'ELKA AI', at: p.updated || Date.now() } : recs.filter(x => x.stage === s).slice(-1)[0];
      const ok = !!(r && r.rev === rev && prev && (!STAFF_STAGE[s] || canApprove())); const st = { stage: s, ok, outdated: !!(r && r.rev !== rev), rec: r || null, blocked: !prev }; prev = ok; return st; }); };
  M9.approve = (p, stage, who) => { const st = M9.state(p), i = M9.STAGES.indexOf(stage); if (i <= 0) return { error: 'stage' };
    if (!st[i - 1].ok) return { error: 'order', need: st[i - 1].stage };
    if (STAFF_STAGE[stage] && !canApprove()) return { error: 'staff' };
    const mdl = M9.model(p); if (stage !== 'customer' && mdl.valid.some(v => v.sev === 'err')) return { error: 'invalid', v: mdl.valid.filter(v => v.sev === 'err') };
    if (stage === 'released' && M9.isDemoRules()) return { error: 'demoRules' };
    p.approvals = (p.approvals || []).concat([{ stage, rev: mdl.rev, by: who || (stage === 'customer' ? t('m9.customer') : M9.who()), at: Date.now() }]);
    if (stage === 'released') M9.release(p, mdl); return { ok: true, rev: mdl.rev }; };
  /* the work order is frozen at release; a later change makes it visibly mismatched */
  M9.release = (p, mdl) => { if (!canApprove() || !M9.state(p).find(stage => stage.stage === 'released').ok) return null; const nest = M9.nest(mdl), b = M9.bom(mdl, nest), wo = { id: 'WO-' + p.ref + '-' + mdl.rev.slice(0, 6), kind: 'workorder', pid: p.id, ref: p.ref, rev: mdl.rev, created: Date.now(), by: M9.who(), status: 'released', data: M9.json(p, mdl, nest, b) };
    if (E.Store && E.Store.put) E.Store.put(wo); return wo; };
  M9.workOrder = p => (S.records || []).filter(r => r.kind === 'workorder' && r.pid === p.id).sort((a, b) => b.created - a.created)[0] || null;
  M9.mismatch = p => { const wo = M9.workOrder(p); return wo && wo.rev !== M9.rev(p) ? wo : null; };

  /* ---------------- structured export ---------------- */
  M9.json = (p, mdl, nest, b) => ({ schema: 'elka-mfg/1', status: M9.state(p).find(s => s.stage === 'released').ok ? 'released' : 'preliminary', demoRules: mdl.demoRules, project: { ref: p.ref, revision: mdl.rev, room_mm: { L: p.room.L * 10, W: p.room.W * 10, H: p.room.H * 10 }, materials: { fronts: p.cabMat, colour: p.colour || null, countertop: p.counterMat, handle: p.handle } },
    approvals: (p.approvals || []).map(a => Object.assign({}, a, { valid: a.rev === mdl.rev })), cabinets: mdl.cabs.map(c => ({ id: c.code, type: c.type, wall: c.run, width: c.W, height: c.H, depth: c.D, bottom_from_floor: c.y0, parts: (c.parts || []).map(x => ({ id: x.id, part: x.part, material: x.mat, L: x.L, W: x.W, T: x.T, qty: x.qty, grain: x.grain || null, edges: x.edges || null, band: x.band || null })), openings: c.ops })),
    plinths: mdl.runs.plinth, countertops: mdl.runs.tops, hardware: b.hw, boards: b.boards, edge_banding: b.bands, cutting: nest, checks: mdl.valid, rules: mdl.rules, units: 'mm', note: 'Preliminary unless status is released. No machine (CNC) instructions are included.' });
})(window.ELKA);
