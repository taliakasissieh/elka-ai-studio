/* ELKA AI V10 — ELKA Design File (elka-design/1.0) and the portable project package.
   The design file is the authoritative, versioned record of one approved (or preliminary) revision: room, walls, openings,
   appliances, every cabinet assembly with position, orientation, exact dimensions, fronts, drawers, shelves, panels,
   materials, hardware, construction profile, countertops, fillers, plinths, clearances, requirements, approvals and
   catalogue mappings. It also carries the native project record, so reopening the file rebuilds the identical design
   (same revision fingerprint, same panels, same price). Meshes and images are never the authoritative data.
   The package is a ZIP (stored, no compression) written and read by this file; no library is needed. */
(function (E) {
  'use strict';
  const S = E.S, t = (k, v) => E.t(k, v), L = o => E.L(o), ACT = E.ACT, M9 = E.Mfg;
  const D = E.Design = { SCHEMA: 'elka-design/1.0', VERSION: '1.0.0' };

  /* ---------------- build the design file from the live model ---------------- */
  const iso = ms => new Date(ms || Date.now()).toISOString();
  /* contact details never leave the app in a design file, at any depth (undo history included); the name only with consent */
  const scrub = (o, depth) => { if (!o || typeof o !== 'object' || depth > 12) return; if (Array.isArray(o)) { o.forEach(x => scrub(x, depth + 1)); return; }
    ['phone', 'email', 'whatsapp', 'address', 'session'].forEach(k => delete o[k]); if (o.customer && typeof o.customer === 'object') o.customer = { name: o.customer.consent ? o.customer.name : '', consent: !!o.customer.consent };
    Object.keys(o).forEach(k => scrub(o[k], depth + 1)); };
  const cleanProject = p => { const c = E.clone(p); scrub(c, 0); return c; };
  D.build = (p, opts) => { p = p || S.project; const mdl = M9.model(p), q = E.quoteOf(p), R = mdl.rules, st = M9.state(p), req = E.Req ? E.Req.summary(p) : {};
    const wall = w => ({ id: w, length: E.wallLen(p.room, w) * 10, from: { N: [0, 0], E: [p.room.L * 10, 0], S: [p.room.L * 10, p.room.W * 10], W: [0, p.room.W * 10] }[w], direction: { N: [1, 0], E: [0, 1], S: [-1, 0], W: [0, -1] }[w] });
    const opening = (o, kind) => ({ kind, wall: o.wall, offset: Math.round((o.pos || 0) * 10), width: Math.round((o.w || 90) * 10), height: kind === 'door' ? 2100 : 1200, sill: kind === 'window' ? 1050 : 0, note: kind === 'window' ? 'height and sill are assumptions until site measurement' : 'height is an assumption until site measurement' });
    const cabs = mdl.cabs.map(c => { const r = M9.rect(c); return { id: c.code, moduleId: c.mid, type: c.type, level: c.level, wall: c.run, catalogRef: (E.CV ? E.CV.mapFor('assemblies', c.type) : null),
      position: { x: r.x, y: r.y, z: c.y0, frame: 'footprint rectangle in room coordinates; z = underside of carcass above floor' }, rotation: ((c.m.rot || 0) % 360 + 360) % 360, size: { width: c.W, height: c.H, depth: c.D },
      fronts: (c.parts || []).filter(x => /^(DR|DF|GD|DW|FL|EP)/.test(x.part)).map(x => ({ id: x.id, kind: x.part.replace(/\d+.*$/, ''), material: x.mat, L: x.L, W: x.W, T: x.T, grain: x.grain || null })),
      drawers: (c.parts || []).filter(x => /^DF/.test(x.part)).length, shelves: (c.parts || []).filter(x => /^(SH|FX)/.test(x.part)).length, openings: c.ops || [],
      panels: (c.parts || []).map(x => ({ id: x.id, part: x.part, material: x.mat, L: x.L, W: x.W, T: x.T, qty: x.qty, grain: x.grain || null, edges: x.edges || null, band: x.band || null })) }; });
    const b = M9.bom(mdl, M9.nest(mdl));
    return { schema: D.SCHEMA, schemaVersion: D.VERSION, generator: 'ELKA AI', exportedAt: iso(), status: st.find(s => s.stage === 'released').ok ? 'released' : st.find(s => s.stage === 'customer').ok ? 'customer-approved' : 'preliminary',
      project: { id: p.id, ref: p.ref, revision: mdl.rev, type: p.type, created: iso(p.created) },
      units: { length: 'mm', angle: 'degrees', currency: 'JOD' },
      coordinateSystem: { origin: 'inside corner where the top (N) wall meets the left (W) wall, at floor level', x: 'along the N wall towards the E wall', y: 'away from the N wall into the room (towards S)', z: 'up', rotation: 'clockwise in plan, 0 = cabinet front facing +y (back against the N wall)', walls: 'N top, E right, S bottom, W left, as drawn on the plan' },
      room: { length: p.room.L * 10, width: p.room.W * 10, ceilingHeight: (p.room.H || 270) * 10, walls: ['N', 'E', 'S', 'W'].map(wall), openings: (p.room.doors || []).map(o => opening(o, 'door')).concat((p.room.windows || []).map(o => opening(o, 'window'))), plumbingWall: p.room.plumbing || null },
      appliances: Object.keys(p.appliances || {}).filter(k => p.appliances[k]).map(k => ({ kind: k, hidden: !!(p.hidden && p.hidden[k]), housedIn: mdl.ops.filter(o => o.kind === k || (k === 'dw' && o.kind === 'dishwasher')).map(o => o.cab) })),
      cabinets: cabs, countertops: mdl.runs.tops.map(w => ({ id: w.id, material: w.mat, length: w.L, depth: w.D, thickness: w.T, cutouts: w.cutouts, joints: w.joints || 0, cabinets: w.cabs })),
      plinths: mdl.runs.plinth.map(x => ({ id: x.id, length: x.L, height: x.H, material: x.mat, cabinets: x.cabs })),
      fillers: cabs.filter(c => c.type === 'filler').map(c => ({ id: c.id, width: c.size.width, wall: c.wall })),
      clearances: { checks: E.validate(p, q.total).filter(v => v.sev !== 'ok').map(v => ({ severity: v.sev, rule: v.k, text: E.vmsg(v) })), engineering: mdl.valid },
      materials: { fronts: { id: p.cabMat, name: L(E.mat(p.cabMat).name), colour: p.colour || null, code: (mdl.cabs.flatMap(c => c.parts || []).find(x => /^(DR|DF)/.test(x.part)) || {}).mat || null }, countertop: p.counterMat ? { id: p.counterMat, name: E.mat(p.counterMat) ? L(E.mat(p.counterMat).name) : p.counterMat } : null, handle: { id: p.handle, name: L(E.handle(p.handle).name) }, boards: b.boards.map(x => ({ code: x.mat, thickness: x.T, pieces: x.n, areaM2: +x.area.toFixed(3) })), edgeBanding: b.bands },
      hardware: b.hw.map(h => ({ key: h.k, name: h.name, quantity: h.n })),
      constructionProfile: Object.assign({ demonstrationValues: M9.isDemoRules(), confirmedBy: (S.settings.mfgRules || {}).confirmedBy || null }, (() => { const r = Object.assign({}, R); delete r.confirmedBy; delete r.confirmedAt; return r; })()),
      requirements: req, approvals: (p.approvals || []).map(a => Object.assign({}, a, { validForThisRevision: a.rev === mdl.rev })),
      catalogMappings: E.CV ? E.CV.mappingsSnapshot() : null,
      pricing: { calculated: true, demonstration: !(E.isOfficial && E.isOfficial('prices')), totalJOD: q.empty ? null : q.total, note: 'Calculated by the ELKA pricing engine; not a requirement.' },
      native: { kind: 'elka-project', version: p.schema || 3, project: cleanProject(p), note: 'The app\'s own project record. Reopening the file rebuilds the design from this block; every other block is derived from it and is checked against it on import.' } }; };

  /* ---------------- validation (structure, units, consistency) ---------------- */
  const need = (o, path, type, errs) => { const v = path.split('.').reduce((a, k) => (a == null ? a : a[k]), o); if (v == null || (type === 'array' ? !Array.isArray(v) : typeof v !== type)) errs.push(path + ' must be ' + type); return v; };
  D.validate = f => { const errs = [], warns = []; if (!f || typeof f !== 'object') return { ok: false, errors: ['not an object'], warnings: [] };
    if (f.schema !== D.SCHEMA) errs.push('schema must be ' + D.SCHEMA + ' (found ' + f.schema + ')');
    else if (String(f.schemaVersion || '').split('.')[0] !== D.VERSION.split('.')[0]) errs.push('incompatible schema version ' + f.schemaVersion);
    ['project.id:string', 'project.revision:string', 'units.length:string', 'room.length:number', 'room.width:number', 'room.ceilingHeight:number', 'cabinets:array', 'countertops:array', 'native.project:object'].forEach(s => { const [p, ty] = s.split(':'); need(f, p, ty, errs); });
    if (f.units && f.units.length !== 'mm') errs.push('units.length must be mm');
    (f.cabinets || []).forEach(c => { if (!c.id || !c.size || !(c.size.width > 0 && c.size.height > 0 && c.size.depth > 0)) errs.push('cabinet ' + (c.id || '?') + ' has no valid size'); if (!Array.isArray(c.panels) || !c.panels.length) { if (!['dw', 'hood'].includes(c.type)) warns.push('cabinet ' + c.id + ' has no panels'); }
      (c.panels || []).forEach(x => { if (!(x.L > 0 && x.W > 0 && x.T > 0)) errs.push('panel ' + x.id + ' has an invalid size'); }); });
    if (f.room && (f.room.length < 1000 || f.room.width < 1000)) warns.push('room smaller than 1 m');
    if (f.constructionProfile && f.constructionProfile.demonstrationValues) warns.push('construction rules are demonstration values');
    return { ok: !errs.length, errors: errs, warnings: warns }; };
  /* the derived blocks must match what the native record produces (detects edits and corruption) */
  D.consistency = f => { const keep = S.project; let out; try { S.project = E.clone(f.native.project); const p = S.project; if (E.Req) E.Req.ensure(p);
      const rev = M9.rev(p), mdl = M9.model(p), errs = [];
      if (rev !== f.project.revision) errs.push('revision fingerprint differs (' + rev.slice(0, 8) + ' here, ' + f.project.revision.slice(0, 8) + ' in the file): construction rules or the file have changed');
      const a = (f.cabinets || []).flatMap(c => c.panels || []).map(x => [x.id, x.L, x.W, x.T, x.qty, x.material].join('|')).sort().join(';'), b = mdl.cabs.flatMap(c => c.parts || []).map(x => [x.id, x.L, x.W, x.T, x.qty, x.mat].join('|')).sort().join(';');
      if (a !== b) errs.push('panel list differs from the design');
      // Standalone W12 furniture is preliminary geometry, not a verified
      // Cabinet Vision order item, but its portable panels must match the model.
      const models=(p.furniture||[]).filter(x=>x.w12), supplied=f.furniturePieces;
      let furniturePanels=0;
      if(models.length||supplied!==undefined){
        if(!Array.isArray(supplied)||!E.W12)errs.push('furniture panel list missing or invalid');
        else {
          const expected=models.map(x=>({id:x.id,category:x.cat,material:x.mat,model:x.w12,panelsMm:E.W12.panels(x.w12)}));
          furniturePanels=expected.reduce((n,x)=>n+x.panelsMm.length,0);
          const actual=supplied.map(({id,category,material,model,panelsMm})=>({id,category,material,model,panelsMm}));
          const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v);
          if(canonical(expected)!==canonical(actual))errs.push('furniture model or preliminary panel list differs from the design');
        }
      }
      if (f.pricing && f.pricing.totalJOD != null && Math.abs(E.total(p) - f.pricing.totalJOD) > 0.5) errs.push('price differs (' + E.total(p) + ' here, ' + f.pricing.totalJOD + ' in the file): prices or rules changed since export');
      out = { ok: !errs.length, errors: errs, rev, panels: mdl.parts.reduce((s, x) => s + x.qty, 0), furniturePanels, total: E.total(p) }; } catch (e) { out = { ok: false, errors: ['could not rebuild: ' + (e && e.message || e)] }; } finally { S.project = keep; } return out; };

  /* ---------------- ZIP (stored entries) ---------------- */
  const CRC = (() => { const T = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; } return b => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }; })();
  const enc = s => new TextEncoder().encode(s);
  D.zip = files => { const parts = [], cen = []; let off = 0; const now = new Date(), dt = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)) & 0xffff, dd = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xffff;
    files.forEach(f => { const name = enc(f.name), data = typeof f.data === 'string' ? enc(f.data) : f.data, crc = CRC(data), h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, dt, true); h.setUint16(12, dd, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), name, data); const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true); c.setUint16(12, dt, true); c.setUint16(14, dd, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
      cen.push(new Uint8Array(c.buffer), name); off += 30 + name.length + data.length; });
    const cs = cen.reduce((a, x) => a + x.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
    return new Blob(parts.concat(cen, [new Uint8Array(e.buffer)]), { type: 'application/zip' }); };
  D.unzip = buf => { const u = new Uint8Array(buf), v = new DataView(u.buffer, u.byteOffset, u.byteLength), out = {}; let i = 0;
    while (i + 30 <= u.length && v.getUint32(i, true) === 0x04034b50) { const method = v.getUint16(i + 8, true), size = v.getUint32(i + 18, true), nl = v.getUint16(i + 26, true), xl = v.getUint16(i + 28, true), flags = v.getUint16(i + 6, true);
      if (method !== 0 || (flags & 8)) throw new Error('only ELKA project packages (stored entries) can be opened here'); const name = new TextDecoder().decode(u.subarray(i + 30, i + 30 + nl)), start = i + 30 + nl + xl;
      const data = u.subarray(start, start + size); if (CRC(data) !== v.getUint32(i + 14, true)) throw new Error('damaged file: ' + name); out[name] = data; i = start + size; }
    return out; };

  /* ---------------- the project package ---------------- */
  const csv = rows => rows.map(r => r.map(v => /[",\n]/.test(String(v == null ? '' : v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v == null ? '' : v)).join(',')).join('\n') + '\n';
  D.packageFiles = (p, opts) => { p = p || S.project; opts = opts || {}; const f = D.build(p), mdl = M9.model(p), val = D.validate(f), cons = D.consistency(f), b = M9.bom(mdl, M9.nest(mdl));
    const files = [{ name: 'project.json', data: JSON.stringify(f, null, 1) }, { name: 'requirements.json', data: JSON.stringify(f.requirements, null, 1) }, { name: 'approvals.json', data: JSON.stringify(f.approvals, null, 1) },
      { name: 'schema-version.txt', data: D.SCHEMA + ' ' + D.VERSION + '\n' }, { name: 'cabinet-schedule.csv', data: M9.schedCSV(mdl) }, { name: 'cut-list.csv', data: M9.cutCSV(mdl) },
      { name: 'materials.csv', data: csv([['kind', 'code_or_id', 'name', 'thickness_mm', 'pieces', 'area_m2', 'revision']].concat([['fronts', p.cabMat, L(E.mat(p.cabMat).name), '', '', '', mdl.rev]], p.counterMat ? [['countertop', p.counterMat, E.mat(p.counterMat) ? L(E.mat(p.counterMat).name) : '', '', '', '', mdl.rev]] : [], b.boards.map(x => ['board', x.mat, '', x.T, x.n, x.area.toFixed(3), mdl.rev]), b.bands.map(x => ['edge band', x.code, '', x.T, '', x.m + ' m', mdl.rev]))) },
      { name: 'hardware.csv', data: M9.hwCSV(mdl, b) }, { name: 'validation-report.json', data: JSON.stringify({ schema: val, rebuild: cons, engineering: mdl.valid, generatedAt: iso() }, null, 1) },
      { name: 'drawings/drawings.html', data: M9.drawingsHTML ? M9.drawingsHTML(p) : '' }];
    if (E.CV) E.CV.packageFiles(p, f).forEach(x => files.push(x));
    if (opts.image) files.push({ name: 'visualisations/presentation.jpg', data: opts.image });
    files.push({ name: 'README.txt', data: t('d10.readme', { ref: p.ref, rev: mdl.rev, schema: D.SCHEMA }) + '\n' });
    return { files: files.filter(x => x.data !== ''), validation: val, consistency: cons }; };
  D.importFile = (name, buf) => { let f; if (/\.zip$/i.test(name)) { const z = D.unzip(buf); if (!z['project.json']) throw new Error('project.json missing'); f = JSON.parse(new TextDecoder().decode(z['project.json'])); } else f = JSON.parse(new TextDecoder().decode(new Uint8Array(buf)));
    const val = D.validate(f); if (!val.ok) return { ok: false, validation: val }; const cons = D.consistency(f); return { ok: true, file: f, validation: val, consistency: cons }; };
  D.open = f => { const p = E.clone(f.native.project); p.id = p.id || E.uid('P'); p.session = S.session; p.importedFrom = { revision: f.project.revision, at: Date.now() }; E.resetAIProjectContext(); S.chat=[]; S.fur=null; S.furEdit=null; S.w12s=null; S.sel=null; S.undo=[]; S.redo=[]; S.project = p; if (E.Req) E.Req.ensure(p); if (E.Hist && E.Hist.ensureBase) E.Hist.ensureBase(); return p; };

  /* ---------------- UI: a tab in the technical workspace ---------------- */
  const fname = (p, s, ext) => `ELKA-${p.ref}-${M9.rev(p).slice(0, 8)}-${s}.${ext}`;
  ACT.d10pkg = async () => { const p = S.project; let image = null; try { const u = E.K3D && E.K3D.still ? E.K3D.still(1600, 900, { ss: 2, project: p }) : null; if (u) image = new Uint8Array(await (await fetch(u)).arrayBuffer()); } catch (e) { }
    const r = D.packageFiles(p, { image }); S.d10last = { at: Date.now(), validation: r.validation, consistency: r.consistency, files: r.files.map(x => x.name) }; E.saveFile(fname(p, 'project-package', 'zip'), D.zip(r.files)); E.render(); };
  ACT.d10json = () => { const p = S.project; E.saveFile(fname(p, 'design', 'json'), JSON.stringify(D.build(p), null, 1)); };
  document.addEventListener('change', async e => { const el = e.target; if (!el.matches || !el.matches('[data-d10open]') || !el.files[0]) return; const file = el.files[0];
    try { const r = D.importFile(file.name, await file.arrayBuffer()); S.d10imp = { name: file.name, ok: r.ok, validation: r.validation, consistency: r.consistency || null, file: r.file || null }; } catch (err) { S.d10imp = { name: file.name, ok: false, validation: { errors: [String(err && err.message || err)], warnings: [] } }; } E.render(); });
  ACT.d10use = () => { const r = S.d10imp; if (!r || !r.ok) return; E.confirm(t('d10.openConfirm'), t('d10.open'), () => { D.open(r.file); S.d10imp = null; if (E.Studio) E.Studio.refresh(true); E.toast(t('d10.opened')); E.render(); }); };
  M9.viewPackage = (p, mdl) => { const l = S.d10last, im = S.d10imp, li = (x, ok) => `<li class="${ok ? '' : 'warn'}">${E.esc(x)}</li>`;
    return `<p class="help">${t('d10.help')}</p><div class="row wrap"><button class="btn" data-act="d10pkg">${t('d10.pkg')}</button><button class="btn ghost" data-act="d10json">${t('d10.json')}</button><label class="btn ghost file">${t('d10.import')}<input type="file" accept=".zip,.json,application/zip,application/json" data-d10open></label></div>
      ${l ? `<div class="panel"><h3>${t('d10.lastT')}</h3><p>${t(l.validation.ok && l.consistency.ok ? 'd10.lastOk' : 'd10.lastBad', { n: l.files.length })}</p><ul class="plain">${l.validation.errors.concat(l.consistency.errors || []).map(x => li(x, false)).join('')}${l.validation.warnings.map(x => li(x, false)).join('')}</ul><p class="mute sm">${l.files.map(E.esc).join(' · ')}</p></div>` : ''}
      ${im ? `<div class="panel"><h3>${t('d10.impT', { n: E.esc(im.name) })}</h3>${im.ok ? `<p>${t(im.consistency && im.consistency.ok ? 'd10.impOk' : 'd10.impWarn')}</p>` : `<p class="warn">${t('d10.impBad')}</p>`}<ul class="plain">${(im.validation.errors || []).concat(im.consistency ? im.consistency.errors : []).map(x => li(x, false)).join('')}${(im.validation.warnings || []).map(x => li(x, false)).join('')}</ul>${im.ok ? `<button class="btn" data-act="d10use">${t('d10.open')}</button>` : ''}</div>` : ''}`; };
})(window.ELKA);
