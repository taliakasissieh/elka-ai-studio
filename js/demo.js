/* ELKA AI — customer demonstration mode.
   A guided showcase of the whole journey with a FICTIONAL customer: natural description → instant design →
   3D → conversational changes → three options → preliminary quotation → hand-off to an ELKA designer.
   It runs the real engines offline (guided assistant), and restores the visitor's own project on exit. */
'use strict';
(function (E) {
  const S = E.S, t = E.t, L = E.L, esc = E.esc, ACT = E.ACT, $ = E.$;
  const money = n => E.m(n);
  const STEPS = ['intro', 'describe', 'plan', 'view3d', 'change', 'luxury', 'options', 'apply', 'fit', 'quote', 'proposal', 'handoff'];
  const MSG3 = { en: 'Make it more luxurious, but keep it under 10,000 JOD.', ar: 'خليه أفخم، بس أقل من 10,000 دينار.' };
  const FITM = { doorW: 82, doorH: 205, hallW: 100, turn: false, stairs: true, stairW: 95, stairH: 210, stairTurn: true }; /* fictional home */
  const MSG1 = { en: "I'd like a warm, modern kitchen with an island. The room is about 4.2 by 5 metres, and I love walnut cabinets with cream stone countertops. My budget is around 9,000 JOD.", ar: 'بدي مطبخ مودرن دافي مع جزيرة. الغرفة تقريباً 4.2 في 5 متر، وبحب خزائن الجوز مع سطح حجري كريمي. ميزانيتي حوالي 9000 دينار.' };
  const MSG2 = { en: 'Lovely. Can you add more storage and make the cabinets olive green?', ar: 'حلو كثير. ممكن تزيد التخزين وتخلّي لون الخزائن زيتوني؟' };
  const Demo = E.Demo = {
    start() {
      if (S.demo) return;
      S.demo = { i: 0, play: false, done: {}, timer: 0, saved: { project: S.project, chat: S.chat, aiMode: S.aiMode, k3: S.k3, sel: S.sel, fur:S.fur,furEdit:S.furEdit,w12s:S.w12s,undo:S.undo,redo:S.redo } };
      E.resetAIProjectContext(); S.fur=null; S.furEdit=null; S.w12s=null; S.undo=[]; S.redo=[]; S.sel=null; S.project = E.newProject(); Object.assign(S.project.customer, { name: t('dm.cust'), consent: true }); S.project.answered.consent = true; S.chat = []; S.aiMode = 'guided';
    },
    stop() { if (!S.demo) return; clearTimeout(S.demo.timer); const sv = S.demo.saved; E.resetAIProjectContext(); Object.assign(S,sv); S.demo = null; },
    async upTo(i) { for (let j = 0; j <= i; j++) await run(j); }
  };
  async function run(i) {
    const d = S.demo; if (!d || d.done[i]) return; d.done[i] = true; const k = STEPS[i];
    if (k === 'describe') d.m1 = await E.Agent.send(MSG1[S.lang] || MSG1.en, { force: 'guided' });
    if (k === 'change') d.m2 = await E.Agent.send(MSG2[S.lang] || MSG2.en, { force: 'guided' });
    if (k === 'luxury') d.m3 = await E.Agent.send(MSG3[S.lang] || MSG3.en, { force: 'guided' });
    if (k === 'apply') { const O = E.makeOptions(S.project); d.before = E.total(S.project); E.applyOption(O.list[1].cfg); d.applied = O.list[1]; }
  }
  const chatPane = (m, userText) => `<div class="demo-chat"><div class="msg me"><p class="pre">${esc(userText)}</p></div>${m ? E.Agent.bubble(m) : ''}</div>`;
  const estCard = () => { const p = S.project, q = E.quoteOf(p); return `<div class="est-card"><div class="est-top"><span>${t('k.estimate')}</span>${E.estimateTag()}</div><div class="est-big">${money(q.total)}</div>${p.budget ? `<span class="sm">${q.total > p.budget ? t('k.over', { d: money(q.total - p.budget), b: money(p.budget) }) : t('k.within', { b: money(p.budget) })}</span>` : ''}</div>`; };
  function pane(k) {
    const p = S.project, d = S.demo;
    if (k === 'intro') return `<div class="demo-intro"><div class="demo-art">${E.heroSVG()}</div><ul class="plain ticks">${[1, 2, 3, 4].map(i => `<li>${t('dm.pt' + i)}</li>`).join('')}</ul></div>`;
    if (k === 'describe') return `${chatPane(d.m1, MSG1[S.lang] || MSG1.en)}<div class="demo-mini">${E.planSVG(p, { mini: true, px: 320 })}</div>`;
    if (k === 'plan') return `<div class="demo-split"><div class="demo-plan fig" id="demoPlan"></div>${estCard()}</div>`;
    if (k === 'view3d' || k === 'apply') return `<div class="demo-split"><div class="fig v3d" id="demo3d"></div><div>${estCard()}${k === 'apply' && d.applied ? `<p class="note">${t('dm.appliedNote', { a: money(d.before), b: money(d.applied.total) })}</p>` : ''}</div></div>`;
    if (k === 'change') return `${chatPane(d.m2, MSG2[S.lang] || MSG2.en)}<div class="fig v3d short" id="demo3d"></div>`;
    if (k === 'luxury') return `${chatPane(d.m3, MSG3[S.lang] || MSG3.en)}<div class="fig v3d short" id="demo3d"></div>`;
    if (k === 'fit') { const sp = E.prod('DEMO-F-1101') || E.cfg.products.find(x => x.cat === 'living') || E.cfg.products[0]; if (!sp) return ''; const r = E.FitRoute ? E.FitRoute.check(sp, FITM) : null; return `<div class="demo-fit"><h3>${esc(L(sp.name))}</h3><p class="mute">${E.Inv ? esc(E.Inv.text(sp)) : ''}</p><p class="help">${t('dm.fitHome')}</p>${r ? `<p class="fr-all ${r.overall}"><b>${t('fr.all.' + r.overall)}</b></p><ul class="plain fr-rows">${r.rows.filter(x => x.st !== 'unknown' || x.k === 'door').map(x => `<li class="${x.st}"><b>${t('fr.' + x.k)}</b> — ${t('fr.st.' + x.st, { g: Math.abs(x.gap || 0) })}${x.turn ? ' ' + t('fr.turnNote') : ''}</li>`).join('')}</ul>${r.item.src === 'product' ? `<p class="note">${t('fr.noPkg')}</p>` : ''}` : ''}<p class="help">${t('fr.note')}</p></div>`; }
    if (k === 'proposal') return E.Proposal ? `<div class="paper demo-quote"><style>${E.Proposal.CSS}</style>${E.Proposal.doc(p, { imgs: [] })}</div>` : '';
    if (k === 'options') return E.optionsHTML(p, true);
    if (k === 'quote') return `<div class="paper demo-quote">${E.quoteDoc(p, E.quoteOf(p), { status: 'draft' })}</div>`;
    if (k === 'handoff') return `<ol class="handoff">${['h1', 'h2', 'h3', 'h4'].map(h => `<li><b>${t('dm.' + h)}</b><span>${t('dm.' + h + '.d')}</span></li>`).join('')}</ol><div class="row wrap"><button class="btn" data-act="dmexit" data-r="kitchen">${t('dm.try')}</button><button class="btn ghost" data-act="dmgo" data-i="0">${t('dm.again')}</button></div>`;
    return '';
  }
  E.views.demo = () => {
    Demo.start(); const d = S.demo, k = STEPS[d.i];
    return `<section class="band demo"><div class="page-h row between wrap"><div><h1>${t('dm.title')}</h1><p class="mute">${t('dm.sub')}</p></div><span class="tag demo">${t('dm.fictional')}</span></div>
      <div class="demo-grid"><aside class="demo-narr panel"><span class="mute sm">${t('dm.step', { n: d.i + 1, total: STEPS.length })}</span><h2>${t('dm.' + k + '.t')}</h2><p>${t('dm.' + k + '.d')}</p>
        <div class="dots-row" role="tablist">${STEPS.map((s, i) => `<button class="dotb${i === d.i ? ' on' : ''}${i < d.i ? ' past' : ''}" data-act="dmgo" data-i="${i}" aria-label="${t('dm.step', { n: i + 1, total: STEPS.length })}"></button>`).join('')}</div>
        <div class="row wrap"><button class="btn ghost" data-act="dmgo" data-i="${Math.max(0, d.i - 1)}" ${d.i ? '' : 'disabled'}>${E.ic('left', 'flip')}${t('back')}</button>${d.i < STEPS.length - 1 ? `<button class="btn" data-act="dmgo" data-i="${d.i + 1}">${t('dm.next')}${E.ic('right', 'flip')}</button>` : ''}
        <button class="btn quiet" data-act="dmplay">${d.play ? t('dm.pause') : t('dm.play')}</button></div><button class="link" data-act="dmexit" data-r="welcome">${t('dm.exit')}</button></aside>
      <div class="demo-pane panel" id="demoPane">${pane(k)}</div></div></section>`;
  };
  E.after.demo = () => {
    const d = S.demo; if (!d) return; const k = STEPS[d.i], p = S.project;
    const pl = $('#demoPlan'); if (pl) pl.innerHTML = E.planSVG(p, { px: pl.clientWidth || 600, pxh: pl.clientHeight || 400, triangle: true });
    const h = $('#demo3d'); if (h) { if (E.K3D.mount(h)) { E.K3D.preset('corner'); E.K3D.build(p); } else h.innerHTML = `<div class="nogl"><p>${t('k.no3d')}</p></div>`; }
    if (k === 'options') E.fillThumbs();
    clearTimeout(d.timer); if (d.play && d.i < STEPS.length - 1) d.timer = setTimeout(() => ACT.dmgo({ dataset: { i: d.i + 1 } }), 8000);
  };
  ACT.dmgo = async el => { const d = S.demo; if (!d) return; const i = E.clamp(+el.dataset.i, 0, STEPS.length - 1); if (i === 0 && d.i === STEPS.length - 1) { Demo.stop(); Demo.start(); } else await Demo.upTo(i); if(!S.demo)return; S.demo.i = i; if (i === STEPS.length - 1) S.demo.play = false; E.render(); };
  ACT.dmplay = () => { const d = S.demo; d.play = !d.play; E.render(); };
  ACT.dmexit = el => { Demo.stop(); E.go(el.dataset.r || 'welcome'); };
})(window.ELKA);
