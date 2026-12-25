/* ELKA AI — staff dashboard (DEMO access only: the Windows production build uses hashed passwords and roles). */
'use strict';
(function (E) {
  const S = E.S, t = E.t, L = E.L, esc = E.esc, ACT = E.ACT, $ = E.$, $$ = E.$$, ic = E.ic;
  const money = n => E.m(n);
  const DEMO_PIN = '1234';
  const TABS = ['setup', 'overview', 'customers', 'quotes', 'catalogue', 'inventory', 'materials', 'pricing', 'company', 'media', 'photos', 'portfolio', 'voice', 'mfgrules', 'cvmap', 'd2020', 'data', 'kiosk', 'progress'];
  const all = () => S.records.concat(E.DEMO_RECORDS);
  const date = ms => new Date(ms || Date.now()).toLocaleDateString(S.lang === 'ar' ? 'ar-JO' : 'en-GB');
  const bars = (rows) => { const mx = Math.max(1, ...rows.map(r => r[1])); return `<div class="hbars">${rows.map(([k, v]) => `<div class="hb"><span class="hb-l">${k}</span><span class="hb-t"><i style="width:${v / mx * 100}%"></i></span><b>${v}</b></div>`).join('') || `<p class="mute">${t('none')}</p>`}</div>`; };
  const count = (arr, f) => Object.entries(arr.reduce((a, r) => { const k = f(r); if (k) a[k] = (a[k] || 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]);

  E.views.staff = () => {
    const LOCAL = E.ENV && E.ENV.mode === 'local' && E.ENV.storage !== 'browser';
    if (!S.staff.authed) return LOCAL ? `<section class="band"><div class="login panel"><h1>${t('sf.title')}</h1><p class="mute">${t('sf.secureNote')}</p>
      <form id="loginf"><label class="fld"><span>${t('sf.user')}</span><input id="lg-user" autocomplete="username" maxlength="40"></label><label class="fld"><span>${t('sf.password')}</span><input id="lg-pass" type="password" autocomplete="current-password" maxlength="200"></label><button class="btn" type="submit">${t('sf.enter')}</button></form></div></section>`
      : `<section class="band"><div class="login panel"><h1>${t('sf.title')}</h1><p class="note">${t('sf.demoAccess')}</p>
      <form id="pinf" class="row wrap"><label class="fld"><span>${t('sf.pin')}</span><input id="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="8"></label><button class="btn" type="submit">${t('sf.enter')}</button></form></div></section>`;
    const tab = S.staff.tab;
    return `<section class="band staff"><div class="page-h row between wrap"><div><h1>${t('sf.title')}</h1><p class="mute">${t('sf.sub')}</p></div><div class="row wrap">${LOCAL ? `<span class="tag">${esc((S.staff.user && S.staff.user.username) || '')} · ${esc((S.staff.user && S.staff.user.role) || '')}</span>` : `<span class="tag demo">${t('sf.demoTag')}</span>`}<button class="btn quiet sm" data-act="sfout">${t('sf.out')}</button></div></div>
      ${E.staffNav ? E.staffNav(tab, TABS) : `<nav class="tabs scroll" aria-label="${t('sf.title')}">${TABS.map(k => `<button class="${tab === k ? 'on' : ''}" data-act="sftab" data-v="${k}">${t('sft.' + k)}</button>`).join('')}</nav>`}
      <div class="tabp">${(TABV[tab] || TABV.overview)()}</div></section>`;
  };
  E.after.staff = () => {
    const lf = $('#loginf'); lf && lf.addEventListener('submit', e => { e.preventDefault(); E.Store.api('/auth/login', { method: 'POST', body: JSON.stringify({ username: $('#lg-user').value.trim(), password: $('#lg-pass').value }) }).then(j => { S.staff.authed = true; S.staff.user = j.user; E.Store.srvLoad().then(() => E.render()); }).catch(err => E.toast(t(err.status === 429 ? 'sf.locked' : 'sf.wrong'))); });
    const f = $('#pinf'); f && f.addEventListener('submit', e => { e.preventDefault(); if (($('#pin') || {}).value === DEMO_PIN) { S.staff.authed = true; E.log('Staff demo sign-in'); E.render(); } else E.toast(t('sf.wrong')); });
    $$('[data-csvfile]').forEach(i => i.addEventListener('change', () => { const fl = i.files[0]; if (!fl) return; fl.text().then(txt => importCSV(txt)); }));
    $$('[data-bakfile]').forEach(i => i.addEventListener('change', () => { const fl = i.files[0]; if (!fl) return; fl.text().then(txt => importBackup(txt)); }));
    $$('[data-logo]').forEach(i => i.addEventListener('change', () => { const fl = i.files[0]; if (fl) imgToData(fl, 480, 'image/png').then(u => { S.settings.company.logo = u; E.Store.saveSettings(); E.render(); }); }));
    $$('[data-matimg]').forEach(i => i.addEventListener('change', () => { const fl = i.files[0]; if (fl) imgToData(fl, 768, 'image/jpeg').then(u => { S.settings.matImg[i.dataset.matimg] = u; E.Store.saveSettings(); E.render(); }); }));
  };
  ACT.sftab = el => { S.staff.tab = el.dataset.v; E.render(); };
  ACT.sfout = () => { S.staff.authed = false; S.staff.user = null; if (E.Store.mode === 'server') { E.Store.api('/auth/logout', { method: 'POST' }).catch(() => { }); S.records = []; E.Store.srvLoad(); } E.render(); };

  const TABV = E.TABV = {};
  /* ---------- Overview ---------- */
  TABV.overview = () => {
    const R = all(), K = [
      ['k1', R.filter(r => r.kind === 'lead' || r.kind === 'request').length], ['k2', R.filter(r => r.kind === 'lead' && r.status === 'active').length],
      ['k3', R.filter(r => r.kind === 'design').length], ['k4', R.filter(r => r.kind === 'request' && r.sub !== 'assist').length],
      ['k5', R.filter(r => r.kind === 'quote' && r.status === 'pending').length], ['k6', R.filter(r => r.kind === 'quote' && r.status === 'approved').length]];
    const bud = [['< 3k', r => r.budget < 3000], ['3–6k', r => r.budget >= 3000 && r.budget < 6000], ['6–10k', r => r.budget >= 6000 && r.budget < 10000], ['10–15k', r => r.budget >= 10000 && r.budget < 15000], ['15k +', r => r.budget >= 15000]].map(([k, f]) => [k, R.filter(r => r.budget && f(r)).length]);
    const opp = R.filter(r => r.budget && r.status !== 'approved' && r.sub !== 'assist').sort((a, b) => b.budget - a.budget).slice(0, 6);
    const assist = S.records.filter(r => r.sub === 'assist' && r.status === 'new');
    return `${assist.length ? `<p class="note warn">${t('sf.assistWaiting', { n: assist.length })} <button class="btn sm" data-act="sfassistdone">${t('sf.markDone')}</button></p>` : ''}
      <div class="kpis">${K.map(([k, v]) => `<div class="kpi"><b>${v}</b><span>${t('sf.' + k)}</span></div>`).join('')}</div>
      <div class="grid3 cards"><div class="panel"><h3>${t('sf.styles')}</h3>${bars(count(R, r => r.style ? t('st.' + r.style) : ''))}</div><div class="panel"><h3>${t('sf.mats')}</h3>${bars(count(R, r => r.cabMat && E.mat(r.cabMat) ? L(E.mat(r.cabMat).name) : ''))}</div><div class="panel"><h3>${t('sf.budgets')}</h3>${bars(bud)}</div></div>
      <div class="panel"><h3>${t('sf.opps')}</h3><div class="scroll"><table class="tbl stack"><thead><tr><th>${t('sf.customer')}</th><th>${t('sf.kind')}</th><th>${t('s.budget')}</th><th>${t('sf.status')}</th><th>${t('sf.next')}</th></tr></thead><tbody>${opp.map(r => `<tr><td>${esc(r.customerName)}${r.demo ? ' <span class="tag">' + t('sf.demo') + '</span>' : ''}</td><td>${t('kind.' + r.kind)}</td><td class="n">${money(r.budget)}</td><td>${t('stat.' + r.status)}</td><td>${t('nx.' + r.kind)}</td></tr>`).join('')}</tbody></table></div><p class="help">${t('sf.oppNote')}</p></div>`;
  };
  ACT.sfassistdone = () => { S.records.filter(r => r.sub === 'assist' && r.status === 'new').forEach(r => { r.status = 'done'; E.Store.put(r); }); E.render(); };

  /* ---------- Customers & leads ---------- */
  TABV.customers = () => {
    const R = all().sort((a, b) => (b.updated || b.created) - (a.updated || a.created));
    return `<div class="panel"><div class="scroll"><table class="tbl stack"><thead><tr><th>${t('sf.customer')}</th><th>${t('sf.kind')}</th><th>${t('s.type')}</th><th>${t('s.budget')}</th><th>${t('s.estimate')}</th><th>${t('sf.status')}</th><th>${t('sf.date')}</th><th></th></tr></thead><tbody>
      ${R.map(r => `<tr><td>${esc(r.customerName || t('anon'))}${r.demo ? ' <span class="tag">' + t('sf.demo') + '</span>' : ''}</td><td>${t('kind.' + r.kind)}${r.sub === 'assist' ? ' · ' + t('sf.assist') : ''}</td><td>${t('pt.' + (r.type || 'kitchen'))}</td><td class="n">${r.budget ? money(r.budget) : '—'}</td><td class="n">${r.total ? money(r.total) : '—'}</td><td>${t('stat.' + r.status)}</td><td>${date(r.created)}</td>
        <td class="acts">${r.demo ? '' : `<button class="btn quiet sm" data-act="sfview" data-id="${esc(r.id)}">${t('open')}</button>${r.phone ? `<a class="btn quiet sm" href="${esc('https://wa.me/' + r.phone.replace(/[^\d]/g, '') + '?text=' + encodeURIComponent(t('sf.followMsg', { name: r.customerName })))}" target="_blank" rel="noopener">${t('sf.follow')}</a>` : ''}<button class="btn quiet sm" data-act="sfcontacted" data-id="${esc(r.id)}">${t('sf.contacted')}</button><button class="ib" data-act="sfdel" data-id="${esc(r.id)}" aria-label="${t('remove')}">${ic('trash')}</button>`}</td></tr>`).join('')}</tbody></table></div>
      <p class="help">${t('sf.custNote')}</p></div>`;
  };
  ACT.sfview = el => { const r = S.records.find(x => x.id === el.dataset.id); if (!r) return;
    E.modal(`<h2>${esc(r.customerName || t('anon'))}</h2><p class="mute">${t('kind.' + r.kind)} · ${t('stat.' + r.status)} · ${date(r.created)}${r.no ? ' · ' + esc(r.no) : ''}</p>
      ${r.req ? `<dl class="dl"><dt>${t('m2.type')}</dt><dd>${t('m2.' + (r.req.meeting || 'showroom'))}</dd><dt>${t('m2.date')}</dt><dd>${esc(r.req.date || '—')} · ${t('m2.' + (r.req.time || 'morning'))}</dd><dt>${t('m2.via')}</dt><dd>${t('m2.' + (r.req.via || 'phone'))}</dd><dt>${t('q.phone')}</dt><dd>${esc(r.phone || '—')}</dd><dt>${t('m2.notes')}</dt><dd>${esc(r.req.notes || '—')}</dd></dl>` : ''}
      ${r.project ? `<div class="row wrap"><button class="btn sm" data-act="sfload" data-id="${esc(r.id)}">${t('sf.load')}</button></div>${E.briefHTML(r.project, false)}` : ''}`, 'wide'); };
  ACT.sfload = el => { const r = S.records.find(x => x.id === el.dataset.id); if (r && r.project) { E.resetAIProjectContext(); S.chat=[]; S.fur=null; S.furEdit=null; S.w12s=null; S.redo=[]; S.project = E.clone(r.project); S.undo = []; S.sel = null; E.closeModal(); E.go('kitchen'); } };
  ACT.sfcontacted = el => { const r = S.records.find(x => x.id === el.dataset.id); if (r) { r.status = 'contacted'; E.Store.put(r); E.render(); } };
  ACT.sfdel = el => E.confirm(t('sf.delQ'), t('remove'), () => { E.Store.del(el.dataset.id); E.log('Record deleted by staff: ' + el.dataset.id); E.render(); }, true);

  /* ---------- Quotations ---------- */
  TABV.quotes = () => {
    const Q = all().filter(r => r.kind === 'quote').sort((a, b) => b.created - a.created), mx = E.cfg.rules.maxDiscountPct;
    return `<div class="panel"><div class="scroll"><table class="tbl stack"><thead><tr><th>${t('q.no')}</th><th>${t('sf.customer')}</th><th>${t('q.total')}</th><th>${t('sf.status')}</th><th>${t('sf.discount')}</th><th></th></tr></thead><tbody>
      ${Q.map(r => `<tr><td>${esc(r.no || r.id)}${r.demo ? ' <span class="tag">' + t('sf.demo') + '</span>' : ''}</td><td>${esc(r.customerName)}</td><td class="n">${money(r.total)}</td><td>${t('stat.' + r.status)}${r.approvedBy ? ' · ' + esc(r.approvedBy) : ''}</td>
        <td>${r.demo ? '—' : `<input type="number" class="sm-in" min="0" max="${mx}" step="0.5" value="${(r.project && r.project.discountPct) || 0}" id="disc-${esc(r.id)}" aria-label="${t('sf.discount')}"> %`}</td>
        <td class="acts">${r.demo ? '' : `<button class="btn sm" data-act="sfapprove" data-id="${esc(r.id)}">${t('sf.approve')}</button><button class="btn quiet sm" data-act="sfreject" data-id="${esc(r.id)}">${t('sf.reject')}</button><button class="btn quiet sm" data-act="sfview" data-id="${esc(r.id)}">${t('open')}</button>`}</td></tr>`).join('') || `<tr><td colspan="6">${t('none')}</td></tr>`}</tbody></table></div>
      <p class="help">${t('sf.quoteNote', { mx })}</p></div>`;
  };
  ACT.sfapprove = el => { const r = S.records.find(x => x.id === el.dataset.id); if (!r || !r.project) return; const mx = E.cfg.rules.maxDiscountPct; const d = E.clamp(E.num(($('#disc-' + r.id) || {}).value, 0), 0, mx);
    r.project.discountPct = d; const q = E.quoteOf(r.project); Object.assign(r, { quote: q, total: q.total, status: 'approved', approvedBy: t('sf.demoStaff'), approvedAt: Date.now() }); E.Store.put(r);
    if (S.project.id === r.pid) S.project.discountPct = d; E.log('Quotation approved (demo staff): ' + r.no); E.toast(t('sf.approved', { no: r.no })); E.render(); };
  ACT.sfreject = el => { const r = S.records.find(x => x.id === el.dataset.id); if (r) { r.status = 'rejected'; E.Store.put(r); E.render(); } };

  /* ---------- Catalogue management ---------- */
  TABV.catalogue = () => `<div class="panel"><div class="row between wrap"><h3>${t('sf.catT')}</h3><div class="row wrap"><button class="btn sm" data-act="sfcatsave">${t('save')}</button><button class="btn ghost sm" data-act="sfcsvtpl">${ic('download')}${t('sf.tpl')}</button><button class="btn ghost sm" data-act="sfcsvexp">${ic('download')}${t('sf.export')}</button><label class="btn ghost sm file">${t('sf.import')}<input type="file" accept=".csv,text/csv" data-csvfile></label><button class="btn quiet sm" data-act="sfcatreset">${t('sf.reset')}</button></div></div>
    <div class="scroll"><table class="tbl edit"><thead><tr><th>ID</th><th>${t('sf.name')}</th><th>${t('p.cat')}</th><th>${t('p.price')} (JOD)</th><th>${t('p.avail')}</th><th>${t('p.lead')}</th><th>${t('p.ref')}</th><th></th></tr></thead><tbody>
    ${E.cfg.products.map((p, i) => `<tr><td class="mono">${esc(p.id)}</td><td>${esc(L(p.name))}</td><td>${t('pc.' + p.cat)}</td><td><input class="sm-in" type="number" min="0" step="5" value="${p.price}" data-pe="${i}" data-f="price"></td><td><select data-pe="${i}" data-f="avail">${['order', 'stock', 'discontinued'].map(a => `<option value="${a}"${p.avail === a ? ' selected' : ''}>${t('av.' + a)}</option>`).join('')}</select></td><td><input class="sm-in" type="number" min="0" max="52" value="${p.lead}" data-pe="${i}" data-f="lead"></td><td><input class="sm-in w" value="${esc(p.ref2020 || '')}" data-pe="${i}" data-f="ref2020" placeholder="—"></td><td><button class="ib" data-act="sfpdel" data-i="${i}" aria-label="${t('remove')}">${ic('trash')}</button></td></tr>`).join('')}</tbody></table></div>
    <details class="ctl"><summary>${t('sf.paste')}</summary><textarea id="csvpaste" rows="6" placeholder="id,category,name_en,name_ar,..."></textarea><button class="btn sm" data-act="sfcsvpaste">${t('sf.import')}</button></details>
    <p class="help">${t('sf.catNote')}</p></div>`;
  const CSV_COLS = ['id', 'category', 'name_en', 'name_ar', 'description_en', 'description_ar', 'width_cm', 'height_cm', 'depth_cm', 'price_jod', 'unit', 'materials', 'lead_weeks', 'availability', 'ref_2020'];
  const csvRow = r => r.map(v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v).join(',');
  function parseCSV(txt) { const rows = []; let row = [], cur = '', q = false; for (let i = 0; i < txt.length; i++) { const c = txt[i]; if (q) { if (c === '"' && txt[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; } else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; } else cur += c; } if (cur || row.length) { row.push(cur); rows.push(row); } return rows.filter(r => r.some(x => x.trim())); }
  function importCSV(txt) {
    const rows = parseCSV(String(txt).replace(/^﻿/, '')); if (rows.length < 2) { E.toast(t('sf.csvEmpty')); return; }
    const h = rows[0].map(x => x.trim().toLowerCase()), ix = k => h.indexOf(k); if (ix('id') < 0 || ix('price_jod') < 0) { if (E.csvMap) { E.csvMap(rows, CSV_COLS, importCSV); return; } E.toast(t('sf.csvBad')); return; }
    const out = []; let bad = 0;
    rows.slice(1).forEach(r => { const g = k => (r[ix(k)] || '').trim(); const price = E.num(g('price_jod'), NaN), id = g('id').slice(0, 40); if (!id || !(price >= 0)) { bad++; return; }
      const cat = E.PROD_CATS.includes(g('category')) ? g('category') : 'accessory';
      out.push({ id, cat, name: { en: g('name_en') || id, ar: g('name_ar') || g('name_en') || id }, desc: { en: g('description_en'), ar: g('description_ar') || g('description_en') }, dims: { w: E.num(g('width_cm')), h: E.num(g('height_cm')), d: E.num(g('depth_cm')) }, price, unit: ['unit', 'lm', 'pair'].includes(g('unit')) ? g('unit') : 'unit', mats: g('materials').split(';').map(s => s.trim()).filter(m => E.mat(m)), colours: ['ivory', 'cream', 'charcoal'], opts: [], avail: ['order', 'stock', 'discontinued'].includes(g('availability')) ? g('availability') : 'order', lead: E.num(g('lead_weeks'), 4), ref2020: g('ref_2020'), tags: [] }); });
    out.forEach(p => { if (!p.mats.length) p.mats = ['m-melamine']; });
    if (!out.length) { E.toast(t('sf.csvBad')); return; }
    E.confirm(t('sf.csvQ', { n: out.length, bad }), t('sf.import'), () => { E.cfg.products = out; S.settings.products = out; E.Store.saveSettings(); E.log('Catalogue imported from CSV: ' + out.length + ' products'); E.render(); });
  }
  ACT.sfcsvpaste = () => importCSV(($('#csvpaste') || {}).value || '');
  ACT.sfcsvtpl = () => E.saveFile('ELKA-catalogue-template.csv', csvRow(CSV_COLS) + '\n' + csvRow(['ELKA-K-001', 'base', 'Base cabinet 60', 'خزانة سفلية 60', 'Single door base unit', 'وحدة سفلية بباب واحد', 60, 82, 58, 165, 'unit', 'm-melamine;m-walnut', 4, 'order', '']));
  ACT.sfcsvexp = () => E.saveFile('ELKA-catalogue.csv', [csvRow(CSV_COLS)].concat(E.cfg.products.map(p => csvRow([p.id, p.cat, p.name.en, p.name.ar, p.desc.en, p.desc.ar, p.dims.w, p.dims.h, p.dims.d, p.price, p.unit, p.mats.join(';'), p.lead, p.avail, p.ref2020 || '']))).join('\n'));
  ACT.sfcatsave = () => { $$('[data-pe]').forEach(el => { const p = E.cfg.products[+el.dataset.pe], f = el.dataset.f; if (!p) return; p[f] = (f === 'price' || f === 'lead') ? Math.max(0, E.num(el.value, p[f])) : el.value.trim().slice(0, 60); }); S.settings.products = E.cfg.products; E.Store.saveSettings(); E.log('Catalogue edited'); E.toast(t('saved')); };
  ACT.sfpdel = el => { E.cfg.products.splice(+el.dataset.i, 1); S.settings.products = E.cfg.products; E.Store.saveSettings(); E.render(); };
  ACT.sfcatreset = () => E.confirm(t('sf.resetQ'), t('sf.reset'), () => { E.cfg.products = E.clone(E.PRODUCTS_DEFAULT); S.settings.products = null; E.Store.saveSettings(); E.render(); });

  /* ---------- Materials management ---------- */
  TABV.materials = () => `<div class="panel"><div class="row between wrap"><h3>${t('sf.matT')}</h3><div class="row"><button class="btn sm" data-act="sfmatsave">${t('save')}</button><button class="btn quiet sm" data-act="sfmatreset">${t('sf.reset')}</button></div></div>
    <div class="scroll"><table class="tbl edit"><thead><tr><th></th><th>${t('sf.name')}</th><th>${t('m.uses')}</th><th>${t('m.tier')}</th><th>${t('sf.factor')}</th><th>${t('sf.topPrice')}</th><th>${t('sf.sample')}</th></tr></thead><tbody>
    ${E.cfg.mats.map((m, i) => `<tr><td><span class="cmp-sw" style="${E.swatchStyle(m.id, m.paint ? 'ivory' : '')}"></span></td><td>${esc(L(m.name))}</td><td>${m.use.map(u => t('use.' + u)).join(', ')}</td><td><select data-me="${i}" data-f="tier">${[1, 2, 3, 4].map(n => `<option${m.tier === n ? ' selected' : ''}>${n}</option>`).join('')}</select></td>
      <td>${m.use.includes('cab') ? `<input class="sm-in" type="number" step="0.05" min="0.5" max="4" value="${m.factor}" data-me="${i}" data-f="factor">` : '—'}</td><td>${m.use.includes('top') ? `<input class="sm-in" type="number" step="5" min="0" value="${m.top}" data-me="${i}" data-f="top">` : '—'}</td>
      <td><label class="btn quiet sm file">${t('sf.upload')}<input type="file" accept="image/*" data-matimg="${m.id}"></label>${S.settings.matImg[m.id] ? `<button class="ib" data-act="sfmatimgdel" data-id="${m.id}" aria-label="${t('remove')}">${ic('trash')}</button>` : ''}</td></tr>`).join('')}</tbody></table></div><p class="help">${t('sf.matNote')}</p></div>`;
  ACT.sfmatsave = () => { $$('[data-me]').forEach(el => { const m = E.cfg.mats[+el.dataset.me], f = el.dataset.f; if (m) m[f] = E.num(el.value, m[f]); }); S.settings.mats = E.cfg.mats; E.Store.saveSettings(); E.toast(t('saved')); E.render(); };
  ACT.sfmatreset = () => E.confirm(t('sf.resetQ'), t('sf.reset'), () => { E.cfg.mats = E.clone(E.MATERIALS); S.settings.mats = null; E.Store.saveSettings(); E.render(); });
  ACT.sfmatimgdel = el => { delete S.settings.matImg[el.dataset.id]; E.Store.saveSettings(); E.render(); };
  function imgToData(file, max, type) { return new Promise((ok, no) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => { const k = Math.min(1, max / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); URL.revokeObjectURL(u); ok(cv.toDataURL(type, 0.85)); }; im.onerror = () => { URL.revokeObjectURL(u); E.toast(t('err.image')); no(); }; im.src = u; }); }

  /* ---------- Pricing rules ---------- */
  const PR = [['baseLm', 'lm'], ['wallLm', 'lm'], ['tallUnit', 'pc'], ['islandLm', 'lm'], ['cornerMech', 'pc'], ['drawer', 'pc'], ['cutout', 'pc'], ['filler', 'pc'], ['dwPanel', 'pc'], ['fridgePanel', 'pc'], ['hoodHousing', 'pc'], ['coffeeUnit', 'pc'], ['plinthLedLm', 'lm'], ['cabinetLed', 'pc'], ['pendant', 'pc'], ['installPct', '%'], ['delivery', 'JOD'], ['taxPct', '%'], ['maxDiscountPct', '%']];
  const PF = [['carcassM2', 'm2'], ['doorM2', 'm2'], ['glassM2', 'm2'], ['shelf', 'pc'], ['rail', 'pc'], ['led', 'pc'], ['slidingKit', 'pc'], ['desk', 'lm']];
  TABV.pricing = () => { const R = E.cfg.rules; const fld = (k, u, v, grp) => `<label class="fld"><span>${t('pr.' + k)} <small class="mute">${u === '%' || u === 'JOD' ? u : 'JOD / ' + t('u.' + u)}</small></span><input type="number" min="0" step="${u === '%' ? 0.5 : 1}" value="${v}" data-pr="${k}" data-g="${grp || ''}"></label>`;
    return `<div class="panel"><div class="row between wrap"><h3>${t('sf.prT')}</h3><div class="row"><button class="btn sm" data-act="sfprsave">${t('save')}</button><button class="btn quiet sm" data-act="sfprreset">${t('sf.reset')}</button></div></div><p class="note">${t('sf.prNote')}</p>
      <h4>${t('sf.prK')}</h4><div class="grid3">${PR.map(([k, u]) => fld(k, u, R[k])).join('')}</div><h4>${t('sf.prF')}</h4><div class="grid3">${PF.map(([k, u]) => fld(k, u, R.f[k], 'f')).join('')}</div>
      <h4>${t('sf.prH')}</h4><p class="help">${E.HANDLES.map(h => L(h.name) + ': ' + money(h.price)).join(' · ')}</p></div>`; };
  ACT.sfprsave = () => { const R = E.cfg.rules; $$('[data-pr]').forEach(el => { const v = Math.max(0, E.num(el.value, 0)); if (el.dataset.g === 'f') R.f[el.dataset.pr] = v; else R[el.dataset.pr] = v; }); R.maxDiscountPct = Math.min(R.maxDiscountPct, 50); S.settings.rules = E.clone(R); E.Store.saveSettings(); E.log('Pricing rules updated'); E.toast(t('saved')); E.render(); };
  ACT.sfprreset = () => E.confirm(t('sf.resetQ'), t('sf.reset'), () => { E.cfg.rules = E.clone(E.RULES_DEFAULT); S.settings.rules = null; E.Store.saveSettings(); E.render(); });

  /* ---------- Company settings ---------- */
  const CF = ['name', 'tagline', 'phone', 'whatsapp', 'email', 'address', 'website', 'instagram'];
  TABV.company = () => { const c = S.settings.company; return `<div class="panel"><div class="row between wrap"><h3>${t('sf.coT')}</h3><button class="btn sm" data-act="sfcosave">${t('save')}</button></div><p class="note">${t('sf.coNote')}</p>
    <div class="grid2">${CF.map(k => `<label class="fld"><span>${t('co.' + k)}</span><input data-co="${k}" value="${esc(c[k] || '')}" maxlength="120" ${k === 'whatsapp' || k === 'phone' ? 'inputmode="tel"' : ''}></label>`).join('')}</div>
    <label class="fld"><span>${t('co.terms')}</span><textarea data-co="terms" rows="5" placeholder="${t('co.termsPh')}">${esc(c.terms || '')}</textarea></label>
    <h4>${t('co.logo')}</h4><div class="row wrap"><span class="logo-prev">${E.logoHTML(true)}</span><label class="btn ghost sm file">${t('sf.upload')}<input type="file" accept="image/*" data-logo></label>${c.logo ? `<button class="btn quiet sm" data-act="sflogodel">${t('remove')}</button>` : ''}</div></div>`; };
  ACT.sfcosave = () => { $$('[data-co]').forEach(el => { S.settings.company[el.dataset.co] = el.value.trim().slice(0, el.dataset.co === 'terms' ? 2000 : 120); }); E.Store.saveSettings(); E.toast(t('saved')); E.render(); };
  ACT.sflogodel = () => { S.settings.company.logo = ''; E.Store.saveSettings(); E.render(); };

  /* ---------- 2020 Design connector (status is never "Connected" without a verified connection) ---------- */
  const STATUSES = ['none', 'awaiting', 'connected', 'approval', 'unavailable'];
  const INV = ['version', 'api', 'import', 'export', 'project', 'catalogue', 'reports', 'shortcuts', 'uia', 'automation', 'licence'];
  const TASKS = p => [['open', ''], ['new', p.ref], ['room', p.room.L + ' × ' + p.room.W + ' × ' + p.room.H + ' cm'], ['walls', (p.room.doors.length + p.room.windows.length) + ' ' + t('sf.openings')], ['catalogue', ''], ['place', p.modules.filter(m => E.MOD[m.type].level !== 'wall').length + ' + ' + p.modules.filter(m => E.MOD[m.type].level === 'wall').length], ['finish', L(E.mat(p.cabMat).name)], ['view3d', ''], ['save', ''], ['render', ''], ['report', '']];
  TABV.d2020 = () => { const p = S.project;
    return `<div class="grid2 cards"><div class="panel"><h3>${t('d20.status')}</h3><div class="st-list">${STATUSES.map(s => `<div class="st${s === 'awaiting' ? ' on' : ''}"><i></i><b>${t('d20.s.' + s)}</b>${s === 'awaiting' ? `<span>${t('d20.current')}</span>` : ''}</div>`).join('')}</div><p class="help">${t('d20.statusNote')}</p></div>
      <div class="panel"><h3>${t('d20.ladder')}</h3><ol class="ladder">${[1, 2, 3, 4, 5].map(i => `<li>${t('d20.l' + i)}</li>`).join('')}</ol><p class="help">${t('d20.ladderNote')}</p></div></div>
      <div class="panel"><h3>${t('d20.inv')}</h3><div class="scroll"><table class="tbl stack"><thead><tr><th>${t('d20.item')}</th><th>${t('sf.status')}</th><th>${t('d20.how')}</th></tr></thead><tbody>${INV.map(k => `<tr><td>${t('d20.i.' + k)}</td><td><span class="tag">${t('d20.notYet')}</span></td><td>${t('d20.h.' + k)}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="grid2 cards"><div class="panel"><h3>${t('d20.spec')}</h3><p>${t('d20.specD')}</p><div class="row wrap"><button class="btn sm" data-act="specjson">${ic('download')}JSON</button><button class="btn ghost sm" data-act="speccsv">${ic('download')}CSV</button><button class="btn ghost sm" data-act="specdxf">${ic('download')}DXF</button></div><p class="help">${t('k.dxfNote')}</p></div>
      <div class="panel"><h3>${t('d20.queue')}</h3><ol class="tasks">${TASKS(p).map(([k, d]) => `<li><span>${t('d20.t.' + k)}${d ? ' <small class="mute">' + esc(d) + '</small>' : ''}</span><span class="tag">${t('d20.blocked')}</span></li>`).join('')}</ol>
        <div class="row wrap"><button class="btn sm" disabled>${t('d20.run')}</button><button class="btn danger sm" data-act="sfestop">${ic('stop')}${t('d20.estop')}</button></div><p class="help">${t('d20.queueNote')}</p></div></div>
      <div class="panel"><h3>${t('d20.logs')}</h3>${S.logs.length ? `<ul class="logs">${S.logs.slice(0, 30).map(l => `<li><time>${new Date(l.at).toLocaleTimeString(S.lang === 'ar' ? 'ar-JO' : 'en-GB')}</time> ${esc(l.msg)}</li>`).join('')}</ul>` : `<p class="mute">${t('d20.noLogs')}</p>`}</div>`; };
  ACT.sfestop = () => { E.log('EMERGENCY STOP pressed — no automation is running in the prototype; queue halted.', 'warn'); E.toast(t('d20.stopped')); E.render(); };

  /* ---------- Data, backup and restore ---------- */
  TABV.data = () => { const real = S.records.length; return `<div class="grid2 cards"><div class="panel"><h3>${t('sf.dataT')}</h3><p>${t('d.storage.' + E.Store.mode)}</p><p class="mute">${t('sf.realCount', { n: real })}</p>
      <div class="row wrap"><button class="btn sm" data-act="sfbak">${ic('download')}${t('sf.backup')}</button><label class="btn ghost sm file">${t('sf.restore')}<input type="file" accept=".json,application/json" data-bakfile></label></div><p class="help">${t('sf.bakNote')}</p></div>
    <div class="panel"><h3>${t('sf.delT')}</h3><p>${t('sf.delD')}</p><div class="row wrap"><button class="btn danger sm" data-act="sfwipe">${t('sf.wipe')}</button><button class="btn quiet sm" data-act="sfresetall">${t('sf.resetAll')}</button></div></div></div>`; };
  ACT.sfbak = () => E.saveFile('ELKA-AI-backup-' + E.localDate() + '.json', JSON.stringify({ format: 'ELKA-AI backup', version: 1, exported: new Date().toISOString(), records: S.records, settings: S.settings }, null, 1));
  function importBackup(txt) { let d; try { d = JSON.parse(txt); } catch (e) { E.toast(t('sf.bakBad')); return; } if (!d || d.format !== 'ELKA-AI backup' || !Array.isArray(d.records)) { E.toast(t('sf.bakBad')); return; }
    E.confirm(t('sf.bakQ', { n: d.records.length }), t('sf.restore'), () => { d.records.filter(r => r && typeof r.id === 'string' && r.kind).forEach(r => E.Store.put(r)); if (d.settings) { E.applySettings(d.settings); E.Store.saveSettings(); } E.log('Backup restored: ' + d.records.length + ' records'); E.render(); }); }
  ACT.sfwipe = () => E.confirm(t('sf.wipeQ'), t('sf.wipe'), () => { S.records.slice().forEach(r => E.Store.del(r.id)); E.log('All customer records deleted by staff'); E.render(); }, true);
  ACT.sfresetall = () => E.confirm(t('sf.resetQ'), t('sf.reset'), () => { const logo = S.settings.company; E.applySettings({ company: logo }); E.Store.saveSettings(); E.render(); });

  /* ---------- Kiosk ---------- */
  TABV.kiosk = () => `<div class="grid2 cards"><div class="panel"><h3>${t('ki.title')}</h3><p>${t('ki.desc')}</p><label class="fld narrow"><span>${t('ki.timeout')}</span><input type="number" id="ki-t" min="30" max="900" step="10" value="${S.settings.kioskTimeout}"></label>
      <div class="row wrap"><button class="btn" data-act="kion">${S.kiosk ? t('ki.off') : t('ki.on')}</button><button class="btn ghost" data-act="kiattract">${t('ki.preview')}</button></div><p class="help">${t('ki.exit')}</p></div>
    <div class="panel"><h3>${t('dm.title')}</h3><p>${t('dm.staff')}</p><a class="btn ghost" href="#demo">${t('w.demo')}</a></div>
    <div class="panel"><h3>${t('ki.priv')}</h3><ul class="plain ticks">${[1, 2, 3, 4].map(i => `<li>${t('ki.p' + i)}</li>`).join('')}</ul><h4>${t('ki.win')}</h4><p class="help">${t('ki.winD')}</p></div></div>`;
  ACT.kion = () => { S.settings.kioskTimeout = E.clamp(Math.round(E.num(($('#ki-t') || {}).value, 90)), 30, 900); E.Store.saveSettings(); const on = !S.kiosk; S.staff.authed = !on; E.Kiosk.on(on); if (on) { E.Kiosk.attract(); E.go('welcome'); } };
  ACT.kiattract = () => E.Kiosk.attract();

  /* ---------- Progress record: verified here, needs your device, partial, built-but-untestable here, Windows ---------- */
  const PROG = [
    ['ui', 'verified'], ['consult', 'verified'], ['guided', 'verified'], ['changes', 'verified'], ['options', 'verified'], ['planner', 'verified'],
    ['gl', 'gl'], ['realism', 'verified'], ['furniture', 'verified'], ['catalogue', 'verified'], ['materials', 'verified'], ['pricing', 'verified'],
    ['quote', 'verified'], ['records', 'verified'], ['kiosk', 'verified'], ['demo', 'verified'], ['onboard', 'verified'], ['kb', 'verified'],
    ['claude', 'unverified'], ['photos', 'unverified'], ['voice', 'unverified'], ['local', 'windows'], ['connector', 'windows'], ['server', 'windows'],
    ['auth', 'windows'], ['installer', 'windows'], ['pdf', 'next'], ['ollamaTest', 'next'], ['conn2020Test', 'next']
  ];
  TABV.progress = () => {
    const checks = S.settings.checks3d || [], ipad = checks.find(c => c.device === 'iPad' && c.ok);
    const glStatus = ipad ? 'verified' : 'device';
    const rows = PROG.map(([k, s]) => [k, s === 'gl' ? glStatus : s]);
    const counts = rows.reduce((a, [, s]) => (a[s] = (a[s] || 0) + 1, a), {});
    return `<div class="panel"><h3>${t('pg.title')}</h3><p class="mute">${t('pg.sub')}</p>
      <div class="pg-legend">${['verified', 'device', 'partial', 'unverified', 'windows', 'next'].map(s => `<span class="pg-${s}"><span class="tag">${t('pg.s.' + s)}</span> ${counts[s] || 0}</span>`).join('')}</div>
      <ul class="prog">${rows.map(([k, s]) => `<li class="pg-${s}"><span class="tag">${t('pg.s.' + s)}</span><span><b>${t('pg2.' + k)}</b>${t('pg2.' + k + '.n') !== 'pg2.' + k + '.n' ? `<br><span class="mute sm">${t('pg2.' + k + '.n')}</span>` : ''}</span></li>`).join('')}</ul></div>
    <div class="panel"><h3>${t('pg.devices')}</h3>${checks.length ? `<div class="scroll"><table class="tbl stack"><thead><tr><th>${t('pg.device')}</th><th>${t('pg.browser')}</th><th>${t('pg.result')}</th><th>${t('pg.detail')}</th><th>${t('sf.date')}</th></tr></thead><tbody>${checks.map(c => `<tr><td>${esc(c.device)}</td><td>${esc(c.browser)}</td><td class="${c.ok ? 'fit' : 'nofit'}">${t(c.ok ? 'pg.pass' : 'pg.fail')}</td><td>${esc(c.tris + ' ' + t('pg.tris') + ' · ' + c.coverage + '% · ' + c.renderer)}</td><td>${new Date(c.at).toLocaleString(S.lang === 'ar' ? 'ar-JO' : 'en-GB')}</td></tr>`).join('')}</tbody></table></div>` : `<p class="mute">${t('pg.noDevices')}</p>`}<p class="help">${t('pg.devHelp')}</p></div>
    <div class="panel"><h3>${t('pg.arch')}</h3><div class="scroll"><table class="tbl stack"><thead><tr><th>${t('pg.module')}</th><th>${t('pg.proto')}</th><th>${t('pg.prod')}</th></tr></thead><tbody>${['ui', 'agent', 'kb', 'consult', 'layout', 'furn', 'conn', 'price', 'quote', 'db', 'auth', 'auto'].map(k => `<tr><td>${t('ar.' + k)}</td><td>${t('ar.' + k + '.p')}</td><td>${t('ar.' + k + '.w')}</td></tr>`).join('')}</tbody></table></div></div>`;
  };
})(window.ELKA);
