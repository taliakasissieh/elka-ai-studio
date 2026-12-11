/* ELKA AI — management onboarding and company knowledge base.
   Staff bring in ELKA's real brand, catalogue, materials, prices and policies step by step.
   Demo labels switch off only for the parts staff confirm as official. The assistant answers
   policy questions ONLY from this knowledge base and never invents policies. */
'use strict';
(function (E) {
  const S = E.S, t = E.t, L = E.L, esc = E.esc, ACT = E.ACT, $ = E.$, $$ = E.$$;
  E.isOfficial = k => !!(S.settings && S.settings.official && S.settings.official[k]);

  /* ---------- knowledge base search (works offline; local embeddings come with the Windows version) ---------- */
  const STOP = new Set(['the', 'and', 'what', 'how', 'your', 'you', 'for', 'with', 'are', 'can', 'does', 'is', 'do', 'about', 'this', 'that', 'have', 'there', 'any', 'who', 'when', 'which', 'will', 'from', 'هل', 'في', 'من', 'على', 'عن', 'هو', 'هي', 'كم', 'شو', 'ما', 'ماذا', 'كيف', 'متى', 'عندكم', 'لديكم', 'يوجد', 'الى', 'إلى', 'مع']);
  const normT = s => String(s || '').toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
  const toks = s => normT(s).split(/[^a-z0-9؀-ۿ]+/).map(w => (w.length > 4 && w.startsWith('ال')) ? w.slice(2) : w).filter(w => w.length > 2 && !STOP.has(w)).map(w => w.length > 5 ? w.slice(0, w.length - 1) : w);
  const CAT_HINT = { warranty: /warrant|guarante|ضمان|كفال/, delivery: /deliver|توصيل|شحن/, installation: /install|تركيب/, payment: /pay|deposit|instal|دفع|عربون|تقسيط/, hours: /hour|open|دوام|ساعات/, care: /care|clean|maint|عناي|تنظيف|صيان/ };
  E.kbSearch = q => {
    const kb = (S.settings && S.settings.kb) || []; if (!kb.length) return [];
    const qt = toks(q); if (!qt.length) return [];
    const hint = Object.keys(CAT_HINT).filter(c => CAT_HINT[c].test(normT(q)));
    return kb.map(d => {
      const dt = toks(d.title + ' ' + d.title + ' ' + d.text); let sc = 0;
      qt.forEach(w => { dt.forEach(x => { if (x === w) sc += 2; else if (x.startsWith(w) || w.startsWith(x)) sc += 1; }); });
      if (hint.includes(d.cat)) sc += 4;
      const sents = String(d.text).split(/(?<=[.!?؟\n])\s+/); let snip = sents.find(se => qt.some(w => normT(se).includes(w))) || sents[0] || '';
      if (snip.length > 280) snip = snip.slice(0, 277) + '…';
      return { title: d.title, cat: d.cat, snip, sc };
    }).filter(r => r.sc >= 3).sort((a, b) => b.sc - a.sc).slice(0, 3);
  };

  /* ---------- Setup tab (first tab of the staff dashboard) ---------- */
  const KBCATS = ['warranty', 'delivery', 'installation', 'payment', 'hours', 'care', 'company', 'faq'];
  function status() {
    const c = S.settings.company, kb = S.settings.kb || [], cats = new Set(kb.map(k => k.cat));
    return {
      brand: !!((c.phone || c.whatsapp) && c.name),
      catalogue: E.isOfficial('catalogue'), materials: E.isOfficial('materials'), prices: E.isOfficial('prices'),
      knowledge: ['warranty', 'delivery', 'installation'].filter(k => cats.has(k)).length >= 3
    };
  }
  E.setupStatus = status;
  const step = (n, key, done, body) => `<li class="setup-step ${done ? 'done' : ''}"><div class="setup-n" aria-hidden="true">${done ? E.ic('check') : n}</div><div class="setup-b"><div class="row between wrap"><h4>${t('ob.' + key)}</h4><span class="tag ${done ? 'okt' : ''}">${t(done ? 'ob.done' : 'ob.todo')}</span></div><p class="mute">${t('ob.' + key + '.d')}</p>${body}</div></li>`;
  const confirmBox = k => `<label class="check"><input type="checkbox" data-official="${k}"${E.isOfficial(k) ? ' checked' : ''}><span>${t('ob.confirm.' + k)}</span></label>`;
  E.TABV.setup = () => {
    const st = status(), keys = Object.keys(st), done = keys.filter(k => st[k]).length, pct = Math.round(done / keys.length * 100), kb = S.settings.kb || [];
    return `<div class="setup"><div class="setup-top panel"><div><h3>${t('ob.title')}</h3><p class="mute">${t('ob.sub')}</p></div><div class="ring" style="--p:${pct}"><b>${pct}%</b><span>${t('ob.ready')}</span></div></div>
      <ol class="setup-list">
      ${step(1, 'brand', st.brand, `<div class="row wrap"><button class="btn sm" data-act="sftab" data-v="company">${t('ob.open.company')}</button></div>`)}
      ${step(2, 'catalogue', st.catalogue, `<div class="row wrap"><button class="btn ghost sm" data-act="sfcsvtpl">${E.ic('download')}${t('sf.tpl')}</button><label class="btn sm file">${t('sf.import')}<input type="file" accept=".csv,text/csv" data-csvfile></label><button class="btn quiet sm" data-act="sftab" data-v="catalogue">${t('ob.open.catalogue')}</button></div><p class="help">${t('ob.csvHelp')}</p>${confirmBox('catalogue')}`)}
      ${step(3, 'materials', st.materials, `<div class="row wrap"><button class="btn sm" data-act="sftab" data-v="materials">${t('ob.open.materials')}</button></div>${confirmBox('materials')}`)}
      ${step(4, 'prices', st.prices, `<div class="row wrap"><button class="btn sm" data-act="sftab" data-v="pricing">${t('ob.open.pricing')}</button><label class="fld inline"><span>${t('ob.adjust')}</span><input type="number" id="ob-pct" step="0.5" value="0" class="sm-in"> %</label><button class="btn ghost sm" data-act="obadjust">${t('ob.apply')}</button></div>${confirmBox('prices')}`)}
      ${step(5, 'knowledge', st.knowledge, `<div class="kb-list">${kb.length ? kb.map(k => `<div class="kb-i"><span class="tag">${t('kbc.' + k.cat)}</span><b>${esc(k.title)}</b><span class="mute sm">${esc(String(k.text).slice(0, 110))}${k.text.length > 110 ? '…' : ''}</span><span class="row"><button class="btn quiet sm" data-act="kbedit" data-id="${esc(k.id)}">${t('edit')}</button><button class="ib" data-act="kbdel" data-id="${esc(k.id)}" aria-label="${t('remove')}">${E.ic('trash')}</button></span></div>`).join('') : `<p class="empty">${t('ob.kbEmpty')}</p>`}</div>
        <div class="row wrap"><button class="btn sm" data-act="kbedit">${E.ic('plus')}${t('ob.kbAdd')}</button><label class="btn ghost sm file">${t('ob.kbImport')}<input type="file" accept=".txt,.md,.csv,text/plain" multiple data-kbfile></label></div><p class="help">${t('ob.kbHelp')}</p>`)}
      ${step(6, 'live', false, `<ul class="plain ticks">${['brand', 'catalogue', 'materials', 'prices', 'knowledge'].map(k => `<li class="${st[k] ? '' : 'mute'}">${t('ob.' + k)}: ${t(st[k] ? 'ob.done' : 'ob.todo')}</li>`).join('')}<li class="w-warn">${t('ob.security')}</li></ul>`)}
      </ol></div>`;
  };
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.official) { S.settings.official = Object.assign({}, S.settings.official, { [el.dataset.official]: el.checked }); E.Store.saveSettings(); E.log('Official data confirmed by staff: ' + el.dataset.official + ' = ' + el.checked); E.render(); }
    if (el.dataset.kbfile != null && el.files) { const fs = [...el.files].slice(0, 20); Promise.all(fs.map(f => /\.pdf$/i.test(f.name) ? Promise.resolve(null) : f.text().then(txt => ({ f, txt })))).then(arr => { let n = 0; arr.forEach(x => { if (!x) { E.toast(t('ob.pdf')); return; } addKB({ title: x.f.name.replace(/\.[^.]+$/, '').slice(0, 80), cat: guessCat(x.f.name + ' ' + x.txt), text: x.txt.slice(0, 20000) }); n++; }); if (n) { E.Store.saveSettings(); E.toast(t('ob.kbImported', { n })); E.render(); } }); }
  });
  const guessCat = s => Object.keys(CAT_HINT).find(c => CAT_HINT[c].test(normT(s))) || 'faq';
  const addKB = d => { S.settings.kb = (S.settings.kb || []).concat([{ id: E.uid('kb'), cat: d.cat || 'faq', title: d.title, text: d.text, updated: Date.now() }]); };
  ACT.kbedit = el => {
    const k = el.dataset.id && (S.settings.kb || []).find(x => x.id === el.dataset.id);
    E.modal(`<h3 class="mdl-t">${t(k ? 'ob.kbEdit' : 'ob.kbAdd')}</h3><label class="fld"><span>${t('ob.kbCat')}</span><select id="kb-cat">${KBCATS.map(c => `<option value="${c}"${(k ? k.cat : 'warranty') === c ? ' selected' : ''}>${t('kbc.' + c)}</option>`).join('')}</select></label>
      <label class="fld"><span>${t('ob.kbTitle')}</span><input id="kb-title" maxlength="80" value="${esc(k ? k.title : '')}"></label><label class="fld"><span>${t('ob.kbText')}</span><textarea id="kb-text" rows="8" maxlength="20000">${esc(k ? k.text : '')}</textarea></label>
      <p class="help">${t('ob.kbWrite')}</p><div class="row end"><button class="btn ghost" data-act="mclose">${t('cancel')}</button><button class="btn" data-act="kbsave" data-id="${k ? esc(k.id) : ''}">${t('save')}</button></div>`);
  };
  ACT.kbsave = el => {
    const title = ($('#kb-title').value || '').trim(), text = ($('#kb-text').value || '').trim(), cat = $('#kb-cat').value; if (!title || !text) { E.toast(t('ob.kbNeed')); return; }
    const id = el.dataset.id; if (id) { const k = S.settings.kb.find(x => x.id === id); if (k) Object.assign(k, { title, text, cat, updated: Date.now() }); } else addKB({ title, text, cat });
    E.Store.saveSettings(); E.closeModal(); E.render();
  };
  ACT.kbdel = el => E.confirm(t('ob.kbDelQ'), t('remove'), () => { S.settings.kb = (S.settings.kb || []).filter(x => x.id !== el.dataset.id); E.Store.saveSettings(); E.render(); }, true);
  ACT.obadjust = () => {
    const pct = E.num(($('#ob-pct') || {}).value, 0); if (!pct || Math.abs(pct) > 80) { E.toast(t('ob.pctBad')); return; }
    E.confirm(t('ob.adjustQ', { p: (pct > 0 ? '+' : '') + pct }), t('ob.apply'), () => {
      const f = 1 + pct / 100, R = E.cfg.rules, skip = ['installPct', 'taxPct', 'maxDiscountPct'];
      Object.keys(R).forEach(k => { if (typeof R[k] === 'number' && !skip.includes(k)) R[k] = Math.round(R[k] * f); }); Object.keys(R.f).forEach(k => R.f[k] = Math.round(R.f[k] * f));
      E.cfg.products.forEach(p => p.price = Math.round(p.price * f)); E.cfg.mats.forEach(m => { if (m.top) m.top = Math.round(m.top * f); });
      S.settings.rules = E.clone(R); S.settings.products = E.cfg.products; S.settings.mats = E.cfg.mats; E.Store.saveSettings(); E.log('All demo rates adjusted by ' + pct + '%'); E.render();
    });
  };

  /* ---------- CSV column mapping for catalogues exported from Excel or other systems ---------- */
  const GUESS = { id: /^(id|code|sku|item|ref|رمز|كود)/i, category: /categ|type|group|فئة|نوع/i, name_en: /name|title|desc.*en|اسم/i, name_ar: /arab|عربي|_ar$|name.?ar/i, description_en: /desc/i, width_cm: /width|w\b|عرض/i, height_cm: /height|h\b|ارتفاع/i, depth_cm: /depth|d\b|عمق/i, price_jod: /price|cost|jod|سعر|ثمن/i, unit: /unit|uom|وحدة/i, materials: /mater|finish|خامة/i, lead_weeks: /lead|weeks|مدة/i, availability: /avail|stock|توفر/i, ref_2020: /2020|catalog/i };
  E.csvMap = (rows, cols, done) => {
    const h = rows[0].map(x => String(x).trim());
    const pick = c => { const i = h.findIndex(x => x.toLowerCase() === c); if (i >= 0) return i; const rx = GUESS[c]; return rx ? h.findIndex(x => rx.test(x)) : -1; };
    E._csvMap = { rows, cols, done };
    E.modal(`<h3 class="mdl-t">${t('ob.mapT')}</h3><p class="mute">${t('ob.mapD', { n: rows.length - 1 })}</p><div class="map-grid">${cols.map(c => `<label class="fld"><span>${c}${c === 'id' || c === 'price_jod' ? ' *' : ''}</span><select data-map="${c}"><option value="-1">—</option>${h.map((x, i) => `<option value="${i}"${pick(c) === i ? ' selected' : ''}>${esc(x || '(' + (i + 1) + ')')}</option>`).join('')}</select></label>`).join('')}</div>
      <div class="row end"><button class="btn ghost" data-act="mclose">${t('cancel')}</button><button class="btn" data-act="csvmapgo">${t('sf.import')}</button></div>`, 'wide');
  };
  ACT.csvmapgo = () => {
    const M = E._csvMap; if (!M) return; const idx = {}; $$('[data-map]').forEach(s => idx[s.dataset.map] = +s.value);
    if (idx.id < 0 || idx.price_jod < 0) { E.toast(t('sf.csvBad')); return; }
    const q = v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v;
    const out = [M.cols.join(',')].concat(M.rows.slice(1).map(r => M.cols.map(c => q(idx[c] >= 0 ? (r[idx[c]] || '') : '')).join(',')));
    E.closeModal(); M.done(out.join('\n'));
  };
})(window.ELKA);
