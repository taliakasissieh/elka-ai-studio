/* ELKA AI v3 — live design workspace: conversation (left), plan and 3D (centre), selections and estimate (right).
   Replaces the separate AI page and kitchen page (#ai and #kitchen open it). On tablets and phones it uses tabs.
   Every change goes through the deterministic engines; the history keeps earlier versions to restore or compare. */
(function (E) {
  'use strict';
  const S = E.S, t = (k, v) => E.t(k, v), esc = E.esc, ic = (k, c) => E.ic(k, c), ACT = E.ACT, L = o => E.L(o), money = n => E.m(n);
  const $ = s => document.querySelector(s);
  S.wsTab = S.wsTab || 'chat'; S.wsLeft = S.wsLeft || 'chat'; S.wsPane = S.wsPane || { left: true, right: window.innerWidth >= 1600 }; S.redo = S.redo || []; S.k3light = S.k3light || 'day';
  const isK = p => p.type === 'kitchen' || p.type === 'full';

  /* ---------- design history ---------- */
  const snapOf = p => { const c = E.clone(p); delete c.history; return c; };
  E.Hist = {
    ensureBase() { const p = S.project; p.history = p.history || []; if (!p.history.length && p.modules.length && !(E.isDraft && E.isDraft(p))) p.history.push({ id: E.uid('h'), at: Date.now(), label: '', start: true, total: E.quoteOf(p).empty ? 0 : E.quoteOf(p).total, p: snapOf(p) }); },
    push(label) { const p = S.project; this.ensureBase(); const last = p.history[p.history.length - 1]; const tot = E.quoteOf(p).empty ? 0 : E.quoteOf(p).total;
      if (!p.modules.length) return; /* an empty brief is not a design version */
      if (last && JSON.stringify(last.p.modules) === JSON.stringify(p.modules) && last.total === tot && !last.start) return;
      p.history.push({ id: E.uid('h'), at: Date.now(), label: String(label || '').slice(0, 70), total: tot, p: snapOf(p) }); if (p.history.length > 12) p.history.splice(1, 1); },
    get(id) { return (S.project.history || []).find(h => h.id === id); }
  };
  ACT.hrestore = el => { const h = E.Hist.get(el.dataset.id); if (!h) return; if (E.closeModal) E.closeModal(); const hist = S.project.history; E.resetAIProjectContext(); S.fur=null; S.furEdit=null; S.w12s=null; S.project = E.migrateProject(E.clone(h.p)); S.project.history = hist; S.undo = []; S.redo = []; S.sel = null; E.Hist.push(t('h3.restored', { v: h.start ? t('h3.start') : h.label })); E.toast(t('h3.restoredT')); E.Studio.refresh(true); };
  ACT.hcompare = el => {
    const h = E.Hist.get(el.dataset.id); if (!h) return; const a = h.p, b = S.project, A = E.Agent, d = A ? A.diff(A.snap(a), A.snap(b)) : [];
    const card = (p, lab, tot) => `<figure class="cmp3"><figcaption><b>${esc(lab)}</b><span>${tot ? money(tot) : '—'}</span></figcaption>${isK(p) && p.modules.length ? E.planSVG(p, { mini: true, px: 340 }) : ''}</figure>`;
    E.modal(`<h3 class="mdl-t">${t('h3.cmpT')}</h3><div class="cmp3-grid">${card(a, h.start ? t('h3.start') : h.label, h.total)}${card(b, t('h3.now'), E.quoteOf(b).empty ? 0 : E.quoteOf(b).total)}</div>
      ${d.length ? `<div class="diff"><b>${t('h3.changes')}</b><ul>${d.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : `<p class="mute">${t('h3.same')}</p>`}
      <div class="row end"><button class="btn ghost" data-act="mclose">${t('close')}</button><button class="btn" data-act="hrestore" data-id="${h.id}">${t('h3.restore')}</button></div>`);
  };

  /* ---------- pieces ---------- */
  const modeSeg = () => {
    const A = E.Agent, md = A ? A.modeOn() : 'guided', btn = (v, lab, dis) => `<button role="radio" aria-checked="${md === v}" class="${md === v ? 'on' : ''}" data-act="ai-mode" data-v="${v}" ${dis ? 'disabled' : ''}>${t(lab)}</button>`;
    return `<div class="seg sm" role="radiogroup" aria-label="${t('ai.mode')}">${btn('guided', 'ai.guided')}${(E.ENV?.conversation || E.ENV?.mode === 'local') ? btn('local', 'ai.local', !E.CAP.local) : btn('claude', 'ai.claude', !E.CAP.sample)}</div>`;
  };
  const modeLabel = () => { const md = E.Agent ? E.Agent.modeOn() : 'guided'; return md === 'claude' ? 'ai.claudeLabel' : md === 'local' ? 'ai.localLabel' : 'ai.guidedLabel'; };
  const modeNote = () => { const md = E.Agent ? E.Agent.modeOn() : 'guided'; return md === 'claude' ? t('ai.claudeNote') : md === 'local' ? t('ai.localNote', { m: esc((E.CAP.local && E.CAP.local.model) || '') }) : (E.CAP.sample || E.CAP.local ? t('ai.guidedNote') : t('ai.guidedOnly')); };
  function estHead() {
    const p = S.project, q = E.quoteOf(p); if (E.isDraft && E.isDraft(p)) return `<span class="mute eh-none">${t('g4.noPrice')}</span>`; if (q.empty) return `<span class="mute">${t('ws.noEst')}</span>`;
    const pct = p.budget ? Math.min(100, Math.round(q.total / p.budget * 100)) : 0;
    return `<span class="eh-l">${t('k.estimate')}</span><b class="eh-v">${money(q.total)}</b>${E.estimateTag()}${p.budget ? `<span class="eh-bud ${q.total > p.budget ? 'over' : ''}" title="${esc(q.total > p.budget ? t('k.over', { d: money(q.total - p.budget), b: money(p.budget) }) : t('k.within', { b: money(p.budget) }))}"><i style="width:${pct}%"></i></span><span class="eh-b">${q.total > p.budget ? t('ws.over', { d: money(q.total - p.budget) }) : t('ws.within', { d: money(p.budget - q.total) })}</span>` : ''}`;
  }
  function briefHTML() {
    const p = S.project, A = p.answered || {}, ltr = E.ltr, isl = p.modules.find(m => m.type === 'island'), miss = E.NLU ? E.NLU.missing(p) : [];
    const nT = p.modules.filter(m => ['tall', 'coffee'].includes(m.type)).length, nD = p.modules.filter(m => m.type === 'drawer').length;
    const hid = Object.keys(p.hidden || {}).filter(k => p.hidden[k]).map(k => L(E.appl(k).name)), lt = Object.keys(p.lighting || {}).filter(k => p.lighting[k]).map(k => t('g3.l.' + k));
    const ex = [p.modules.some(m => m.type === 'coffee') ? t('mod.coffee') : '', lt.length ? t('g3.d.light') + ': ' + lt.join(', ') : ''].filter(Boolean);
    const cm = E.mat(p.cabMat), tm = E.mat(p.counterMat);
    const rows = [
      ['type', t('s.type'), t('pt.' + p.type), true],
      ['dims', t('s.room'), ltr((p.room.L / 100).toFixed(2) + ' × ' + (p.room.W / 100).toFixed(2) + ' m') + (A.dims ? '' : ` <em>${t('ws.assumed')}</em>`), !!A.dims],
      ['budget', t('s.budget'), p.budget ? money(p.budget) : `<em>${t('ws.notGiven')}</em>`, !!p.budget],
      ['style', t('s.style'), p.style ? t('st.' + p.style) : `<em>${t('ws.notGiven')}</em>`, !!A.style],
      ['materials', t('k.fronts'), esc(L(cm.name)) + (cm.paint && p.colour ? ' · ' + esc(L(E.colour(p.colour).name)) : '') + (A.materials ? '' : ` <em>${t('ws.suggested')}</em>`), !!A.materials],
      isK(p) && tm ? ['top', t('k.tops'), esc(L(tm.name)), true] : null,
      isK(p) ? ['layout', t('s.layout'), t('lay.' + p.layout) + (isl ? ' · ' + (isl.pen ? t('ws.peninsula') : t('mod.island')) + ' ' + ltr(isl.w + ' cm') : ''), true] : null,
      isK(p) ? ['storage', t('s.storage'), t('sto.' + p.storage) + ' · ' + t('ws.counts', { t: nT, d: nD }), true] : null,
      isK(p) ? ['appl', t('s.appliances'), E.APPLIANCES.filter(a => p.appliances[a.id]).map(a => L(a.name)).join(', ') + (hid.length ? ` · <b>${t('ws.hidden', { v: hid.join(', ') })}</b>` : ''), true] : null,
      ex.length ? ['extras', t('ws.extras'), ex.join(' · '), true] : null,
      ['timeline', t('s.timeline'), p.timeline ? t('tl.' + p.timeline) : `<em>${t('ws.notGiven')}</em>`, !!A.timeline]
    ].filter(Boolean);
    return `<div class="brief3"><p class="help">${t('ws.briefHelp')}</p>
      ${miss.length ? `<div class="miss3"><b>${t('ws.missing')}</b><div class="chips tight">${miss.map(k => `<button class="chip sm" data-act="wsask" data-k="${k}">${ic('plus')}${t('ws.ask.' + k + 'L')}</button>`).join('')}</div></div>` : `<p class="fit sm">${ic('check')} ${t('ws.complete')}</p>`}
      <dl>${rows.map(([k, a, b, ok]) => `<div class="${ok ? '' : 'todo'}"><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></div>`;
  }
  ACT.wsask = el => { S.wsLeft = 'chat'; S.wsTab = 'chat'; E.render(); const ta = $('#ai-in'); if (ta) { ta.value = t('ws.ask.' + el.dataset.k); ta.focus(); try { const i = ta.value.indexOf('…'); if (i >= 0) ta.setSelectionRange(i, i + 1); } catch (e) { } } };
  function histHTML() {
    const h = S.project.history || [];
    if (h.length < 2) return `<p class="mute">${t('h3.empty')}</p>`;
    return `<ol class="hist3">${h.slice().reverse().map((x, i) => `<li class="${i === 0 ? 'now' : ''}"><div><b>${esc(x.start ? t('h3.start') : x.label)}</b><span class="mute sm">${new Date(x.at).toLocaleTimeString(S.lang === 'ar' ? 'ar-JO' : 'en-GB', { hour: '2-digit', minute: '2-digit' })} · ${x.total ? money(x.total) : '—'}</span></div>
      ${i === 0 ? `<span class="tag">${t('h3.now')}</span>` : `<div class="row"><button class="btn ghost sm" data-act="hcompare" data-id="${x.id}">${ic('compare')}${t('h3.compare')}</button><button class="btn quiet sm" data-act="hrestore" data-id="${x.id}">${t('h3.restore')}</button></div>`}</li>`).join('')}</ol>`;
  }
  /* suggestions follow the design: they are written so the guided engine understands them in both languages */
  function suggKeys() {
    const p = S.project, q = E.quoteOf(p), out = [], isl = p.modules.find(m => m.type === 'island' && !m.pen);
    if (!isK(p)) return ['s3.kitchen', 's3.bigWard', 's3.options'];
    if (p.budget && !q.empty && q.total > p.budget) out.push('s3.fit');
    out.push(isl ? 's3.bigIsland' : 's3.island');
    if (!(p.hidden || {}).fridge) out.push('s3.hide');
    out.push('s3.storage');
    if (!p.modules.some(m => m.type === 'coffee')) out.push('s3.coffee');
    if (!(p.lighting || {}).plinth) out.push('s3.light');
    out.push('s3.luxury', 's3.cheaper', 's3.layout', 's3.top', 's3.options');
    return out.slice(0, 9);
  }
  const suggHTML = () => suggKeys().map(k => `<button class="chip sm" data-act="ai-ex" data-v="${esc(t(k))}">${esc(t(k))}</button>`).join('');

  function toolsHTML() {
    const p = S.project, k3 = S.k3, walk = !!(E.K3D && E.K3D.isWalk && E.K3D.isWalk()), od = E.K3D && E.K3D.openState ? E.K3D.openState() : {};
    if (!isK(p) || (E.isDraft && E.isDraft(p))) return '';
    return `<div class="ws-tool" role="toolbar" aria-label="${t('ws.tools')}">
      <div class="seg sm" role="tablist"><button role="tab" class="${!k3 ? 'on' : ''}" data-act="k2d" aria-selected="${!k3}">${ic('plan')}${t('k.2d')}</button><button role="tab" class="${k3 ? 'on' : ''}" data-act="k3d" aria-selected="${k3}">${ic('cube')}${t('k.3d')}</button></div>
      <span class="sep"></span>

      ${k3 ? `<span class="sep"></span><div class="seg sm k3views" role="group" aria-label="${t('p3.views')}">${[['auto', 'p3.vAuto'], ['front', 'k.vFront'], ['top', 'k.vTop'], ['eye', 'p3.vEye']].map(([v, l]) => `<button data-act="k3p" data-v="${v}" class="${(v === 'eye') === walk && v === 'eye' ? 'on' : ''}">${t(l)}</button>`).join('')}</div>
        <button class="pro-only ib${walk ? ' on2' : ''}" data-act="k3walk" aria-pressed="${walk}" aria-label="${t('p3.walk')}" title="${t('p3.walk')}"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="13" cy="4" r="2"/><path d="M10 21l2-6 3 3v3M8 12l3-4 4 2 2 3M11 8l-1 5"/></svg></button>
        <button class="pro-only ib${od.doors ? ' on2' : ''}" data-act="k3open" data-v="doors" aria-pressed="${od.doors}" aria-label="${t('p3.doors')}" title="${t('p3.doors')}"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h9v18H4zM13 5l6 2v12l-6 2"/><path d="M10 12h.01"/></svg></button>
        <button class="pro-only ib${od.drawers ? ' on2' : ''}" data-act="k3open" data-v="drawers" aria-pressed="${od.drawers}" aria-label="${t('p3.drawers')}" title="${t('p3.drawers')}"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18v6H3zM5 10v10h14V10M10 7h4M10 15h4"/></svg></button>
        <button class="pro-only ib${S.k3light === 'evening' ? ' on2' : ''}" data-act="wslight" aria-pressed="${S.k3light === 'evening'}" aria-label="${t(S.k3light === 'evening' ? 'ws.day' : 'ws.evening')}" title="${t(S.k3light === 'evening' ? 'ws.day' : 'ws.evening')}">${ic(S.k3light === 'evening' ? 'sun' : 'moon')}</button>
        ` : ''}
      ${E.KLibrary?.hint()||''}
      <span class="grow"></span>
      <details class="ws-more"><summary class="ib" aria-label="${t('ws6.more')}" title="${t('ws6.more')}">${ic('more')}</summary><div class="ws-more-m" role="menu">
        <button role="menuitem" class="pro-only" data-act="kregen">${ic('refresh')}${t('ws.regen')}</button>
        <button role="menuitem" data-act="wsshot">${ic('camera')}${t('ws.shot')}</button>
        <button role="menuitem" data-act="pro7" aria-pressed="${!!S.pro}">${ic('sliders')}${t('pro7.on')}<span class="sw7${S.pro ? ' on' : ''}" aria-hidden="true"></span></button>
        ${k3 ? `<label class="k3q mi pro-only"><span>${t('p3.quality')}</span><select data-k3q aria-label="${t('p3.quality')}">${['auto', 'high', 'lite'].map(q => `<option value="${q}"${E.K3D.getQuality() === q ? ' selected' : ''}>${t('p3.q.' + q)}</option>`).join('')}</select></label>` : ''}</div></details>
      <button class="ib" data-act="wsmax" aria-pressed="${!!S.wsMax}" aria-label="${t(S.wsMax ? 'ws.min' : 'ws.max')}" title="${t(S.wsMax ? 'ws.min' : 'ws.max')}">${ic(S.wsMax ? 'shrink' : 'expand')}</button>
      <button class="btn quiet sm wide-only ws-pt" data-act="wspane" data-v="left" aria-pressed="${S.wsPane.left}" title="${t(S.wsPane.left ? 'ws.hideChat' : 'ws.showChat')}">${ic('chat')}<span>${t('ws6.chat')}</span></button>
      <button class="btn quiet sm wide-only ws-pt" data-act="wspane" data-v="right" aria-pressed="${S.wsPane.right}" title="${t(S.wsPane.right ? 'ws.hideSide' : 'ws.showSide')}">${ic('sliders')}<span>${t('ws6.details')}</span></button></div>`;
  }
  const chipB = (label, act, data, on) => `<button type="button" class="chip sm${on ? ' on' : ''}" data-act="${act}" ${Object.entries(data || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')} aria-pressed="${!!on}">${label}</button>`;
  function sideHTML() {
    const p = S.project, ltr = E.ltr;
    if (E.isDraft && E.isDraft(p)) return `<div class="panel ws-side-empty"><h3>${t('g4.sideT')}</h3><p class="mute">${t('g4.sideD')}</p><div id="kEst"></div><div id="kWarn"></div></div>`;
    if (!isK(p)) return `<div class="est-card" id="kEst"></div><div class="panel"><p>${t('ws.furnSide')}</p><a class="btn" href="#furniture">${t('g.c.furniture')}</a></div>`;
    const counts = {}; p.modules.forEach(m => { const k = E.MOD[m.type].code + m.w; counts[k] = (counts[k] || 0) + 1; });
    const lm = lv => Math.round(p.modules.filter(m => E.MOD[m.type].level === lv && m.type !== 'island').reduce((a, m) => a + m.w, 0)) / 100;
    const drawers = p.modules.reduce((a, m) => a + (m.type === 'drawer' ? 3 : m.type === 'hob' ? 2 : m.type === 'island' ? 3 * Math.max(1, Math.floor(m.w / 60)) : 0), 0);
    const hid = p.hidden || {}, lt = p.lighting || {}, isl = p.modules.some(m => m.type === 'island' && !m.pen);
    return `<div class="est-card" id="kEst"></div>
      <details class="ctl" open><summary>${t('k.finishes')}</summary>${E.matPicker(p)}</details>
      <details class="ctl"><summary>${t('ws.applX')}</summary><div class="chips tight">${E.APPLIANCES.map(a => chipB(L(a.name), 'kappl', { v: a.id }, !!p.appliances[a.id])).join('')}</div>
        <h3 class="sub">${t('ws.integrated')}</h3><div class="chips tight">${chipB(t('ws.hideFridge'), 'wshide', { v: 'fridge' }, !!hid.fridge)}${chipB(t('ws.hideHood'), 'wshide', { v: 'hood' }, !!hid.hood)}</div>
        <h3 class="sub">${t('ws.extras')}</h3><div class="chips tight">${chipB(t('mod.coffee'), 'wscoffee', {}, !!p.coffee)}${chipB(t('g3.l.plinth'), 'wslt', { v: 'plinth' }, !!lt.plinth)}${chipB(t('g3.l.inside'), 'wslt', { v: 'inside' }, !!lt.inside)}${isl ? chipB(t('g3.l.pendants'), 'wslt', { v: 'pendants' }, !!lt.pendants) : ''}</div>
        <label class="check"><input type="checkbox" data-pf="supplyAppliances"${p.supplyAppliances ? ' checked' : ''}><span>${t('k.supply')}</span></label></details>
      <details class="ctl"><summary>${t('ws.layoutRoom')}</summary><div class="chips tight">${['straight', 'L', 'U', 'galley', 'island', 'peninsula'].map(l => chipB(t('lay.' + l), 'klay', { v: l }, p.layout === l)).join('')}</div>
        <div class="grid3"><label class="fld"><span>${t('k.L')}</span><input type="number" inputmode="numeric" step="5" min="150" max="1500" value="${p.room.L}" data-room="L"></label><label class="fld"><span>${t('k.W')}</span><input type="number" inputmode="numeric" step="5" min="150" max="1500" value="${p.room.W}" data-room="W"></label><label class="fld"><span>${t('k.H')}</span><input type="number" inputmode="numeric" step="5" min="200" max="450" value="${p.room.H}" data-room="H"></label></div>
        <h4>${t('s.doors')}</h4>${E.openingsEditor('doors', p)}<h4>${t('s.windows')}</h4>${E.openingsEditor('windows', p)}
        <label class="fld"><span>${t('s.plumbing')}</span><select data-room="plumbing">${['N', 'E', 'S', 'W', 'unknown'].map(w => `<option value="${w}"${p.room.plumbing === w ? ' selected' : ''}>${t(w === 'unknown' ? 'notSure' : 'wall.' + w)}</option>`).join('')}</select></label>
        <h4>${t('s.storage')}</h4><div class="chips tight">${['low', 'medium', 'high'].map(v => chipB(t('sto.' + v), 'ksto', { v }, p.storage === v)).join('')}</div></details>
      <details class="ctl"><summary>${t('ws.cabinets')}</summary><p class="sm">${t('ws.runs', { b: ltr(lm('base') + ' m'), w: ltr(lm('wall') + ' m'), t: p.modules.filter(m => E.MOD[m.type].level === 'tall').length, d: drawers })}</p>
        <div class="sched3">${Object.entries(counts).sort().map(([k, n]) => `<span><b>${esc(k)}</b>${n > 1 ? ' × ' + n : ''}</span>`).join('')}</div>
</details>
      ${E.KLibrary?.html(p)||''}
      <details class="ctl" open><summary>${t('k.checks')}</summary><div id="kWarn" class="warns"></div></details>
      <div class="ws-acts"><button class="btn" data-act="ksave">${t('k.save')}</button><a class="btn ghost" href="#options">${t('g.c.options')}</a><a class="btn ghost" href="#quote">${t('k.quote')}</a><button class="btn ghost" data-act="kspec">${ic('download')}${t('k.spec')}</button><a class="btn quiet" href="#designer">${t('k.designer')}</a></div>`;
  }
  function centreHTML() {
    const p = S.project;
    if (!isK(p)) { const f = S.fur || p.furniture[p.furniture.length - 1]; return `<div class="ws-fig furn">${f ? E.furnSVG(f) : `<p class="mute">${t('ai.noDesign')}</p>`}</div><div class="row center"><a class="btn ghost" href="#furniture">${t('g.c.furniture')}</a></div>`; }
    if (E.isDraft && E.isDraft(p)) return emptyHTML();
    const walk = !!(E.K3D && E.K3D.isWalk && E.K3D.isWalk());
    return `<div class="ws-fig${S.k3 ? ' is3d' : ''}${S.k3 && walk ? ' walking' : ''}"><div class="fig plan${S.k3 ? ' hide' : ''}" id="plan2d"></div><div class="fig v3d${S.k3 ? '' : ' hide'}" id="v3d"></div>
      ${p.example ? `<span class="ex-badge">${t('g4.exampleBadge')}</span>` : ''}
      <button class="fs-btn" data-act="wsmax" aria-label="${t(S.wsMax ? 'ws.min' : 'ws.max')}">${ic(S.wsMax ? 'shrink' : 'expand')}<span>${t(S.wsMax ? 'ws.min' : 'ws.max')}</span></button>
      ${S.k3 ? `<div class="walkpad" role="group" aria-label="${t('p3.walk')}"><button data-walk="f" aria-label="${t('p3.fwd')}">▲</button><button data-walk="l" aria-label="${t('p3.left')}">◀</button><button data-walk="b" aria-label="${t('p3.back')}">▼</button><button data-walk="r" aria-label="${t('p3.right')}">▶</button></div>` : ''}
      <span class="cv-note" id="wsNote">${S.k3 ? t(walk ? 'p3.walkNote' : 'p3.orbitNote') : t('k.2dnote')}</span></div><div id="kSel"></div>`;
  }
  function emptyHTML() {
    const p = S.project, A = p.answered || {}, it = (ok, k) => `<li class="${ok ? 'ok' : ''}">${ok ? ic('check') : '<i></i>'}<span>${t(k)}</span></li>`;
    return `<div class="ws-empty"><div class="we-art" aria-hidden="true"><svg viewBox="0 0 320 180"><defs><linearGradient id="weg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--champ)" stop-opacity=".25"/><stop offset="1" stop-color="var(--champ)" stop-opacity="0"/></linearGradient></defs>
      <path d="M40 150 L160 95 L280 150 L160 175 Z" fill="url(#weg)" stroke="var(--line-strong)" stroke-dasharray="4 5"/><path d="M40 150 V60 L160 15 V95 M280 150 V60 L160 15" fill="none" stroke="var(--line-strong)" stroke-dasharray="4 5"/><circle cx="160" cy="95" r="4" fill="var(--champ)"/></svg></div>
      <h2>${t('g4.emptyT')}</h2><p class="mute">${t('g4.emptyD')}</p>
      <ul class="we-list">${it(A.dims, 'g4.e.dims')}${it(A.style, 'g4.e.style')}${it(A.materials, 'g4.e.mat')}${it(!!p.budget, 'g4.e.budget')}</ul>
      <div class="row wrap center"><button class="btn" data-act="wsask" data-k="dims">${t('g4.e.go')}</button><button class="btn ghost" data-act="example">${t('g4.c.example')}</button><a class="btn quiet" href="#inspiration">${t('g4.c.inspire')}</a></div></div>`;
  }
  const sumLine = () => { const p = S.project; if (!isK(p) || (E.isDraft && E.isDraft(p))) return ''; const isl = p.modules.find(m => m.type === 'island'); return `${t('lay.' + p.layout)}${isl ? ' + ' + (isl.pen ? t('ws.peninsula') : t('mod.island')) : ''} · ${esc(L(E.mat(p.cabMat).name))}${E.mat(p.counterMat) ? ' · ' + esc(L(E.mat(p.counterMat).name)) : ''} · ${E.ltr((p.room.L / 100).toFixed(2) + ' × ' + (p.room.W / 100).toFixed(2) + ' m')}`; };

  /* ---------- the view ---------- */
  function workspaceBar(){
    const p=S.project,ready=isK(p)&&!E.isDraft(p),l=(en,ar)=>S.lang==='ar'?ar:en;
    return `<div class="ws15-access" id="ws15Access"><div class="ws15-brand"><b>ELKA STUDIO</b><small>V15 · ${l('Workspace 3','مساحة العمل ٣')}</small></div><div class="ws15-actions">
      <button type="button" class="btn sm ws15-mode" data-act="pro7" aria-pressed="${!!S.pro}">${S.pro?l('Designer mode','وضع المصمم'):l('Customer mode','وضع العميل')}</button>
      ${ready?`<button class="btn sm" data-act="libopen">${l('Editable library','مكتبة قابلة للتعديل')}</button><button class="btn ghost sm" data-act="kundo" ${S.undo.length?'':'disabled'}>↶ ${t('ws.undo')}</button><button class="btn ghost sm" data-act="kredo" ${S.redo.length?'':'disabled'}>↷ ${t('ws.redo')}</button>`:`<a class="btn sm" href="#collection">${l('Priced collection','المجموعة المسعّرة')}</a>`}
      <a class="btn ghost sm" href="#furniture">${l('Editable furniture','أثاث قابل للتعديل')}</a></div></div>`;
  }
  E.views.studio = () => {
    const p = E.migrateProject(S.project);
    if (p.draft && p.modules.length) p.draft = false; if (E.isDraft(p) && p.answered.dims) { p.draft = false; E.regen('force'); }
    if (S._k3default == null && E.K3D && E.K3D.available && E.K3D.available()) { S._k3default = true; S.k3 = true; }
    if (S._wsRoute !== S.route) { S._wsRoute = S.route; if (S.route === 'kitchen') S.wsTab = 'design'; if (S.route === 'ai') S.wsTab = 'chat'; }
    if (E.Agent) E.Agent.greet(); E.Hist.ensureBase();
    const tab = (k, i) => `<button role="tab" id="wst-${k}" aria-controls="wsp-${k}" aria-selected="${S.wsTab === k}" class="${S.wsTab === k ? 'on' : ''}" data-act="wstab" data-v="${k}">${ic(i)}<span>${t('ws.tab.' + k)}</span></button>`;
    const lt = (k) => `<button role="tab" aria-selected="${S.wsLeft === k}" class="${S.wsLeft === k ? 'on' : ''}" data-act="wsleft" data-v="${k}">${t('ws.left.' + k)}${k === 'hist' && (p.history || []).length > 1 ? ` <span class="cnt">${p.history.length - 1}</span>` : ''}</button>`;
    return `<section class="ws" data-draft="${E.isDraft(p) ? 1 : 0}" data-tab="${S.wsTab}" data-left="${S.wsPane.left ? 1 : 0}" data-right="${S.wsPane.right ? 1 : 0}"${S.wsMax ? ' data-max="1"' : ''}>
      <header class="ws-head"><div class="ws-title"><h1>${t('ws.title')}</h1><span class="ref">${esc(p.ref)}</span>${p.example ? `<span class="tag ex">${t('g4.exampleBadge')}</span>` : ''}</div><div class="ws-est" id="wsEst" aria-live="polite">${estHead()}</div>${modeSeg()}</header>
      ${workspaceBar()}
      <div class="ws-tabs" role="tablist" aria-label="${t('ws.title')}">${tab('chat', 'chat')}${tab('design', 'plan')}${tab('details', 'sliders')}</div>
      <div class="ws-grid">
        <section class="ws-left" id="wsp-chat" role="tabpanel" aria-labelledby="wst-chat">
          <div class="ws-lt seg sm" role="tablist">${lt('chat')}${lt('brief')}${lt('hist')}</div>
          <div class="ws-lp" data-p="chat"${S.wsLeft === 'chat' ? '' : ' hidden'}><details class="ws-note"><summary>${ic('info')}<span>${t(modeLabel())}</span></summary><div class="ws-note-b"><p>${modeNote()}</p><div class="ws-note-seg">${modeSeg()}</div>${E.Voice ? `<p>${t('vo.noteStudio')}</p>` : !E.CAP.dict ? `<p>${t('ai.voiceNote')}</p>` : ''}</div></details>
            ${E.Voice ? E.Voice.modeSwitchHTML('ws-vmode') : ''}
            ${isK(p) && !(E.isDraft && E.isDraft(p)) ? `<button class="ws-mini" data-act="wstab" data-v="design"><img id="wsMiniImg" alt=""><span><b id="wsMiniEst">${E.quoteOf(p).empty ? '' : money(E.quoteOf(p).total)}</b><small>${t('g4.openDesign')}</small></span>${ic('arrow', 'flip')}</button>` : ''}
            <div class="log" id="chatlog" aria-live="polite"></div>
            <div class="sugg" id="wsSugg" aria-label="${t('ws.sugg')}">${suggHTML()}</div>
            <form class="composer" id="aiform"><label class="sr" for="ai-in">${t('ai.placeholder')}</label><textarea id="ai-in" rows="2" maxlength="800" placeholder="${t('ai.placeholder')}"></textarea>
              ${E.Voice ? E.Voice.micHTML() : E.CAP.dict ? `<button type="button" class="ib" id="ai-mic" data-act="ai-mic" aria-label="${t('ai.mic')}">${ic('mic')}</button>` : ''}<a class="ib" href="#room" aria-label="${t('ws.photo')}" title="${t('ws.photo')}">${ic('image')}</a><button class="btn" type="submit" aria-label="${t('ai.send')}">${ic('send', 'flip')}</button></form>
</div>
          <div class="ws-lp" data-p="brief" id="wsBrief"${S.wsLeft === 'brief' ? '' : ' hidden'}>${briefHTML()}</div>
          <div class="ws-lp" data-p="hist" id="wsHist"${S.wsLeft === 'hist' ? '' : ' hidden'}>${histHTML()}</div>
        </section>
        <section class="ws-canvas" id="wsp-design" role="tabpanel" aria-labelledby="wst-design">${toolsHTML()}${centreHTML()}<p class="ws-sum" id="wsSum">${sumLine()}</p></section>
        <aside class="ws-right" id="wsp-details" role="tabpanel" aria-labelledby="wst-details"><div id="wsSide">${sideHTML()}</div></aside>
      </div>
      <button class="ws-peek" id="wsPeek" hidden data-act="wstab" data-v="design">${ic('plan')}${t('ws.peek')}</button>
    </section>`;
  };
  const afterChat = E.after.ai, afterKitchen = E.after.kitchen;
  E.after.studio = () => { requestAnimationFrame(kb); if (afterChat) afterChat(); if (isK(S.project) && !E.isDraft(S.project) && afterKitchen) afterKitchen(); else if (!isK(S.project)) { const ke = $('#kEst'); if (ke) ke.innerHTML = estCardFurn(); } paintMini(); };
  /* phones: when the keyboard opens, the conversation takes the visible area so the input is never covered */
  const vv = window.visualViewport;
  function kb() { if (!vv) return;
    const root=document.documentElement.style;
    root.setProperty('--voice-height',vv.height+'px');
    root.setProperty('--voice-top',vv.offsetTop+'px');
    const ws=$('.ws'), nav=$('.tabbar');
    if(ws && !document.body.classList.contains('kb-open')){
      const bottom=nav?.getBoundingClientRect();
      const end=bottom?.height ? Math.min(innerHeight,bottom.top) : innerHeight;
      ws.style.setProperty('--space',Math.max(320,end-ws.getBoundingClientRect().top)+'px');
    } const ta = document.activeElement, open = ta && ta.id === 'ai-in' && E.inStudio() && vv.height < window.innerHeight * 0.82 && window.innerWidth < 1024;
    document.body.classList.toggle('kb-open', !!open); if (open) { document.documentElement.style.setProperty('--vvh', vv.height + 'px'); document.documentElement.style.setProperty('--vvt', vv.offsetTop + 'px'); const lg = $('#chatlog'); if (lg) lg.scrollTop = lg.scrollHeight; } }
  document.fonts?.ready.then(kb);
  window.addEventListener('load',kb);
  if (vv) { vv.addEventListener('resize', kb); vv.addEventListener('scroll', kb); } document.addEventListener('focusin', () => setTimeout(kb, 250)); document.addEventListener('focusout', () => setTimeout(kb, 250));
  const estCardFurn = () => { const q = E.quoteOf(S.project); return `<div class="est-top"><span>${t('k.estimate')}</span>${E.estimateTag()}</div><div class="est-big">${q.empty ? '—' : money(q.total)}</div>`; };
  E.views.ai = E.views.studio; E.views.kitchen = E.views.studio; E.after.ai = E.after.studio; E.after.kitchen = E.after.studio;

  /* ---------- live refresh without re-rendering the conversation ---------- */
  let peekT = null;
  E.Studio = {
    show(tab) { S.wsTab = tab; if (!E.inStudio()) { E.go('studio'); return; } const ws = $('.ws'); if (ws) { ws.dataset.tab = tab; document.querySelectorAll('.ws-tabs [role=tab]').forEach(b => { const on = b.dataset.v === tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); }); } if (tab === 'design') E.kRefresh(true); const pk = $('#wsPeek'); if (pk) pk.hidden = true; },
    refresh(changed) {
      if (!E.inStudio() || !$('.ws')) return;
      const sd = $('#wsSide'), open = sd ? [...sd.querySelectorAll('details.ctl')].map(d => d.open) : [];
      if (sd) { const sc = sd.parentElement ? sd.parentElement.scrollTop : 0; sd.innerHTML = sideHTML(); [...sd.querySelectorAll('details.ctl')].forEach((d, i) => { if (open[i] != null) d.open = open[i]; }); if (sd.parentElement) sd.parentElement.scrollTop = sc; }
      const tb = $('.ws-tool'); if (tb) tb.outerHTML = toolsHTML();const access=$('#ws15Access');if(access)access.outerHTML=workspaceBar();
      if (isK(S.project)) E.kRefresh(changed !== false); else { const ke = $('#kEst'); if (ke) ke.innerHTML = estCardFurn(); }
      const set = (id, h) => { const el = $(id); if (el) el.innerHTML = h; };
      const ws = $('.ws'); if (ws && ((E.isDraft(S.project) ? 1 : 0) !== +(ws.dataset.draft || 0))) { E.render(); return; }
      paintMini();
      const fig = $('.ws-fig'), walk = !!(E.K3D && E.K3D.isWalk && E.K3D.isWalk()); if (fig) { fig.classList.toggle('walking', !!S.k3 && walk); const nt = $('#wsNote'); if (nt) nt.textContent = S.k3 ? t(walk ? 'p3.walkNote' : 'p3.orbitNote') : t('k.2dnote'); }
      set('#wsEst', estHead()); set('#wsBrief', briefHTML()); set('#wsHist', histHTML()); set('#wsSugg', suggHTML()); set('#wsSum', sumLine());
      const hc = document.querySelector('[data-act=wsleft][data-v=hist]'); if (hc) hc.innerHTML = t('ws.left.hist') + ((S.project.history || []).length > 1 ? ` <span class="cnt">${S.project.history.length - 1}</span>` : '');
      if (changed && S.wsTab === 'chat' && window.matchMedia && matchMedia('(max-width: 1023px)').matches) { const pk = $('#wsPeek'); if (pk) { pk.hidden = false; clearTimeout(peekT); peekT = setTimeout(() => { pk.hidden = true; }, 7000); } }
    }
  };
  ACT.wstab = el => E.Studio.show(el.dataset.v);
  let miniKey = '';
  function paintMini() { const img = $('#wsMiniImg'), est = $('#wsMiniEst'), p = S.project; if (!img || !E.K3D || !E.K3D.thumb || E.isDraft(p)) return; const q = E.quoteOf(p); if (est) est.textContent = q.empty ? '' : money(q.total);
    const key = JSON.stringify([p.layout, p.cabMat, p.counterMat, p.colour, p.modules.length, p.room.L, p.room.W, (p.history || []).length]); if (key === miniKey && img.src) return; miniKey = key;
    setTimeout(() => E.texReady([p.cabMat, p.counterMat, 'floor', 'wall']).then(() => { const u = E.K3D.thumb(p, 240, 150, { ph: 1.0 }); if (u) img.src = u; }), 30); }
  const k3p0 = ACT.k3p; ACT.k3p = el => { if (k3p0) k3p0(el); else E.K3D.preset(el.dataset.v); if (E.inStudio()) E.Studio.refresh(false); };
  ACT.k3walk = () => { S.k3 = true; E.K3D.walk(); E.Studio.refresh(false); };
  ACT.k3open = el => { const k = el.dataset.v, st = E.K3D.openState(); E.K3D.open(k, !st[k]); setTimeout(() => { const tb = $('.ws-tool'); if (tb) tb.outerHTML = toolsHTML(); }, 20); };
  document.addEventListener('change', e => { if (e.target.matches('[data-k3q]')) { E.K3D.quality(e.target.value); try { localStorage.setItem('elka.k3q', e.target.value); } catch (x) { } } });
  try { const q = localStorage.getItem('elka.k3q'); if (q && E.K3D) setTimeout(() => E.K3D.quality(q), 0); } catch (x) { }
  /* walk pad: press and hold to move */
  let wT = 0; const wStop = () => { clearInterval(wT); wT = 0; };
  document.addEventListener('pointerdown', e => { const b = e.target.closest('[data-walk]'); if (!b) return; e.preventDefault(); const d = b.dataset.walk, step = () => { if (d === 'f') E.K3D.move(0.12); else if (d === 'b') E.K3D.move(-0.12); else E.K3D.turn(d === 'l' ? 0.07 : -0.07); }; step(); wStop(); wT = setInterval(step, 50); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => document.addEventListener(ev, wStop));
  ACT.wsleft = el => { S.wsLeft = el.dataset.v; document.querySelectorAll('.ws-lp').forEach(x => { x.hidden = x.dataset.p !== S.wsLeft; }); document.querySelectorAll('.ws-lt [role=tab]').forEach(b => { const on = b.dataset.v === S.wsLeft; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); }); if (S.wsLeft === 'chat' && E.Agent) E.Agent.paint(); };
  ACT.wspane = el => { const k = el.dataset.v; S.wsPane[k] = !S.wsPane[k]; if (!S.wsPane.left && !S.wsPane.right && k === 'left') S.wsPane.right = true; const ws = $('.ws'); if (ws) { ws.dataset.left = S.wsPane.left ? 1 : 0; ws.dataset.right = S.wsPane.right ? 1 : 0; } E.Studio.refresh(false); };
  ACT.wsmax = () => { S.wsMax = !S.wsMax; const ws = $('.ws'); if (ws) { if (S.wsMax) ws.dataset.max = '1'; else delete ws.dataset.max; } document.body.classList.toggle('ws-maxed', !!S.wsMax); E.Studio.refresh(false); };
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.wsMax && E.inStudio() && !document.querySelector('#modal:not([hidden])')) ACT.wsmax(); });
  ACT.wslight = () => { S.k3light = S.k3light === 'evening' ? 'day' : 'evening'; E.Studio.refresh(true); };
  ACT.wsshot = () => {
    const p = S.project, name = 'ELKA-' + p.ref + (S.k3 ? '-3D.jpg' : '-plan.svg');
    if (S.k3) { const u = E.K3D.snapshot(); if (!u) { E.toast(t('ws.shotFail')); return; } const bin = atob(u.split(',')[1]), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); E.saveFile(name, new Blob([a], { type: 'image/jpeg' })); }
    else { const svg = E.planSVG(p, { px: 1600, label: t('k.plan') }).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"').replace(/var\(--[a-z0-9-]+\)/g, v => ({ 'var(--floor)': '#f3ede2', 'var(--wallc)': '#2b2724', 'var(--ink)': '#1f1c19', 'var(--mute)': '#665d53', 'var(--line-strong)': '#8a7a66', 'var(--champ)': '#b08d5b', 'var(--appl)': '#3b3936', 'var(--on-appl)': '#e9e4da', 'var(--on-wal)': '#f6efe2', 'var(--glass)': '#cfe2ea', 'var(--grid)': '#e7ddcc', 'var(--bg)': '#f6f1e7', 'var(--err)': '#9c2e22' })[v] || '#888'); E.saveFile(name, svg); }
  };
  // A single cabinet geometry history handler owns both stacks.
  function travelKitchen(from, to) {
    const stack=S[from]||[], other=S[to]||(S[to]=[]);
    if (!stack.length || E.Agent?.busy?.()) return false;
    const before=E.kitchenHistorySnapshot(S.project,true);
    if(!E.kitchenHistoryRestore(stack[stack.length-1]))return false;
    stack.pop();other.push(before);if(other.length>40)other.shift();S.sel=null;
    S.aiContextEpoch=(S.aiContextEpoch||0)+1;S.libPlacement=null;
    // A pending proposal belongs to the pre-history state, not the restored design.
    if(S.aiPending){const m=S.chat.find(x=>x.id===S.aiPending.msgId);if(m?.confirm)m.confirm.done='superseded';S.aiPending=null;E.Agent?.paint?.();}
    if(E.inStudio()&&$('.ws'))E.Studio.refresh(true);else{E.kRefresh();E.render();}
    return true;
  }
  ACT.kundo=()=>travelKitchen('undo','redo');
  ACT.kredo=()=>travelKitchen('redo','undo');
  document.addEventListener('keydown',e=>{
    if(!(e.ctrlKey||e.metaKey)||e.altKey||e.defaultPrevented||e.target?.closest?.('input,textarea,select,[contenteditable=true]')||document.querySelector('#modal:not([hidden]),#vo:not([hidden])')||!E.inStudio()||!isK(S.project)||E.W12UI?.active?.())return;
    const key=e.key.toLowerCase(), redo=key==='y'||(key==='z'&&e.shiftKey);
    if(key!=='z'&&key!=='y')return;
    if((redo?ACT.kredo():ACT.kundo()))e.preventDefault();
  });
  /* controls that used to re-render the whole page now refresh in place, so the conversation stays put */
  const inPlace = (name, fn) => { const f0 = ACT[name]; ACT[name] = el => { if (!E.inStudio()) return f0 && f0(el); E.historyKitchenEdit(()=>fn(el)); E.Hist.push(el.textContent.trim()); E.Studio.refresh(true); }; };
  inPlace('kappl', el => { const p = S.project, v = el.dataset.v; p.appliances[v] = !p.appliances[v]; p.answered.appliances = true; E.regen(); });
  inPlace('ksto', el => { S.project.storage = el.dataset.v; S.project.answered.storage = true; E.regen(); });
  inPlace('klay', el => { const p = S.project; p.layout = el.dataset.v; if (!['straight', 'L', 'galley'].includes(p.layout)) p.islandOn = false; E.regen('force'); });
  inPlace('wshide', el => { const p = S.project, k = el.dataset.v; p.hidden = p.hidden || {}; p.hidden[k] = !p.hidden[k]; });
  inPlace('wscoffee', () => { const p = S.project; p.coffee = !p.coffee; E.regen('force'); if (p.coffee && !p.modules.some(m => m.type === 'coffee')) { p.coffee = false; E.regen('force'); E.toast(t('g3.coffeeNoRoom')); } });
  inPlace('wslt', el => { const p = S.project, k = el.dataset.v; p.lighting = Object.assign({}, p.lighting); p.lighting[k] = !p.lighting[k]; });
  const add0 = ACT.kadd; ACT.kadd = el => { add0(el); if (E.inStudio()) { E.Hist.push(t('mod.' + el.dataset.v)); E.Studio.refresh(true); } };
  const regen0 = ACT.kregen; ACT.kregen = el => { regen0(el); if (E.inStudio()) E.Studio.refresh(true); };
})(window.ELKA);
