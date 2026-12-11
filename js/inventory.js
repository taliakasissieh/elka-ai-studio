/* ELKA AI V6 — stock and reservations, product specifications, and the delivery-route fit check.
   Stock figures are what staff last confirmed, with the date; nothing is ever called "live" because no live
   stock system is connected. Stock can never go below zero and a reservation is refused when it would take
   more than is available. Specifications show only what ELKA has entered; an empty field says so instead of
   guessing. The fit check never guarantees delivery: missing or tight measurements are flagged. */
(function (E) {
  'use strict';
  const S = E.S, t = (k, v) => E.t(k, v), L = o => E.L(o), esc = E.esc, ACT = E.ACT, TABV = E.TABV;
  const $ = s => document.querySelector(s), num = v => { const n = Number(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : NaN; };
  const day = at => at ? new Date(at).toLocaleDateString(S.lang === 'ar' ? 'ar-JO' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const STALE_DAYS = 14;

  /* ================= STOCK ================= */
  const I = E.Inv = {};
  const store = () => (S.settings.inventory = S.settings.inventory || { items: {}, res: [] });
  I.rec = pid => store().items[pid] || null;
  I.activeRes = pid => store().res.filter(r => r.pid === pid && r.status === 'active' && (!r.until || r.until > Date.now()));
  I.reserved = pid => I.activeRes(pid).reduce((a, r) => a + r.qty, 0);
  /* sellable now = warehouse units − active reservations (display and damaged pieces are never counted) */
  I.available = pid => { const r = I.rec(pid); return r ? Math.max(0, (r.warehouse || 0) - I.reserved(pid)) : null; };
  I.stale = r => !r || !r.confirmed || Date.now() - r.confirmed > STALE_DAYS * 864e5;
  const clean = v => { const n = Math.round(num(v)); return isFinite(n) ? n : NaN; };

  /* staff update of one product; rejects negatives and reductions below what is already reserved */
  I.set = (pid, patch, who) => {
    const st = store(), cur = Object.assign({ warehouse: 0, showroom: 0, incoming: 0, damaged: 0, mto: false }, st.items[pid] || {}), out = Object.assign({}, cur);
    for (const k of ['warehouse', 'showroom', 'incoming', 'damaged']) if (k in patch) { const n = clean(patch[k]); if (!isFinite(n) || n < 0) return { error: 'neg', field: k }; out[k] = n; }
    if ('incomingDate' in patch) out.incomingDate = patch.incomingDate || '';
    if ('mto' in patch) out.mto = !!patch.mto;
    if (out.warehouse < I.reserved(pid)) return { error: 'belowRes', reserved: I.reserved(pid) };
    out.confirmed = Date.now(); out.by = who || 'staff'; st.items[pid] = out; return { ok: true, rec: out };
  };

  /* reservations: never more than is available, never for an unknown product */
  I.reserve = (pid, qty, customer, days, demo) => {
    qty = clean(qty); if (!E.prod(pid)) return { error: 'noProduct' }; if (!(qty >= 1)) return { error: 'qty' };
    const r = I.rec(pid); if (!r) return { error: 'noStock' };
    const av = I.available(pid); if (qty > av) return { error: 'conflict', available: av };
    const res = { id: 'rs-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), pid, qty, customer: String(customer || '').slice(0, 80), created: Date.now(), until: Date.now() + Math.max(1, Math.min(30, days || 7)) * 864e5, status: 'active', demo: !!demo };
    store().res.push(res); return { ok: true, res };
  };
  I.release = id => { const r = store().res.find(x => x.id === id); if (r) r.status = 'released'; return !!r; };

  /* the sentence a customer sees; it never says "live" and always carries the confirmation date */
  I.text = p => {
    const r = I.rec(p.id);
    if (!r) return t('av.' + p.avail) + ' · ' + t('p.weeks', { n: p.lead });
    if (r.mto) return t('inv.mto', { n: p.lead });
    if (I.stale(r)) return t('inv.toConfirm');
    const av = I.available(p.id), when = day(r.confirmed);
    if (av > 0) return t('inv.inStock', { n: av, d: when });
    if (r.incoming > 0) return t('inv.incoming', { d: r.incomingDate ? day(new Date(r.incomingDate).getTime()) : t('inv.dateTbc'), c: when });
    return t('inv.out', { n: p.lead, d: when });
  };

  /* CSV import: id,warehouse,showroom,incoming,incoming_date,damaged,made_to_order — all rows are checked first */
  I.importCSV = text => {
    const rows = String(text || '').split(/\r?\n/).map(r => r.trim()).filter(Boolean); if (rows.length < 2) return { error: 'empty' };
    const H = rows[0].toLowerCase().split(',').map(s => s.trim()), col = k => H.indexOf(k), errs = [], ok = [];
    if (col('id') < 0) return { error: 'noId' };
    rows.slice(1).forEach((line, i) => {
      const c = line.split(',').map(s => s.trim()), g = k => col(k) >= 0 ? c[col(k)] : undefined, pid = g('id');
      if (!E.prod(pid)) { errs.push(t('inv.e.unknown', { r: i + 2, id: pid || '—' })); return; }
      const patch = {}; for (const [k, h] of [['warehouse', 'warehouse'], ['showroom', 'showroom'], ['incoming', 'incoming'], ['damaged', 'damaged']]) if (g(h) !== undefined && g(h) !== '') { const n = clean(g(h)); if (!isFinite(n) || n < 0) { errs.push(t('inv.e.rowNeg', { r: i + 2, f: h })); return; } patch[k] = n; }
      if (g('incoming_date')) patch.incomingDate = /^\d{4}-\d{2}-\d{2}$/.test(g('incoming_date')) ? g('incoming_date') : (errs.push(t('inv.e.date', { r: i + 2 })), '');
      if (g('made_to_order') !== undefined) patch.mto = /^(1|yes|true|y)$/i.test(g('made_to_order'));
      ok.push([pid, patch]);
    });
    if (errs.length) return { error: 'rows', errs };
    const failed = []; ok.forEach(([pid, patch]) => { const r = I.set(pid, patch, 'csv'); if (r.error) failed.push(pid + ': ' + t('inv.e.' + r.error, { n: r.reserved })); });
    return failed.length ? { error: 'rows', errs: failed, applied: ok.length - failed.length } : { ok: true, n: ok.length };
  };

  /* fictional demonstration stock (labelled) so the module can be shown before ELKA enters real figures */
  I.loadDemo = () => {
    const st = store(); if (Object.keys(st.items).length) return false;
    const now = Date.now();
    [['DEMO-F-1101', 2, 1, 0, 0], ['DEMO-F-1102', 0, 1, 3, 0], ['DEMO-F-1103', 4, 1, 0, 1], ['DEMO-F-1201', 1, 1, 0, 0], ['DEMO-F-1202', 12, 2, 0, 0], ['DEMO-A-01', 6, 0, 0, 0]]
      .forEach(([id, w, s, inc, dmg]) => { st.items[id] = { warehouse: w, showroom: s, incoming: inc, incomingDate: inc ? new Date(now + 21 * 864e5).toISOString().slice(0, 10) : '', damaged: dmg, mto: false, confirmed: now, by: 'demo', demo: true }; });
    st.items['DEMO-F-1301'] = { warehouse: 0, showroom: 1, incoming: 0, damaged: 0, mto: true, confirmed: now, by: 'demo', demo: true };
    I.reserve('DEMO-F-1101', 1, 'Rana Haddad (fictional)', 7, true);
    return true;
  };

  /* ================= SPECIFICATIONS ================= */
  const SP = E.Spec = {};
  SP.FIELDS = [['pkg', 'dim3'], ['piece', 'dim3'], ['modular', 'bool'], ['seatH', 'cm'], ['seatD', 'cm'], ['weight', 'kg'], ['assembly', 'text'], ['fabric', 'text'], ['stain', 'text'], ['cleaning', 'text'], ['durability', 'text'], ['finishes', 'text'], ['warranty', 'text'], ['leadNote', 'text']];
  SP.get = pid => ((S.settings.specs || {})[pid]) || {};
  const dim3 = v => v && v.w && v.d && v.h ? E.ltr(v.w + ' × ' + v.d + ' × ' + v.h + ' cm') : '';
  SP.show = (k, v, type) => type === 'dim3' ? dim3(v) : type === 'bool' ? (v == null ? '' : t(v ? 'yes' : 'no')) : type === 'cm' ? (v ? E.ltr(v + ' cm') : '') : type === 'kg' ? (v ? E.ltr(v + ' kg') : '') : (v ? L(typeof v === 'string' ? { en: v, ar: v } : v) : '');
  /* the product-sheet block: given values, then one line naming what ELKA has not provided yet */
  SP.block = p => {
    const s = SP.get(p.id), given = [], missing = [];
    SP.FIELDS.forEach(([k, type]) => { if (['seatH', 'seatD', 'fabric', 'stain'].includes(k) && !['living', 'dining', 'bedroom'].includes(p.cat)) return; const v = SP.show(k, s[k], type); (v ? given : missing).push([k, v]); });
    return `<h3 class="sub">${t('sp.title')}</h3>${given.length ? `<dl class="dl">${given.map(([k, v]) => `<dt>${t('sp.' + k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}
      ${missing.length ? `<p class="help">${t('sp.missing', { v: missing.map(([k]) => t('sp.' + k)).join(', ') })}</p>` : ''}`;
  };
  SP.save = (pid, form) => {
    const o = {}; SP.FIELDS.forEach(([k, type]) => {
      if (type === 'dim3') { const w = num(form[k + 'W']), d = num(form[k + 'D']), h = num(form[k + 'H']); if (w > 0 && d > 0 && h > 0) o[k] = { w: Math.round(w), d: Math.round(d), h: Math.round(h) }; }
      else if (type === 'bool') { if (form[k] === 'yes' || form[k] === 'no') o[k] = form[k] === 'yes'; }
      else if (type === 'cm' || type === 'kg') { const n = num(form[k]); if (n > 0) o[k] = Math.round(n * 10) / 10; }
      else if (form[k + 'En'] || form[k + 'Ar']) o[k] = { en: form[k + 'En'] || form[k + 'Ar'], ar: form[k + 'Ar'] || form[k + 'En'] };
    });
    S.settings.specs = S.settings.specs || {}; S.settings.specs[pid] = Object.assign(o, { updated: Date.now() }); return o;
  };

  /* ================= DELIVERY-ROUTE FIT ================= */
  const F = E.FitRoute = {};
  const MARGIN = 2, TIGHT = 5; /* cm: handling clearance, and how close counts as tight */
  /* the box that has to travel: the largest packed piece if known, otherwise the product itself (flagged) */
  F.item = p => {
    const s = SP.get(p.id), b = s.modular && s.piece ? s.piece : s.pkg ? s.pkg : null;
    return b ? { w: b.w, d: b.d, h: b.h, src: s.modular && s.piece ? 'piece' : 'pkg' } : { w: p.dims.w, d: p.dims.d, h: p.dims.h, src: 'product' };
  };
  /* one opening: the item passes if its two smaller sides go through (tilting allowed) */
  const opening = (box, W, H) => {
    if (!(W > 0) || !(H > 0)) return { st: 'unknown' };
    const [a, b] = [box[1], box[2]], o = [Math.max(W, H), Math.min(W, H)], gap = Math.min(o[0] - a, o[1] - b) - MARGIN;
    return { st: gap < 0 ? 'no' : gap < TIGHT ? 'tight' : 'ok', gap: Math.round(gap) };
  };
  F.check = (p, m) => {
    const it = F.item(p), box = [it.w, it.d, it.h].sort((x, y) => y - x), out = [];
    out.push(Object.assign({ k: 'door' }, opening(box, m.doorW, m.doorH)));
    if (m.hallW > 0) { const g = m.hallW - box[2] - MARGIN; out.push({ k: 'hall', st: g < 0 ? 'no' : (g < TIGHT || m.turn) ? 'tight' : 'ok', gap: Math.round(g), turn: !!m.turn }); } else out.push({ k: 'hall', st: 'unknown' });
    if (m.stairs) {
      if (!(m.stairW > 0) || !(m.stairH > 0)) out.push({ k: 'stairs', st: 'unknown' });
      else { const r = opening(box, m.stairW, m.stairH); out.push(Object.assign({ k: 'stairs' }, r, { st: r.st === 'ok' && m.stairTurn ? 'tight' : r.st, turn: !!m.stairTurn })); }
    }
    if (m.lift) {
      const dr = opening(box, m.liftW, m.liftH), cab = [m.liftCD, m.liftCW, m.liftCH];
      if (dr.st === 'unknown' || !cab.every(v => v > 0)) out.push({ k: 'lift', st: 'unknown' });
      else { const diag = Math.sqrt(cab[0] ** 2 + cab[1] ** 2 + cab[2] ** 2), g = diag - box[0] - MARGIN; const st = dr.st === 'no' || g < 0 ? 'no' : (dr.st === 'tight' || g < TIGHT * 2) ? 'tight' : 'ok'; out.push({ k: 'lift', st, gap: Math.round(Math.min(dr.gap, g)) }); }
    }
    const worst = out.some(r => r.st === 'no') ? 'no' : out.some(r => r.st === 'unknown') ? 'unknown' : out.some(r => r.st === 'tight') ? 'tight' : 'ok';
    return { item: it, rows: out, overall: worst };
  };

  /* ---------- customer UI: "Will it fit through my home?" ---------- */
  const FLD = [['doorW', 'doorH'], ['hallW'], ['stairW', 'stairH'], ['liftW', 'liftH'], ['liftCW', 'liftCD', 'liftCH']];
  const field = k => `<label class="fld"><span>${t('fr.' + k)}</span><input type="number" inputmode="decimal" min="0" max="600" step="1" id="fr-${k}" value="${esc(String(((S.fitM || {})[k]) || ''))}"></label>`;
  ACT.frOpen = el => {
    const p = E.prod(el.dataset.id); if (!p) return; const it = F.item(p);
    E.modal(`<div class="fr6"><h2>${t('fr.title')}</h2><p class="mute">${esc(L(p.name))} · ${t('fr.src.' + it.src, { v: E.ltr(it.w + ' × ' + it.d + ' × ' + it.h + ' cm') })}</p>
      <form id="frf" data-pid="${esc(p.id)}" onsubmit="return false"><fieldset><legend>${t('fr.door')}</legend><div class="row wrap">${FLD[0].map(field).join('')}</div></fieldset>
      <fieldset><legend>${t('fr.hall')}</legend><div class="row wrap">${field('hallW')}<label class="chk"><input type="checkbox" id="fr-turn"> ${t('fr.turn')}</label></div></fieldset>
      <fieldset><legend><label class="chk"><input type="checkbox" id="fr-stairs"> ${t('fr.stairs')}</label></legend><div class="row wrap">${FLD[2].map(field).join('')}<label class="chk"><input type="checkbox" id="fr-stairTurn"> ${t('fr.stairTurn')}</label></div></fieldset>
      <fieldset><legend><label class="chk"><input type="checkbox" id="fr-lift"> ${t('fr.lift')}</label></legend><div class="row wrap">${FLD[3].concat(FLD[4]).map(field).join('')}</div></fieldset>
      <div class="row wrap"><button class="btn" data-act="frRun">${t('fr.run')}</button><button class="btn quiet" data-act="mclose">${t('close')}</button></div></form>
      <div id="frOut" aria-live="polite"></div><p class="help">${t('fr.note')}</p></div>`, 'wide');
  };
  ACT.frRun = () => {
    const f = $('#frf'); if (!f) return; const p = E.prod(f.dataset.pid), m = {};
    ['doorW', 'doorH', 'hallW', 'stairW', 'stairH', 'liftW', 'liftH', 'liftCW', 'liftCD', 'liftCH'].forEach(k => { const v = num(($('#fr-' + k) || {}).value); m[k] = v > 0 && v < 1000 ? v : 0; });
    ['turn', 'stairs', 'stairTurn', 'lift'].forEach(k => m[k] = !!($('#fr-' + k) || {}).checked);
    S.fitM = m; const r = F.check(p, m);
    $('#frOut').innerHTML = `<p class="fr-all ${r.overall}"><b>${t('fr.all.' + r.overall)}</b></p><ul class="plain fr-rows">${r.rows.map(x => `<li class="${x.st}"><b>${t('fr.' + x.k)}</b> — ${t('fr.st.' + x.st, { g: Math.abs(x.gap) })}${x.turn ? ' ' + t('fr.turnNote') : ''}</li>`).join('')}</ul>${r.item.src === 'product' ? `<p class="note">${t('fr.noPkg')}</p>` : ''}`;
  };

  /* product sheet: specifications, honest stock line, fit check button (wraps the V4 product sheet) */
  const popen0 = ACT.popen;
  ACT.popen = (el, ev) => {
    popen0(el, ev); const p = E.prod(el.dataset.id); const b = document.querySelector('.pd4-b'); if (!p || !b) return;
    const dl = b.querySelector('.dl'); if (dl) { const dts = [...dl.querySelectorAll('dt')]; const i = dts.findIndex(d => d.textContent === t('p.avail')); if (i >= 0 && dts[i].nextElementSibling) dts[i].nextElementSibling.textContent = I.text(p); }
    const help = b.querySelector('.help'); const box = document.createElement('div'); box.className = 'sp6';
    box.innerHTML = SP.block(p) + `<div class="row wrap"><button class="btn ghost sm" data-act="frOpen" data-id="${esc(p.id)}">${t('fr.btn')}</button></div>`;
    if (help) help.after(box); else b.appendChild(box);
  };

  /* ================= STAFF › INVENTORY ================= */
  const resRows = () => store().res.filter(r => r.status === 'active').sort((a, b) => b.created - a.created);
  TABV.inventory = () => {
    const st = store(), P = E.cfg.products, has = Object.keys(st.items).length, demo = Object.values(st.items).some(r => r.demo);
    return `<div class="panel"><div class="row between wrap"><h3>${t('inv.title')}</h3><div class="row wrap">${has ? '' : `<button class="btn ghost sm" data-act="invDemo">${t('inv.demo')}</button>`}<label class="btn ghost sm file">${t('inv.import')}<input type="file" accept=".csv,text/csv" data-invcsv="1"></label><button class="btn ghost sm" data-act="invTpl">${t('inv.tpl')}</button></div></div>
      <p class="help">${t('inv.help', { d: STALE_DAYS })}</p>${demo ? `<p class="banner">${t('inv.demoBanner')}</p>` : ''}
      <div class="scroll"><table class="tbl inv6"><thead><tr><th>${t('inv.c.product')}</th><th>${t('inv.c.wh')}</th><th>${t('inv.c.res')}</th><th>${t('inv.c.av')}</th><th>${t('inv.c.show')}</th><th>${t('inv.c.inc')}</th><th>${t('inv.c.dmg')}</th><th>${t('inv.c.mto')}</th><th>${t('inv.c.conf')}</th><th></th></tr></thead><tbody>
      ${P.filter(p => !['base', 'wall', 'tall', 'island'].includes(p.cat) || st.items[p.id]).map(p => { const r = st.items[p.id] || {}, n = k => `<input class="sm-in" type="number" min="0" step="1" value="${r[k] != null ? r[k] : ''}" data-inv="${esc(p.id)}" data-k="${k}" aria-label="${t('inv.c.' + ({ warehouse: 'wh', showroom: 'show', incoming: 'inc', damaged: 'dmg' })[k])} — ${esc(L(p.name))}">`;
        return `<tr><td><b>${esc(L(p.name))}</b><br><span class="mono mute sm">${esc(p.id)}</span></td><td>${n('warehouse')}</td><td class="num">${I.reserved(p.id) || ''}</td><td class="num"><b>${st.items[p.id] ? I.available(p.id) : '—'}</b></td><td>${n('showroom')}</td><td>${n('incoming')}<input class="sm-in" type="date" value="${esc(r.incomingDate || '')}" data-inv="${esc(p.id)}" data-k="incomingDate" aria-label="${t('inv.c.incDate')}"></td><td>${n('damaged')}</td><td><input type="checkbox" ${r.mto ? 'checked' : ''} data-inv="${esc(p.id)}" data-k="mto" aria-label="${t('inv.c.mto')}"></td><td class="sm ${I.stale(st.items[p.id]) ? 'warn' : ''}">${r.confirmed ? day(r.confirmed) + (r.demo ? ' · ' + t('demo') : '') : '—'}</td><td><button class="btn quiet sm" data-act="spEdit" data-id="${esc(p.id)}">${t('sp.edit')}</button></td></tr>`; }).join('')}
      </tbody></table></div></div>
      <div class="panel"><div class="row between wrap"><h3>${t('inv.resT')}</h3><button class="btn ghost sm" data-act="invResNew">${t('inv.resNew')}</button></div><p class="help">${t('inv.resHelp')}</p>
      ${resRows().length ? `<ul class="plain res6">${resRows().map(r => `<li><b>${esc(L((E.prod(r.pid) || { name: { en: r.pid, ar: r.pid } }).name))}</b> × ${r.qty} — ${esc(r.customer || '—')}${r.demo ? ' · ' + t('demo') : ''} · ${t('inv.until', { d: day(r.until) })} <button class="btn quiet sm" data-act="invRel" data-id="${r.id}">${t('inv.release')}</button></li>`).join('')}</ul>` : `<p class="mute">${t('inv.resNone')}</p>`}</div>`;
  };
  const rerender = () => { E.Store.saveSettings(); E.render(); };
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset && el.dataset.inv) { const k = el.dataset.k, v = k === 'mto' ? el.checked : el.value, r = I.set(el.dataset.inv, { [k]: v }, (S.staff && S.staff.name) || 'staff'); if (r.error) { E.toast(t('inv.e.' + r.error, { n: r.reserved })); E.render(); return; } rerender(); }
    if (el.dataset && el.dataset.invcsv && el.files && el.files[0]) { el.files[0].text().then(tx => { const r = I.importCSV(tx); if (r.ok) { E.toast(t('inv.imported', { n: r.n })); rerender(); } else E.modal(`<h2>${t('inv.importFail')}</h2><ul class="plain">${(r.errs || [t('inv.e.' + r.error)]).slice(0, 20).map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="help">${t('inv.importNone')}</p><div class="row end"><button class="btn" data-act="mclose">${t('close')}</button></div>`); }); el.value = ''; }
  });
  ACT.invDemo = () => { if (I.loadDemo()) { E.toast(t('inv.demoLoaded')); rerender(); } };
  ACT.invTpl = () => E.saveFile('ELKA-stock-template.csv', 'id,warehouse,showroom,incoming,incoming_date,damaged,made_to_order\n' + E.cfg.products.map(p => p.id + ',,,,,,').join('\n') + '\n');
  ACT.invRel = el => E.confirm(t('inv.relQ'), t('inv.release'), () => { I.release(el.dataset.id); rerender(); });
  ACT.invResNew = () => {
    const P = E.cfg.products.filter(p => I.rec(p.id));
    if (!P.length) { E.toast(t('inv.e.noStock')); return; }
    E.modal(`<h2>${t('inv.resNew')}</h2><form id="rsf" onsubmit="return false"><label class="fld"><span>${t('inv.c.product')}</span><select id="rs-p">${P.map(p => `<option value="${esc(p.id)}">${esc(L(p.name))} — ${t('inv.c.av')}: ${I.available(p.id)}</option>`).join('')}</select></label>
      <label class="fld narrow"><span>${t('qty')}</span><input id="rs-q" type="number" min="1" step="1" value="1"></label><label class="fld"><span>${t('inv.c.cust')}</span><input id="rs-c" maxlength="80" placeholder="${t('inv.custPh')}"></label>
      <label class="fld narrow"><span>${t('inv.days')}</span><input id="rs-d" type="number" min="1" max="30" value="7"></label><p class="help">${t('inv.resWarn')}</p>
      <div class="row end"><button class="btn quiet" data-act="mclose">${t('cancel')}</button><button class="btn" data-act="invResSave">${t('inv.resSave')}</button></div></form>`);
  };
  ACT.invResSave = () => { const r = I.reserve($('#rs-p').value, $('#rs-q').value, $('#rs-c').value, +$('#rs-d').value, true); if (r.error) { E.toast(t('inv.e.' + r.error, { n: r.available })); return; } E.closeModal ? E.closeModal() : ACT.mclose(); rerender(); };
  ACT.spEdit = el => {
    const p = E.prod(el.dataset.id), s = SP.get(p.id); if (!p) return;
    const inp = (k, v, ty) => `<input id="sp-${k}" type="${ty || 'number'}" min="0" value="${esc(v == null ? '' : String(v))}">`;
    E.modal(`<h2>${t('sp.editT', { v: L(p.name) })}</h2><p class="help">${t('sp.editHelp')}</p><form id="spf" data-pid="${esc(p.id)}" onsubmit="return false" class="spf6">
      ${SP.FIELDS.map(([k, type]) => type === 'dim3' ? `<fieldset><legend>${t('sp.' + k)} (cm)</legend><div class="row wrap">${['W', 'D', 'H'].map(a => `<label class="fld narrow"><span>${t('sp.ax.' + a)}</span>${inp(k + a, (s[k] || {})[a.toLowerCase()])}</label>`).join('')}</div></fieldset>`
        : type === 'bool' ? `<label class="fld narrow"><span>${t('sp.' + k)}</span><select id="sp-${k}"><option value="">—</option><option value="yes"${s[k] === true ? ' selected' : ''}>${t('yes')}</option><option value="no"${s[k] === false ? ' selected' : ''}>${t('no')}</option></select></label>`
        : type === 'text' ? `<fieldset><legend>${t('sp.' + k)}</legend><div class="row wrap"><label class="fld"><span>English</span>${inp(k + 'En', (s[k] || {}).en, 'text')}</label><label class="fld"><span>العربية</span>${inp(k + 'Ar', (s[k] || {}).ar, 'text')}</label></div></fieldset>`
        : `<label class="fld narrow"><span>${t('sp.' + k)} (${type})</span>${inp(k, s[k])}</label>`).join('')}
      <div class="row end"><button class="btn quiet" data-act="mclose">${t('cancel')}</button><button class="btn" data-act="spSave">${t('save')}</button></div></form>`, 'wide');
  };
  ACT.spSave = () => { const f = $('#spf'); if (!f) return; const form = {}; f.querySelectorAll('[id^="sp-"]').forEach(i => form[i.id.slice(3)] = i.value.trim()); SP.save(f.dataset.pid, form); E.toast(t('saved')); ACT.mclose(); rerender(); };
})(window.ELKA);
