/* ELKA AI V12 — professional kitchen intelligence on the real plan geometry.
   Reads the same modules the plan, 3D view, pricing and manufacturing use, and:
   · classifies working zones (cooking, cleaning, preparation, storage) and draws them on the plan
   · measures island circulation on every side against NKBA aisle/walkway/seating values (kb12.js)
   · projects appliance and drawer door swings and finds what they hit
   · checks landing space beside sink, hob and fridge, dishwasher-to-sink distance and pots drawers by the hob
   · proposes fixes that change the geometry (one tap, undoable, re-validated) and recommends a better layout.
   Position-only fixes (no price change) are applied automatically when the engine generates a layout;
   fixes that change cabinets or price wait for the customer's approval. This is design guidance, not approval. */
'use strict';
(function (E) {
  const S = E.S, ACT = E.ACT, t = (k, v) => E.t(k, v), esc = s => E.esc(String(s == null ? '' : s)), $ = s => document.querySelector(s);
  const K = E.Kit12 = {};
  const isK = p => !!p && (p.type === 'kitchen' || p.type === 'full');
  const lvl = m => (E.MOD[m.type] || {}).level;
  const kbv = (id, fb) => Math.round((E.KB ? E.KB.val(id, fb * 10) : fb * 10) / 10); // knowledge base is in mm; the plan is in cm
  const rotOf = m => (((m.rot || 0) % 360) + 360) % 360;
  const along = m => { const f = E.fp(m), h = m.run === 'N' || m.run === 'S' || (m.run === 'I' && rotOf(m) % 180 === 0); return h ? [f.x, f.x + f.w] : [f.y, f.y + f.h]; };
  /* the strip in front of a module (where its doors open and the cook stands) */
  K.front = (m, d) => { const f = E.fp(m), r = rotOf(m); return r === 0 ? { x: f.x, y: f.y + f.h, w: f.w, h: d } : r === 180 ? { x: f.x, y: f.y - d, w: f.w, h: d } : r === 90 ? { x: f.x + f.w, y: f.y, w: d, h: f.h } : { x: f.x - d, y: f.y, w: d, h: f.h }; };
  const inter = (a, b) => { const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y), x2 = Math.min(a.x + a.w, b.x + b.w), y2 = Math.min(a.y + a.h, b.y + b.h); return x2 - x > 1 && y2 - y > 1; };
  const ZONE = { hob: 'cook', oven: 'cook', hood: 'cook', coffee: 'cook', sink: 'clean', dw: 'clean', fridge: 'store', tall: 'store', wall: 'store', glass: 'store', corner: 'store' };
  /* door swings in cm: DW door lies flat (about its depth), oven doors drop forward, fridge doors swing their width, drawers pull out to the runner */
  const SWING = { dw: 60, oven: 55, fridge: 60, drawer: 50, sink: 45, hob: 50, base: 45, coffee: 45, tall: 45 };
  const seq = (p, run) => p.modules.filter(m => m.run === run && lvl(m) !== 'wall').sort((a, b) => along(a)[0] - along(b)[0]);
  const counterish = m => ['base', 'drawer', 'dw', 'corner', 'filler'].includes(m.type);
  /* continuous counter on each side of a module along its run (stops at tall units, appliances that break the top, gaps) */
  function landing(p, m) { const s = seq(p, m.run), i = s.indexOf(m), side = dir => { let len = 0, j = i + dir, edge = dir < 0 ? along(m)[0] : along(m)[1];
      while (j >= 0 && j < s.length) { const n = s[j], a = along(n); if (Math.abs((dir < 0 ? a[1] : a[0]) - edge) > 2 || !counterish(n)) break; len += a[1] - a[0]; edge = dir < 0 ? a[0] : a[1]; j += dir; } return len; };
    return [side(-1), side(1)]; }

  K.analyse = p => {
    const out = { zones: {}, seating: [], aisles: [], swings: [], issues: [], fixes: [] }; if (!isK(p) || !(p.modules || []).length) return out;
    const M = p.modules, floor = M.filter(m => lvl(m) !== 'wall'), find = ty => M.filter(m => m.type === ty), { L, W } = p.room;
    const issue = (sev, k, v, ids, fix) => { out.issues.push({ sev, k, v: v || {}, ids: ids || [], fix: fix || null }); if (fix && !out.fixes.includes(fix)) out.fixes.push(fix); };
    /* zones */
    M.forEach(m => { let z = ZONE[m.type]; if (!z && lvl(m) === 'base' && m.type !== 'island') z = 'prep'; if (m.type === 'island') z = 'prep'; if (z) (out.zones[z] = out.zones[z] || []).push(m.id); });
    const sk = find('sink')[0], hb = find('hob')[0], fr = find('fridge')[0], dw = find('dw')[0], cooks = Math.max(1, +(p.cooks || (p.req && p.req.lifestyle && p.req.lifestyle.cooks) || 1));
    /* island circulation, every side, against what is opposite */
    find('island').forEach(I => { const f = E.fp(I);
      [['N', 0, -1], ['S', 0, 1], ['W', -1, 0], ['E', 1, 0]].forEach(([side, dx, dy]) => {
        let gap = side === 'N' ? f.y : side === 'S' ? W - (f.y + f.h) : side === 'W' ? f.x : L - (f.x + f.w), opp = null;
        floor.filter(o => o !== I).forEach(o => { const g = E.fp(o), ox = Math.min(f.x + f.w, g.x + g.w) - Math.max(f.x, g.x), oy = Math.min(f.y + f.h, g.y + g.h) - Math.max(f.y, g.y);
          let d = null; if (dy && ox > 10) d = dy < 0 ? f.y - (g.y + g.h) : g.y - (f.y + f.h); if (dx && oy > 10) d = dx < 0 ? f.x - (g.x + g.w) : g.x - (f.x + f.w);
          if (d != null && d >= -1 && d < gap) { gap = d; opp = o; } });
        const work = !!opp && opp.run !== 'I' && seq(p, opp.run).some(m => ['sink', 'hob', 'dw', 'fridge', 'oven'].includes(m.type));
        const need = work ? kbv(cooks > 1 ? 'k.aisleTwo' : 'k.aisleOne', cooks > 1 ? 122 : 107) : kbv('k.walkway', 91);
        // Seating is on the back of the island, matching the renderer's local -Z side.
        // Keep this advisory separate from automatic aisle fixes and price calculations.
        const seatSide = ({0:'N',90:'W',180:'S',270:'E'})[rotOf(I)];
        if (!I.pen && side === seatSide) {
          const seatNeed = kbv('k.seatPass',112); // planning allowance, not an ELKA-approved rule
          const seats=Math.max(1,Math.floor(I.w/65)), knee=Math.round(I.d-60+3-2);
          const minKnee=kbv('k.knee',38);
          out.seating.push({island:I.id,side,seats,kneeCm:knee,gapCm:Math.round(gap),needCm:seatNeed});
          if(knee<minKnee) issue('warn','k12.knee',{have:knee,need:minKnee},[I.id]);
          if (gap < seatNeed) issue('warn', 'k12.seatClear', { have: Math.round(gap), need: seatNeed }, [I.id]);
        }
        const a = { island: I.id, side, gap: Math.round(gap), need, kind: work ? 'work' : opp ? 'walk' : 'wall', opp: opp && opp.id }; out.aisles.push(a);
        if (gap < need) issue(gap < kbv('k.walkway', 91) ? 'err' : 'warn', 'k12.aisle', { side: t('k12.side.' + side), have: a.gap, need, kind: t('k12.aisle.' + a.kind) }, [I.id].concat(opp ? [opp.id] : []), 'island:' + I.id);
      }); });
    /* appliance and drawer door swings */
    floor.filter(m => SWING[m.type] && m.type !== 'island').forEach(m => { const d = SWING[m.type], z = K.front(m, d), hit = floor.find(o => o !== m && inter(z, E.fp(o)));
      const outside = z.x < -1 || z.y < -1 || z.x + z.w > L + 1 || z.y + z.h > W + 1; out.swings.push({ id: m.id, type: m.type, rect: z, hit: hit ? hit.id : null });
      if (hit && ['dw', 'oven', 'fridge'].includes(m.type)) issue('err', 'k12.swing', { what: t('mod.' + m.type), hits: t('mod.' + hit.type), d }, [m.id, hit.id], hit.type === 'island' ? 'island:' + hit.id : null);
      else if (hit) issue('warn', 'k12.swingDrawer', { what: t('mod.' + m.type), hits: t('mod.' + hit.type) }, [m.id, hit.id], hit.type === 'island' ? 'island:' + hit.id : null);
      else if (outside && ['dw', 'oven', 'fridge'].includes(m.type)) issue('warn', 'k12.swingWall', { what: t('mod.' + m.type) }, [m.id]); });
    for (let i = 0; i < out.swings.length; i++) for (let j = i + 1; j < out.swings.length; j++) { const a = out.swings[i], b = out.swings[j]; if (['dw', 'oven', 'fridge'].includes(a.type) && ['dw', 'oven', 'fridge'].includes(b.type) && inter(a.rect, b.rect)) issue('warn', 'k12.swingClash', { a: t('mod.' + a.type), b: t('mod.' + b.type) }, [a.id, b.id]); }
    /* landing space and work flow (NKBA planning values) */
    if (sk) { const [l, r] = landing(p, sk), need = 90; if (Math.max(l, r) < need) issue('warn', 'k12.sinkPrep', { have: Math.max(l, r), need }, [sk.id]); }
    if (hb) { const [l, r] = landing(p, hb); if (Math.min(l, r) < 30 || Math.max(l, r) < 38) issue('warn', 'k12.hobLanding', { a: l, b: r }, [hb.id], 'hobLanding'); }
    if (fr) { const [l, r] = landing(p, fr); if (Math.max(l, r) < 38) issue('info', 'k12.fridgeLanding', { have: Math.max(l, r) }, [fr.id]); }
    if (sk && dw) { const same = sk.run === dw.run, a = along(sk), b = along(dw), gap = same ? Math.max(b[0] - a[1], a[0] - b[1]) : 999; if (gap > 90) issue('warn', 'k12.dwFar', { cm: same ? Math.round(gap) : '—' }, [sk.id, dw.id], same ? 'dwNextToSink' : null); else if (gap > 1) issue('info', 'k12.dwNotAdj', {}, [sk.id, dw.id], 'dwNextToSink'); }
    if (hb) { const s = seq(p, hb.run), i = s.indexOf(hb), nb = [s[i - 1], s[i + 1]].filter(Boolean); if (!nb.some(m => m.type === 'drawer') && nb.some(m => m.type === 'base' && m.w >= 40)) issue('info', 'k12.potsDrawer', {}, [hb.id], 'drawersByHob'); }
    const corners = M.filter(m => m.type === 'corner'); if (corners.length) issue('info', 'k12.corner', { n: corners.length }, corners.map(m => m.id));
    if (p.req && /child|kids|أطفال|ولاد/i.test(JSON.stringify(p.req.lifestyle || {}))) issue('info', 'k12.children', {}, hb ? [hb.id] : []);
    return out;
  };
  /* ---------------- fixes that change the geometry ---------------- */
  const swapPos = (a, b) => { ['x', 'y', 'rot', 'run'].forEach(k => { const v = a[k]; a[k] = b[k]; b[k] = v; }); };
  const FIX = {
    island(p, id) { const I = p.modules.find(m => m.id === id); if (!I) return false; let changed = false;
      [['N', 'S', 'y'], ['W', 'E', 'x']].forEach(([s1, s2, ax]) => { const as = K.analyse(p).aisles.filter(a => a.island === id), a = as.find(x => x.side === s1), b = as.find(x => x.side === s2); if (!a || !b || (a.gap >= a.need && b.gap >= b.need)) return;
        const tot = a.gap + b.gap, cut = Math.max(0, a.need + b.need - tot), depthAxis = (ax === 'y') === (rotOf(I) % 180 === 0), size = depthAxis ? I.d : I.w, min = depthAxis ? 60 : 120, c = Math.min(cut, size - min);
        if (c > 0) { if (depthAxis) I.d -= c; else I.w = Math.round((I.w - c) / 5) * 5; }
        const nt = tot + (depthAxis ? c : size - I.w), aNew = Math.max(Math.min(a.need, nt), Math.min(nt - b.need, a.gap)); I[ax] += aNew - a.gap; changed = true; });
      return changed; },
    dwNextToSink(p) { const sk = p.modules.find(m => m.type === 'sink'), dw = p.modules.find(m => m.type === 'dw'); if (!sk || !dw || sk.run !== dw.run) return false; const s = seq(p, sk.run), i = s.indexOf(sk);
      const n = [s[i + 1], s[i - 1]].find(m => m && m !== dw && m.w === dw.w && counterish(m)); if (!n) return false; swapPos(n, dw); return true; },
    hobLanding(p) { const hb = p.modules.find(m => m.type === 'hob'); if (!hb) return false; const s = seq(p, hb.run), i = s.indexOf(hb), [l, r] = landing(p, hb), dir = l < r ? 1 : -1, n = s[i + dir];
      if (!n || !counterish(n) || n.type === 'dw') return false; const a = along(hb)[0], b = along(n)[0], h = hb.run === 'N' || hb.run === 'S' ? 'x' : 'y';
      if (dir > 0) { n[h] = a; hb[h] = a + n.w; } else { hb[h] = b; n[h] = b + hb.w; } return true; },
    drawersByHob(p) { const hb = p.modules.find(m => m.type === 'hob'); if (!hb) return false; const s = seq(p, hb.run), i = s.indexOf(hb), n = [s[i - 1], s[i + 1]].find(m => m && m.type === 'base' && m.w >= 40); if (!n) return false; n.type = 'drawer'; return true; }
  };
  K.priceChanging = f => f === 'drawersByHob';
  K.applyFix = (p, fix) => { const [k, id] = String(fix).split(':'), before = JSON.stringify(p.modules), v0 = E.validate(p).filter(x => x.sev === 'err').length, n0 = K.analyse(p).issues.filter(x => x.sev !== 'info').length;
    const ok = FIX[k] && FIX[k](p, id); if (!ok) { p.modules = JSON.parse(before); return { ok: false }; }
    const v1 = E.validate(p).filter(x => x.sev === 'err').length, n1 = K.analyse(p).issues.filter(x => x.sev !== 'info').length;
    if (v1 > v0 || n1 > n0) { p.modules = JSON.parse(before); return { ok: false, worse: true }; }
    return { ok: true, before }; };
  /* layout recommendation: score every valid layout by professional issues, then price */
  K.recommend = p => { if (!E.Run || !E.Run.layouts || !isK(p) || (p.locks || {}).layout) return null; let C = []; try { C = E.Run.layouts(p, {}); } catch (e) { return null; }
    const score = q => { const a = K.analyse(q), v = E.validate(q); return a.issues.filter(x => x.sev === 'err').length * 100 + v.filter(x => x.sev === 'err').length * 100 + a.issues.filter(x => x.sev === 'warn').length * 10 + v.filter(x => x.sev === 'warn').length * 5; };
    const cur = score(p); let best = null; C.forEach(c => { if (!c.q || c.layout === p.layout && !!c.q.modules.find(m => m.type === 'island') === !!p.modules.find(m => m.type === 'island')) return; const s = score(c.q); if (s < cur - 9 && (!best || s < best.s || (s === best.s && E.total(c.q) < E.total(best.q)))) best = { s, q: c.q, layout: c.layout, island: !!c.q.modules.find(m => m.type === 'island') }; });
    return best && { layout: best.layout, island: best.island, from: cur, to: best.s, total: E.total(best.q), q: best.q }; };
  /* the engine's own layouts get the position-only improvements (no cabinet or price change) */
  const gen0 = E.generateLayout; if (gen0) E.generateLayout = function (p) { const mods = gen0.apply(this, arguments); if (!isK(p) || !Array.isArray(mods) || !mods.length) return mods;
    const q = Object.assign({}, p, { modules: JSON.parse(JSON.stringify(mods)) }); try { K.analyse(q).fixes.filter(f => !K.priceChanging(f)).forEach(f => K.applyFix(q, f)); } catch (e) { return mods; } return q.modules; };

  /* ---------------- plan overlay and the professional check panel ---------------- */
  const COL = { cook: '#c8743a', clean: '#3f7fb0', prep: '#5c8a4a', store: '#8a6a45' };
  const ps0 = E.planSVG; E.planSVG = (p, o) => { const s = ps0(p, o); if (!S.k12zones || (o && o.mini) || !isK(p) || p !== S.project) return s; return s.replace(/<\/svg>\s*$/, overlay(p) + '</svg>'); };
  function overlay(p) { const a = K.analyse(p), by = id => p.modules.find(m => m.id === id); let g = '<g class="k12ov" pointer-events="none">';
    Object.entries(a.zones).forEach(([z, ids]) => ids.map(by).filter(m => m && lvl(m) !== 'wall').forEach(m => { const f = E.fp(m); g += `<rect x="${f.x}" y="${f.y}" width="${f.w}" height="${f.h}" fill="${COL[z]}" fill-opacity=".28" stroke="${COL[z]}" stroke-width="1.5"/>`; }));
    a.swings.filter(s => ['dw', 'oven', 'fridge'].includes(s.type)).forEach(s => { const r = s.rect; g += `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${s.hit ? '#b33' : '#555'}" fill-opacity="${s.hit ? .22 : .08}" stroke="${s.hit ? '#b33' : '#666'}" stroke-dasharray="4 3" stroke-width="1.2"/>`; });
    a.aisles.forEach(x => { const I = by(x.island); if (!I || x.kind === 'wall' && x.gap > 200) return; const f = E.fp(I), ok = x.gap >= x.need, c = ok ? '#2f6f4f' : '#b33'; let x1, y1, x2, y2;
      if (x.side === 'N') { x1 = x2 = f.x + f.w / 2; y1 = f.y; y2 = f.y - x.gap; } else if (x.side === 'S') { x1 = x2 = f.x + f.w / 2; y1 = f.y + f.h; y2 = y1 + x.gap; } else if (x.side === 'W') { y1 = y2 = f.y + f.h / 2; x1 = f.x; x2 = f.x - x.gap; } else { y1 = y2 = f.y + f.h / 2; x1 = f.x + f.w; x2 = x1 + x.gap; }
      g += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="2"/><text x="${(x1 + x2) / 2 + 4}" y="${(y1 + y2) / 2 - 4}" font-size="13" fill="${c}" font-weight="600">${x.gap} cm${ok ? ' ✓' : ' ✗ ' + x.need}</text>`; });
    return g + '</g>'; }
  function panel() { const p = S.project, host = $('#kWarn'); if (!host || !isK(p) || !p.modules.length) return; let el = $('#k12pro'); if (!el) { el = document.createElement('div'); el.id = 'k12pro'; el.className = 'k12pro'; host.after(el); }
    const a = K.analyse(p), rec = S.k12rec || null, sev = { err: 0, warn: 1, info: 2 };
    const zl = ['cook', 'clean', 'prep', 'store'].filter(z => a.zones[z]).map(z => `<span class="k12z"><i style="background:${COL[z]}"></i>${t('k12.z.' + z)} · ${a.zones[z].length}</span>`).join('');
    const is = a.issues.slice().sort((x, y) => sev[x.sev] - sev[y.sev]).map(x => `<li class="w-${x.sev}">${esc(t(x.k, x.v))}${x.fix && FIX[x.fix.split(':')[0]] ? ` <button class="btn sm" data-act="k12fix" data-v="${esc(x.fix)}">${t(K.priceChanging(x.fix) ? 'k12.applyPrice' : 'k12.apply')}</button>` : ''}</li>`).join('') || `<li class="w-ok">${t('k12.allGood')}</li>`;
    const aisles = a.aisles.map(x => `<li class="${x.gap >= x.need ? 'w-ok' : 'w-warn'}">${t('k12.aisleRow', { side: t('k12.side.' + x.side), have: x.gap, need: x.need, kind: t('k12.aisle.' + x.kind) })}</li>`).join('');
    el.innerHTML = `<h3>${t('k12.title')}</h3><p class="help">${t('k12.help')}</p><div class="row wrap gap"><button class="btn sm ghost${S.k12zones ? ' on2' : ''}" data-act="k12zones" aria-pressed="${!!S.k12zones}">${t('k12.showZones')}</button>${a.fixes.some(f => FIX[f.split(':')[0]] && !K.priceChanging(f)) ? `<button class="btn sm" data-act="k12fixall">${t('k12.fixAll')}</button>` : ''}<button class="btn sm ghost" data-act="k12rec">${t('k12.recBtn')}</button></div>
      ${S.k12zones ? `<div class="k12zl">${zl}</div>` : ''}<ul class="w12-chk">${is}</ul>${aisles ? `<details><summary>${t('k12.aisles')}</summary><ul class="w12-chk">${aisles}</ul></details>` : ''}
      ${rec ? (rec.none ? `<p class="sm">${t('k12.recNone')}</p>` : `<div class="k12rec"><p>${t('k12.recText', { lay: t('lay.' + rec.layout) + (rec.island ? ' + ' + t('mod.island') : ''), total: E.m(rec.total), a: rec.from, b: rec.to })}</p><button class="btn sm" data-act="k12uselay">${t('k12.useLayout')}</button></div>`) : ''}
      <p class="help">${t('k12.sources')}</p>`; }
  /* a visible entry point in the studio toolbar: plan view with zones on, scrolled to the check */
  function toolBtn() { const tb = $('.ws-tool'); if (!tb || tb.querySelector('[data-act="k12check"]')) return; const u = tb.querySelector('[data-act="kundo"]'); const html = `<button class="btn sm ghost k12btn" data-act="k12check">${t('k12.checkBtn')}</button>`; if (u) u.insertAdjacentHTML('beforebegin', html); else tb.insertAdjacentHTML('afterbegin', html); }
  const kr0 = E.kRefresh; E.kRefresh = function () { const r = kr0.apply(this, arguments); try { panel(); toolBtn(); } catch (e) { console.error(e); } return r; };
  ACT.k12check = () => { S.k3 = false; S.k12zones = true; E.render(); setTimeout(() => { const d = $('#kWarn'); const dt = d && d.closest('details'); if (dt) dt.open = true; const el = $('#k12pro'); if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 120); };
  const done = (txt) => { E.kRefresh(); E.render && E.toast && E.toast(txt); };
  ACT.k12zones = () => { S.k12zones = !S.k12zones; E.kRefresh(false); };
  ACT.k12fix = el => { const p = S.project, mods = JSON.stringify(p.modules), r = K.applyFix(p, el.dataset.v); if (r.ok) { S.undo.push(mods); S.redo = []; p.manual = true; done(t('k12.fixed')); } else { E.toast && E.toast(t(r.worse ? 'k12.fixWorse' : 'k12.fixNone')); } };
  ACT.k12fixall = () => { const p = S.project, mods = JSON.stringify(p.modules); let n = 0; K.analyse(p).fixes.filter(f => !K.priceChanging(f)).forEach(f => { if (K.applyFix(p, f).ok) n++; }); if (n) { S.undo.push(mods); S.redo = []; p.manual = true; } done(t('k12.fixedN', { n })); };
  ACT.k12rec = () => { const r = K.recommend(S.project); S.k12rec = r || { none: true }; S.k12recQ = r && r.q; E.kRefresh(false); };
  ACT.k12uselay = () => { const q = S.k12recQ; if (!q) return; S.undo.push(JSON.stringify(S.project.modules)); S.redo = []; Object.assign(S.project, { layout: q.layout, islandOn: q.islandOn, modules: JSON.parse(JSON.stringify(q.modules)) }); S.k12rec = null; S.k12recQ = null; E.kRefresh(); E.render(); };
  /* the assistant (scripted or genuine AI) reads and applies the same analysis */
  const tools0 = E.AI9 && E.AI9.tools;
  if (tools0) E.AI9.tools = (list, chips) => tools0(list, chips).concat([
    { name: 'kitchen_review', description: 'Professional review of the current kitchen geometry: working zones, island circulation on every side (NKBA work aisle/walkway values), appliance and drawer door swings and what they hit, landing space by sink/hob/fridge, dishwasher distance to sink, pots drawers by the hob, and the fixes available (fix ids).', inputSchema: { type: 'object', properties: {} }, execute: () => { const a = K.analyse(S.project); return { zones: a.zones, aisles: a.aisles, issues: a.issues.map(x => ({ severity: x.sev, issue: t(x.k, x.v), cabinets: x.ids, fix: x.fix, changesPrice: x.fix ? K.priceChanging(x.fix) : false })) }; } },
    { name: 'kitchen_fix', description: 'Apply one fix id returned by kitchen_review. The change is re-validated and undone automatically if it would make the design worse. Fixes that change price need the customer\'s approval first.', inputSchema: { type: 'object', properties: { fix: { type: 'string' } }, required: ['fix'] }, execute: inp => { const mods = JSON.stringify(S.project.modules), r = K.applyFix(S.project, inp.fix); if (r.ok) { S.undo.push(mods); S.project.manual = true; !S.previewingAI && E.kRefresh && E.kRefresh(); } return r.ok ? { ok: true, total: E.total(S.project) } : { ok: false, reason: r.worse ? 'would make the design worse' : 'not applicable' }; } }
  ]);
  /* typed or spoken requests */
  const vc0 = E.VCmd && E.VCmd.handle;
  if (E.VCmd) E.VCmd.handle = (text, md) => { const s = String(text || '').toLowerCase(), p = S.project;
    if (isK(p) && p.modules.length && /(working zones?|work zones?|zones|clearances?|مناطق العمل|المسافات|الممرات)/.test(s) && /(show|display|أظهر|اعرض|ورجيني)/.test(s)) { S.k12zones = true; E.kRefresh(false); const a = K.analyse(p); return { text: t('k12.say.zones', { n: a.issues.filter(x => x.sev !== 'info').length }), chips: [] }; }
    if (isK(p) && p.modules.length && /(check|review|improve|fix|optimi[sz]e).*(kitchen|layout|design)|(راجع|حسّن|حسن|صلّح).*(المطبخ|التصميم)/.test(s)) { const mods = JSON.stringify(p.modules); let n = 0; K.analyse(p).fixes.filter(f => !K.priceChanging(f)).forEach(f => { if (K.applyFix(p, f).ok) n++; }); if (n) { S.undo.push(mods); p.manual = true; } S.k12zones = true; E.kRefresh(); const a = K.analyse(p); return { text: t('k12.say.review', { n, left: a.issues.filter(x => x.sev !== 'info').map(x => t(x.k, x.v)).join(' ') || t('k12.allGood') }), chips: [] }; }
    return vc0(text, md); };
})(window.ELKA);
