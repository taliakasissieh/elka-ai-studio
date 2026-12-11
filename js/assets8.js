/* ELKA AI V8 — the photograph library (digital asset management).
   Originals are stored untouched; a display version (1600 px) and a thumbnail (480 px) are made on upload.
   On the showroom server the files live on disk behind staff sign-in and become public only when approved;
   in the iPad prototype they live in this browser's IndexedDB (this device only).
   Every image carries its provenance — ELKA photograph, supplier photograph with permission, licensed reference,
   or conceptual visualisation — and nothing is shown to customers until management approves it.
   ELKA projects and craftsmanship accept ELKA's own photographs only. Nothing here generates or fetches imagery. */
(function (E) {
  'use strict';
  const S = E.S, t = (k, v) => E.t(k, v), L = o => E.L(o), esc = E.esc, ACT = E.ACT, TABV = E.TABV, $ = s => document.querySelector(s);
  const A = E.A8 = {};
  A.ROLES = { product: ['main', 'angle', 'detail', 'material', 'lifestyle', 'finish', 'drawing'], material: ['sample', 'macro', 'application'], category: ['cover'], inspiration: ['photo'], project: ['photo', 'before', 'after', 'detail'], craft: ['photo'], home: ['hero'] };
  A.INSPO = ['kitchens', 'living', 'dining', 'bedrooms', 'dressing', 'office', 'cabinetry', 'storage'];
  A.CRAFT = ['manufacturing', 'machinery', 'wood', 'assembly', 'joinery', 'edges', 'hardware', 'inspection', 'finished', 'installation'];
  A.PROV = ['elka', 'supplier', 'reference', 'concept'];
  const ELKA_ONLY = ['project', 'craft'];
  const all = () => (S.settings.assets = S.settings.assets || []);
  const server = () => E.Store && E.Store.mode === 'server';
  const fid = () => 'a8-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);

  /* ---------- binary storage ---------- */
  let dbp = null; const urls = new Map();
  const idb = () => dbp || (dbp = new Promise((res, rej) => { if (!('indexedDB' in window)) return rej(new Error('no-idb')); const r = indexedDB.open('elka-media', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const idbDo = (mode, fn) => idb().then(db => new Promise((res, rej) => { const tx = db.transaction('f', mode), st = tx.objectStore('f'), q = fn(st); tx.oncomplete = () => res(q && q.result); tx.onerror = () => rej(tx.error); }));
  A.putFile = async (id, blob) => {
    if (server()) { const r = await fetch((E.ENV.api || '/api') + '/media/' + id, { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': blob.type || 'application/octet-stream' }, body: blob }); if (!r.ok) throw new Error('upload ' + r.status); return; }
    await idbDo('readwrite', st => st.put(blob, id));
  };
  A.delFile = id => { if (!id) return; urls.delete(id); if (server()) fetch((E.ENV.api || '/api') + '/media/' + id, { method: 'DELETE', credentials: 'same-origin' }).catch(() => { }); else idbDo('readwrite', st => st.delete(id)).catch(() => { }); };
  A.approveFile = (id, on) => { if (server() && id) fetch((E.ENV.api || '/api') + '/media/' + id + '/approve', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ approved: !!on }) }).catch(() => { }); };
  A.src = id => server() ? (E.ENV.api || '/api') + '/media/' + id : urls.get(id) || '';
  const hydrate = async img => { const id = img.dataset.a8; if (!id || img.dataset.a8done) return; img.dataset.a8done = '1'; if (server()) { img.src = A.src(id); return; }
    try { let u = urls.get(id); if (!u) { const b = await idbDo('readonly', st => st.get(id)); if (!b) throw new Error('missing'); u = URL.createObjectURL(b); urls.set(id, u); } img.src = u; } catch (e) { missing(img); } };
  const missing = img => { img.classList.add('a8-missing'); img.removeAttribute('src'); };
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType !== 1) return; if (n.matches && n.matches('img[data-a8]')) hydrate(n); n.querySelectorAll && n.querySelectorAll('img[data-a8]').forEach(hydrate); }))).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('error', e => { const i = e.target; if (i && i.tagName === 'IMG' && (i.dataset.a8 || i.dataset.fallback)) { i.dataset.a8 ? missing(i) : (i.style.visibility = 'hidden'); } }, true);

  /* ---------- reading the library ---------- */
  A.get = id => all().find(a => a.id === id);
  A.public = a => a && a.approved && A.ok(a).ok && !(ELKA_ONLY.includes(a.target.type) && a.prov !== 'elka');
  A.for = (type, id, role) => all().filter(a => a.target && a.target.type === type && (id == null || a.target.id === id) && (!role || a.role === role) && (S._a8preview ? true : A.public(a))).sort((x, y) => (y.cover ? 1 : 0) - (x.cover ? 1 : 0) || (x.order || 0) - (y.order || 0));
  A.cover = (type, id) => A.for(type, id)[0] || null;
  /* approval rules: what must be known before an image may be shown */
  A.ok = a => { const miss = []; if (!a.target || !a.target.type) miss.push('target'); if (a.prov !== 'elka' && a.prov !== 'concept' && !(a.source && a.licence)) miss.push('licence'); if (a.prov === 'supplier' && !a.permission) miss.push('permission'); if (ELKA_ONLY.includes(a.target && a.target.type) && a.prov !== 'elka') miss.push('elkaOnly'); if (!(a.desc && (a.desc.en || a.desc.ar))) miss.push('desc'); return { ok: !miss.length, miss }; };
  A.label = a => a.prov === 'elka' ? (a.target.type === 'project' ? t('a8.p.elkaProject') : t('a8.p.elka')) : a.prov === 'supplier' ? t('a8.p.supplier') : a.prov === 'reference' ? t('a8.p.reference') : t('a8.p.concept');
  /* an <img> for an asset; crop is non-destructive: focus point + zoom applied at display time */
  A.img = (a, size, cls, alt) => { if (!a) return ''; const f = (a.files || {})[size === 'o' ? 'o' : size === 't' ? 't' : 'd'] || (a.files || {}).d || (a.files || {}).o; const c = a.crop || {}, st = `object-position:${c.x == null ? 50 : c.x}% ${c.y == null ? 50 : c.y}%;${c.z > 1 ? `transform:scale(${c.z});transform-origin:${c.x == null ? 50 : c.x}% ${c.y == null ? 50 : c.y}%;` : ''}`;
    const al = esc(alt || L(a.desc || {}) || ''); return a.inline ? `<img class="${cls || ''}" src="${esc(a.inline)}" alt="${al}" style="${st}" loading="lazy" decoding="async">` : `<img class="${cls || ''}" data-a8="${esc(f || '')}" alt="${al}" style="${st}" loading="lazy" decoding="async"${server() ? ` src="${esc(A.src(f))}"` : ''}>`; };
  A.tag = a => `<span class="a8-tag a8-${a.prov}">${esc(A.label(a))}</span>`;

  /* ---------- upload pipeline ---------- */
  const decode = file => new Promise((res, rej) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => res({ im, u }); im.onerror = () => { URL.revokeObjectURL(u); rej(new Error(/heic|heif/i.test(file.type + file.name) ? 'heic' : 'decode')); }; im.src = u; });
  const scaled = (im, max, type) => new Promise(res => { const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); c.toBlob(b => res(b), type, 0.86); });
  const webp = (() => { try { return document.createElement('canvas').toDataURL('image/webp').startsWith('data:image/webp'); } catch (e) { return false; } })();
  /* file names like "DEMO-F-801__main.jpg", "m-walnut__sample.jpg" or "craft-joinery__photo.jpg" are assigned automatically */
  const guess = name => { const b = name.replace(/\.[a-z0-9]+$/i, ''), [k, role] = b.split('__');
    if (E.prod(k)) return { type: 'product', id: k, role: A.ROLES.product.includes(role) ? role : 'main' };
    if (E.mat(k) && E.MATERIALS.some(m => m.id === k)) return { type: 'material', id: k, role: A.ROLES.material.includes(role) ? role : 'sample' };
    const cr = /^craft-(\w+)$/.exec(k); if (cr && A.CRAFT.includes(cr[1])) return { type: 'craft', id: cr[1], role: 'photo' };
    const ins = /^inspiration-(\w+)$/.exec(k); if (ins && A.INSPO.includes(ins[1])) return { type: 'inspiration', id: ins[1], role: 'photo' };
    return null; };
  A.upload = async (files, preset) => {
    const out = [], errs = [];
    for (const file of files) {
      try {
        if (file.size > 25 * 1024 * 1024) throw new Error('size');
        const { im, u } = await decode(file); const type = webp ? 'image/webp' : 'image/jpeg';
        const [d, th] = await Promise.all([scaled(im, 1600, type), scaled(im, 480, type)]); URL.revokeObjectURL(u);
        const ids = { o: fid(), d: fid(), t: fid() };
        await A.putFile(ids.o, file); await A.putFile(ids.d, d); await A.putFile(ids.t, th);
        const g = guess(file.name) || {}, pre = preset || {};
        const a = { id: E.uid('a8'), files: ids, w: im.naturalWidth, h: im.naturalHeight, bytes: file.size, name: file.name.slice(0, 120), mime: file.type,
          target: { type: pre.type || g.type || '', id: pre.id || g.id || '' }, role: pre.role || g.role || '', prov: pre.prov || 'elka', source: '', licence: '', permission: '', desc: { en: '', ar: '' },
          approved: false, cover: false, order: all().length, crop: { x: 50, y: 50, z: 1 }, created: Date.now(), by: (S.staff && S.staff.name) || 'staff' };
        all().push(a); out.push(a);
      } catch (e) { errs.push(file.name + ' — ' + t('a8.e.' + (['heic', 'size', 'decode'].includes(e.message) ? e.message : 'upload'))); }
    }
    E.Store.saveSettings(); return { out, errs };
  };
  A.replace = async (a, file) => { const r = await A.upload([file], { type: a.target.type, id: a.target.id, role: a.role, prov: a.prov }); const n = r.out[0]; if (!n) return r; const old = a.files; Object.assign(a, { files: n.files, w: n.w, h: n.h, bytes: n.bytes, name: n.name, mime: n.mime, approved: false, replaced: Date.now() }); S.settings.assets = all().filter(x => x !== n); Object.values(old || {}).forEach(A.delFile); E.Store.saveSettings(); return r; };
  A.remove = a => { Object.values(a.files || {}).forEach(A.delFile); S.settings.assets = all().filter(x => x !== a); E.Store.saveSettings(); };
  A.setApproved = (a, on) => { if (on && !A.ok(a).ok) return false; a.approved = !!on; Object.values(a.files || {}).forEach(id => A.approveFile(id, on)); E.Store.saveSettings(); return true; };

  /* legacy V3–V7 showroom images become library entries (kept as they were) */
  A.migrate = () => { const leg = S.settings.media || []; let n = 0; leg.forEach(m => { if (!m || !m.data || m._a8) return; m._a8 = 1; n++;
    all().push({ id: E.uid('a8'), inline: m.data, files: {}, w: 0, h: 0, bytes: m.data.length * 0.75, name: 'showroom image', target: { type: m.kind === 'hero' ? 'home' : m.kind === 'reference' ? 'inspiration' : 'inspiration', id: m.kind === 'hero' ? 'hero' : 'kitchens' }, role: m.kind === 'hero' ? 'hero' : 'photo',
      prov: m.kind === 'reference' ? 'reference' : 'elka', source: m.source || '', licence: m.licence || '', permission: '', desc: { en: (m.caption || {}).en || '', ar: (m.caption || {}).ar || '' }, approved: false, cover: false, order: all().length, crop: { x: 50, y: 50, z: 1 }, created: Date.now(), legacy: true }); });
    if (n) E.Store.saveSettings(); };

  /* ---------- completeness ---------- */
  const furnCats = ['wardrobe', 'tv', 'shelving', 'living', 'dining', 'office', 'bedroom'];
  A.gaps = () => {
    const P = E.cfg.products, M = E.MATERIALS, has = (type, id, role) => all().some(a => a.target.type === type && a.target.id === id && (!role || a.role === role) && a.approved);
    const rows = [];
    P.forEach(p => { const need = furnCats.includes(p.cat) ? ['main', 'angle', 'detail', 'material', 'lifestyle'] : ['main', 'detail']; need.forEach(r => { if (!has('product', p.id, r)) rows.push({ kind: 'product', id: p.id, name: L(p.name), role: r }); }); });
    M.forEach(m => ['sample', 'macro', 'application'].forEach(r => { if (!has('material', m.id, r)) rows.push({ kind: 'material', id: m.id, name: L(m.name), role: r }); }));
    E.PROD_CATS.forEach(c => { if (!has('category', c)) rows.push({ kind: 'category', id: c, name: t('pc.' + c), role: 'cover' }); });
    A.CRAFT.forEach(c => { if (!has('craft', c)) rows.push({ kind: 'craft', id: c, name: t('a8.cr.' + c), role: 'photo' }); });
    A.INSPO.forEach(c => { if (!has('inspiration', c)) rows.push({ kind: 'inspiration', id: c, name: t('a8.in.' + c), role: 'photo' }); });
    return rows;
  };
  A.stats = () => { const a = all(); return { total: a.length, approved: a.filter(x => x.approved).length, waiting: a.filter(x => !x.approved).length, unlicensed: a.filter(x => x.prov !== 'elka' && x.prov !== 'concept' && !(x.source && x.licence)).length, lowres: a.filter(x => x.w && Math.max(x.w, x.h) < 1600).length, unassigned: a.filter(x => !x.target.type).length, projects: (S.settings.portfolio || []).filter(p => !p.approved).length }; };
  const csv = rows => rows.map(r => r.map(v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v)).join(',')).join('\n') + '\n';
  A.shotList = () => csv([['item type', 'id', 'name', 'photograph needed', 'brief']].concat(A.gaps().map(g => [g.kind, g.id, g.name, g.role, t('a8.brief.' + g.kind + '.' + g.role) !== 'a8.brief.' + g.kind + '.' + g.role ? t('a8.brief.' + g.kind + '.' + g.role) : t('a8.brief.default')])));
  A.register = () => csv([['asset id', 'file', 'used for', 'target', 'role', 'provenance', 'source', 'licence', 'supplier permission', 'approved', 'pixels', 'description (en)', 'added']].concat(all().map(a => [a.id, a.name, a.target.type, a.target.id, a.role, a.prov, a.source, a.licence, a.permission, a.approved ? 'yes' : 'no', a.w ? a.w + '×' + a.h : '', (a.desc || {}).en || '', new Date(a.created).toISOString().slice(0, 10)])));

  /* ================= Staff › Media (the library) ================= */
  const targetOpts = a => { const ty = a.target.type, list = ty === 'product' ? E.cfg.products.map(p => [p.id, L(p.name)]) : ty === 'material' ? E.MATERIALS.map(m => [m.id, L(m.name)]) : ty === 'category' ? E.PROD_CATS.map(c => [c, t('pc.' + c)]) : ty === 'craft' ? A.CRAFT.map(c => [c, t('a8.cr.' + c)]) : ty === 'inspiration' ? A.INSPO.map(c => [c, t('a8.in.' + c)]) : ty === 'project' ? (S.settings.portfolio || []).map(p => [p.id, L(p.title)]) : ty === 'home' ? [['hero', t('a8.t.home')]] : [];
    return `<option value="">—</option>` + list.map(([v, l]) => `<option value="${esc(v)}"${a.target.id === v ? ' selected' : ''}>${esc(l)}</option>`).join(''); };
  const sel = (a, f, opts, lab) => `<label class="fld"><span>${lab}</span><select data-a8f="${f}" data-id="${a.id}">${opts}</select></label>`;
  const card = a => { const ok = A.ok(a), lo = a.w && Math.max(a.w, a.h) < 1600;
    return `<article class="a8c${a.approved ? ' on' : ''}" id="${a.id}"><div class="a8c-img">${A.img(a, 't', '', a.name)}${a.approved ? `<b class="a8-live">${t('a8.live')}</b>` : ''}</div>
    <div class="a8c-b"><p class="sm mute">${esc(a.name)}${a.w ? ' · ' + a.w + '×' + a.h : ''}${lo ? ` · <span class="warn">${t('a8.lowres')}</span>` : ''}</p>
      <div class="row wrap">${sel(a, 'ttype', ['', 'product', 'material', 'category', 'inspiration', 'project', 'craft', 'home'].map(v => `<option value="${v}"${a.target.type === v ? ' selected' : ''}>${v ? t('a8.t.' + v) : '—'}</option>`).join(''), t('a8.f.use'))}
        ${a.target.type ? sel(a, 'tid', targetOpts(a), t('a8.f.which')) : ''}${a.target.type ? sel(a, 'role', (A.ROLES[a.target.type] || []).map(r => `<option value="${r}"${a.role === r ? ' selected' : ''}>${t('a8.r.' + r)}</option>`).join(''), t('a8.f.role')) : ''}</div>
      <div class="row wrap">${sel(a, 'prov', A.PROV.map(v => `<option value="${v}"${a.prov === v ? ' selected' : ''}>${t('a8.p.' + v)}</option>`).join(''), t('a8.f.prov'))}
        ${a.prov === 'supplier' || a.prov === 'reference' ? `<label class="fld"><span>${t('a8.f.source')}</span><input data-a8f="source" data-id="${a.id}" value="${esc(a.source || '')}" maxlength="160" placeholder="${t('a8.f.sourcePh')}"></label><label class="fld narrow"><span>${t('a8.f.licence')}</span><input data-a8f="licence" data-id="${a.id}" value="${esc(a.licence || '')}" maxlength="80" placeholder="CC0 / Unsplash / …"></label>` : ''}
        ${a.prov === 'supplier' ? `<label class="fld"><span>${t('a8.f.perm')}</span><input data-a8f="permission" data-id="${a.id}" value="${esc(a.permission || '')}" maxlength="160" placeholder="${t('a8.f.permPh')}"></label>` : ''}</div>
      <div class="row wrap"><label class="fld"><span>${t('a8.f.desc')} (EN)</span><input data-a8f="descen" data-id="${a.id}" value="${esc((a.desc || {}).en || '')}" maxlength="200"></label><label class="fld"><span>${t('a8.f.desc')} (AR)</span><input data-a8f="descar" data-id="${a.id}" dir="rtl" value="${esc((a.desc || {}).ar || '')}" maxlength="200"></label></div>
      <div class="row wrap a8-crop"><label class="fld narrow"><span>${t('a8.f.fx')}</span><input type="range" min="0" max="100" value="${a.crop.x}" data-a8f="cx" data-id="${a.id}"></label><label class="fld narrow"><span>${t('a8.f.fy')}</span><input type="range" min="0" max="100" value="${a.crop.y}" data-a8f="cy" data-id="${a.id}"></label><label class="fld narrow"><span>${t('a8.f.zoom')}</span><input type="range" min="1" max="2.5" step="0.05" value="${a.crop.z}" data-a8f="cz" data-id="${a.id}"></label></div>
      ${ok.ok ? '' : `<p class="note">${t('a8.needs')}: ${ok.miss.map(m => t('a8.m.' + m)).join(' · ')}</p>`}
      <div class="row wrap"><label class="chk"><input type="checkbox" data-a8f="approved" data-id="${a.id}"${a.approved ? ' checked' : ''}${ok.ok ? '' : ' disabled'}> ${t('a8.approve')}</label><label class="chk"><input type="checkbox" data-a8f="cover" data-id="${a.id}"${a.cover ? ' checked' : ''}> ${t('a8.cover')}</label>
        <button class="btn quiet sm" data-act="a8move" data-id="${a.id}" data-v="-1" aria-label="${t('a8.up')}">↑</button><button class="btn quiet sm" data-act="a8move" data-id="${a.id}" data-v="1" aria-label="${t('a8.down')}">↓</button>
        <button class="btn quiet sm" data-act="a8prev" data-id="${a.id}">${t('a8.preview')}</button><label class="btn quiet sm file">${t('a8.replace')}<input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" data-a8rep="${a.id}"></label><button class="btn quiet sm danger" data-act="a8del" data-id="${a.id}">${t('remove')}</button></div></div></article>`; };
  TABV.media = () => {
    A.migrate(); const f = S.a8f || 'todo', st = A.stats(); const list = all().filter(a => f === 'all' ? true : f === 'todo' ? !a.approved : f === 'live' ? a.approved : f === 'unassigned' ? !a.target.type : f === 'licence' ? (a.prov !== 'elka' && a.prov !== 'concept' && !(a.source && a.licence)) : true);
    return `<div class="panel"><div class="row between wrap"><h3>${t('a8.title')}</h3><label class="btn sm file">${t('a8.upload')}<input type="file" multiple accept="image/jpeg,image/png,image/webp,image/heic,image/heif" data-a8up="1"></label></div>
      <p class="help">${t('a8.help')}</p><p class="help">${t('a8.bulk')}</p>${server() ? '' : `<p class="note">${t('a8.local')}</p>`}
      <div class="seg sm" role="tablist">${[['todo', st.waiting], ['live', st.approved], ['unassigned', st.unassigned], ['licence', st.unlicensed], ['all', st.total]].map(([k, n]) => `<button role="tab" aria-selected="${f === k}" data-act="a8filter" data-v="${k}">${t('a8.fl.' + k)} (${n})</button>`).join('')}</div>
      <div id="a8prog" aria-live="polite"></div>${list.length ? `<div class="a8grid">${list.map(card).join('')}</div>` : `<p class="mute">${t('a8.none')}</p>`}</div>`;
  };
  /* completeness dashboard and exports */
  TABV.photos = () => {
    const st = A.stats(), g = A.gaps(), by = k => g.filter(x => x.kind === k), P = E.cfg.products;
    const prodMiss = P.filter(p => !all().some(a => a.target.type === 'product' && a.target.id === p.id && a.approved)).length;
    const box = (k, n, of) => `<div class="a8k"><b>${n}${of != null ? ` / ${of}` : ''}</b><span>${t('a8.k.' + k)}</span></div>`;
    return `<div class="panel"><h3>${t('a8.dash')}</h3><p class="help">${t('a8.dashHelp')}</p>
      <div class="a8ks">${box('prodNo', prodMiss, P.length)}${box('matNo', E.MATERIALS.filter(m => !all().some(a => a.target.type === 'material' && a.target.id === m.id && a.role === 'sample' && a.approved)).length, E.MATERIALS.length)}${box('detailNo', by('product').filter(x => x.role === 'detail').length)}${box('lifeNo', by('product').filter(x => x.role === 'lifestyle').length)}${box('waiting', st.waiting)}${box('unlicensed', st.unlicensed)}${box('lowres', st.lowres)}${box('projects', st.projects)}${box('craftNo', by('craft').length, A.CRAFT.length)}</div>
      <div class="row wrap"><button class="btn" data-act="a8shot">${t('a8.shotDl')}</button><button class="btn ghost" data-act="a8reg">${t('a8.regDl')}</button></div>
      <h4>${t('a8.policyT')}</h4><p class="help">${t('a8.policyHelp')}</p><div class="row wrap"><label class="fld"><span>English</span><textarea data-pol="en" rows="2" maxlength="400">${esc(((S.settings.policies || {}).samples || {}).en || '')}</textarea></label><label class="fld"><span>العربية</span><textarea data-pol="ar" dir="rtl" rows="2" maxlength="400">${esc(((S.settings.policies || {}).samples || {}).ar || '')}</textarea></label></div>
      <h4>${t('a8.missingT')}</h4><div class="scroll"><table class="tbl"><thead><tr><th>${t('a8.c.item')}</th><th>${t('a8.c.need')}</th></tr></thead><tbody>${g.slice(0, 400).map(x => `<tr><td>${esc(x.name)} <span class="mono mute sm">${esc(x.id)}</span></td><td>${t('a8.r.' + x.role)}</td></tr>`).join('')}</tbody></table></div></div>`;
  };
  /* genuine ELKA projects */
  TABV.portfolio = () => { const P = S.settings.portfolio || [];
    return `<div class="panel"><div class="row between wrap"><h3>${t('a8.pf.title')}</h3><button class="btn sm" data-act="pfnew">${t('a8.pf.new')}</button></div><p class="help">${t('a8.pf.help')}</p>
      ${P.length ? P.map(p => `<div class="a8pf"><div class="row wrap"><label class="fld"><span>${t('a8.pf.name')} (EN)</span><input data-pf="${p.id}" data-k="titleen" value="${esc(p.title.en || '')}"></label><label class="fld"><span>${t('a8.pf.name')} (AR)</span><input dir="rtl" data-pf="${p.id}" data-k="titlear" value="${esc(p.title.ar || '')}"></label>
        <label class="fld narrow"><span>${t('a8.pf.cat')}</span><select data-pf="${p.id}" data-k="cat">${A.INSPO.map(c => `<option value="${c}"${p.cat === c ? ' selected' : ''}>${t('a8.in.' + c)}</option>`).join('')}</select></label></div>
        <div class="row wrap"><label class="fld"><span>${t('a8.pf.desc')} (EN)</span><input data-pf="${p.id}" data-k="descen" value="${esc((p.desc || {}).en || '')}"></label><label class="fld"><span>${t('a8.pf.desc')} (AR)</span><input dir="rtl" data-pf="${p.id}" data-k="descar" value="${esc((p.desc || {}).ar || '')}"></label><label class="fld"><span>${t('a8.pf.video')}</span><input data-pf="${p.id}" data-k="video" value="${esc(p.video || '')}" placeholder="https://…"></label></div>
        <div class="row wrap"><label class="fld"><span>${t('a8.pf.mats')}</span><select multiple size="4" data-pf="${p.id}" data-k="mats">${E.MATERIALS.map(m => `<option value="${m.id}"${(p.mats || []).includes(m.id) ? ' selected' : ''}>${esc(L(m.name))}</option>`).join('')}</select></label><label class="fld"><span>${t('a8.pf.prods')}</span><select multiple size="4" data-pf="${p.id}" data-k="prods">${E.cfg.products.map(x => `<option value="${x.id}"${(p.prods || []).includes(x.id) ? ' selected' : ''}>${esc(L(x.name))}</option>`).join('')}</select></label></div>
        <p class="sm mute">${t('a8.pf.photos', { n: A.for('project', p.id).length, all: all().filter(a => a.target.type === 'project' && a.target.id === p.id).length })}</p>
        <label class="chk"><input type="checkbox" data-pf="${p.id}" data-k="approved"${p.approved ? ' checked' : ''}> ${t('a8.pf.approve')}</label> <button class="btn quiet sm danger" data-act="pfdel" data-id="${p.id}">${t('remove')}</button></div>`).join('') : `<p class="mute">${t('a8.pf.none')}</p>`}</div>`; };

  /* ---------- staff events ---------- */
  const rer = () => { E.Store.saveSettings(); E.render(); };
  document.addEventListener('change', async e => {
    const el = e.target, ds = el.dataset || {};
    if (ds.a8up && el.files && el.files.length) { const p = $('#a8prog'); if (p) p.textContent = t('a8.working', { n: el.files.length }); const r = await A.upload([...el.files]); el.value = ''; E.toast(t('a8.added', { n: r.out.length })); if (r.errs.length) E.modal(`<h2>${t('a8.someFailed')}</h2><ul class="plain">${r.errs.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="help">${t('a8.heicHelp')}</p><div class="row end"><button class="btn" data-act="mclose">${t('close')}</button></div>`); S.a8f = 'todo'; E.render(); return; }
    if (ds.a8rep && el.files && el.files[0]) { const a = A.get(ds.a8rep); if (a) { await A.replace(a, el.files[0]); E.toast(t('a8.replaced')); E.render(); } return; }
    if (ds.a8f) { const a = A.get(ds.id); if (!a) return; const v = el.type === 'checkbox' ? el.checked : el.value, k = ds.a8f;
      if (k === 'ttype') { a.target = { type: v, id: '' }; a.role = (A.ROLES[v] || [''])[0]; if (ELKA_ONLY.includes(v)) a.prov = 'elka'; a.approved = false; }
      else if (k === 'tid') a.target.id = v; else if (k === 'role') a.role = v; else if (k === 'prov') { a.prov = v; a.approved = false; }
      else if (k === 'descen' || k === 'descar') { a.desc = a.desc || {}; a.desc[k.slice(4)] = v.slice(0, 200); } else if (['source', 'licence', 'permission'].includes(k)) a[k] = v.slice(0, 160);
      else if (k === 'cx' || k === 'cy' || k === 'cz') { a.crop[k[1]] = +v; const im = document.querySelector('#' + a.id + ' .a8c-img img'); if (im) im.setAttribute('style', A.img(a, 't').match(/style="([^"]*)"/)[1]); E.Store.saveSettings(); return; }
      else if (k === 'approved') { if (!A.setApproved(a, v)) { E.toast(t('a8.cant')); } E.render(); return; }
      else if (k === 'cover') { all().forEach(x => { if (x.target.type === a.target.type && x.target.id === a.target.id) x.cover = false; }); a.cover = v; }
      if (a.approved && !A.ok(a).ok) a.approved = false; rer(); return; }
    if (ds.pol) { S.settings.policies = S.settings.policies || {}; const cur = S.settings.policies.samples || { en: '', ar: '' }; cur[ds.pol] = el.value.trim().slice(0, 400); S.settings.policies.samples = (cur.en || cur.ar) ? cur : null; E.Store.saveSettings(); E.toast(t('saved')); return; }
    if (ds.pf) { const P = S.settings.portfolio || [], p = P.find(x => x.id === ds.pf); if (!p) return; const k = ds.k;
      if (k === 'titleen' || k === 'titlear') p.title[k.slice(5)] = el.value.slice(0, 120); else if (k === 'descen' || k === 'descar') { p.desc = p.desc || {}; p.desc[k.slice(4)] = el.value.slice(0, 600); }
      else if (k === 'video') p.video = /^https:\/\//.test(el.value) ? el.value.slice(0, 300) : ''; else if (k === 'cat') p.cat = el.value; else if (k === 'mats' || k === 'prods') p[k] = [...el.selectedOptions].map(o => o.value);
      else if (k === 'approved') p.approved = el.checked && !!(p.title.en || p.title.ar) && A.for('project', p.id).length > 0 ? true : (el.checked && E.toast(t('a8.pf.needPhoto')), false);
      rer(); }
  });
  ACT.a8filter = el => { S.a8f = el.dataset.v; E.render(); };
  ACT.a8move = el => { const a = A.get(el.dataset.id); if (!a) return; const sib = all().filter(x => x.target.type === a.target.type && x.target.id === a.target.id).sort((x, y) => x.order - y.order), i = sib.indexOf(a), j = i + (+el.dataset.v); if (j < 0 || j >= sib.length) return; const o = sib[j].order; sib[j].order = a.order; a.order = o; rer(); };
  ACT.a8del = el => E.confirm(t('a8.delQ'), t('remove'), () => { const a = A.get(el.dataset.id); if (a) A.remove(a); E.render(); }, true);
  ACT.a8prev = el => { const a = A.get(el.dataset.id); if (!a) return; E.modal(`<h2>${t('a8.preview')}</h2><figure class="a8pv">${A.img(a, 'd')}<figcaption>${A.tag(a)} ${esc(L(a.desc || {}))}${a.source ? ' · ' + esc(a.source) : ''}${a.licence ? ' · ' + esc(a.licence) : ''}</figcaption></figure><div class="a8pv-card">${A.img(a, 't')}</div><p class="help">${t('a8.previewHelp')}</p><div class="row end"><button class="btn" data-act="mclose">${t('close')}</button></div>`, 'wide'); };
  ACT.a8shot = () => E.saveFile('ELKA-photography-shot-list.csv', A.shotList());
  ACT.a8reg = () => E.saveFile('ELKA-image-asset-register.csv', A.register());
  ACT.pfnew = () => { S.settings.portfolio = S.settings.portfolio || []; S.settings.portfolio.push({ id: E.uid('pf'), title: { en: '', ar: '' }, cat: 'kitchens', desc: { en: '', ar: '' }, mats: [], prods: [], video: '', approved: false, created: Date.now() }); rer(); };
  ACT.pfdel = el => E.confirm(t('a8.pf.delQ'), t('remove'), () => { S.settings.portfolio = (S.settings.portfolio || []).filter(p => p.id !== el.dataset.id); rer(); }, true);

  /* progress dashboard: V8 visual rows */
  if (E.PROG3 && !E.PROG3.find(r => r[0] === 15)) { const at = E.PROG3.findIndex(r => r[0] === 0); E.PROG3.splice(at < 0 ? E.PROG3.length : at, 0, [15, [['v8dam', 'verified'], ['v8srv', 'verified'], ['v8rules', 'verified'], ['v8photos', 'blocked'], ['v8pdp', 'verified'], ['v8lib', 'verified'], ['v8box', 'verified'], ['v8mood', 'verified'], ['v8recs', 'verified'], ['v8gal', 'partial'], ['v8shot', 'verified'], ['v8heic', 'device']]]); }
  /* staff navigation: library, completeness and portfolio sit with Media */
  const g = (E.staffSG || []).find(x => x[0] === 'settings'); if (g) { const i = g[1].indexOf('media'); ['photos', 'portfolio'].forEach((k, n) => { if (!g[1].includes(k)) g[1].splice(i + 1 + n, 0, k); }); }
})(window.ELKA);
