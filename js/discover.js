/* Marketing concepts stay outside product geometry. Staff photography takes priority. */
(function (E) {
  'use strict';
  const S = E.S, t = (k, v) => E.t(k, v), esc = E.esc, ic = (k, c) => E.ic(k, c), ACT = E.ACT, L = o => E.L(o), money = n => E.m(n);
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const TH = E._th = E._th || {};
  const tex = k => E.TEXF[k] || E.TEXF['m-' + k];
  const bgTex = (k, size) => `background-image:url(${tex(k)});background-size:${size || '320px'}`;

  /* ---------- styles (inspiration): each maps to real ELKA materials, colours and handles ---------- */
  E.STYLES = {
    luxury: { cab: 'm-walnut', top: 'm-marble', acc: '#b3925a', handle: 'h-bar', colour: '', style: 'luxury', fab: 'velvet', tones: ['#2e1a10', '#f3efe8', '#b3925a', '#1d1c1b'] },
    warm: { cab: 'm-oak', top: 'm-quartz', acc: '#c9a679', handle: 'h-profile', colour: '', style: 'contemporary', fab: 'boucle', tones: ['#ab8050', '#e9e0cf', '#ece5d8', '#7a4a2a'] },
    japandi: { cab: 'm-ash', top: 'm-porcelain', acc: '#2f2a25', handle: 'h-push', colour: '', style: 'minimal', fab: 'linen', tones: ['#dcc8a6', '#dedad3', '#2f2a25', '#cfc4b2'] },
    scandi: { cab: 'm-mdf', top: 'm-quartz', acc: '#c19661', handle: 'h-knob', colour: 'white', style: 'modern', fab: 'boucle', tones: ['#f6f4ef', '#e9e0cf', '#c19661', '#9aa39a'] },
    classic: { cab: 'm-lacquer', top: 'm-marble', acc: '#b3925a', handle: 'h-knob', colour: 'ivory', style: 'classic', fab: 'linen', tones: ['#efe6d6', '#f3efe8', '#b3925a', '#5a3823'] },
    mediterranean: { cab: 'm-lacquer', top: 'm-porcelain', acc: '#c46b4a', handle: 'h-knob', colour: 'sage', style: 'classic', fab: 'linen', tones: ['#a9b49a', '#dedad3', '#c46b4a', '#d8c7a8'] },
    minimal: { cab: 'm-lacquer', top: 'm-quartz', acc: '#1d1a17', handle: 'h-push', colour: 'ivory', style: 'minimal', fab: 'boucle', tones: ['#f2ede3', '#e9e0cf', '#1d1a17', '#c9c3b9'] },
    transitional: { cab: 'm-fumed', top: 'm-quartz', acc: '#b9bcbd', handle: 'h-bar', colour: '', style: 'contemporary', fab: 'linen', tones: ['#41332a', '#e9e0cf', '#b9bcbd', '#cfc4b2'] }
  };
  const SKEYS = Object.keys(E.STYLES);
  E.applyStyle = k => {
    const st = E.STYLES[k], p = S.project; if (!st) return; E.Hist && E.Hist.ensureBase();
    p.cabMat = E.mat(st.cab) ? st.cab : p.cabMat; p.counterMat = E.mat(st.top) ? st.top : p.counterMat; if (st.colour && E.colour(st.colour)) p.colour = st.colour; if (E.handle(st.handle)) p.handle = st.handle; p.style = st.style;
    p.answered.style = p.answered.materials = true; p.inspiration = k; E.Hist && E.Hist.push(t('in.' + k));
    S.chat.push({ id: E.uid('c'), role: 'assistant', src: 'guided', text: t('in.applied', { v: t('in.' + k), cab: L(E.mat(p.cabMat).name), top: E.mat(p.counterMat) ? L(E.mat(p.counterMat).name) : '' }) });
    E.go('studio');
  };
  ACT.styleapply = el => E.applyStyle(el.dataset.v);
  const palette = st => `<span class="pal4">${[st.cab, st.top].map(m => `<i style="${E.swatchStyle ? E.swatchStyle(m, m === st.cab ? st.colour : '') : ''}"></i>`).join('')}${st.tones.slice(2).map(c => `<i style="background:${c}"></i>`).join('')}</span>`;
  /* a style "board": large material panels arranged like a sample board (no photographs needed) */
  const board = (k, big) => { const st = E.STYLES[k], cm = E.mat(st.cab), tm = E.mat(st.top);
    const cabBg = cm && !cm.paint && tex(st.cab) ? bgTex(st.cab, big ? '420px' : '260px') : `background:${(E.colour(st.colour) || {}).hex || st.tones[0]}`;
    const topBg = tm && tex(st.top) ? bgTex(st.top, big ? '520px' : '300px') : `background:${st.tones[1]}`;
    return `<span class="board3${big ? ' big' : ''}"><i class="b-cab" style="${cabBg}"></i><i class="b-top" style="${topBg}"></i><i class="b-fab" style="${bgTex(st.fab, '180px')}"></i><i class="b-acc" style="background:${st.acc}"></i></span>`; };

  E.views.inspiration = () => `<section class="band insp3"><div class="page-h"><p class="eyebrow">${t('in.ey')}</p><h1>${t('in.title')}</h1><p class="mute">${t('in.sub')}</p></div>
    <div class="insp-grid">${SKEYS.map(k => { const st = E.STYLES[k]; return `<article class="insp-card reveal">${board(k)}<div class="ic-b"><h2>${t('in.' + k)}</h2><p class="mute">${t('in.' + k + '.d')}</p>
      <dl><div><dt>${t('in.fronts')}</dt><dd>${esc(L(E.mat(st.cab).name))}${st.colour && E.colour(st.colour) ? ' · ' + esc(L(E.colour(st.colour).name)) : ''}</dd></div><div><dt>${t('in.top')}</dt><dd>${esc(L(E.mat(st.top).name))}</dd></div><div><dt>${t('in.colours')}</dt><dd>${palette(st)}</dd></div></dl>
      <div class="row wrap"><button class="btn sm" data-act="styleapply" data-v="${k}">${t('in.apply')}</button><button class="btn ghost sm" data-act="stylesee" data-v="${k}">${t('in.products')}</button></div></div></article>`; }).join('')}</div>
    <p class="help">${t('in.note')}</p></section>`;
  ACT.stylesee = el => { const st = E.STYLES[el.dataset.v]; S.cat = Object.assign(S.cat || {}, { cat: 'all', mat: st.cab, q: '', fav: false }); E.go('collection'); };

  /* ---------- Collections: products first, filters in a drawer ---------- */
  const GROUPS = { all: null, kitchen: ['base', 'wall', 'tall', 'island'], living: ['living', 'tv'], dining: ['dining'], bedroom: ['bedroom', 'wardrobe'], storage: ['wardrobe', 'shelving'], office: ['office'], accessory: ['accessory'] };
  S.cat = Object.assign({ cat: 'all', mat: 'all', q: '', sort: 'featured', fav: false, maxP: 0, lead: 0 }, S.cat || {});
  const inGroup = (p, g) => !GROUPS[g] ? (g === 'all' || p.cat === g) : GROUPS[g].includes(p.cat);
  function list() {
    const c = S.cat, q = (c.q || '').trim().toLowerCase();
    let l = E.cfg.products.filter(p => inGroup(p, c.cat) && (c.mat === 'all' || p.mats.includes(c.mat)) && (!c.fav || S.favs.includes(p.id)) && (!c.maxP || p.price <= c.maxP) && (!c.lead || p.lead <= c.lead)
      && (!q || (p.name.en + ' ' + p.name.ar + ' ' + p.desc.en + ' ' + p.desc.ar + ' ' + p.id + ' ' + (p.tags || []).join(' ')).toLowerCase().includes(q)));
    const so = { 'price-asc': (a, b) => a.price - b.price, 'price-desc': (a, b) => b.price - a.price, name: (a, b) => L(a.name).localeCompare(L(b.name)), lead: (a, b) => a.lead - b.lead }[c.sort];
    /* featured: lead with furniture and complete pieces; kitchen modules follow (V6 audit) */
    const KM = ['base', 'wall', 'tall', 'accessory'];
    return so ? l.sort(so) : c.cat === 'all' ? l.slice().sort((a, b) => KM.includes(a.cat) - KM.includes(b.cat)) : l;
  }
  const unitTxt = u => u === 'lm' ? t('u.perLm') : u === 'pair' ? t('u.pair') : '';
  const nFilters = () => (S.cat.mat !== 'all') + !!S.cat.maxP + !!S.cat.lead;
  const pimg = (p, fin, cls) => E.A8 && E.A8.cover('product', p.id) ? E.A8.img(E.A8.cover('product', p.id), cls === 'pd4-img' ? 'd' : 't', cls, L(p.name)) : p.img ? `<img class="${cls || ''}" src="${esc(p.img)}" alt="${esc(L(p.name))}" loading="lazy">` : E.productConceptImage(p, fin, cls);
  const tr=(en,ar)=>S.lang==='ar'?ar:en;
  const rooms=[
    ['wardrobe','storage','Wardrobes','خزائن الملابس'],['living','living','Living rooms','غرف المعيشة'],
    ['kitchen','kitchen','Kitchens','المطابخ'],['dining','dining','Dining rooms','غرف الطعام'],['bedroom','bedroom','Bedrooms','غرف النوم']
  ];
  const concept=()=>tr('AI concept','تصوّر بالذكاء الاصطناعي');
  const roomFor=p=>rooms.find(([,g])=>GROUPS[g].includes(p.cat))?.[0] || (p.cat==='office'?'living':'kitchen');
  const campaign=new Set(['DEMO-K-101', 'DEMO-K-102', 'DEMO-K-103', 'DEMO-K-104', 'DEMO-K-201', 'DEMO-K-202', 'DEMO-K-301', 'DEMO-K-302', 'DEMO-K-401', 'DEMO-K-402', 'DEMO-F-501', 'DEMO-F-502', 'DEMO-F-601', 'DEMO-F-602', 'DEMO-F-701', 'DEMO-F-801', 'DEMO-F-901', 'DEMO-F-1001', 'DEMO-F-1101', 'DEMO-F-1102', 'DEMO-F-1103', 'DEMO-F-1201', 'DEMO-F-1202', 'DEMO-F-1301', 'DEMO-A-01', 'DEMO-A-02', 'DEMO-A-03']);
  function conceptImage(file, cls, alt = '', fallback = '', attributes = '') {
    return `<img class="${esc(cls)}" loading="lazy" decoding="async" src="tex/${esc(file)}.webp"
      alt="${esc(alt)}"${fallback ? ` data-concept-fallback="tex/${esc(fallback)}.webp"` : ''}${attributes}>`;
  }
  function productPhoto(p) {
    const room = roomFor(p);
    return campaign.has(p.id) ? { file: 'collection/' + p.id, fallback: room } : { file: room };
  }
  E.productConceptImage = (p, fin, cls = '') => {
    const { file, fallback } = productPhoto(p);
    const label = tr('Illustrative concept', 'تصوّر توضيحي');
    return conceptImage(file, cls, L(p.name) + ' — ' + label, fallback,
      ` data-prod="${esc(p.id)}" data-fin="${esc(fin || '')}"`);
  };
  document.addEventListener('error', event => {
    const img = event.target;
    if (!(img instanceof HTMLImageElement) || !img.dataset.conceptFallback) return;
    img.src = img.dataset.conceptFallback;
    delete img.dataset.conceptFallback;
  }, true);
  function productCover(p) {
    if (E.A8?.cover('product', p.id) || p.img) return pimg(p) + (E.A8?.badge(p) || '');
    const { file, fallback } = productPhoto(p);
    return conceptImage(file, 'room-cover', '', fallback) + `<small class="room-note">${concept()}</small>`;
  }
  const card = p => `<article class="pc4 reveal"><button class="pc4-img" data-act="popen" data-id="${esc(p.id)}" aria-label="${esc(L(p.name))}">${productCover(p)}</button>
      <button class="pc4-fav ib${S.favs.includes(p.id) ? ' on' : ''}" data-act="fav" data-id="${esc(p.id)}" aria-label="${t('p.fav')}" aria-pressed="${S.favs.includes(p.id)}">${ic('heart')}</button>
      <div class="pc4-b"><h3><button class="lnk" data-act="popen" data-id="${esc(p.id)}">${esc(L(p.name))}</button></h3><p class="mute sm">${E.ltr(p.dims.w + ' × ' + p.dims.d + ' × ' + p.dims.h + ' cm')}</p>
        <div class="pc4-sw">${p.mats.slice(0, 5).map(id => E.mat(id) ? `<i title="${esc(L(E.mat(id).name))}" style="${E.swatchStyle(id)}"></i>` : '').join('')}</div>
        <p class="pc4-av sm">${E.Inv ? E.Inv.text(p) : t('av.' + p.avail) + ' · ' + t('p.weeks', { n: p.lead })}</p>
        <div class="pc4-f"><b>${t('from')} ${money(p.price)}${unitTxt(p.unit) ? ' <small>' + unitTxt(p.unit) + '</small>' : ''}</b><span class="row"><button class="chip sm${S.compare.includes(p.id) ? ' on' : ''}" data-act="pcmp" data-id="${esc(p.id)}" aria-pressed="${S.compare.includes(p.id)}">${t('m.compare')}</button><button class="btn sm" data-act="pquick" data-id="${esc(p.id)}">${t('d4.quick')}</button></span></div></div></article>`;
  E.views.collection = () => {
    const c = S.cat, l = list(), g = Object.keys(GROUPS);
    return `<section class="cat4"><header class="cat4-h"><div><p class="eyebrow">${t('d4.collEy')}</p><h1>${t('p.title')}</h1></div>
      <div class="cat4-tools"><label class="search4">${ic('search')}<span class="sr">${t('p.search')}</span><input id="p-q" type="search" value="${esc(c.q)}" placeholder="${t('p.searchPh')}"></label>
        <button class="btn ghost sm" data-act="cfilters" aria-haspopup="dialog">${ic('sliders')}${t('d4.filters')}${nFilters() ? ` <span class="cnt">${nFilters()}</span>` : ''}</button>
        <label class="sr" for="p-sort">${t('p.sort')}</label><select id="p-sort">${['featured', 'price-asc', 'price-desc', 'name', 'lead'].map(k => `<option value="${k}"${c.sort === k ? ' selected' : ''}>${t('so.' + k)}</option>`).join('')}</select></div></header>
      <nav class="cat4-tabs" aria-label="${t('p.cat')}">${g.map(k => `<button class="${c.cat === k ? 'on' : ''}" data-act="ccat" data-v="${k}" aria-pressed="${c.cat === k}">${t('d4.g.' + k)}</button>`).join('')}<button class="${c.fav ? 'on' : ''}" data-act="pfav" aria-pressed="${c.fav}">${ic('heart')}${t('p.favs')}${S.favs.length ? ' · ' + S.favs.length : ''}</button></nav>
      <p class="count mute sm">${t('p.count', { n: l.length })}${E.isOfficial('catalogue') ? '' : ' · ' + t('p.demo')}</p>
      <div class="cat4-grid">${l.map(card).join('') || `<p class="empty">${t('d4.none')}</p>`}</div>
      ${S.compare.length ? `<div class="cmp-tray"><span>${t('d4.cmpN', { n: S.compare.length })}</span><button class="btn sm" data-act="cmpopen">${t('m.compare')}</button><button class="btn quiet sm" data-act="pcmpclear">${t('clear')}</button></div>` : ''}</section>`;
  };
  E.after.collection = () => {
    const q = $('#p-q'); q && q.addEventListener('input', () => { S.cat.q = q.value; clearTimeout(E._qt); E._qt = setTimeout(() => { const g = $('.cat4-grid'); if (g) { const l = list(); g.innerHTML = l.map(card).join('') || `<p class="empty">${t('d4.none')}</p>`; const n = $('.cat4 .count'); if (n) n.textContent = t('p.count', { n: l.length }); renderImgs(); } }, 180); });
    const so = $('#p-sort'); so && so.addEventListener('change', () => { S.cat.sort = so.value; E.render(); });
    renderImgs();
  };
  ACT.ccat = el => { S.cat.cat = el.dataset.v;
    if(S.route==='welcome'){ Object.assign(S.cat,{q:'',fav:false,mat:'all',maxP:0,lead:false}); E.go('collection'); }
    else E.render(); };
  ACT.cfilters = () => {
    const c = S.cat, mats = E.cfg.mats.filter(m => m.use.includes('cab'));
    E.modal(`<h3 class="mdl-t">${t('d4.filters')}</h3><div class="filt4"><h4>${t('p.mat')}</h4><div class="sws4"><button class="chip sm${c.mat === 'all' ? ' on' : ''}" data-act="cfmat" data-v="all">${t('pc.all')}</button>${mats.map(m => `<button class="sw4${c.mat === m.id ? ' on' : ''}" data-act="cfmat" data-v="${m.id}" aria-pressed="${c.mat === m.id}"><i style="${E.swatchStyle(m.id)}"></i><span>${esc(L(m.name))}</span></button>`).join('')}</div>
      <h4>${t('d4.maxPrice')}</h4><div class="chips tight">${[0, 300, 800, 1500].map(v => `<button class="chip sm${(c.maxP || 0) === v ? ' on' : ''}" data-act="cfprice" data-v="${v}">${v ? t('d4.upTo', { v: money(v) }) : t('d4.any')}</button>`).join('')}</div>
      <h4>${t('d4.leadMax')}</h4><div class="chips tight">${[0, 4, 6].map(v => `<button class="chip sm${(c.lead || 0) === v ? ' on' : ''}" data-act="cflead" data-v="${v}">${v ? t('p.weeks', { n: '≤ ' + v }) : t('d4.any')}</button>`).join('')}</div>
      <p class="help">${t('d4.availNote')}</p></div><div class="row end"><button class="btn quiet" data-act="cfreset">${t('d4.reset')}</button><button class="btn" data-act="mclose">${t('d4.show', { n: list().length })}</button></div>`, 'drawer4');
  };
  const refil = () => { E.render(); ACT.cfilters(); };
  ACT.cfmat = el => { S.cat.mat = el.dataset.v; refil(); }; ACT.cfprice = el => { S.cat.maxP = +el.dataset.v; refil(); }; ACT.cflead = el => { S.cat.lead = +el.dataset.v; refil(); };
  ACT.cfreset = () => { Object.assign(S.cat, { mat: 'all', maxP: 0, lead: 0 }); refil(); };
  ACT.pquick = el => { const id = el.dataset.id, ex = S.project.extras, f = ex.find(x => x.pid === id); if (f) f.qty += 1; else ex.push({ pid: id, qty: 1 }); E.toast(t('d4.quickDone')); };
  ACT.cmpopen = () => { const ps = S.compare.map(E.prod).filter(Boolean); const rows = [['p.price', p => money(p.price) + ' ' + unitTxt(p.unit)], ['p.dims', p => E.ltr(p.dims.w + ' × ' + p.dims.d + ' × ' + p.dims.h + ' cm')], ['p.mats', p => p.mats.map(id => esc(L((E.mat(id) || { name: { en: id } }).name))).join(', ')], ['p.lead', p => t('p.weeks', { n: p.lead })], ['p.avail', p => t('av.' + p.avail)]];
    E.modal(`<h3 class="mdl-t">${t('p.cmpT')}</h3><div class="cmp4" style="--n:${ps.length}">${ps.map(p => `<figure>${pimg(p)}<figcaption><b>${esc(L(p.name))}</b></figcaption></figure>`).join('')}</div><div class="scroll"><table class="tbl"><tbody>${rows.map(([k, f]) => `<tr><th>${t(k)}</th>${ps.map(p => `<td>${f(p)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`, 'wide'); renderImgs(); };
  /* product detail with instant finish swapping on a real 3D render */
  E.openProduct = id => ACT.popen({ dataset: { id } });
  ACT.popen = el => {
    const p = E.prod(el.dataset.id); if (!p) return; const fin = el.dataset.fin || (p.mats.find(m => tex(m)) || p.mats[0]); const rel = E.cfg.products.filter(x => x.cat === p.cat && x.id !== p.id).slice(0, 3);
    E.modal(`<div class="pd4"><div class="pd4-art">${pimg(p, fin, 'pd4-img')}${p.img ? '' : `<span class="ill">${t('d4.render')}</span>`}
        <div class="pd4-sw" role="radiogroup" aria-label="${t('d4.finish')}">${p.mats.map(id => E.mat(id) ? `<button role="radio" aria-checked="${id === fin}" class="sw4${id === fin ? ' on' : ''}" data-act="pfin" data-id="${esc(p.id)}" data-fin="${id}"><i style="${E.swatchStyle(id)}"></i><span>${esc(L(E.mat(id).name))}</span></button>` : '').join('')}</div></div>
      <div class="pd4-b"><span class="mute sm">${t('pc.' + p.cat)} · ${esc(p.id)}</span><h2>${esc(L(p.name))}</h2><p>${esc(L(p.desc))}</p>
        <dl class="dl"><dt>${t('p.dims')}</dt><dd>${E.ltr(p.dims.w + ' × ' + p.dims.d + ' × ' + p.dims.h + ' cm')}</dd><dt>${t('p.price')}</dt><dd>${t('from')} ${money(p.price)} ${unitTxt(p.unit)} ${E.estimateTag()}</dd><dt>${t('p.avail')}</dt><dd>${t('av.' + p.avail)}</dd><dt>${t('p.lead')}</dt><dd>${t('p.weeks', { n: p.lead })}</dd>${p.opts.length ? `<dt>${t('p.opts')}</dt><dd>${p.opts.map(o => t('opt2.' + o)).join(', ')}</dd>` : ''}</dl>
        <p class="help">${t('d4.specNote')}</p>
        <div class="row wrap"><label class="fld qty"><span>${t('qty')}</span><input id="p-qty" type="number" min="1" max="50" value="1"></label><button class="btn" data-act="padd" data-id="${esc(p.id)}">${t('p.add')}</button><button class="ib${S.favs.includes(p.id) ? ' on' : ''}" data-act="fav" data-id="${esc(p.id)}" aria-label="${t('p.fav')}">${ic('heart')}</button></div>
        <div class="row wrap"><button class="btn ghost sm" data-act="pask" data-id="${esc(p.id)}">${ic('spark')}${t('d4.ask')}</button>${S.staff && S.staff.authed ? `<label class="btn quiet sm file">${ic('image')}${t('d4.photo')}<input type="file" accept="image/*" data-pphoto="${esc(p.id)}"></label>` : ''}</div>
        ${rel.length ? `<h3 class="sub">${t('p.related')}</h3><div class="rel4">${rel.map(r => `<button data-act="popen" data-id="${esc(r.id)}">${pimg(r)}<span>${esc(L(r.name))}</span></button>`).join('')}</div>` : ''}</div></div>`, 'wide');
    renderImgs();
  };
  ACT.pfin = el => ACT.popen(el);
  ACT.pask = el => { const p = E.prod(el.dataset.id); E.closeModal(); E.go('studio'); setTimeout(() => { const ta = $('#ai-in'); if (ta) { ta.value = t('d4.askQ', { v: L(p.name) }); ta.focus(); } }, 120); };
  document.addEventListener('change', async e => {
    const el = e.target; if (!el.matches('[data-pphoto]') || !S.staff.authed || !el.files[0]) return;
    const b = await E.downscale(el.files[0], 1200), data = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); });
    if (!S.settings.products) S.settings.products = E.clone(E.cfg.products);
    const sp = S.settings.products.find(x => x.id === el.dataset.pphoto), cp = E.prod(el.dataset.pphoto); if (sp) sp.img = data; if (cp) cp.img = data; E.Store.saveSettings(); E.toast(t('d4.photoSaved')); ACT.popen({ dataset: { id: el.dataset.pphoto } });
  });
  /* product renders, made lazily when cards come into view */
  let io = null;
  function renderImgs() {
    if (!E.K3D || !E.K3D.productThumb) return;
    const draw = img => { const pr = E.prod(img.dataset.prod), k = E.prodKind(pr); if (!k) return; const o = Object.assign({}, k.o); if (img.dataset.fin) o.fin = img.dataset.fin; const key = 'p:' + pr.id + ':' + (o.fin || ''); const big = img.classList.contains('pd4-img');
      const go = () => {
        if (!img.isConnected) return;
        const kk = key + (big ? ':L' : '');
        if (!TH[kk]) TH[kk] = E.K3D.productThumb(k.k, o, big ? 900 : 480, big ? 680 : 360);
        if (TH[kk]) {
          img.src = TH[kk];
          img.alt = L(pr.name);
        }
      };
      E.texReady([o.fin, 'floor', 'wall', 'boucle', 'brass', 'linen', 'velvet', 'leather', 'marble'].filter(Boolean)).then(go).catch(() => { /* Keep the static concept if rendering fails. */ }); };
    if (io) io.disconnect(); io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { io.unobserve(en.target); draw(en.target); } }), { rootMargin: '200px' }) : null;
    $$('img[data-prod]').forEach(img => {
      if (!img.getAttribute('src')?.startsWith('data:')) io ? io.observe(img) : draw(img);
    });
  }
  E.renderProdImgs = renderImgs;

  /* ---------- Discover (home) ---------- */
  const EXAMPLES = [['ex1', { L: 520, W: 440, layout: 'L', islandOn: true, cabMat: 'm-walnut', counterMat: 'm-quartz', handle: 'h-profile', style: 'contemporary', hidden: { fridge: true, hood: true }, lighting: { pendants: true, plinth: true } }],
    ['ex2', { L: 460, W: 300, layout: 'galley', islandOn: false, cabMat: 'm-lacquer', colour: 'ivory', counterMat: 'm-marble', handle: 'h-knob', style: 'classic', hidden: { fridge: true }, lighting: {} }],
    ['ex3', { L: 560, W: 480, layout: 'U', islandOn: false, cabMat: 'm-fumed', counterMat: 'm-granite', handle: 'h-bar', style: 'minimal', hidden: { fridge: true, hood: true }, coffee: true, lighting: { plinth: true } }]];
  const exProject = o => { const p = E.newProject(); Object.assign(p.room, { L: o.L, W: o.W, H: 270 }); Object.assign(p, o, { draft: false, example: true }); p.answered = { type: true, style: true, materials: true }; p.modules = E.generateLayout(p); return p; };
  ACT.exopen = el => { const ex = EXAMPLES.find(x => x[0] === el.dataset.v); if (!ex) return; E.resetAIProjectContext(); S.fur=null; S.furEdit=null; S.w12s=null; S.undo=[]; S.redo=[]; S.sel=null; S.project = exProject(ex[1]); S.chat = []; E.Agent && E.Agent.greet(); S.chat.push({ id: E.uid('c'), role: 'assistant', src: 'guided', text: t('g4.exampleMsg') }); S.k3 = true; E.go('studio'); };

  const MATS = ['walnut', 'oak', 'marble', 'quartz', 'boucle', 'brass'];
  const homeHero = () => {
    let photos = (S.settings.media || []).filter(m => m.kind === 'hero' && m.data);
    if (!photos.length) photos = (S.settings.media || []).filter(m => m.kind === 'reference' && m.data && m.source && m.licence);
    if (photos.length) {
      const credit = m => m.kind === 'reference' ? t('m7.refCap', { s: m.source, l: m.licence }) : [(m.caption || {})[S.lang], m.completed ? t('w3.completed') : ''].filter(Boolean).join(' · ');
      return `<div class="h4-media photo">${photos.map((m, k) => `<img class="h-slide${k === 0 ? ' on' : ''}" src="${esc(m.data)}" alt="${esc((m.caption || {})[S.lang] || '')}" data-credit="${esc(credit(m))}" aria-hidden="${k !== 0}">`).join('')}</div>
       <div class="hero-meta12"><p class="hero-credit12" id="hero-credit" ${credit(photos[0]) ? '' : 'hidden'}>${esc(credit(photos[0]))}</p>${photos.length > 1 ? `<button type="button" class="hero-toggle12" id="hero-toggle" hidden>${tr('Pause slides','إيقاف الصور مؤقتاً')}</button>` : ''}</div>`;
    }
    return `<div class="h4-media photo" id="concept-hero"><picture><source media="(max-width:650px)" srcset="tex/portrait.webp"><img class="h-slide on" src="tex/kitchen.webp" fetchpriority="high" alt="${S.lang==='ar'?'مطبخ من الجوز والحجر':'Walnut and stone kitchen'}"></picture><small>${concept()}</small></div>`;

  };
  const process=[
    ['Describe your space','صِف مساحتك','Tell us what you need, the size of your room and your budget.','أخبرنا باحتياجاتك وأبعاد الغرفة وميزانيتك.'],
    ['Shape the design','عدّل التصميم','Try finishes, move shelves and open drawers in your editable 3D plan.','جرّب الخامات وحرّك الرفوف وافتح الأدراج في تصميمك ثلاثي الأبعاد.'],
    ['Review with ELKA','راجع مع إلكا','Save your estimate and bring the design to our team for measurements and a final quote.','احفظ التكلفة التقديرية وراجع القياسات والسعر النهائي مع فريقنا.']
  ];
  E.views.welcome = () => `<section class="home4">
    <section class="ws15-release"><b>V15 · ${tr('Workspace 4','مساحة العمل ٤')}</b><p>${tr('Compare distinct kitchen layouts and try three editable wardrobe interiors with realistic vertical lighting.','قارن توزيعات المطابخ المختلفة وجرّب ثلاثة تقسيمات لخزائن الملابس مع إضاءة عمودية واقعية.')}</p><a class="btn sm" href="#studio">${tr('Open studio','افتح الاستوديو')}</a><a class="btn ghost sm" href="#furniture">${tr('Furniture library','مكتبة الأثاث')}</a></section>
    <div class="cover12">${homeHero()}
      <div class="intro12"><p>ELKA.WOODWORKS &nbsp; / &nbsp; ${tr('AMMAN, JORDAN','عمّان، الأردن')}</p>
      <h1>${t('w3.title')}</h1>
      <form id="hAsk"><label for="h-in">${tr('Describe your space','صِف مساحتك')}</label>
      <div><textarea dir="auto" id="h-in" rows="2" maxlength="600" required placeholder="${tr('A walnut kitchen with a stone island, within 7,000 JOD…','مطبخ جوز مع جزيرة حجرية بميزانية ٧٠٠٠ دينار…')}"></textarea>
      <button type="submit">${tr('Start designing','ابدأ التصميم')} <span aria-hidden="true"><svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45"><path d="M2 14 14 2M3 2H14V13"/></svg></span></button></div>
      </form><small id="designMode" role="status" aria-live="polite">${esc(E.AIP?.homeLine?.() || t('ai13.home.off'))}</small> ${(E.AIP?.publicCustomerMode?.() || E.ENV?.mode === "local") ? `<button type="button" class="ai13home-status" data-act="ai13chip" aria-haspopup="dialog">${t('ai14.customer.status')}</button>` : `<a class="ai13home-setup" href="#aisetup">${tr('Gemini setup','إعداد Gemini')}</a>`}</div>
    </div>
    <div class="quick12"><span>${tr('Start with measurements','ابدأ بالقياسات')}</span><div class="elka-start-types" aria-label="${S.lang === 'ar' ? 'نوع المشروع' : 'Project type'}">
        ${[['kitchen','Kitchen','مطبخ'],['wardrobe','Wardrobe','خزانة ملابس'],['custom','Custom furniture','أثاث مخصص']].map(([id,en,ar]) =>
          `<button class="btn ghost" data-act="designStart" data-v="${id}">${S.lang === 'ar' ? ar : en}</button>`).join('')}
      </div></div>
    <section class="gallery12"><div class="ed-head"><div><p>01 &nbsp; / &nbsp; ${tr('COLLECTIONS','المجموعات')}</p><h2>${tr('Room by room','غرفة تلو الأخرى')}</h2></div>
      <a href="#collection">${tr('All collections','كل المجموعات')} <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45"><path d="M2 14 14 2M3 2H14V13"/></svg></a></div>
      <div class="rooms12">${rooms.map(([file,group,en,ar])=>`<a href="#collection" data-act="ccat" data-v="${group}"><img loading="lazy" src="tex/${file}.webp" alt=""><span>${tr(en,ar)} <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45"><path d="M2 14 14 2M3 2H14V13"/></svg></span></a>`).join('')}</div>
      <small>${tr('AI-generated interiors for inspiration. Open a piece to inspect its 3D model.','صور إلهامية مولّدة بالذكاء الاصطناعي. افتح القطعة لمعاينة نموذجها ثلاثي الأبعاد.')}</small>
    </section>
    <section class="finishes12"><div class="ed-head"><div><p>02 &nbsp; / &nbsp; ${tr('MATERIAL LIBRARY','مكتبة الخامات')}</p><h2>${tr('Grain, stone & texture','الخشب والحجر والملمس')}</h2></div>
      <a href="#materials">${tr('Explore finishes','استكشف الخامات')} <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45"><path d="M2 14 14 2M3 2H14V13"/></svg></a></div>
      <div class="swatches12">${MATS.map(k=>`<a href="#materials"><img loading="lazy" src="tex/${k}.jpg" alt="">${t('d4.m.'+k)}</a>`).join('')}</div>
      <small>${t('d4.matNote')}</small></section>
    <section class="process12"><div class="ed-head"><div><p>03 &nbsp; / &nbsp; ${tr('THE DESIGN PROCESS','خطوات التصميم')}</p><h2>${tr('From idea to workshop','من الفكرة إلى الورشة')}</h2></div><a href="#studio">${tr('Open studio','افتح الاستوديو')} <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45"><path d="M2 14 14 2M3 2H14V13"/></svg></a></div>
      <ol>${process.map(([en,ar,d,da],i)=>`<li>0${i+1}<h3>${tr(en,ar)}</h3><p>${tr(d,da)}</p></li>`).join('')}</ol>
      <details><summary>${tr('Explore example kitchen plans','استكشف مخططات مطابخ تجريبية')}</summary><div><div class="ex4">${EXAMPLES.map(([k]) => `<article class="ex4-c"><div><span class="tag ex">${t('g4.exampleBadge')}</span><h3>${t('d4.' + k)}</h3><p class="mute sm">${t('d4.' + k + '.d')}</p><button class="btn ghost sm" data-act="exopen" data-v="${k}">${t('d4.exOpen')}</button></div></article>`).join('')}</div></div>
    </details>
      <p class="help">${t('w3.demoNote')}</p></section>
      <footer class="atelier-end"><b>ELKA.WOODWORKS</b><a href="#inspiration">${tr('Inspiration','إلهام')}</a><a href="#designs">${tr('My designs','تصاميمي')}</a></footer></section>`;
  E.after.welcome = () => {
    const f = $('#hAsk'); f && f.addEventListener('submit', async e => { e.preventDefault(); const v = ($('#h-in').value || '').trim(); if (!v) { $('#h-in').focus(); return; } await E.providerReady; if(!f.isConnected)return; if (E.AI9?.pick() !== 'local' && E.W12UI && E.W12UI.fromText(v)) {
      S.chat.push({id:E.uid('c'),role:'user',text:v}); return;
    } E.go('studio'); if (v && E.Agent) setTimeout(() => E.Agent.send(v), 60); });
    const ta = $('#h-in'); ta && ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event('submit', { cancelable: true })); } });
    const sl = $$('.h4-media .h-slide'), toggle = $('#hero-toggle'), credit = $('#hero-credit');
    clearInterval(E._heroT);
    if (sl.length > 1 && toggle && !E.reducedMotion()) {
      let playing = true;
      const advance = () => {
        if (!document.body.contains(sl[0])) return clearInterval(E._heroT);
        const k = sl.findIndex(x => x.classList.contains('on')), next = sl[(k + 1) % sl.length];
        sl[k].classList.remove('on'); sl[k].setAttribute('aria-hidden', 'true');
        next.classList.add('on'); next.setAttribute('aria-hidden', 'false');
        if (credit) { credit.textContent = next.dataset.credit || ''; credit.hidden = !credit.textContent; }
      };
      const update = () => {
        clearInterval(E._heroT);
        toggle.textContent = playing ? tr('Pause slides','إيقاف الصور مؤقتاً') : tr('Play slides','تشغيل الصور');
        if (playing) E._heroT = setInterval(advance, 6500);
      };
      toggle.hidden = false;
      toggle.addEventListener('click', () => { playing = !playing; update(); });
      update();
    }
    E.providerReady?.then(()=>{const label=$('#designMode'); if(label && E.AIP?.homeLine)label.textContent=E.AIP.homeLine();});
  };
  function reveal() { const els = $$('.reveal:not(.in)'); if (E.reducedMotion() || !('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('in')); return; } const o = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); o.unobserve(en.target); } }), { threshold: 0.08 }); els.forEach(e => o.observe(e)); }
  E.after.inspiration = reveal;
  const afterColl = E.after.collection; E.after.collection = () => { afterColl(); reveal(); };

  /* ---------- Assistance hub ---------- */
  E.views.assist = () => { const co = S.settings.company || {}; const items = [['designer', 'designer', 'as.book'], ['room', 'room', 'as.photos'], ['consult', 'list', 'as.quest'], ['demo', 'play', 'as.demo'], ['quote', 'quote', 'as.quote']];
    return `<section class="band assist4"><div class="page-h"><p class="eyebrow">${t('as.ey')}</p><h1>${t('as.title')}</h1><p class="mute">${t('as.sub')}</p></div>
      <div class="as-grid">${items.map(([r, i, k]) => `<a class="as-c" href="#${r}">${ic(i)}<b>${t(k)}</b><small class="mute">${t(k + '.d')}</small></a>`).join('')}
        ${co.whatsapp || co.phone ? `<a class="as-c" href="${esc(E.waLink ? E.waLink(t('as.waMsg')) : '#designer')}" target="_blank" rel="noopener">${ic('chat')}<b>${t('as.wa')}</b><small class="mute">${esc(co.whatsapp || co.phone)} · ${t('as.wa.d')}</small></a>` : ''}
        <button class="as-c" data-act="drawer">${ic('text')}<b>${t('as.access')}</b><small class="mute">${t('as.access.d')}</small></button></div></section>`; };
  E.ROUTES.push('inspiration', 'assist');

  /* ---------- navigation: five customer destinations ---------- */
  E.NAV5 = [['welcome', 'home', 'nav4.discover'], ['studio', 'spark', 'nav4.designer'], ['collection', 'collection', 'nav4.collections'], ['designs', 'designs', 'nav4.projects']];
  E.NAV5_ACTIVE = { welcome: ['welcome', 'inspiration'], studio: ['studio', 'ai', 'kitchen', 'options', 'furniture', 'consult'], collection: ['collection', 'materials'], designs: ['designs', 'quote'], assist: ['assist', 'designer', 'room', 'demo'] };

  /* ---------- staff: seven areas ---------- */
  const SG = E.staffSG = [['sales', ['overview', 'quotes']], ['design', ['d2020']], ['customers', ['customers']], ['inventory', ['catalogue', 'materials']], ['operations', ['kiosk', 'data']], ['management', ['pricing', 'progress']], ['settings', ['setup', 'company', 'media']]];
  E.staffNav = (tab, TABS) => { const g = SG.find(([, ts]) => ts.includes(tab)) || SG[0];
    return `<nav class="sg4" aria-label="${t('sf.title')}">${SG.map(([k, ts]) => `<button class="${g[0] === k ? 'on' : ''}" data-act="sftab" data-v="${ts[0]}">${t('sg.' + k)}</button>`).join('')}</nav>
      ${g[1].length > 1 ? `<nav class="tabs scroll sub4">${g[1].filter(k => TABS.includes(k)).map(k => `<button class="${tab === k ? 'on' : ''}" data-act="sftab" data-v="${k}">${t('sft.' + k)}</button>`).join('')}</nav>` : ''}`; };
})(window.ELKA);
