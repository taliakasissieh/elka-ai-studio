/* ELKA AI v4 — My Projects: one dashboard for the current project (requirements, room, inspiration, revisions,
   materials, favourites, estimate, quotations, appointment requests, status), above the saved records. */
(function (E) {
  'use strict';
  const S = E.S, t = (k, v) => E.t(k, v), esc = E.esc, ic = (k, c) => E.ic(k, c), L = o => E.L(o), money = n => E.m(n);
  const v0 = E.views.designs;
  const STAGES = ['brief', 'design', 'estimate', 'saved', 'request'];
  E.views.designs = () => {
    const p = E.migrateProject(S.project), q = E.quoteOf(p), mine = S.records.filter(r => r.session === S.session), A = p.answered || {}, draft = E.isDraft && E.isDraft(p);
    const quotes = mine.filter(r => r.kind === 'quote'), reqs = mine.filter(r => r.kind === 'request' || r.kind === 'lead'), designs = mine.filter(r => r.kind === 'design');
    const stage = reqs.length ? 4 : designs.length || quotes.length ? 3 : !q.empty ? 2 : !draft ? 1 : 0;
    const req = [['s.room', A.dims ? E.ltr((p.room.L / 100).toFixed(2) + ' × ' + (p.room.W / 100).toFixed(2) + ' × ' + (p.room.H / 100).toFixed(2) + ' m') : t('ws.notGiven')], ['s.budget', p.budget ? money(p.budget) : t('ws.notGiven')], ['s.style', p.style ? t('st.' + p.style) : t('ws.notGiven')], ['s.layout', draft ? '—' : t('lay.' + p.layout)], ['s.timeline', p.timeline ? t('tl.' + p.timeline) : t('ws.notGiven')]];
    const favs = S.favs.map(E.prod).filter(Boolean), extras = (p.extras || []).map(x => [E.prod(x.pid), x.qty]).filter(x => x[0]);
    return `<section class="band pj4"><div class="page-h"><p class="eyebrow">${t('nav4.projects')}</p><h1>${t('pj.title')}</h1><p class="mute">${S.kiosk ? t('d.subKiosk') : t('pj.sub')}</p></div>
      <div class="pj-head panel"><div><span class="mute sm">${t('d.current')} · ${esc(p.ref)}${p.example ? ' · ' + t('g4.exampleBadge') : ''}</span><h2>${t('pt.' + p.type)}${p.style ? ' · ' + t('st.' + p.style) : ''}</h2>
        <ol class="pj-stages">${STAGES.map((k, i) => `<li class="${i < stage ? 'done' : i === stage ? 'now' : ''}"><span>${i < stage ? ic('check') : i + 1}</span>${t('pj.st.' + k)}</li>`).join('')}</ol></div>
        <div class="pj-est">${q.empty ? `<span class="mute">${t('g4.noPrice')}</span>` : `<span class="mute sm">${t('k.estimate')}</span><b>${money(q.total)}</b>${E.estimateTag()}`}<div class="row wrap"><a class="btn" href="#studio">${t('pj.open')}</a><button class="btn ghost" data-act="ksave" ${draft ? 'disabled' : ''}>${t('d.save')}</button></div></div></div>
      <div class="pj-grid">
        <article class="panel"><h3>${t('pj.req')}</h3><dl class="dl">${req.map(([k, v]) => `<dt>${t(k)}</dt><dd>${v}</dd>`).join('')}</dl><a class="link" href="#studio">${t('pj.editReq')}</a></article>
        <article class="panel"><h3>${t('pj.design')}</h3>${draft ? `<p class="mute">${t('g4.emptyD')}</p>` : `<div class="pj-art">${E.planSVG(p, { mini: true, px: 300 })}</div><p class="sm">${esc(L(E.mat(p.cabMat).name))}${E.mat(p.counterMat) ? ' · ' + esc(L(E.mat(p.counterMat).name)) : ''}</p>`}
          <p class="mute sm">${t('pj.revs', { n: Math.max(0, (p.history || []).length - 1) })}</p><div class="row wrap"><a class="btn ghost sm" href="#options">${t('g.c.options')}</a><a class="btn ghost sm" href="#quote">${t('k.quote')}</a></div></article>
        <article class="panel"><h3>${t('pj.insp')}</h3>${p.inspiration ? `<p>${t('in.' + p.inspiration)}</p>` : `<p class="mute">${t('pj.noInsp')}</p>`}${(S.photos || []).length ? `<div class="pj-photos">${S.photos.slice(0, 4).map(ph => `<img src="${esc(ph.url)}" alt="">`).join('')}</div>` : ''}<div class="row wrap"><a class="btn ghost sm" href="#inspiration">${t('pj.browseInsp')}</a><a class="btn quiet sm" href="#room">${t('ws.photo')}</a></div></article>
        <article class="panel"><h3>${t('pj.favs')}</h3>${favs.length ? `<ul class="pj-list">${favs.slice(0, 6).map(f => `<li><button class="lnk" data-act="popen" data-id="${esc(f.id)}">${esc(L(f.name))}</button><span>${money(f.price)}</span></li>`).join('')}</ul>` : `<p class="mute">${t('pj.noFavs')}</p>`}
          ${extras.length ? `<h4>${t('pj.extras')}</h4><ul class="pj-list">${extras.map(([f, n]) => `<li><span>${esc(L(f.name))} × ${n}</span><span>${money(f.price * n)}</span></li>`).join('')}</ul>` : ''}<a class="link" href="#collection">${t('d4.seeAll')}</a></article>
        <article class="panel"><h3>${t('pj.quotes')}</h3>${quotes.length ? `<ul class="pj-list">${quotes.map(r => `<li><span>${esc(r.no || r.id)}</span><span class="tag">${t('st.' + r.status) !== 'st.' + r.status ? t('st.' + r.status) : esc(r.status || '')}</span></li>`).join('')}</ul>` : `<p class="mute">${t('pj.noQuotes')}</p>`}<a class="btn ghost sm" href="#quote">${t('k.quote')}</a></article>
        <article class="panel"><h3>${t('pj.appts')}</h3>${reqs.length ? `<ul class="pj-list">${reqs.map(r => `<li><span>${new Date(r.updated || r.created).toLocaleDateString(S.lang === 'ar' ? 'ar-JO' : 'en-GB')}</span><span class="tag">${esc(r.status || '')}</span></li>`).join('')}</ul>` : `<p class="mute">${t('pj.noAppts')}</p>`}<a class="btn ghost sm" href="#designer">${t('as.book')}</a><p class="help">${t('pj.apptNote')}</p></article>
      </div></section>` + v0().replace(/^<section class="band">[\s\S]*?<h2 class="sec-t">/, '<section class="band pj-saved"><h2 class="sec-t">');
  };
})(window.ELKA);
