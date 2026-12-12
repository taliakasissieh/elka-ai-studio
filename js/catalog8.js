/* ELKA AI V8 — the customer-facing visual experience.
   Product pages, the material library with enlargement and side-by-side comparison, the personal sample box,
   a mood board tied to the live project, the inspiration gallery, ELKA's own project portfolio and craftsmanship,
   and visual recommendations inside the conversation.
   Photographs appear only when management has approved them, always with their provenance. Where no photograph
   exists yet, the honest fallback is the live concept visualisation or the digital material texture, labelled as such.
   Nothing invents products, prices, stock, projects or testimonials. */
(function (E) {
  'use strict';
  const S = E.S, t = (k, v) => E.t(k, v), L = o => E.L(o), esc = E.esc, ACT = E.ACT, A = E.A8, money = n => E.m(n), $ = s => document.querySelector(s), ic = (k, c) => E.ic(k, c);
  const TEXF = { 'm-walnut': 'walnut', 'm-oak': 'oak', 'm-ash': 'ash', 'm-fumed': 'fumed', 'm-quartz': 'quartz', 'm-granite': 'granite', 'm-marble': 'marble', 'm-porcelain': 'porcelain', 'm-metal': 'steel' };
  const UPH = [['boucle', 'Bouclé', 'بوكليه'], ['linen', 'Linen', 'كتان'], ['velvet', 'Velvet', 'مخمل'], ['leather', 'Leather', 'جلد']];
  const HW = [['brass', 'h-champ'], ['steel', 'h-profile']];

  /* ---------- labels ---------- */
  A.badge = p => { const c = A.cover('product', p.id); return c ? (c.prov === 'elka' ? '' : A.tag(c)) : `<span class="a8-tag a8-concept">${t('c8.concept')}</span>`; };
  /* the best picture of a material: approved sample photograph, else the digital texture, else a swatch */
  const matPic = (id, cls, size) => { const ph = A.cover('material', id); if (ph) return { html: A.img(ph, size || 't', cls), photo: true, a: ph };
    const tf = TEXF[id]; return { html: tf ? `<img class="${cls || ''}" src="tex/${tf}.jpg" alt="${esc(L((E.mat(id) || {}).name || {}))}" loading="lazy" decoding="async" data-fallback="1">` : `<i class="${cls || ''} sw8" style="${E.swatchStyle(id)}"></i>`, photo: false }; };
  const matLabel = id => A.cover('material', id) ? A.tag(A.cover('material', id)) : `<span class="a8-tag a8-concept">${t('c8.digital')}</span>`;

  /* ---------- lightbox: high resolution on demand ---------- */
  ACT.lb8 = el => { const a = A.get(el.dataset.id); const html = a ? A.img(a, 'o', 'lb8-img') : el.dataset.src ? `<img class="lb8-img" src="${esc(el.dataset.src)}" alt="">` : '';
    E.modal(`<div class="lb8"><div class="lb8-scroll">${html}</div><p class="lb8-cap">${a ? A.tag(a) + ' ' + esc(L(a.desc || {})) + (a.source ? ' · ' + esc(a.source) + (a.licence ? ' (' + esc(a.licence) + ')' : '') : '') : esc(el.dataset.cap || '')}</p></div>`, 'full'); };

  /* ---------- dimensional drawing from catalogue dimensions (accurate, not a photograph) ---------- */
  const drawing = p => { const d = p.dims || {}, W = d.w || 100, H = d.h || 80, D = d.d || 50, k = 260 / Math.max(W + D, H * 1.6), w = W * k, h = H * k, dd = D * k, x0 = 30, y0 = 30, x1 = x0 + w + 50;
    const dim = (x1, y1, x2, y2, txt, vert) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="dl"/><text x="${vert ? x1 - 8 : (x1 + x2) / 2}" y="${vert ? (y1 + y2) / 2 : y1 - 6}" ${vert ? `transform="rotate(-90 ${x1 - 8} ${(y1 + y2) / 2})"` : ''} text-anchor="middle">${txt}</text>`;
    return `<svg class="dr8" viewBox="0 0 ${x1 + dd + 30} ${y0 + h + 40}" role="img" aria-label="${t('c8.drawing')}"><rect x="${x0}" y="${y0}" width="${w}" height="${h}"/><rect x="${x1}" y="${y0}" width="${dd}" height="${h}"/>
      ${dim(x0, y0 - 4, x0 + w, y0 - 4, W + ' cm')}${dim(x1, y0 - 4, x1 + dd, y0 - 4, D + ' cm')}${dim(x0 - 6, y0, x0 - 6, y0 + h, H + ' cm', true)}<text x="${x0 + w / 2}" y="${y0 + h + 22}" text-anchor="middle" class="dc">${t('c8.front')}</text><text x="${x1 + dd / 2}" y="${y0 + h + 22}" text-anchor="middle" class="dc">${t('c8.side')}</text></svg>`; };

  /* ================= product page ================= */
  ACT.popen = el => {
    const p = E.prod(el.dataset.id); if (!p) return; const fin = el.dataset.fin || p.mats[0], photos = A.for('product', p.id), main = photos[0];
    const roles = ['main', 'angle', 'detail', 'material', 'lifestyle', 'finish'];
    const thumbs = photos.sort((a, b) => roles.indexOf(a.role) - roles.indexOf(b.role)).map(a => `<button class="pd8-t" data-act="pd8show" data-id="${a.id}" aria-label="${esc(t('a8.r.' + a.role))}">${A.img(a, 't')}</button>`).join('');
    const hero = main ? `<button class="pd8-main" data-act="lb8" data-id="${main.id}" aria-label="${t('c8.enlarge')}">${A.img(main, 'd', 'pd8-img', L(p.name))}</button><p class="pd8-cap">${A.tag(main)} ${esc(L(main.desc || {}))}</p>`
      : `<div class="pd8-main concept"><img class="pd4-img pd8-img" data-prod="${esc(p.id)}" data-fin="${esc(fin)}" alt="${esc(L(p.name))}"></div><p class="pd8-cap"><span class="a8-tag a8-concept">${t('c8.concept')}</span> ${t('c8.conceptNote')}</p>`;
    const avail = E.Inv ? E.Inv.text(p) : t('av.' + p.avail);
    const care = [...new Set(p.mats.map(id => E.mat(id)).filter(m => m && m.maint).map(m => L(m.maint)))].slice(0, 2);
    E.modal(`<div class="pd8"><div class="pd8-gal" id="pd8gal">${hero}<div class="pd8-ts">${thumbs}<button class="pd8-t dr" data-act="pd8draw" data-id="${esc(p.id)}" aria-label="${t('c8.drawing')}">${drawing(p)}</button></div></div>
      <div class="pd8-info"><p class="pd8-cat">${t('pc.' + p.cat)}</p><h2>${esc(L(p.name))}</h2><p class="pd8-price">${p.price ? t('c8.from', { v: money(p.price) }) + ` <span class="mute">· ${t(E.isOfficial && E.isOfficial('prices') ? 'c8.priceOk' : 'c8.priceDemo')}</span>` : t('c8.onQuote')}</p>
        <p class="pd8-desc">${esc(L(p.desc || {}))}</p>
        <dl class="pd8-facts"><dt>${t('c8.dims')}</dt><dd>${E.ltr(p.dims.w + ' × ' + p.dims.d + ' × ' + p.dims.h + ' cm')}</dd><dt>${t('c8.avail')}</dt><dd>${esc(avail)}</dd><dt>${t('c8.lead')}</dt><dd>${t('p.weeks', { n: p.lead })}</dd></dl>
        <h3 class="sub">${t('c8.finishes')}</h3><div class="pd8-fins" role="radiogroup" aria-label="${t('c8.finishes')}">${p.mats.filter(id => E.mat(id)).map(id => { const mp = matPic(id, 'pd8-sw'); return `<button role="radio" aria-checked="${id === fin}" class="pd8-f${id === fin ? ' on' : ''}" data-act="pfin" data-id="${esc(p.id)}" data-fin="${id}">${mp.html}<span>${esc(L(E.mat(id).name))}</span></button>`; }).join('')}</div>
        ${(p.opts || []).length ? `<p class="sm mute">${t('c8.custom')}: ${p.opts.map(o => esc(t('opt.' + o) !== 'opt.' + o ? t('opt.' + o) : o)).join(', ')}</p>` : ''}
        <div class="pd8-acts"><button class="btn" data-act="pask" data-id="${esc(p.id)}">${t('c8.ask')}</button><button class="btn ghost" data-act="padd" data-id="${esc(p.id)}">${t('c8.save')}</button><button class="btn ghost" data-act="p8quote" data-id="${esc(p.id)}">${t('c8.quote')}</button></div>
        <div class="pd8-links"><button class="link" data-act="p8fins" data-id="${esc(p.id)}">${t('c8.explore')}</button><button class="link" data-act="pcmp" data-id="${esc(p.id)}">${t('c8.compare')}</button><a class="link" href="#assist" data-act="mclose">${t('c8.visit')}</a></div>
        <details class="pd8-more"><summary>${t('c8.specs')}</summary>${E.Spec ? E.Spec.block(p) : ''}<button class="btn ghost sm" data-act="frOpen" data-id="${esc(p.id)}">${t('fr.btn')}</button></details>
        ${care.length ? `<details class="pd8-more"><summary>${t('c8.care')}</summary><ul class="plain">${care.map(c => `<li>${esc(c)}</li>`).join('')}</ul></details>` : ''}
        <details class="pd8-more"><summary>${t('c8.delivery')}</summary><p>${t('c8.deliveryTxt')}</p></details>
        <p class="help">${t('c8.screen')}</p></div></div>`, 'full pd8m');
    if (E.renderProdImgs) E.renderProdImgs();
  };
  ACT.pd8show = el => { const a = A.get(el.dataset.id), m = document.querySelector('#pd8gal .pd8-main'); if (!a || !m) return; m.outerHTML = `<button class="pd8-main" data-act="lb8" data-id="${a.id}" aria-label="${t('c8.enlarge')}">${A.img(a, 'd', 'pd8-img')}</button>`; const c = document.querySelector('#pd8gal .pd8-cap'); if (c) c.innerHTML = A.tag(a) + ' ' + esc(L(a.desc || {})); };
  ACT.pd8draw = el => { const p = E.prod(el.dataset.id), m = document.querySelector('#pd8gal .pd8-main'); if (!p || !m) return; m.outerHTML = `<div class="pd8-main drawing">${drawing(p)}</div>`; const c = document.querySelector('#pd8gal .pd8-cap'); if (c) c.innerHTML = `<span class="a8-tag">${t('c8.drawing')}</span> ${t('c8.drawingNote')}`; };
  ACT.p8quote = el => { if (ACT.padd) ACT.padd(el); E.closeModal(); E.go('quote'); };
  ACT.p8fins = el => { const p = E.prod(el.dataset.id); E.closeModal(); S.m8sel = p ? p.mats.slice(0, 3) : []; E.go('materials'); };

  /* ================= material library ================= */
  S.box = S.box || (() => { try { return JSON.parse(localStorage.getItem('elka.samples') || '[]'); } catch (e) { return []; } })();
  const saveBox = () => { try { localStorage.setItem('elka.samples', JSON.stringify(S.box)); } catch (e) { } if (S.project) S.project.samples = S.box.slice(); };
  const sampleCard = (id, extra) => { const m = E.mat(id); if (!m) return ''; const mp = matPic(id, 'ml8-img', 'd'), inBox = S.box.includes(id), cmp = (S.m8sel || []).includes(id);
    return `<article class="ml8-c"><button class="ml8-pic" data-act="m8open" data-id="${id}" aria-label="${t('c8.enlarge')} — ${esc(L(m.name))}">${mp.html}</button>${matLabel(id)}
      <h3>${esc(L(m.name))}</h3><p class="sm mute">${esc(t('mc.' + m.cat))}${m.dur ? ' · ' + t('pp.dur', { n: m.dur }) : ''}</p>
      <div class="row wrap"><button class="btn ${inBox ? '' : 'ghost'} sm" data-act="m8box" data-id="${id}" aria-pressed="${inBox}">${t(inBox ? 'c8.inBox' : 'c8.addBox')}</button><button class="btn quiet sm" data-act="m8cmp" data-id="${id}" aria-pressed="${cmp}">${t(cmp ? 'c8.comparing' : 'c8.compare')}</button>${extra || ''}</div></article>`; };
  E.views.materials = () => {
    const groups = [['wood', 'c8.g.wood'], ['finish', 'c8.g.finish'], ['board', 'c8.g.board'], ['stone', 'c8.g.stone'], ['other', 'c8.g.other']];
    const sel = (S.m8sel || []).filter(id => E.mat(id));
    return `<section class="band ml8"><div class="page-h"><h1>${t('c8.libTitle')}</h1><p class="lead">${t('c8.libSub')}</p></div>
      <p class="note">${t('c8.screen')}</p>
      ${groups.map(([g, k]) => { const ms = E.MATERIALS.filter(m => m.cat === g); return ms.length ? `<h2 class="ml8-h">${t(k)}</h2><div class="ml8-g">${ms.map(m => sampleCard(m.id)).join('')}</div>` : ''; }).join('')}
      <h2 class="ml8-h">${t('c8.g.uph')}</h2><div class="ml8-g">${UPH.map(([k, en, ar]) => `<article class="ml8-c"><button class="ml8-pic" data-act="lb8" data-src="tex/${k}.jpg" data-cap="${esc(S.lang === 'ar' ? ar : en)} — ${esc(t('c8.digital'))}"><img class="ml8-img" src="tex/${k}.jpg" alt="${esc(S.lang === 'ar' ? ar : en)}" loading="lazy"></button><span class="a8-tag a8-concept">${t('c8.digital')}</span><h3>${S.lang === 'ar' ? ar : en}</h3><p class="sm mute">${t('c8.uphNote')}</p></article>`).join('')}</div>
      <h2 class="ml8-h">${t('c8.g.hw')}</h2><div class="ml8-g">${E.HANDLES.map(h => `<article class="ml8-c"><div class="ml8-pic hw"><i style="background:${h.colour || '#8a8a8a'}"></i></div><span class="a8-tag a8-concept">${t('c8.digital')}</span><h3>${esc(L(h.name))}</h3></article>`).join('')}</div>
      ${sel.length ? `<div class="ml8-tray" role="region" aria-label="${t('c8.compare')}"><span>${t('c8.cmpN', { n: sel.length })}</span><button class="btn sm" data-act="m8cmpgo">${t('c8.cmpGo')}</button><button class="btn quiet sm" data-act="m8cmpclr">${t('c8.clear')}</button></div>` : ''}
      ${S.box.length ? `<a class="ml8-boxlink btn" href="#samples">${t('c8.boxOpen', { n: S.box.length })}</a>` : ''}</section>`;
  };
  ACT.m8open = el => { const m = E.mat(el.dataset.id); if (!m) return; const mp = matPic(m.id, 'm8-big', 'd'), apps = A.for('material', m.id, 'application');
    E.modal(`<div class="m8d"><div class="m8d-pic">${mp.photo ? `<button data-act="lb8" data-id="${mp.a.id}" aria-label="${t('c8.enlarge')}">${mp.html}</button>` : mp.html}${matLabel(m.id)}</div>
      <div class="m8d-info"><h2>${esc(L(m.name))}</h2><p>${esc(L(m.desc || {}))}</p><dl class="pd8-facts">${m.dur ? `<dt>${t('c8.durability')}</dt><dd>${m.dur}/5</dd>` : ''}${m.maint ? `<dt>${t('c8.care')}</dt><dd>${esc(L(m.maint))}</dd>` : ''}${m.fin ? `<dt>${t('c8.surface')}</dt><dd>${m.fin.map(f => esc(t('fin.' + f) !== 'fin.' + f ? t('fin.' + f) : f)).join(', ')}</dd>` : ''}${m.apps ? `<dt>${t('c8.uses')}</dt><dd>${esc(L(m.apps))}</dd>` : ''}</dl>
      ${apps.length ? `<h3 class="sub">${t('c8.seenIn')}</h3><div class="m8d-apps">${apps.slice(0, 4).map(a => `<button data-act="lb8" data-id="${a.id}">${A.img(a, 't')}</button>`).join('')}</div>` : ''}
      <div class="row wrap"><button class="btn" data-act="m8box" data-id="${m.id}">${t(S.box.includes(m.id) ? 'c8.inBox' : 'c8.addBox')}</button>${m.use.includes('cab') ? `<button class="btn ghost" data-act="mapply" data-f="cabMat" data-id="${m.id}">${t('c8.useFronts')}</button>` : ''}${m.use.includes('top') ? `<button class="btn ghost" data-act="mapply" data-f="counterMat" data-id="${m.id}">${t('c8.useTop')}</button>` : ''}<button class="btn quiet" data-act="m8ask" data-id="${m.id}">${t('c8.askPair')}</button></div><p class="help">${t('c8.screen')}</p></div></div>`, 'wide'); };
  ACT.m8box = el => { const id = el.dataset.id, i = S.box.indexOf(id); if (i >= 0) S.box.splice(i, 1); else if (S.box.length < 12) S.box.push(id); else E.toast(t('c8.boxFull')); saveBox(); if (document.querySelector('.m8d')) E.closeModal(); E.render(); };
  ACT.m8cmp = el => { const id = el.dataset.id; S.m8sel = S.m8sel || []; const i = S.m8sel.indexOf(id); if (i >= 0) S.m8sel.splice(i, 1); else { S.m8sel.push(id); if (S.m8sel.length > 3) S.m8sel.shift(); } E.render(); };
  ACT.m8cmpclr = () => { S.m8sel = []; E.render(); };
  ACT.m8cmpgo = () => { const ids = (S.m8sel || []).filter(id => E.mat(id)); E.modal(`<h2>${t('c8.cmpT')}</h2><div class="cmp8" style="--n:${ids.length}">${ids.map(id => { const m = E.mat(id), mp = matPic(id, 'cmp8-img', 'd'); return `<figure>${mp.html}<figcaption><b>${esc(L(m.name))}</b>${matLabel(id)}<span>${m.dur ? t('c8.durability') + ' ' + m.dur + '/5' : ''}</span><span class="mute">${esc(L(m.maint || {}))}</span></figcaption></figure>`; }).join('')}</div><p class="help">${t('c8.screen')}</p><div class="row end"><button class="btn" data-act="mclose">${t('close')}</button></div>`, 'full'); };
  ACT.m8ask = el => { const m = E.mat(el.dataset.id); E.closeModal(); E.go('studio'); setTimeout(() => E.Agent.send(t('c8.askPairQ', { v: L(m.name) })), 150); };

  /* ================= sample box ================= */
  if (E.ROUTES) ['samples', 'moodboard', 'portfolio', 'craft'].forEach(r => { if (!E.ROUTES.includes(r)) E.ROUTES.push(r); });
  E.views.samples = () => { const ids = S.box.filter(id => E.mat(id)), pol = (S.settings.policies || {}).samples;
    return `<section class="band sb8"><div class="page-h"><h1>${t('c8.boxT')}</h1><p class="lead">${t('c8.boxSub')}</p></div>
      ${ids.length ? `<div class="sb8-tray">${ids.map(id => { const mp = matPic(id, 'sb8-img', 'd'); return `<figure class="sb8-s">${mp.html}<figcaption>${esc(L(E.mat(id).name))}${matLabel(id)}<button class="link sm" data-act="m8box" data-id="${id}">${t('remove')}</button></figcaption></figure>`; }).join('')}</div>
        ${ids.length > 1 ? `<h2 class="ml8-h">${t('c8.combos')}</h2><div class="sb8-pairs">${pairs(ids).slice(0, 4).map(([a, b]) => `<figure class="sb8-pair">${matPic(a, '', 't').html}${matPic(b, '', 't').html}<figcaption>${esc(L(E.mat(a).name))} + ${esc(L(E.mat(b).name))}</figcaption></figure>`).join('')}</div>` : ''}
        <div class="row wrap"><button class="btn" data-act="sb8req">${t('c8.reqSamples')}</button><button class="btn ghost" data-act="sb8save">${t('c8.saveSel')}</button><button class="btn ghost" data-act="sb8ask">${t('c8.askRec')}</button><a class="btn quiet" href="#materials">${t('c8.browse')}</a></div>
        <p class="help">${esc(pol ? L(pol) : t('c8.policyNone'))}</p>`
      : `<div class="empty-big"><p>${t('c8.boxEmpty')}</p><a class="btn" href="#materials">${t('c8.browse')}</a></div>`}</section>`; };
  const pairs = ids => { const out = []; ids.forEach((a, i) => ids.slice(i + 1).forEach(b => { const ca = E.mat(a).cat, cb = E.mat(b).cat; if (ca !== cb) out.push([a, b]); })); return out; };
  ACT.sb8save = () => { saveBox(); if (S.project) { S.project.samples = S.box.slice(); E.toast(t('c8.saved')); } };
  ACT.sb8ask = () => { E.go('studio'); setTimeout(() => E.Agent.send(t('c8.askRecQ', { v: S.box.map(id => L(E.mat(id).name)).join(', ') })), 150); };
  ACT.sb8req = () => E.modal(`<h2>${t('c8.reqT')}</h2><p>${t('c8.reqSub')}</p><form id="sb8f" onsubmit="return false"><label class="fld"><span>${t('c8.reqName')}</span><input id="sb8n" maxlength="80" autocomplete="name"></label><label class="fld"><span>${t('c8.reqContact')}</span><input id="sb8c" maxlength="80" autocomplete="tel"></label>
    <label class="chk"><input type="checkbox" id="sb8ok"> ${t('c8.reqConsent')}</label><p class="help">${esc((S.settings.policies || {}).samples ? L(S.settings.policies.samples) : t('c8.policyNone'))}</p><div class="row end"><button class="btn quiet" data-act="mclose">${t('cancel')}</button><button class="btn" data-act="sb8send">${t('c8.reqSend')}</button></div></form>`);
  ACT.sb8send = () => { if (!$('#sb8ok').checked) { E.toast(t('c8.reqNeedConsent')); return; } const rec = { id: E.uid('sr'), kind: 'samples', status: 'requested', session: S.session, customerName: $('#sb8n').value.slice(0, 80), contact: $('#sb8c').value.slice(0, 80), consent: true, samples: S.box.slice(), project: S.project && S.project.ref, created: Date.now() };
    E.Store.put(rec); E.closeModal(); E.modal(`<h2>${t('c8.reqDoneT')}</h2><p>${t('c8.reqDone')}</p><div class="row end"><button class="btn" data-act="mclose">${t('close')}</button></div>`); };

  /* ================= mood board, tied to the live project ================= */
  const M8 = E.Mood = {};
  M8.tiles = p => { p = p || S.project; const st = p.style || 'modern', cab = p.cabMat, top = (E.mat(p.counterMat) || {}).use && E.mat(p.counterMat).use.includes('top') ? p.counterMat : null;
    const warm = E.mat(cab) && E.mat(cab).cat === 'wood', uph = /classic|warm|scandi/.test(st) ? 'boucle' : warm ? 'linen' : 'velvet', hw = /champ|brass/.test(p.handle || '') ? 'brass' : 'steel';
    const ins = A.for('inspiration', null).filter(a => !a.style || a.style === st)[0];
    return [{ k: 'fronts', id: cab }, top && { k: 'top', id: top }, { k: 'hardware', src: `tex/${hw}.jpg`, name: L(E.handle(p.handle).name) }, { k: 'upholstery', src: `tex/${uph}.jpg`, name: (UPH.find(u => u[0] === uph) || [])[S.lang === 'ar' ? 2 : 1] }, { k: 'floor', src: 'tex/floor.jpg', name: t('c8.floorOak') }, ins && { k: 'inspiration', a: ins }].filter(Boolean); };
  M8.html = (p, compact) => { p = p || S.project; if (!E.hasDesign || !E.hasDesign(p)) return `<p class="mute">${t('c8.moodEmpty')}</p>`;
    const tiles = M8.tiles(p).map((x, i) => { const pic = x.a ? A.img(x.a, 'd') : x.id ? matPic(x.id, '', 'd').html : `<img src="${x.src}" alt="${esc(x.name || '')}" loading="lazy" data-fallback="1">`, lab = x.a ? A.tag(x.a) : x.id ? matLabel(x.id) : `<span class="a8-tag a8-concept">${t('c8.digital')}</span>`;
      return `<figure class="mb8-t mb8-${x.k}">${pic}<figcaption><b>${t('c8.mb.' + x.k)}</b><span>${esc(x.id ? L(E.mat(x.id).name) : x.a ? L(x.a.desc || {}) : x.name || '')}</span>${lab}</figcaption></figure>`; }).join('');
    const lt = Object.keys(p.lighting || {}).filter(k => p.lighting[k]).length;
    return `<div class="mb8${compact ? ' compact' : ''}"><div class="mb8-grid">${tiles}</div><p class="mb8-note"><b>${t('st.' + (p.style || 'modern'))}</b> · ${t(lt ? 'c8.mb.warmLight' : 'c8.mb.dayLight')} · ${t('c8.mb.change')}</p></div>`; };
  E.views.moodboard = () => `<section class="band"><div class="page-h"><h1>${t('c8.moodT')}</h1><p class="lead">${t('c8.moodSub')}</p></div>${M8.html(S.project)}<div class="row wrap"><a class="btn" href="#studio">${t('c8.backDesign')}</a><a class="btn ghost" href="#samples">${t('c8.boxT')}</a></div><p class="help">${t('c8.screen')}</p></section>`;

  /* ================= inspiration gallery, ELKA projects, craftsmanship ================= */
  const insp0 = E.views.inspiration;
  E.views.inspiration = () => { const cat = S.in8 || 'all', all = A.INSPO.flatMap(c => A.for('inspiration', c).map(a => ({ c, a }))), ph = all.filter(x => cat === 'all' || x.c === cat), saved = S.saved8 || [];
    const concepts = insp0 ? insp0().replace(/<h1>/, '<h2 class="in8-h1">').replace(/<\/h1>/, '</h2>') : '';
    if (!all.length) return concepts.replace('<div class="page-h">', `<div class="page-h"><p class="in8-note">${t('c8.inConceptNote')}</p>`);
    return `<section class="band in8"><div class="page-h"><h1>${t('c8.inT')}</h1><p class="lead">${t('c8.inSub')}</p></div>
      <div class="in8-cats" role="tablist">${['all'].concat(A.INSPO.filter(c => all.some(x => x.c === c))).map(c => `<button role="tab" aria-selected="${cat === c}" data-act="in8cat" data-v="${c}">${c === 'all' ? t('c8.all') : t('a8.in.' + c)}</button>`).join('')}</div>
      <div class="in8-grid">${ph.map(({ a }) => `<figure class="in8-f"><button data-act="lb8" data-id="${a.id}" aria-label="${t('c8.enlarge')}">${A.img(a, 'd')}</button><figcaption>${A.tag(a)}<span class="in8-acts"><button class="link sm" data-act="in8save" data-id="${a.id}" aria-pressed="${saved.includes(a.id)}">${t(saved.includes(a.id) ? 'c8.savedImg' : 'c8.saveImg')}</button><button class="link sm" data-act="in8like" data-id="${a.id}">${t('c8.like')}</button></span></figcaption></figure>`).join('')}</div>
      <p class="mute in8-sub">${t('c8.conceptsSub')}</p></section>` + concepts; };
  ACT.in8cat = el => { S.in8 = el.dataset.v; E.render(); };
  ACT.in8save = el => { S.saved8 = S.saved8 || []; const i = S.saved8.indexOf(el.dataset.id); if (i >= 0) S.saved8.splice(i, 1); else S.saved8.push(el.dataset.id); if (S.project) S.project.inspo = S.saved8.slice(); E.render(); };
  const LIKES = ['warmWood', 'lightStone', 'darkTones', 'island', 'handleless', 'brass', 'openShelves', 'tallStorage', 'naturalLight', 'minimal'];
  ACT.in8like = el => { const a = A.get(el.dataset.id); E.modal(`<div class="lk8">${a ? A.img(a, 't', 'lk8-img') : ''}<div><h2>${t('c8.likeT')}</h2><div class="lk8-chips">${LIKES.map(k => `<label class="chk lk8-c"><input type="checkbox" value="${k}"> ${t('c8.lk.' + k)}</label>`).join('')}</div>
    <label class="fld"><span>${t('c8.likeMore')}</span><input id="lk8t" maxlength="160"></label><div class="row end"><button class="btn quiet" data-act="mclose">${t('cancel')}</button><button class="btn" data-act="in8send">${t('c8.likeSend')}</button></div></div></div>`, 'wide'); };
  ACT.in8send = () => { const ks = [...document.querySelectorAll('.lk8-c input:checked')].map(i => i.value), extra = ($('#lk8t') || {}).value || ''; if (!ks.length && !extra) return; const sent = t('c8.likeSay', { v: ks.map(k => t('c8.lks.' + k)).join(', ') }) + (extra ? ' ' + extra : '');
    if (S.project) { S.project.likes = (S.project.likes || []).concat(ks).filter((v, i, a) => a.indexOf(v) === i); } E.closeModal(); E.go('studio'); setTimeout(() => E.Agent.send(sent), 150); };
  E.views.portfolio = () => { const P = (S.settings.portfolio || []).filter(p => p.approved && A.for('project', p.id).length);
    return `<section class="band pf8"><div class="page-h"><h1>${t('c8.pfT')}</h1><p class="lead">${t('c8.pfSub')}</p></div>${P.length ? `<div class="pf8-grid">${P.map(p => { const c = A.cover('project', p.id); return `<button class="pf8-c" data-act="pf8open" data-id="${p.id}">${A.img(c, 'd')}<span class="pf8-t"><b>${esc(L(p.title))}</b><span>${t('a8.in.' + p.cat)} · ${A.for('project', p.id).length} ${t('c8.photos')}</span></span></button>`; }).join('')}</div>` : `<div class="in8-empty"><p>${t('c8.pfEmpty')}</p></div>`}</section>`; };
  ACT.pf8open = el => { const p = (S.settings.portfolio || []).find(x => x.id === el.dataset.id); if (!p) return; const ph = A.for('project', p.id), bef = ph.find(a => a.role === 'before'), aft = ph.find(a => a.role === 'after');
    E.modal(`<div class="pf8d"><h2>${esc(L(p.title))}</h2><p class="mute">${t('a8.in.' + p.cat)} · ${t('a8.p.elkaProject')}</p>${p.desc ? `<p class="lead">${esc(L(p.desc))}</p>` : ''}
      ${bef && aft ? `<div class="pf8-ba"><figure>${A.img(bef, 'd')}<figcaption>${t('a8.r.before')}</figcaption></figure><figure>${A.img(aft, 'd')}<figcaption>${t('a8.r.after')}</figcaption></figure></div>` : ''}
      <div class="pf8-ph">${ph.filter(a => a !== bef && a !== aft).map(a => `<button data-act="lb8" data-id="${a.id}">${A.img(a, 'd')}</button>`).join('')}</div>
      ${(p.mats || []).length ? `<h3 class="sub">${t('c8.matsUsed')}</h3><div class="ml8-g small">${p.mats.map(id => sampleCard(id)).join('')}</div>` : ''}
      ${(p.prods || []).length ? `<h3 class="sub">${t('c8.prodsUsed')}</h3><ul class="plain">${p.prods.map(id => E.prod(id)).filter(Boolean).map(x => `<li><button class="link" data-act="popen" data-id="${x.id}">${esc(L(x.name))}</button></li>`).join('')}</ul>` : ''}
      ${p.video ? `<p><a class="link" href="${esc(p.video)}" target="_blank" rel="noopener">${t('c8.video')}</a></p>` : ''}</div>`, 'full'); };
  E.views.craft = () => { const st = A.CRAFT.map(c => [c, A.for('craft', c)]).filter(([, a]) => a.length);
    return `<section class="band cr8"><div class="page-h"><h1>${t('c8.crT')}</h1><p class="lead">${t('c8.crSub')}</p></div>${st.length ? st.map(([c, a]) => `<section class="cr8-s"><h2>${t('a8.cr.' + c)}</h2><div class="cr8-row">${a.map(x => `<figure><button data-act="lb8" data-id="${x.id}">${A.img(x, 'd')}</button>${L(x.desc || {}) ? `<figcaption>${esc(L(x.desc))}</figcaption>` : ''}</figure>`).join('')}</div></section>`).join('') : `<div class="in8-empty"><p>${t('c8.crEmpty')}</p></div>`}</section>`; };

  /* home: sections appear only when genuine material exists */
  const wel0 = E.views.welcome;
  E.views.welcome = () => { let h = wel0(); const P = (S.settings.portfolio || []).filter(p => p.approved && A.for('project', p.id).length), cr = A.CRAFT.some(c => A.for('craft', c).length), ins = A.INSPO.some(c => A.for('inspiration', c).length);
    const add = (P.length ? `<section class="band hm8"><div class="row between wrap"><h2>${t('c8.pfT')}</h2><a class="link" href="#portfolio">${t('c8.seeAll')}</a></div><div class="hm8-row">${P.slice(0, 3).map(p => `<button class="hm8-c" data-act="pf8open" data-id="${p.id}">${A.img(A.cover('project', p.id), 'd')}<span>${esc(L(p.title))}</span></button>`).join('')}</div></section>` : '')
      + (cr ? `<section class="band hm8"><div class="row between wrap"><h2>${t('c8.crT')}</h2><a class="link" href="#craft">${t('c8.seeAll')}</a></div></section>` : '')
      + `<section class="band hm8 hm8-links"><a href="#materials" class="hm8-l"><b>${t('c8.libTitle')}</b><span>${t('c8.libShort')}</span></a><a href="#inspiration" class="hm8-l"><b>${t('c8.inT')}</b><span>${t(ins ? 'c8.inShort' : 'c8.inShortConcept')}</span></a><a href="#samples" class="hm8-l"><b>${t('c8.boxT')}</b><span>${t('c8.boxShort')}</span></a></section>`;
    return h.includes('<footer class="atelier-end"') ? h.replace('<footer class="atelier-end"', () => add + '<footer class="atelier-end"') : h + add; };

  /* ================= visual recommendations in the conversation ================= */
  const lum = id => { const m = E.mat(id); if (!m || !m.c) return 0.5; const hx = m.c[0].replace('#', ''), r = parseInt(hx.slice(0, 2), 16), g = parseInt(hx.slice(2, 4), 16), b = parseInt(hx.slice(4, 6), 16); return (0.3 * r + 0.59 * g + 0.11 * b) / 255; };
  const PAIR = id => { const m = E.mat(id) || {}; const tops = E.MATERIALS.filter(x => x.use.includes('top')), warm = m.cat === 'wood';
    return tops.map(x => ({ id: x.id, s: (warm ? (lum(x.id) > 0.6 ? 2 : 0) + (/marble|quartz|porcelain/.test(x.id) ? 1 : 0) : (lum(x.id) < 0.4 ? 1.5 : 0.5)) + x.tier * 0.2 })).sort((a, b) => b.s - a.s).slice(0, 3).map(x => x.id); };
  const RX8 = { pair: /(?:what|which).{0,30}(?:look|go|goes|match|pair|work)s?.{0,20}(?:with|alongside)\s+(?:my\s+|the\s+|these\s+)?(walnut|oak|ash|fumed|lacquer|white|dark|black|cream|marble|quartz)|شو\s*(?:بيليق|يليق|بيمشي|يناسب).{0,20}(?:مع)\s*(?:ال)?(جوز|سنديان|رخام|كوارتز|أبيض|ابيض|غامق)/i,
    prod: /(?:show|find|recommend|suggest).{0,30}(dining table|table|chairs?|sofa|armchair|sideboard|bed|wardrobe|tv unit|desk|shelving|bookshelf|console|nightstand)|(?:ورجيني|أرني|اقترح).{0,20}(طاولة|كراسي|كنبة|بوفيه|سرير|خزانة|مكتب|رفوف)/i,
    lighter: /(?:prefer|want|like|show).{0,20}(lighter|brighter|darker|warmer|cooler)|something (lighter|darker|warmer)|(أفتح|افتح|أغمق|اغمق|أدفأ)/i };
  const WORD = { walnut: 'm-walnut', 'جوز': 'm-walnut', oak: 'm-oak', 'سنديان': 'm-oak', ash: 'm-ash', fumed: 'm-fumed', lacquer: 'm-lacquer', white: 'm-lacquer', 'أبيض': 'm-lacquer', 'ابيض': 'm-lacquer', marble: 'm-marble', 'رخام': 'm-marble', quartz: 'm-quartz', 'كوارتز': 'm-quartz', dark: 'm-fumed', 'غامق': 'm-fumed', black: 'm-fumed', cream: 'm-quartz' };
  const PCAT = { 'dining table': 'dining', table: 'dining', chair: 'dining', chairs: 'dining', sideboard: 'dining', sofa: 'living', armchair: 'living', bed: 'bedroom', nightstand: 'bedroom', wardrobe: 'wardrobe', 'tv unit': 'tv', desk: 'office', shelving: 'shelving', bookshelf: 'shelving', console: 'living', 'طاولة': 'dining', 'كراسي': 'dining', 'كنبة': 'living', 'بوفيه': 'dining', 'سرير': 'bedroom', 'خزانة': 'wardrobe', 'مكتب': 'office', 'رفوف': 'shelving' };
  E.msgCards8 = m => { const c = m.card8; if (!c) return '';
    if (c.type === 'mats') return `<div class="rc8">${c.ids.map(id => { const mp = matPic(id, 'rc8-img', 't'); return `<button class="rc8-c" data-act="m8open" data-id="${id}">${mp.html}<span><b>${esc(L(E.mat(id).name))}</b>${matLabel(id)}</span></button>`; }).join('')}</div>`;
    if (c.type === 'prods') return `<div class="rc8">${c.ids.map(id => { const p = E.prod(id); if (!p) return ''; const ph = A.cover('product', id); return `<button class="rc8-c" data-act="popen" data-id="${id}">${ph ? A.img(ph, 't', 'rc8-img') : `<img class="rc8-img" data-prod="${esc(id)}" data-fin="${esc(c.fin || '')}" alt="">`}<span><b>${esc(L(p.name))}</b>${E.ltr(p.dims.w + ' × ' + p.dims.d + ' × ' + p.dims.h + ' cm')} · ${p.price ? money(p.price) : t('c8.onQuote')}${ph ? A.tag(ph) : `<span class="a8-tag a8-concept">${t('c8.concept')}</span>`}</span></button>`; }).join('')}</div><p class="sm mute">${t('c8.priceDemoLong')}</p>`;
    if (c.type === 'mood') return M8.html(S.project, true);
    return ''; };
  const mc0 = E.msgCards; E.msgCards = m => (mc0 ? mc0(m) : '') + E.msgCards8(m);
  const say = (text, card8) => { const m = { id: E.uid('c'), role: 'assistant', src: 'guided', text, card8 }; S.chat.push(m); E.Agent.paint(); if (E.renderProdImgs) setTimeout(E.renderProdImgs, 30); if (E.Voice) E.Voice.onReply(m); return m; };
  const recommend = text => { const p = S.project, ctx = S.rec8 || {};
    if (/mood ?board|لوحة (?:الإلهام|المزاج)/i.test(text)) { if (!E.hasDesign(p)) return say(t('c8.moodEmpty')); return say(t('c8.r.mood'), { type: 'mood' }); }
    let m = RX8.pair.exec(text);
    if (m) { const base = WORD[(m[1] || m[2] || '').toLowerCase()] || p.cabMat, ids = PAIR(base); S.rec8 = { kind: 'mats', base, ids };
      return say(t('c8.r.pair', { base: L(E.mat(base).name), a: L(E.mat(ids[0]).name), b: L(E.mat(ids[1]).name) }), { type: 'mats', ids }); }
    m = RX8.prod.exec(text);
    if (m) { const cat = PCAT[(m[1] || m[2] || '').toLowerCase()] || 'dining', fin = p && p.cabMat, list = E.cfg.products.filter(x => x.cat === cat).sort((a, b) => (b.mats.includes(fin) ? 1 : 0) - (a.mats.includes(fin) ? 1 : 0)).slice(0, 3);
      if (!list.length) return say(t('c8.r.noProd', { c: t('pc.' + cat) }));
      S.rec8 = { kind: 'prods', cat, ids: list.map(x => x.id), fin }; return say(t(list.some(x => x.mats.includes(fin)) ? 'c8.r.prods' : 'c8.r.prodsAny', { c: t('pc.' + cat).toLowerCase(), f: fin ? L(E.mat(fin).name) : '' }), { type: 'prods', ids: S.rec8.ids, fin: list[0].mats.includes(fin) ? fin : list[0].mats[0] }); }
    m = RX8.lighter.exec(text);
    if (m && ctx.kind) { const dir = /light|bright|cool|أفتح|افتح/i.test(m[0]) ? 1 : -1;
      if (ctx.kind === 'mats') { const pool = E.MATERIALS.filter(x => x.use.includes('top') || x.use.includes('cab')).filter(x => (lum(x.id) - lum(ctx.ids[0])) * dir > 0.05).sort((a, b) => (lum(a.id) - lum(b.id)) * dir).slice(0, 3).map(x => x.id);
        if (!pool.length) return say(t('c8.r.noLighter')); S.rec8 = Object.assign({}, ctx, { ids: pool }); return say(t(dir > 0 ? 'c8.r.lighter' : 'c8.r.darker'), { type: 'mats', ids: pool }); }
      if (ctx.kind === 'prods') { const fins = E.MATERIALS.filter(x => x.use.includes('cab')).sort((a, b) => (lum(b.id) - lum(a.id)) * dir), f = fins.find(x => E.cfg.products.some(pp => pp.cat === ctx.cat && pp.mats.includes(x.id))); if (!f) return say(t('c8.r.noLighter'));
        const ids = E.cfg.products.filter(x => x.cat === ctx.cat && x.mats.includes(f.id)).slice(0, 3).map(x => x.id); S.rec8 = Object.assign({}, ctx, { ids, fin: f.id }); return say(t('c8.r.prodsFin', { f: L(f.name) }), { type: 'prods', ids, fin: f.id }); } }
    return null; };
  const send0 = E.Agent.send;
  E.Agent.send = async (txt, opts) => { const ta = document.getElementById('ai-in'), text = String(txt != null ? txt : (ta ? ta.value : '')).trim();
    const md = (opts && opts.force) || E.Agent.modeOn();
    if (text && md === 'guided' && !(E.Run && E.Run.running)) { const probe = RX8.pair.test(text) || RX8.prod.test(text) || (RX8.lighter.test(text) && (S.rec8 || {}).kind) || /mood ?board|لوحة (?:الإلهام|المزاج)/i.test(text);
      if (probe) { if (ta && txt == null) ta.value = ''; S.chat.push({ id: E.uid('c'), role: 'user', text }); const r = recommend(text); if (r) return r; S.chat.pop(); } }
    return send0(txt, opts); };

  /* keep the mood board live when the project changes */
  if (E.Studio) { const r0 = E.Studio.refresh.bind(E.Studio); E.Studio.refresh = c => { r0(c); document.querySelectorAll('.mb8.compact').forEach(el => { el.outerHTML = M8.html(S.project, true); }); }; }
  var M8CSS = '.mb8-grid{display:grid;grid-template-columns:2fr 1fr 1fr;grid-auto-rows:150px;gap:10px}.mb8-t{margin:0;position:relative;overflow:hidden;border-radius:2px}.mb8-t img{width:100%;height:100%;object-fit:cover;display:block}.mb8-fronts{grid-row:span 2}.mb8-t figcaption{position:absolute;inset:auto 0 0 0;padding:8px 10px;background:linear-gradient(transparent,rgba(0,0,0,.55));color:#fff;font-size:12px;display:flex;flex-direction:column}.mb8-note{font-size:13px;color:#5f574f}';
  /* the proposal gains a mood board page and the customer's sample selection */
  if (E.Proposal) { const d0 = E.Proposal.doc; E.Proposal.doc = (p, o) => { const h = d0(p, o), mb = `<section class="pp-page">${'<p class="pp-mark">' + t('pp.mark') + '</p>'}<h2>${t('c8.moodT')}</h2>${M8.html(p)}${(p.samples || []).length ? `<h3>${t('c8.boxT')}</h3><p>${p.samples.map(id => esc(L((E.mat(id) || { name: {} }).name))).join(' · ')}</p>` : ''}<h3>${t('c8.nextT')}</h3><ol><li>${t('c8.next1')}</li><li>${t('c8.next2')}</li><li>${t('c8.next3')}</li></ol></section>`;
    const out = h.replace(/(<section class="pp-page pp-sign")/, mb + '$1'); return E.Proposal.status(p).ok ? out.replace(new RegExp('<p class="pp-mark">' + t('pp.mark').replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '</p>', 'g'), '') : out; }; E.Proposal.CSS += M8CSS; }
})(window.ELKA);
