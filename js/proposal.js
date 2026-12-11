/* ELKA AI V6 — the branded design proposal (English or Arabic, print-ready as a PDF).
   It is assembled only from the live design and the pricing engine. Until an authorised ELKA staff member
   approves the matching quotation it is marked "preliminary" on every page; the cabinet schedule is a concept
   schedule, never a cutting list; delivery and installation dates are never promised here. */
(function (E) {
  'use strict';
  const S = E.S, t = (k, v) => E.t(k, v), L = o => E.L(o), esc = E.esc, money = n => E.m(n), ACT = E.ACT, ic = (k, c) => E.ic(k, c);
  const isK = p => (p.type === 'kitchen' || p.type === 'full') && p.modules.length;
  const P = E.Proposal = {};
  const fmt = at => new Date(at || Date.now()).toLocaleDateString(S.lang === 'ar' ? 'ar-JO' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const rec = p => S.records.find(r => r.kind === 'quote' && r.pid === p.id && !r.demo);
  P.status = p => { const r = rec(p); return r && r.status === 'approved' ? { ok: true, by: r.approvedBy || '', at: r.approvedAt || r.updated || r.created, no: r.no } : { ok: false, no: r ? r.no : '' }; };

  /* 3D views, rendered by the same real-time engine the customer used (not photographs) */
  const shots = p => {
    if (!E.K3D || !E.K3D.thumb || !E.K3D.available || !E.K3D.available() || !isK(p)) return [];
    const R = { L: p.room.L / 100, W: p.room.W / 100 }, out = [];
    try { const a = E.K3D.thumb(p, 960, 600, { r: Math.max(R.L, R.W) * 1.25 + 1.1, tx: R.L / 2, ty: 1.0, tz: R.W / 2 + 0.2 }); if (a) out.push(a); } catch (e) { }
    try { const b = E.K3D.thumb(p, 960, 600, { r: Math.max(R.L, R.W) * 0.9 + 0.6, tx: R.L / 2, ty: 1.2, tz: R.W / 2, ph: 1.32 }); if (b) out.push(b); } catch (e) { }
    return out;
  };
  const concept = p => {
    const c = E.mat(p.cabMat), tp = E.mat(p.counterMat), lay = isK(p) ? t('lay.' + p.layout) : t('pt.' + p.type);
    const parts = [t('pp.c.lead', { st: t('st.' + p.style), lay, fr: L(c.name) + (c.paint && p.colour ? ' · ' + L(E.colour(p.colour).name) : '') })];
    if (isK(p) && tp && tp.use.includes('top')) parts.push(t('pp.c.top', { v: L(tp.name) }));
    parts.push(t('pp.c.hd', { v: L(E.handle(p.handle).name) }));
    const lt = Object.keys(p.lighting || {}).filter(k => p.lighting[k]); if (lt.length) parts.push(t('pp.c.light', { v: lt.map(k => t('o6.l.' + (k === 'inCabinet' ? 'inside' : k))).join(', ') }));
    if (isK(p)) parts.push(t('pp.c.room', { l: p.room.L, w: p.room.W, h: p.room.H }));
    return parts.join(' ');
  };
  const swatch = (label, id, col) => { const m = E.mat(id); if (!m) return ''; return `<figure class="pp-sw"><i style="${E.swatchStyle(id, col || '')}"></i><figcaption><b>${esc(label)}</b><span>${esc(L(m.name))}</span>${m.dur ? `<span class="mute">${t('pp.dur', { n: m.dur })}${m.maint ? ' · ' + esc(L(m.maint)) : ''}</span>` : ''}</figcaption></figure>`; };
  const schedule = p => {
    const runs = {}; p.modules.forEach(m => { (runs[m.run || '—'] = runs[m.run || '—'] || []).push(m); });
    let n = 0; return `<table class="tbl pp-sched"><thead><tr><th>#</th><th>${t('pp.s.unit')}</th><th>${t('pp.s.run')}</th><th class="num">${t('pp.s.w')}</th><th class="num">${t('pp.s.d')}</th></tr></thead><tbody>${Object.keys(runs).map(r => runs[r].sort((a, b) => (a.x + a.y) - (b.x + b.y)).map(m => `<tr><td>${++n}</td><td>${esc(t('mod.' + m.type))}</td><td>${esc(r)}</td><td class="num">${E.ltr(m.w + ' cm')}</td><td class="num">${E.ltr((m.d || 60) + ' cm')}</td></tr>`).join('')).join('')}</tbody></table>`;
  };

  P.doc = (p, opts) => {
    const q = E.quoteOf(p), c = S.settings.company, st = P.status(p), imgs = (opts && opts.imgs) || [], alt = E.alternatives(p), pre = !st.ok;
    const terms = (c.terms || '').trim() ? c.terms.split('\n').filter(Boolean).map(esc) : [t('qt.t1')].concat(E.isOfficial('prices') ? [] : [t('qt.t2')], [t('qt.t3'), t('qt.t4')]);
    const mark = pre ? `<p class="pp-mark">${t('pp.mark')}</p>` : '';
    const page = (cls, h, body) => `<section class="pp-page ${cls}">${mark}${h ? `<h2>${h}</h2>` : ''}${body}</section>`;
    const pages = [];
    pages.push(`<section class="pp-page pp-cover">${mark}<header class="doc-h">${E.logoHTML(true)}</header><p class="pp-kicker">${esc(c.name || 'ELKA')} · ${t('pp.title')}</p><h1>${esc(t('pp.for', { v: (p.customer && p.customer.consent && p.customer.name) ? p.customer.name : t('anon') }))}</h1>
      ${imgs[0] ? `<figure class="pp-hero"><img src="${imgs[0]}" alt=""><figcaption>${t('pp.renderNote')}</figcaption></figure>` : isK(p) ? `<figure class="pp-hero plan">${E.planSVG(p, { px: 620 })}</figure>` : ''}
      <dl class="dl pp-meta"><dt>${t('q.ref')}</dt><dd>${esc(p.ref)}</dd><dt>${t('pp.date')}</dt><dd>${fmt()}</dd><dt>${t('pp.statusL')}</dt><dd>${st.ok ? t('pp.approved', { by: esc(st.by), no: esc(st.no) }) : t('pp.prelim')}</dd><dt>${t('pp.total')}</dt><dd class="num"><b>${money(q.total)}</b></dd></dl></section>`);
    pages.push(page('', t('pp.h.concept'), `<p class="pp-lede">${esc(concept(p))}</p>${p.notes ? `<blockquote>${esc(p.notes)}</blockquote>` : ''}
      ${imgs[1] ? `<figure><img src="${imgs[1]}" alt=""><figcaption>${t('pp.renderNote')}</figcaption></figure>` : ''}`));
    if (isK(p)) pages.push(page('', t('pp.h.plan'), `<figure class="pp-plan">${E.planSVG(p, { px: 720 })}<figcaption>${t('q.prevNote')}</figcaption></figure>`));
    pages.push(page('', t('pp.h.mats'), `<div class="pp-mood">${swatch(t('k.fronts'), p.cabMat, p.colour)}${isK(p) ? swatch(t('k.tops'), p.counterMat) : ''}<figure class="pp-sw"><i class="hd"></i><figcaption><b>${t('k.handles')}</b><span>${esc(L(E.handle(p.handle).name))}</span></figcaption></figure></div><p class="help">${t('pp.matNote')}</p>`));
    if (isK(p)) pages.push(page('', t('pp.h.sched'), `<p class="help">${t('pp.schedNote')}</p>${schedule(p)}`));
    pages.push(page('', t('pp.h.price'), `${E.linesTable(q, false)}<p class="help">${pre ? t('q.banner') : t('pp.priceOk')}</p>`));
    pages.push(page('', t('pp.h.up'), `<table class="tbl"><thead><tr><th>${t('pp.u.opt')}</th><th>${t('pp.u.what')}</th><th class="num">${t('pp.total')}</th></tr></thead><tbody>
      <tr><td>${t('o.budget')}</td><td>${t('pp.u.budget')}</td><td class="num">${money(alt.budget)}</td></tr><tr><td><b>${t('pp.u.cur')}</b></td><td>${esc(concept(p).split('. ')[0])}</td><td class="num"><b>${money(q.total)}</b></td></tr><tr><td>${t('o.premium')}</td><td>${t('pp.u.premium')}</td><td class="num">${money(alt.premium)}</td></tr></tbody></table>`));
    pages.push(page('', t('pp.h.deliv'), `<ul class="plain"><li>${t('pp.d.survey')}</li><li>${t('pp.d.dates')}</li><li>${t('pp.d.install')}</li></ul><h3>${t('q.terms')}</h3><ul class="plain">${terms.map(x => `<li>${x}</li>`).join('')}</ul>`));
    pages.push(page('pp-sign', t('pp.h.approve'), `${pre ? `<p class="banner">${t('pp.gate')}</p>` : `<p class="banner ok">${t('pp.approved', { by: esc(st.by), no: esc(st.no) })}</p>`}
      <div class="pp-sigs"><div><span>${t('pp.sig.cust')}</span><i></i><small>${t('pp.sig.date')}</small></div><div><span>${t('pp.sig.elka')}</span><i></i><small>${t('pp.sig.date')}</small></div></div>
      <p class="mute sm">${[c.name, c.address, c.phone, c.email, c.website, c.instagram].filter(Boolean).map(esc).join(' · ')}</p>`));
    return `<article class="doc proposal" lang="${S.lang}">${pages.join('')}</article>`;
  };

  P.CSS = `.proposal .pp-page{page-break-after:always;break-after:page;padding:28px 0;position:relative}.proposal .pp-page:last-child{page-break-after:auto}
    .pp-mark{position:absolute;inset-inline-end:0;top:6px;font-size:12px;color:#9a4b2a;border:1px solid #9a4b2a;padding:2px 8px;margin:0}
    .pp-cover h1{font-family:Marcellus,'Reem Kufi',serif;font-size:40px;line-height:1.08;letter-spacing:-.015em;margin:8px 0 20px;max-width:18ch}.pp-kicker{font-size:14px;color:#5f574f;margin:24px 0 0}
    .pp-hero img,.proposal figure img{width:100%;height:auto;display:block}.proposal figcaption{font-size:13px;color:#5f574f;margin-top:6px}.pp-hero.plan svg,.pp-plan svg{width:100%;height:auto}
    .pp-lede{font-size:18px;line-height:1.55;max-width:62ch}.pp-mood{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:20px}.pp-sw{margin:0}.pp-sw i{display:block;aspect-ratio:1;border-radius:2px;background:#e1d5c1}.pp-sw i.hd{background:linear-gradient(90deg,#e1d5c1 46%,#8f6e3b 46% 54%,#e1d5c1 54%)}
    .pp-sw figcaption{display:flex;flex-direction:column;gap:2px;font-size:14px}.pp-sched td,.pp-sched th{padding:6px 8px}.num{font-variant-numeric:tabular-nums;text-align:end}
    .pp-sigs{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin:40px 0}.pp-sigs i{display:block;border-bottom:1px solid #3a3530;height:56px}.pp-sigs small{color:#5f574f}
    @media print{.pp-page{padding:0}}`;

  E.views.proposal = () => {
    const p = S.project; if (!E.hasDesign(p)) return `<section class="band"><div class="page-h"><h1>${t('pp.title')}</h1></div><div class="empty-big"><p>${t('q.empty')}</p><a class="btn" href="#kitchen">${t('opt.kitchen')}</a></div></section>`;
    const st = P.status(p);
    return `<section class="band"><div class="page-h row between wrap"><div><h1>${t('pp.title')}</h1><p class="mute">${st.ok ? t('pp.approved', { by: esc(st.by), no: esc(st.no) }) : t('pp.sub')}</p></div>
      <div class="row wrap"><button class="btn" data-act="ppDl">${ic('download')}${t('pp.dl')}</button><button class="btn ghost" data-act="ppLang">${S.lang === 'ar' ? 'English' : 'العربية'}</button><a class="btn quiet" href="#quote">${t('q.title')}</a></div></div>
      ${st.ok ? '' : `<p class="note">${t('pp.gate')}</p>`}<style>${P.CSS}</style><div class="paper" id="ppBody">${P.doc(p, { imgs: [] })}</div><p class="help">${t('pp.pdfNote')}</p></section>`;
  };
  if (E.ROUTES && !E.ROUTES.includes('proposal')) E.ROUTES.push('proposal');
  const after0 = E.after.proposal;
  E.after.proposal = () => { if (after0) after0(); const p = S.project; if (!E.hasDesign(p) || !E.texReady) return; E.texReady([p.cabMat, p.counterMat, 'floor', 'wall']).then(() => { const imgs = shots(p), b = document.getElementById('ppBody'); if (imgs.length && b && location.hash.indexOf('proposal') >= 0) b.innerHTML = P.doc(p, { imgs }); }); };
  ACT.ppDl = () => { const p = S.project; const go = imgs => E.saveFile('ELKA-proposal-' + p.ref + '-' + S.lang + '.html', E.standalone(t('pp.title') + ' ' + p.ref, `<style>${P.CSS}</style>` + P.doc(p, { imgs }))); (E.texReady ? E.texReady([p.cabMat, p.counterMat, 'floor', 'wall']) : Promise.resolve()).then(() => go(shots(p))).catch(() => go([])); };
  ACT.ppLang = () => E.setLang(S.lang === 'en' ? 'ar' : 'en');
})(window.ELKA);
