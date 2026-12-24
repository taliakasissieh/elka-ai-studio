/* ELKA AI V10 — ELKA CV Bridge: from the ELKA Design File toward Hexagon CABINET VISION.
   Verified facts this is built on (see docs/CV-BRIDGE-RESEARCH.md):
   - CABINET VISION imports and exports orders as CSV, ORD and ORDx (Hexagon product pages).
   - Its Custom Order Import reads TXT/CSV files through a Data Field Configuration Utility in which the user defines what each
     column means (CABINET VISION help). So ELKA writes ONE documented CSV and the factory maps it once, in its own software.
   - ORD Version 4 is a documented text format ([Header], then [Catalog]/[Cabinet] pairs), but its field list was not available
     to us: ORD output stays OFF until ELKA supplies the field list from its installed Help or a sample ORD from its own system.
   - ORDx (room geometry) has no public specification: not generated.
   Nothing here claims a successful transfer. An item is "ready" only with factory-verified mappings and no unsupported feature;
   the whole job is "ready to test" only when every item is ready. Real success is decided in CABINET VISION by the factory. */
(function (E) {
  'use strict';
  const S = E.S, t = (k, v) => E.t(k, v), L = o => E.L(o), ACT = E.ACT, M9 = E.Mfg, esc = E.esc;
  const CV = E.CV = {};
  const KINDS = { assemblies: 'Cabinet assembly', materials: 'Material', hardware: 'Hardware', profiles: 'Construction profile' };
  /* fictional demonstration mappings: never real factory identifiers */
  CV.DEMO = { assemblies: { base: 'DEMO Base 1-2 Door', drawer: 'DEMO Base 3 Drawer', sink: 'DEMO Sink Base', hob: 'DEMO Cooktop Base 3 Drawer', corner: 'DEMO Blind Corner Base', tall: 'DEMO Tall Pantry', fridge: 'DEMO Tall Refrigerator Housing', oven: 'DEMO Tall Oven Housing', coffee: 'DEMO Tall Appliance Niche', wall: 'DEMO Wall 1-2 Door', glass: 'DEMO Wall Glass Door', island: 'DEMO Island Base', filler: 'DEMO Filler', dw: 'DEMO Dishwasher Panel', hood: 'DEMO Hood Housing' },
    materials: { carcass: 'DEMO Melamine White 18', back: 'DEMO HDF White 8', fronts: 'DEMO Front {fronts} 19', top: 'DEMO Top {top} 30' }, hardware: { hinge: 'DEMO Hinge 110', runner: 'DEMO Runner Full Extension', leg: 'DEMO Leg 100-150', hanger: 'DEMO Wall Hanger', support: 'DEMO Shelf Pin', corner: 'DEMO Corner Fitting', handle: 'DEMO Handle {handle}' }, profiles: { cabinet: 'DEMO Frameless 18mm' } };
  const map = () => { S.settings.cvMap = S.settings.cvMap || { assemblies: {}, materials: {}, hardware: {}, profiles: {} }; ['assemblies', 'materials', 'hardware', 'profiles'].forEach(k => S.settings.cvMap[k] = S.settings.cvMap[k] || {}); return S.settings.cvMap; };
  CV.mapFor = (kind, key) => { const m = (map()[kind] || {})[key]; return m && m.name ? { name: m.name, verified: !!m.verified, demo: !!m.demo } : null; };
  CV.mappingsSnapshot = () => JSON.parse(JSON.stringify(map()));
  /* what ELKA needs mapped for a given design */
  CV.keys = p => { const mdl = M9.model(p), b = M9.bom(mdl, M9.nest(mdl)); return { assemblies: [...new Set(mdl.cabs.map(c => c.type))], materials: ['carcass', 'back', 'fronts'].concat(p.counterMat ? ['top'] : []), hardware: b.hw.map(h => h.k), profiles: ['cabinet'] }; };
  /* features the CSV order route cannot carry, with the exact reason */
  const UNSUP = { oven:'oven/microwave housing: appliance cutouts and mounting clearances need factory template', fridge:'refrigerator housing: ventilation and installation dimensions need appliance template', corner:'corner mechanism and access require factory mapping', glass: 'framed glass doors: the glass and frame are supplier items; map to a factory glass-door assembly or add manually', coffee: 'appliance niche height comes from the chosen machine; confirm the niche in CABINET VISION', dw: 'integrated dishwasher front: the panel size follows the appliance template', hood: 'extractor hood: an appliance, not a cabinet; place the housing in CABINET VISION', island: 'finished back panel on the seating side: confirm the island back option exists in the factory assembly' };
  CV.convert = p => { p = p || S.project; const mdl = M9.model(p), m = map(), items = [], job = [];
    const mat = k => { const x = m.materials[k]; return x && x.name ? x : null; };
    mdl.cabs.forEach((c, i) => { const r = M9.rect(c), a = m.assemblies[c.type], reasons = [], warn = [];
      if (!a || !a.name) reasons.push(t('cv.r.noAssembly', { type: c.type })); else if (a.demo) warn.push(t('cv.r.demo')); else if (!a.verified) reasons.push(t('cv.r.unverified', { v: a.name }));
      ['carcass', 'fronts'].forEach(k => { const x = mat(k); if (!x) reasons.push(t('cv.r.noMaterial', { k })); else if (!x.verified && !x.demo) reasons.push(t('cv.r.unverifiedMat', { k })); });
      if (UNSUP[c.type]) reasons.push(UNSUP[c.type]);
      const demoUsed = (a && a.demo) || ['carcass', 'fronts'].some(k => (mat(k) || {}).demo); const status = reasons.length ? 'blocked' : demoUsed ? 'demo' : 'ready';
      items.push({ line: i + 1, elka: c.code, type: c.type, wall: c.run, assembly: a && a.name || '', width: c.W, height: c.H, depth: c.D, x: Math.round(r.x), y: Math.round(r.y), rotation: ((c.m.rot || 0) % 360 + 360) % 360, bottomZ: c.y0,
        fronts: (c.parts || []).filter(x => /^(DR|GD)/.test(x.part)).length, drawers: (c.parts || []).filter(x => /^DF/.test(x.part)).length, shelves: (c.parts || []).filter(x => /^(SH|FX)/.test(x.part)).length, status, reasons, notes: warn }); });
    /* information the CSV order import does not carry: reported, never dropped silently */
    job.push({ k: 'room', status: 'manual', text: t('cv.j.room') }); job.push({ k: 'positions', status: 'manual', text: t('cv.j.positions') });
    mdl.runs.tops.forEach(w => job.push({ k: 'countertop', id: w.id, status: 'manual', text: t('cv.j.top', { id: w.id, l: w.L, d: w.D, n: w.cutouts.length }) }));
    (p.room.doors || []).concat(p.room.windows || []).forEach((o, i) => job.push({ k: 'opening', status: 'manual', text: t('cv.j.opening', { w: o.wall, pos: Math.round((o.pos || 0) * 10), wd: Math.round((o.w || 90) * 10) }) }));
    const furniturePresent=!!p.furniture?.length;
    if(furniturePresent)job.push({k:'furniture',status:'manual',text:t('cv.j.furniture')});
    if (p.lighting && Object.values(p.lighting).some(Boolean)) job.push({ k: 'lighting', status: 'manual', text: t('cv.j.lighting') });
    job.push({ k: 'ord', status: 'off', text: t('cv.j.ord') }); job.push({ k: 'ordx', status: 'off', text: t('cv.j.ordx') });
    const n = s => items.filter(x => x.status === s).length;
    return { rev: mdl.rev, ref: p.ref, items, job, counts: { ready: n('ready'), demo: n('demo'), blocked: n('blocked'), total: items.length }, readyToTest: !furniturePresent && !mdl.cabs.some(c=>UNSUP[c.type]) && items.length > 0 && n('blocked') === 0 && n('demo') === 0, demoRules: M9.isDemoRules() }; };
  const csv = rows => rows.map(r => r.map(v => /[",\n]/.test(String(v == null ? '' : v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v == null ? '' : v)).join(',')).join('\n') + '\n';
  const matName = (k, p) => { const x = map().materials[k]; if (!x || !x.name) return ''; return x.name.replace('{fronts}', L(E.mat(p.cabMat).name)).replace('{top}', p.counterMat && E.mat(p.counterMat) ? L(E.mat(p.counterMat).name) : ''); };
  /* the documented ELKA order CSV (columns are ELKA's; the factory maps them once in CABINET VISION's Custom Order Import) */
  CV.COLUMNS = ['line', 'elka_id', 'cv_assembly', 'width_mm', 'height_mm', 'depth_mm', 'quantity', 'wall', 'x_mm', 'y_mm', 'rotation_deg', 'bottom_mm', 'front_material', 'carcass_material', 'doors', 'drawers', 'shelves', 'mapping_status', 'notes', 'elka_revision'];
  CV.orderCSV = (p, items) => { p = p || S.project; const c = CV.convert(p), list = items || c.items; return csv([CV.COLUMNS].concat(list.map(x => [x.line, x.elka, x.assembly, x.width, x.height, x.depth, 1, x.wall, x.x, x.y, x.rotation, x.bottomZ, matName('fronts', p), matName('carcass', p), x.fronts, x.drawers, x.shelves, x.status, x.notes.concat(x.reasons).join(' | '), c.rev]))); };
  /* manual placement aid: per wall, left to right as seen from the room, distance from the wall's start */
  CV.worksheetCSV = p => { const c = CV.convert(p), RL = p.room.L * 10, RW = p.room.W * 10;
    const along = x => x.wall === 'N' ? x.x : x.wall === 'E' ? x.y : x.wall === 'S' ? RL - (x.x + (x.rotation % 180 ? 0 : x.width)) : x.wall === 'W' ? RW - (x.y + (x.rotation % 180 ? x.width : 0)) : null;
    const rows = c.items.slice().sort((a, b) => (a.wall > b.wall ? 1 : a.wall < b.wall ? -1 : 0) || (along(a) - along(b)));
    return csv([['wall', 'order', 'elka_id', 'cv_assembly', 'width_mm', 'from_wall_start_mm', 'bottom_mm', 'depth_mm', 'island_x_mm', 'island_y_mm', 'rotation_deg']].concat(rows.map((x, i) => [x.wall, i + 1, x.elka, x.assembly, x.width, x.wall === 'I' ? '' : Math.round(along(x)), x.bottomZ, x.depth, x.wall === 'I' ? x.x : '', x.wall === 'I' ? x.y : '', x.rotation]))); };
  CV.reportText = c => [t('cv.repT', { ref: c.ref, rev: c.rev.slice(0, 8) }), t('cv.repCounts', c.counts), c.demoRules ? t('m9.demoRules') : '', '', ...c.items.map(x => `${x.elka} ${x.type} ${x.width}x${x.height}x${x.depth} → ${x.assembly || '—'} [${x.status}]${x.reasons.length ? ' · ' + x.reasons.join('; ') : ''}${x.notes.length ? ' · ' + x.notes.join('; ') : ''}`), '', ...c.job.map(j => `[${j.status}] ${j.text}`), '', t('cv.notProof')].filter(x => x !== null).join('\n') + '\n';
  /* stage files for the factory's step-by-step import test */
  CV.stages = p => { const c = CV.convert(p), pick = f => c.items.filter(f).slice(0, 1);
    return [['1', t('cv.st.1'), pick(x => x.type === 'base')], ['2', t('cv.st.2'), pick(x => x.type === 'drawer')], ['3', t('cv.st.3'), pick(x => x.type === 'wall')], ['4', t('cv.st.4'), c.items.filter(x => x.type === 'island')], ['5', t('cv.st.5'), c.items]].map(([n, label, items]) => ({ n, label, items })); };
  CV.packageFiles = (p, f) => { const c = CV.convert(p), out = [{ name: 'cabinet-vision/elka-cv-order.csv', data: CV.orderCSV(p) }, { name: 'cabinet-vision/placement-worksheet.csv', data: CV.worksheetCSV(p) }, { name: 'cabinet-vision/conversion-report.json', data: JSON.stringify(c, null, 1) }, { name: 'cabinet-vision/conversion-report.txt', data: CV.reportText(c) }, { name: 'cabinet-vision/FIELD-GUIDE.txt', data: t('cv.fieldGuide', { cols: CV.COLUMNS.join(', ') }) + '\n' }];
    CV.stages(p).forEach(s => { if (s.items.length) out.push({ name: `cabinet-vision/stage-${s.n}.csv`, data: CV.orderCSV(p, s.items) }); }); return out; };

  /* ---------------- technical workspace tab ---------------- */
  M9.viewCV = (p, mdl) => { const c = CV.convert(p), badge = s => `<span class="cv10b ${s}">${t('cv.s.' + s)}</span>`;
    return `<p class="help">${t('cv.help')}</p>${c.demoRules ? `<p class="banner">${t('m9.demoRules')}</p>` : ''}
      <div class="cv10sum"><b>${t('cv.sum', c.counts)}</b> <span class="${c.readyToTest ? 'ok' : 'warn'}">${t(c.readyToTest ? 'cv.readyToTest' : 'cv.notReady')}</span></div>
      <div class="row wrap"><button class="btn" data-act="cv10dl" data-v="order">${t('cv.dlOrder')}</button><button class="btn ghost" data-act="cv10dl" data-v="sheet">${t('cv.dlSheet')}</button><button class="btn ghost" data-act="cv10dl" data-v="report">${t('cv.dlReport')}</button>${S.staff && S.staff.authed ? `<button class="btn quiet" data-act="cv10manage">${t('cv.manage')}</button>` : ''}</div>
      <div class="scroll"><table class="tbl sm"><thead><tr><th>${t('m9.c.id')}</th><th>${t('m9.c.type')}</th><th class="num">W×H×D</th><th>${t('cv.c.assembly')}</th><th>${t('cv.c.status')}</th><th>${t('cv.c.why')}</th></tr></thead><tbody>${c.items.map(x => `<tr><td>${x.elka}</td><td>${t('m9.t.' + x.type)}</td><td class="num">${x.width}×${x.height}×${x.depth}</td><td>${esc(x.assembly || '—')}</td><td>${badge(x.status)}</td><td class="sm">${esc(x.reasons.concat(x.notes).join(' · '))}</td></tr>`).join('')}</tbody></table></div>
      <h3 class="sub">${t('cv.jobT')}</h3><ul class="plain">${c.job.map(j => `<li>${badge(j.status)} ${esc(j.text)}</li>`).join('')}</ul>
      <h3 class="sub">${t('cv.stagesT')}</h3><ol class="plain">${CV.stages(p).map(s => `<li><b>${t('cv.stage', { n: s.n })}</b> ${esc(s.label)} — ${s.items.length ? s.items.map(x => x.elka).join(', ') : t('cv.noItem')} · <span class="mute">${t('cv.awaiting')}</span></li>`).join('')}</ol><p class="help">${t('cv.notProof')}</p>`; };
  const fname = (p, s, ext) => `ELKA-${p.ref}-${M9.rev(p).slice(0, 8)}-${s}.${ext}`;
  ACT.cv10dl = el => { const p = S.project, v = el.dataset.v; if (v === 'order') E.saveFile(fname(p, 'cv-order', 'csv'), CV.orderCSV(p)); else if (v === 'sheet') E.saveFile(fname(p, 'cv-placement', 'csv'), CV.worksheetCSV(p)); else E.saveFile(fname(p, 'cv-report', 'txt'), CV.reportText(CV.convert(p))); };

  /* ---------------- staff: mapping manager ---------------- */
  E.TABV.cvmap = () => { const m = map(), p = S.project, need = (p.modules || []).length ? CV.keys(p) : { assemblies: Object.keys(CV.DEMO.assemblies), materials: Object.keys(CV.DEMO.materials), hardware: Object.keys(CV.DEMO.hardware), profiles: ['cabinet'] };
    const row = (kind, key, label) => { const x = m[kind][key] || {}; return `<tr><td>${esc(label)}</td><td><input data-cvmap="${kind}" data-k="${esc(key)}" value="${esc(x.name || '')}" maxlength="80" placeholder="${t('cv.ph')}"></td><td><label class="chk"><input type="checkbox" data-cvver="${kind}" data-k="${esc(key)}" ${x.verified ? 'checked' : ''} ${x.demo || !x.name ? 'disabled' : ''}> ${t('cv.verified')}</label></td><td class="sm mute">${x.demo ? t('cv.s.demo') : x.verified ? esc((x.by || '') + ' · ' + new Date(x.at || 0).toLocaleDateString()) : ''}</td></tr>`; };
    return `<div class="panel"><h3>${t('cv.mapT')}</h3><p class="help">${t('cv.mapHelp')}</p><div class="row wrap"><button class="btn ghost sm" data-act="cv10demo">${t('cv.loadDemo')}</button><button class="btn quiet sm" data-act="cv10clear">${t('cv.clearDemo')}</button></div>
      ${Object.keys(KINDS).map(kind => `<h4>${t('cv.k.' + kind)}</h4><table class="tbl sm"><tbody>${need[kind].map(k => row(kind, k, kind === 'assemblies' ? t('m9.t.' + k) : kind === 'hardware' ? (M9.rules().hw[k] || k) : t('cv.mk.' + k))).join('')}</tbody></table>`).join('')}</div>`; };
  document.addEventListener('change', e => { const el = e.target, m = map();
    if (el.dataset && el.dataset.cvmap) { const k = el.dataset.k, kind = el.dataset.cvmap, v = el.value.trim().slice(0, 80); m[kind][k] = v ? { name: v, verified: false, demo: false, at: Date.now() } : undefined; if (!v) delete m[kind][k]; E.Store.saveSettings(); E.render(); }
    else if (el.dataset && el.dataset.cvver) { if (!(S.staff && S.staff.authed)) { E.toast(t('m9.ae.staff')); E.render(); return; } const x = m[el.dataset.cvver][el.dataset.k]; if (!x || x.demo) return; x.verified = el.checked; x.by = (S.staff.user && S.staff.user.username) || t('m9.demoStaff'); x.at = Date.now(); E.Store.saveSettings(); E.render(); } });
  ACT.cv10manage = () => { S.staff.tab = 'cvmap'; E.go('staff'); };
  ACT.cv10demo = () => { const m = map(); Object.keys(CV.DEMO).forEach(kind => Object.entries(CV.DEMO[kind]).forEach(([k, v]) => { if (!m[kind][k] || m[kind][k].demo) m[kind][k] = { name: v, demo: true, verified: false, at: Date.now() }; })); E.Store.saveSettings(); E.render(); };
  ACT.cv10clear = () => { const m = map(); Object.keys(m).forEach(kind => Object.keys(m[kind]).forEach(k => { if (m[kind][k] && m[kind][k].demo) delete m[kind][k]; })); E.Store.saveSettings(); E.render(); };
  const sg = (E.staffSG || []).find(x => x[0] === 'design'); if (sg && !sg[1].includes('cvmap')) sg[1].splice(1, 0, 'cvmap');
})(window.ELKA);
