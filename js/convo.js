/* ELKA AI — conversation layer: empty project start, assumptions, visual cards inside messages
   (before/after images with price change, design preview, layout proposals with confirm buttons, products, swatches, styles). */
(function (E) {
  'use strict';
  const S = E.S, t = (k, v) => E.t(k, v), esc = E.esc, ic = (k, c) => E.ic(k, c), ACT = E.ACT, L = o => E.L(o), money = n => E.m(n);
  const $ = s => document.querySelector(s);

  /* ---------- empty start ---------- */
  E.isDraft = p => !!(p && p.draft && !(p.modules && p.modules.length));
  const WANT = /\b(?:show me|let me see|generate|draw|design it|go ahead|create|start designing|preview|surprise me)\b|اعرض|ارسم|صمم|ابدأ|وريني|خليني اشوف|خليني أشوف|جهز/i;
  function prefs(p) {
    const out = [];
    if (p.style) out.push(t('st.' + p.style)); if (p.answered.materials) { out.push(L(E.mat(p.cabMat).name)); if (E.mat(p.counterMat)) out.push(L(E.mat(p.counterMat).name)); }
    if (p.islandOn || p.layout === 'island') out.push(t('mod.island')); if ((p.hidden || {}).fridge) out.push(t('g3.d.hidden')); if (p.coffee) out.push(t('mod.coffee'));
    if ((p.lighting || {}).plinth) out.push(t('g3.d.light')); if (p.storage === 'high') out.push(t('sto.high')); if (p.budget) out.push(money(p.budget));
    return out;
  }
  function assumptions(p, roomAssumed) {
    const A = p.answered, a = [];
    if (roomAssumed) a.push(t('g4.a.room', { v: E.ltrT((p.room.L / 100).toFixed(2) + ' × ' + (p.room.W / 100).toFixed(2) + ' m') }));
    if (!A.ceiling) a.push(t('g4.a.ceiling', { h: p.room.H }));
    if (!A.layout) a.push(t('g4.a.layout', { v: t('lay.' + p.layout) }));
    if (!A.materials) a.push(t('g4.a.mat', { a: L(E.mat(p.cabMat).name), b: E.mat(p.counterMat) ? L(E.mat(p.counterMat).name) : '' }));
    if (!A.appliances) a.push(t('g4.a.appl'));
    if (p.room.plumbing === 'unknown' || !A.plumbing) a.push(t('g4.a.plumb'));
    if (!(E.isOfficial && E.isOfficial('prices'))) a.push(t('g4.a.prices'));
    return a;
  }
  E.Draft = {
    settle(s, p, ctx) {
      if (p.answered.dims || WANT.test(s)) {
        const roomAssumed = !p.answered.dims; p.draft = false; if (!p.modules.length) E.regen('force');
        const as = assumptions(p, roomAssumed); E._card = { type: 'design' };
        const r = [t(roomAssumed ? 'g4.readyAssumed' : 'g4.ready')]; if (as.length) r.push(t('g4.assume') + '\n' + as.map(x => '• ' + x).join('\n'));
        const ch = roomAssumed ? [['ask', 'dims', t('ws.ask.dimsL')]] : []; /* the design card already offers 3D and the three options */
        return { reply: r, chips: ch };
      }
      p.modules = []; p.draft = true; const pr = prefs(p);
      return { reply: [pr.length ? t('g4.gotIt', { v: pr.join(' · ') }) : t('g4.hello'), t('g4.needDims')], chips: [['ask', 'dims', t('ws.ask.dimsL')], ['say', t('g4.s.example'), t('g4.c.example')], ['go', 'inspiration', t('g4.c.inspire')]] };
    }
  };
  E.ltrT = v => v; /* plain text inside chat bubbles; bubbles escape their text */

  /* ---------- example project, always labelled ---------- */
  E.loadExample = () => {
    const p = E.newProject(); Object.assign(p.room, { L: 480, W: 420, H: 270 }); Object.assign(p, { draft: false, example: true, style: 'contemporary', cabMat: 'm-walnut', counterMat: 'm-quartz', handle: 'h-profile', layout: 'L', islandOn: true, hidden: { fridge: true, hood: true }, lighting: { plinth: true, pendants: true } });
    p.answered = { type: true, style: true, materials: true }; p.modules = E.generateLayout(p); E.resetAIProjectContext(); S.fur=null;S.furEdit=null;S.w12s=null;S.sel=null;S.undo=[];S.redo=[]; S.project = p; S.chat = []; if (E.Agent) E.Agent.greet();
    S.chat.push({ id: E.uid('c'), role: 'assistant', src: 'guided', text: t('g4.exampleMsg') }); E.go('studio');
  };
  ACT.example = () => E.loadExample();

  /* ---------- cards attached to assistant messages ---------- */
  const CP = E._cardP = E._cardP || {}, TH = E._th = E._th || {};
  E.Cards = {
    attach(m, before) {
      const p = S.project; if (!(p.type === 'kitchen' || p.type === 'full') || E.isDraft(p)) return;
      const hist = p.history || [], prev = hist[hist.length - 1];
      if (m.card && m.card.type === 'opts' && E._opt4) { CP[m.id] = { opts: E._opt4 }; return; }
      if (m.card && m.card.type === 'proposal' && E._propData) { CP[m.id] = { prop: E._propData, b: E.clone(p) }; E._propData = null; return; }
      if (m.card && m.card.type === 'design') { CP[m.id] = { b: E.clone(p) }; m.card.total = E.total(p); return; }
      if (m.diff && m.diff.length && p.modules.length) { const bq = prev ? prev.total : 0; m.card = { type: 'change', before: bq, after: E.total(p), prevId: prev && prev.id }; CP[m.id] = { a: prev ? prev.p : null, b: E.clone(p) }; }
    }
  };
  const latestChange = () => { for (let i = S.chat.length - 1; i >= 0; i--) { const c = S.chat[i]; if (c.card && c.card.type === 'change') return c.id; } return null; };
  const budgetLine = tot => { const b = S.project.budget; if (!b || !tot) return ''; return `<span class="mc-bud ${tot > b ? 'over' : 'ok'}">${tot > b ? t('ws.over', { d: money(tot - b) }) : t('ws.within', { d: money(b - tot) })}</span>`; };
  E.msgCards = m => {
    let h = '';
    const c = m.card, live = CP[m.id];
    if (c && c.type === 'change' && live) {
      const d = c.after - c.before, sign = d > 0 ? '+' : d < 0 ? '−' : '±';
      h += `<div class="mcard3"><div class="mc-imgs">${live.a ? `<figure><img data-th="${m.id}:a" alt="${esc(t('g4.before'))}"><figcaption>${t('g4.before')}</figcaption></figure><span class="mc-arr" aria-hidden="true">${ic('arrow', 'flip')}</span>` : ''}<figure><img data-th="${m.id}:b" alt="${esc(t('g4.after'))}"><figcaption>${t('g4.after')}</figcaption></figure></div>
        <div class="mc-price"><span class="mc-l">${t('k.estimate')}</span><b>${money(c.after)}</b>${c.before ? `<span class="mc-d ${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${sign} ${money(Math.abs(d))}</span>` : ''}${budgetLine(c.after)}</div>
        ${m.undone ? `<p class="mute sm">${t('g4.undone')}</p>` : m.kept || latestChange() !== m.id ? '' : `<div class="mc-act"><button class="btn sm" data-act="cardkeep" data-id="${m.id}">${ic('check')}${t('g4.keep')}</button><button class="btn ghost sm" data-act="cardundo" data-id="${m.id}">${ic('undo')}${t('g4.undo')}</button><button class="btn quiet sm" data-act="ai-chip" data-k="k3" data-v="">${ic('cube')}${t('g4.view3d')}</button></div>`}</div>`;
    }
    if (c && c.type === 'design' && live) h += `<div class="mcard3 big"><img data-th="${m.id}:b" alt="${esc(t('g4.preview'))}"><div class="mc-price"><span class="mc-l">${t('g4.prelim')}</span><b>${money(c.total)}</b>${E.estimateTag ? E.estimateTag() : ''}${budgetLine(c.total)}</div>
      <div class="mc-act"><button class="btn sm" data-act="ai-chip" data-k="k3" data-v="">${ic('cube')}${t('g4.view3d')}</button><a class="btn ghost sm" href="#options">${t('g.c.options')}</a></div></div>`;
    if (c && c.type === 'proposal' && live) { const pp = live.prop, pt = E.total(Object.assign(E.clone(S.project), { layout: pp.layout, modules: pp.modules, islandOn: pp.islandOn })), cur = E.total(S.project), d = pt - cur;
      h += `<div class="mcard3 big"><img data-th="${m.id}:p" alt="${esc(t('lay.' + pp.layout))}"><div class="mc-price"><span class="mc-l">${t('lay.' + pp.layout)}</span><b>${money(pt)}</b><span class="mc-d ${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${d > 0 ? '+' : d < 0 ? '−' : '±'} ${money(Math.abs(d))}</span></div>
        ${m.done ? `<p class="mute sm">${t(m.done === 'apply' ? 'g4.applied' : 'g4.kept')}</p>` : `<div class="mc-act"><button class="btn sm" data-act="propapply" data-id="${m.id}">${ic('check')}${t('g4.apply')}</button><button class="btn ghost sm" data-act="ai-chip" data-k="say" data-v="${esc(t('s3.layout'))}">${t('g4.another')}</button><button class="btn quiet sm" data-act="propkeep" data-id="${m.id}">${t('g4.keepMine')}</button></div>`}</div>`; }
    if (c && c.type === 'opts' && live) { const cur = E.total(S.project);
      h += `<div class="ocards3">${live.opts.map(o => { const d = o.total - cur; return `<article class="ocard3"><img data-th="${m.id}:o${o.id}" alt="${esc(t('o4.name.' + o.id))}"><div><b>${t('o4.name.' + o.id)}</b><span class="mute sm">${t('lay.' + o.q.layout)}${o.q.modules.some(x => x.type === 'island' && !x.pen) ? ' + ' + t('mod.island') : ''}</span>
        <span class="mc-price"><b>${money(o.total)}</b><span class="mc-d ${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${d > 0 ? '+' : d < 0 ? '−' : '±'} ${money(Math.abs(d))}</span></span></div><button class="btn sm" data-act="o4apply" data-v="${o.id}">${t('o4.choose')}</button></article>`; }).join('')}</div>
        <div class="mc-act"><a class="btn ghost sm" href="#options">${t('g4.compareAll')}</a></div><p class="mute sm">${t('o4.note')}</p>`; }
    if (m.products && m.products.length) h += `<div class="pcards3">${m.products.map(id => { const pr = E.prod(id); if (!pr) return ''; return `<article class="pcard3"><img data-pth="${esc(id)}" alt="${esc(L(pr.name))}"><div><b>${esc(L(pr.name))}</b><span class="mute sm">${E.ltr ? E.ltr(pr.dims.w + ' × ' + pr.dims.d + ' × ' + pr.dims.h + ' cm') : ''}</span><span>${money(pr.price)}${pr.unit === 'unit' ? '' : ' / ' + esc(pr.unit)}</span></div><div class="row"><button class="btn ghost sm" data-act="pview3" data-id="${esc(id)}">${t('g4.details')}</button></div></article>`; }).join('')}<p class="help">${t('g4.renderNote')}</p></div>`;
    return h;
  };
  E.chipsHTML = m => `<div class="chips tight">${m.chips.map(c => { const [k, v, lab] = c, a = `data-act="ai-chip" data-k="${esc(k)}" data-v="${esc(v)}"`;
    if ((k === 'top' || k === 'cab') && E.mat(v)) return `<button class="chip sm swc" ${a}><span class="sw-dot" style="${E.swatchStyle ? E.swatchStyle(v) : ''}"></span>${esc(lab)}</button>`;
    if (k === 'col' && E.colour(v)) return `<button class="chip sm swc" ${a}><span class="sw-dot" style="background:${esc(E.colour(v).hex || '#ccc')}"></span>${esc(lab)}</button>`;
    if (k === 'style' && E.STYLES && E.STYLES[v]) { const st = E.STYLES[v]; return `<button class="stc" ${a}><span class="stc-pal">${[st.cab, st.top, st.acc].map(x => `<i style="${E.mat(x) && E.swatchStyle ? E.swatchStyle(x, x === st.cab ? st.colour : '') : 'background:' + esc(x)}"></i>`).join('')}</span><b>${esc(lab)}</b></button>`; }
    return `<button class="chip sm" ${a}>${esc(lab)}</button>`; }).join('')}</div>`;

  /* thumbnails are drawn after the message appears, once the textures are ready */
  let thQ = 0;
  function paintThumbs() {
    thQ = 0; const imgs = [...document.querySelectorAll('img[data-th]:not([src]), img[data-pth]:not([src])')]; if (!imgs.length || !E.K3D || !E.K3D.thumb) return;
    E.texReady().then(() => imgs.forEach(img => {
      const pk = img.dataset.pth; if (pk) { if (!TH['p:' + pk]) { const pr = E.prod(pk), k = E.prodKind ? E.prodKind(pr) : null; TH['p:' + pk] = k ? E.K3D.productThumb(k.k, k.o, 480, 360) : ''; } if (TH['p:' + pk]) img.src = TH['p:' + pk]; return; }
      const [id, w] = img.dataset.th.split(':'), key = img.dataset.th, live = CP[id]; if (!live) return;
      if (!TH[key]) { let proj = w === 'a' ? live.a : live.b; if (w === 'p') proj = Object.assign(E.clone(live.b), { layout: live.prop.layout, modules: live.prop.modules, islandOn: live.prop.islandOn });
        if (w && w[0] === 'o' && live.opts) { const o = live.opts.find(x => x.id === w.slice(1)); proj = o ? o.q : null; } if (!proj) return;
        const big = img.closest('.big'); TH[key] = E.K3D.thumb(proj, big ? 720 : 360, big ? 400 : 220, { ph: 1.0 }); }
      if (TH[key]) img.src = TH[key];
    }));
  }
  new MutationObserver(() => { if (!thQ) thQ = setTimeout(paintThumbs, 60); }).observe(document.documentElement, { childList: true, subtree: true });

  const msgById = id => S.chat.find(c => c.id === id);
  ACT.cardkeep = el => { const m = msgById(el.dataset.id); if (m) { m.kept = true; E.Agent.paint(); } };
  ACT.cardundo = el => { const m = msgById(el.dataset.id), live = m && CP[m.id]; if (!live || !live.a || live.a.id!==S.project.id) return; const hist = S.project.history; S.project = E.migrateProject(E.clone(live.a)); S.project.history = hist; m.undone = true; E.Hist.push(t('g4.undoneH')); E.Agent.paint(); E.Studio && E.Studio.refresh(true); };
  ACT.propapply = el => { const m = msgById(el.dataset.id), live = m && CP[m.id]; if (!live) return; const p = S.project; E.Hist.ensureBase(); E.pushUndo(); Object.assign(p, { layout: live.prop.layout, modules: live.prop.modules, islandOn: !!live.prop.islandOn, manual: false }); m.done = 'apply'; E.Hist.push(t('lay.' + p.layout)); E.Agent.paint(); E.Studio && E.Studio.refresh(true); };
  ACT.propkeep = el => { const m = msgById(el.dataset.id); if (m) { m.done = 'keep'; E.Agent.paint(); } };
  ACT.pview3 = el => { if (E.openProduct) E.openProduct(el.dataset.id); else E.go('collection'); };

  /* ---------- product questions in conversation: answer only from the catalogue ---------- */
  const PROD_RX = [['living', /sofa|couch|settee|armchair|lounge chair|coffee table|كنب|كنبة|صوفا|كرسي استرخاء|طاولة قهوة/i], ['dining', /dining|sideboard|طاولة طعام|سفرة|بوفيه|كراسي طعام/i], ['bedroom', /\bbeds?\b|bedside|سرير|كومودينو/i], ['wardrobe', /wardrobe|closet|خزانة ملابس|دولاب/i], ['tv', /tv unit|media wall|وحدة تلفاز|تلفزيون/i], ['shelving', /bookcase|shelving|مكتبة|رفوف/i], ['office', /\bdesk\b|office|مكتب/i]];
  E.prodSearch = s => { const hit = PROD_RX.find(([, rx]) => rx.test(s)); if (!hit) return null; return E.cfg.products.filter(p => p.cat === hit[0]).slice(0, 3).map(p => p.id); };
  E.prodKind = pr => {
    if (!pr) return null; const byId = { 'DEMO-K-101': ['base', 60], 'DEMO-K-102': ['drawer', 80], 'DEMO-K-103': ['corner', 100], 'DEMO-K-104': ['sink', 90], 'DEMO-K-201': ['wall', 60], 'DEMO-K-202': ['glass', 80], 'DEMO-K-301': ['tall', 60], 'DEMO-K-302': ['oven', 60], 'DEMO-K-401': ['island', 240], 'DEMO-K-402': ['island', 180],
      'DEMO-F-501': ['wardrobe', 240], 'DEMO-F-502': ['wardrobe', 300, { sliding: true }], 'DEMO-F-601': ['tv', 240], 'DEMO-F-602': ['tv', 300, { media: true }], 'DEMO-F-701': ['bookcase', 120], 'DEMO-F-801': ['sideboard', 200, { fluted: true }], 'DEMO-F-901': ['desk', 160], 'DEMO-F-1001': ['bedside'], 'DEMO-A-01': ['cutlery'],
      'DEMO-F-1101': ['sofa', 220], 'DEMO-F-1102': ['armchair', 86, { fab: 'velvet' }], 'DEMO-F-1103': ['coffee', 120], 'DEMO-F-1201': ['table', 200, { fin: 'm-oak' }], 'DEMO-F-1202': ['chair', 50, { fab: 'leather', leg: 'wood', fin: 'm-oak' }], 'DEMO-F-1301': ['bed', 180, { fab: 'linen' }] }[pr.id];
    const byCat = { base: 'base', wall: 'wall', tall: 'tall', island: 'island', wardrobe: 'wardrobe', tv: 'tv', shelving: 'bookcase', living: 'sofa', dining: 'sideboard', office: 'desk', bedroom: 'bed', accessory: 'cutlery' }[pr.cat] || 'base';
    const k = byId ? byId[0] : byCat, w = byId && byId[1] || (pr.dims && pr.dims.w) || 60, fin = (pr.mats || []).find(m => E.TEXF[m]) || (pr.mats || [])[0] || 'm-walnut';
    return { k, o: Object.assign({ w, fin }, byId && byId[2] || {}) };
  };
})(window.ELKA);
