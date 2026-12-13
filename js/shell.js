/* ELKA AI v3 — application shell: header, menu drawer, phone tab bar, home page, brand imagery,
   accessibility preferences and data migration. Loaded after app.js; overrides the header and the home view. */
(function (E) {
  'use strict';
  const S = E.S, t = (k, v) => E.t(k, v), esc = E.esc, ic = (k, c) => E.ic(k, c), ACT = E.ACT;
  const $ = s => document.querySelector(s);

  Object.assign(E.IC, {
    menu: '<path d="M4 7h16M4 12h16M4 17h10"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>',
    home: '<path d="M4 11l8-6 8 6v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
    expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', shrink: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>', sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
    history: '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5"/><path d="M4 4v4.5h4.5M12 8v4l3 2"/>', chat: '<path d="M5 5h14v10H9l-4 4z"/>',
    cube: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>', plan: '<path d="M4 4h16v16H4z"/><path d="M4 10h7v10M11 4v3"/>',
    redo: '<path d="M15 5l4 4-4 4"/><path d="M19 9H9a5 5 0 0 0 0 10h3"/>', refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
    spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>', ruler: '<path d="M3 17L17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>',
    image: '<path d="M4 5h16v14H4z"/><path d="M4 16l5-5 4 4 3-3 4 4"/><circle cx="15.5" cy="9" r="1.5"/>', text: '<path d="M4 7V5h16v2M9 19h6M12 5v14"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>', play: '<path d="M7 5l12 7-12 7z"/>', compare: '<path d="M4 5h7v14H4zM13 5h7v14h-7z"/>'
  });

  /* ---------- data migration (v2 -> v3); old saved designs keep working ---------- */
  E.SCHEMA = 3;
  E.migrateProject = p => {
    if (!p || typeof p !== 'object') return p;
    p.hidden = p.hidden && typeof p.hidden === 'object' ? p.hidden : {}; p.lighting = p.lighting && typeof p.lighting === 'object' ? p.lighting : {};
    if (p.coffee == null) p.coffee = false; if (p.islandOn == null) p.islandOn = false;
    p.asked = p.asked || {}; p.answered = p.answered || {}; p.history = Array.isArray(p.history) ? p.history.slice(-12) : []; p.furniture = p.furniture || []; p.extras = p.extras || [];
    p.schema = E.SCHEMA; return p;
  };
  const apply0 = E.applySettings;
  E.applySettings = s => { apply0(s); const st = S.settings; st.media = Array.isArray(st.media) ? st.media.filter(m => m && /^data:image\//.test(m.data || '')) : []; st.schema = E.SCHEMA; };

  /* ---------- accessibility preferences (per device) ---------- */
  const A11Y_KEY = 'elka.a11y';
  E.a11y = (() => { try { return Object.assign({ size: 'm', motion: 'auto' }, JSON.parse(localStorage.getItem(A11Y_KEY) || '{}')); } catch (e) { return { size: 'm', motion: 'auto' }; } })();
  const applyA11y = () => { const d = document.documentElement; d.dataset.size = E.a11y.size; d.dataset.motion = E.a11y.motion; try { localStorage.setItem(A11Y_KEY, JSON.stringify(E.a11y)); } catch (e) { } };
  applyA11y();
  E.reducedMotion = () => E.a11y.motion === 'reduce' || (E.a11y.motion === 'auto' && window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  ACT.a11ysize = el => { E.a11y.size = el.dataset.v; applyA11y(); E.render(); if (!$('#drawer').hidden) openDrawer(); };
  ACT.a11ymotion = () => { E.a11y.motion = E.reducedMotion() ? 'normal' : 'reduce'; applyA11y(); if (!$('#drawer').hidden) openDrawer(); };

  /* ---------- navigation ---------- */
  const navL = r => { const k = 'nav3.' + r, v = t(k); return v !== k ? v : t('nav.' + r); };
  const PRIMARY = ['studio', 'furniture', 'options', 'collection', 'materials', 'designs'];
  const GROUPS = [['nav4.discover', ['welcome', 'inspiration']], ['nav4.designer', ['studio', 'options', 'furniture', 'consult']], ['nav4.collections', ['collection', 'materials']], ['nav4.projects', ['designs', 'quote']], ['nav4.assist', ['assist', 'designer', 'room', 'demo']]];
  const TABBAR = [['welcome', 'home'], ['studio', 'spark'], ['collection', 'collection'], ['designs', 'designs']];
  const NAV_IC = { inspiration: 'image', assist: 'designer', studio: 'spark', furniture: 'furniture', options: 'compare', consult: 'list', collection: 'collection', materials: 'materials', room: 'room', designs: 'designs', quote: 'quote', designer: 'designer', demo: 'play', welcome: 'home' };
  const active = r => E.NAV5_ACTIVE && E.NAV5_ACTIVE[r] ? E.NAV5_ACTIVE[r].includes(S.route) : r === 'studio' ? E.inStudio() : S.route === r;
  const nav5 = () => E.NAV5 || PRIMARY.map(r => [r, NAV_IC[r] || 'arrow', 'nav3.' + r]);
  E.renderTop = () => {
    const h = $('#top'); if (!h) return;
    const kiosk = S.kiosk, other = S.lang === 'en' ? 'ar' : 'en';
    h.innerHTML = `<div class="top3"><a class="brand" href="#welcome" id="brand" aria-label="ELKA AI">${E.logoHTML()}</a>
      <nav class="nav3" aria-label="${t('nav.label')}">${nav5().map(([r, , k]) => `<a href="#${r}"${active(r) ? ' class="on" aria-current="page"' : ''}>${t(k)}</a>`).join('')}</nav>
      <div class="tools3">${!E.inStudio() ? `<a class="btn sm cta3" href="#studio">${ic('spark')}<span>${t('w3.cta')}</span></a>` : ''}
        <button class="lang3" data-act="lang" lang="${other}" aria-label="${other === 'ar' ? 'العربية' : 'English'}">${other === 'ar' ? 'العربية' : 'English'}</button>
        ${kiosk ? `<button class="btn sm" data-act="assist">${t('k.assist')}</button>` : `<a class="staff3${S.route === 'staff' ? ' on' : ''}" href="#staff" aria-label="${t('nav.staff')}">${ic('lock')}<span>${t('nav.staff')}</span></a><claude-share></claude-share>`}
        <button class="menu3" data-act="drawer" aria-haspopup="dialog" aria-expanded="false" aria-controls="drawer">${ic('menu')}<span>${t('g3.menu')}</span></button></div></div>`;
    const rb = $('#ribbon'); if (rb && E.ENV?.mode !== 'local') rb.textContent = S.lang === 'ar'
      ? 'نسخة تجريبية · أسعار توضيحية · التصنيع غير معتمد'
      : 'Demonstration version · Illustrative pricing · Manufacturing unverified';
    else if (rb) rb.innerHTML = `<span>${t(E.isOfficial && E.isOfficial('prices') && E.isOfficial('catalogue') ? 'ribbon.official' : 'ribbon')}</span><span class="rb-st">${t('ribbon.2020')}</span>`;
    let tb = $('#tabbar'); if (!tb) { tb = document.createElement('nav'); tb.id = 'tabbar'; tb.className = 'tabbar'; document.body.appendChild(tb); }
    tb.setAttribute('aria-label', t('g3.tabs')); tb.hidden = !!kiosk;
    tb.innerHTML = nav5().map(([r, i, k]) => `<a href="#${r}"${active(r) ? ' class="on" aria-current="page"' : ''}>${ic(i)}<span>${t(k)}</span></a>`).join('');
    document.body.dataset.route = S.route;
  };
  function drawerHTML() {
    const sz = E.a11y.size;
    return `<div class="dr-back" data-act="drawerx"></div><div class="dr-panel" role="dialog" aria-modal="true" aria-label="${t('g3.menu')}">
      <div class="dr-h"><span class="brand">${E.logoHTML()}</span><button class="ib" data-act="drawerx" aria-label="${t('close')}">${ic('close')}</button></div>
      <a class="dr-cta btn" href="#studio">${ic('spark')}${t('w3.cta')}</a>
      ${GROUPS.map(([g, rs]) => `<div class="dr-g"><h3>${t(g)}</h3>${rs.map(r => `<a href="#${r}"${S.route === r ? ' class="on" aria-current="page"' : ''}>${ic(NAV_IC[r] || 'arrow')}<span>${navL(r)}</span></a>`).join('')}</div>`).join('')}
      <div class="dr-g"><h3>${t('g3.grp.access')}</h3>
        <div class="dr-row"><span>${t('g3.textSize')}</span><div class="seg sm" role="radiogroup" aria-label="${t('g3.textSize')}">${['m', 'l', 'xl'].map(v => `<button role="radio" aria-checked="${sz === v}" class="${sz === v ? 'on' : ''}" data-act="a11ysize" data-v="${v}">${t('g3.size.' + v)}</button>`).join('')}</div></div>
        <label class="dr-row check"><input type="checkbox" data-act="a11ymotion"${E.reducedMotion() ? ' checked' : ''}><span>${t('g3.reduceMotion')}</span></label>
        <div class="dr-row"><span>${t('g3.language')}</span><button class="btn ghost sm" data-act="lang">${S.lang === 'en' ? 'العربية' : 'English'}</button></div></div>
      ${!S.kiosk ? `<a class="dr-staff" href="#staff">${ic('lock')}${t('nav.staff')}</a>` : ''}</div>`;
  }
  let lastFocus = null;
  function openDrawer() {
    let d = $('#drawer'); if (!d) { d = document.createElement('div'); d.id = 'drawer'; d.className = 'drawer'; d.hidden = true; document.body.appendChild(d); }
    const was = d.hidden; d.innerHTML = drawerHTML(); d.hidden = false; document.body.classList.add('dr-open');
    $$('[data-act=drawer]').forEach(b => b.setAttribute('aria-expanded', 'true'));
    if (was) { lastFocus = document.activeElement; const f = d.querySelector('.dr-panel a, .dr-panel button'); f && f.focus(); }
  }
  function closeDrawer() { const d = $('#drawer'); if (!d || d.hidden) return; d.hidden = true; document.body.classList.remove('dr-open'); $$('[data-act=drawer]').forEach(b => b.setAttribute('aria-expanded', 'false')); if (lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch (e) { } }
  const $$ = s => [...document.querySelectorAll(s)];
  ACT.drawer = () => { const d = $('#drawer'); if (d && !d.hidden) closeDrawer(); else openDrawer(); };
  ACT.drawerx = () => closeDrawer();
  window.addEventListener('hashchange', closeDrawer);
  document.addEventListener('keydown', e => {
    const d = $('#drawer'); if (!d || d.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); closeDrawer(); }
    if (e.key === 'Tab') { const f = [...d.querySelectorAll('a[href], button:not([disabled]), input')]; if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  });

  /* ---------- home page ---------- */
  /* hero imagery: management photos first; otherwise the app's own 3D visualisations, labelled as such; SVG if WebGL is unavailable */
  const HERO = [
    { L: 520, W: 440, layout: 'L', cabMat: 'm-walnut', counterMat: 'm-quartz', handle: 'h-profile', style: 'contemporary', island: true, light: { pendants: true }, hidden: { fridge: true, hood: true }, cam: { th: 0.62, ph: 1.2, fov: 0.62 } },
    { L: 480, W: 460, layout: 'L', cabMat: 'm-lacquer', colour: 'ivory', counterMat: 'm-marble', handle: 'h-bar', style: 'classic', island: true, light: { plinth: true, pendants: true }, hidden: { fridge: true }, eve: true, cam: { th: 0.95, ph: 1.18, fov: 0.62 } },
    { L: 560, W: 420, layout: 'straight', cabMat: 'm-fumed', counterMat: 'm-granite', handle: 'h-push', style: 'minimal', island: true, light: { pendants: true }, hidden: { fridge: true, hood: true }, cam: { th: 0.35, ph: 1.22, fov: 0.6 } }
  ];
  const heroProject = h => { const p = E.newProject(); Object.assign(p.room, { L: h.L, W: h.W, H: 280, windows: [{ wall: 'N', pos: Math.round(h.L / 2 - 60), w: 120 }], doors: [{ wall: 'S', pos: 40, w: 90 }] }); Object.assign(p, { layout: h.layout, cabMat: h.cabMat, colour: h.colour || '', counterMat: h.counterMat, handle: h.handle, style: h.style, islandOn: !!h.island, lighting: h.light, hidden: h.hidden, coffee: false }); p.modules = E.generateLayout(p); return p; };
  E._hero = E._hero || {};
  function renderHeroShots(host) {
    if (!E.K3D || !E.K3D.thumb) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round(Math.min(1600, host.clientWidth * dpr) || 1280), hgt = Math.round(w * (host.clientHeight / Math.max(1, host.clientWidth) || 0.56));
    const key = w + 'x' + hgt; if (E._hero.key !== key) E._hero = { key, shots: [] };
    let i = E._hero.shots.length;
    const step = () => {
      if (!document.body.contains(host) || i >= HERO.length) return;
      const h = HERO[i], prev = S.k3light; S.k3light = h.eve ? 'evening' : 'day';
      let url = ''; try { const p = heroProject(h), R = { L: p.room.L / 100, W: p.room.W / 100 }; url = E.K3D.thumb(p, w, hgt, Object.assign({ r: Math.max(R.L, R.W) * 1.25 + 1.1, tx: R.L / 2, ty: 1.0, tz: R.W / 2 + 0.2 }, h.cam), h.eve ? [0.12, 0.1, 0.09] : [0.93, 0.9, 0.85]); } catch (e) { url = ''; }
      S.k3light = prev; if (!url) return;
      E._hero.shots.push(url); i++; paintSlides(host); setTimeout(step, 60);
    };
    if (i < HERO.length) setTimeout(step, 30); else paintSlides(host);
  }
  function paintSlides(host) {
    const shots = E._hero.shots || []; if (!shots.length) return;
    host.innerHTML = shots.map((u, k) => `<img class="h-slide${k === 0 ? ' on' : ''}" src="${u}" alt="" decoding="async">`).join('');
    host.dataset.kind = 'render'; startCycle(host);
  }
  function startCycle(host) {
    clearInterval(E._heroT); if (E.reducedMotion()) return;
    E._heroT = setInterval(() => { if (!document.body.contains(host)) { clearInterval(E._heroT); return; } const sl = host.querySelectorAll('.h-slide'); if (sl.length < 2) return; const k = [...sl].findIndex(x => x.classList.contains('on')); sl[k].classList.remove('on'); sl[(k + 1) % sl.length].classList.add('on'); const cap = $('#hCap'); if (cap && host.dataset.kind === 'photo') cap.textContent = sl[(k + 1) % sl.length].dataset.cap || ''; }, 6500);
  }
  const mediaOf = kind => (S.settings.media || []).filter(m => m.kind === kind);
  const capOf = m => (m.caption && (m.caption[S.lang] || m.caption.en)) || '';
  const EXPLORE = [['studio', 'spark', 'm-walnut', ''], ['furniture', 'furniture', 'm-oak', ''], ['materials', 'materials', 'm-marble', ''], ['collection', 'collection', 'm-fumed', ''], ['options', 'compare', 'm-quartz', ''], ['designer', 'designer', 'm-lacquer', 'cream']];
  E.views.welcome = () => {
    const photos = mediaOf('hero'), proj = mediaOf('project').filter(m => m.completed);
    const cap0 = photos.length ? capOf(photos[0]) + (photos[0].completed ? ' · ' + t('w3.completed') : '') : t('w3.renderCap');
    return `<section class="home">
      <div class="h-hero">
        <div class="h-media" id="hMedia" data-kind="${photos.length ? 'photo' : 'svg'}">${photos.length ? photos.map((m, k) => `<img class="h-slide${k === 0 ? ' on' : ''}" src="${esc(m.data)}" alt="${esc(capOf(m))}" data-cap="${esc(capOf(m) + (m.completed ? ' · ' + t('w3.completed') : ''))}">`).join('') : E.heroSVG()}</div>
        <div class="h-scrim"></div>
        <div class="h-copy"><p class="eyebrow">${esc(t('w3.eyebrow'))}</p><h1>${t('w3.title')}</h1><p class="lead">${t('w3.lead')}</p>
          <form class="h-ask" id="hAsk"><label class="sr" for="h-in">${t('w3.askLabel')}</label><textarea id="h-in" rows="2" maxlength="600" placeholder="${esc(t('w3.askPh'))}"></textarea><button class="btn" type="submit">${ic('arrow', 'flip')}<span>${t('w3.askGo')}</span></button></form>
          <div class="elka-start-types" aria-label="${S.lang === 'ar' ? 'نوع المشروع' : 'Project type'}"><a href="#studio">${S.lang === 'ar' ? 'مطبخ' : 'Kitchen'}</a><a href="#furniture">${S.lang === 'ar' ? 'خزائن وأثاث مخصص' : 'Wardrobes & custom furniture'}</a></div><div class="row wrap h-btns"><a class="btn ghost light" href="#studio">${t('w3.cta2')}</a><a class="link light" href="#demo">${ic('play')}${t('w.demo')}</a></div></div>
        <p class="h-cap" id="hCap">${esc(cap0)}</p>
      </div>
      <div class="band h-steps"><div><p class="eyebrow">${t('w3.howEy')}</p><h2>${t('w3.howT')}</h2></div>
        <ol class="steps3">${[1, 2, 3].map(n => `<li><span class="num">0${n}</span><h3>${t('w3.s' + n + 't')}</h3><p class="mute">${t('w3.s' + n + 'd')}</p></li>`).join('')}</ol></div>
      <div class="band h-explore"><div class="row between wrap"><div><p class="eyebrow">${t('w3.expEy')}</p><h2>${t('w3.expT')}</h2></div></div>
        <div class="tiles3">${EXPLORE.map(([r, i, m, c]) => `<a class="tile3" href="#${r}"><span class="tile-sw" style="${E.swatchStyle ? E.swatchStyle(m, c) : ''}"></span><span class="tile-t">${ic(i)}<b>${navL(r)}</b><small>${t('w3.tile.' + r)}</small></span></a>`).join('')}</div></div>
      ${proj.length ? `<div class="band h-port"><p class="eyebrow">${t('w3.portEy')}</p><h2>${t('w3.portT')}</h2><div class="port3">${proj.map(m => `<figure><img src="${esc(m.data)}" alt="${esc(capOf(m))}" loading="lazy"><figcaption>${esc(capOf(m))}</figcaption></figure>`).join('')}</div></div>` : ''}
      <div class="band h-trust"><div class="trust3">${['1', '2', '3'].map(n => `<div><h3>${t('w3.t' + n + 't')}</h3><p class="mute">${t('w3.t' + n + 'd')}</p></div>`).join('')}</div><p class="help center">${t('w3.demoNote')}</p></div>
    </section>`;
  };
  E.after.welcome = () => {
    const host = $('#hMedia'); if (!host) return;
    if (host.dataset.kind === 'photo') startCycle(host);
    else if (E.K3D && E.K3D.available && E.K3D.available()) renderHeroShots(host);
    const f = $('#hAsk'); f && f.addEventListener('submit', e => { e.preventDefault(); const v = ($('#h-in').value || '').trim(); E.go('studio'); if (v && E.Agent) setTimeout(() => E.Agent.send(v), 60); });
    const ta = $('#h-in'); ta && ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event('submit', { cancelable: true })); } });
  };

  /* ---------- Staff: showroom imagery (photos; demonstrations are never shown as completed ELKA projects) ---------- */
  const MEDIA_MAX = 8;
  E.TABV.media = () => {
    const list = S.settings.media || [];
    return `<div class="panel"><div class="row between wrap"><h3>${t('m3.title')}</h3><label class="btn sm file">${ic('image')}${t('m3.add')}<input type="file" accept="image/*" multiple data-media3></label></div>
      <p class="note">${t('m3.note')}</p><p class="help">${t('m3.limit', { n: MEDIA_MAX })}</p>
      ${list.length ? `<div class="media3">${list.map((m, i) => `<figure class="mcard"><img src="${esc(m.data)}" alt=""><figcaption>
        <label class="fld"><span>${t('m3.use')}</span><select data-m3="${i}" data-f="kind"><option value="hero"${m.kind === 'hero' ? ' selected' : ''}>${t('m3.kind.hero')}</option><option value="project"${m.kind === 'project' ? ' selected' : ''}>${t('m3.kind.project')}</option><option value="reference"${m.kind === 'reference' ? ' selected' : ''}>${t('m7.kind.reference')}</option></select></label>
        ${m.kind === 'reference' ? `<label class="fld"><span>${t('m7.source')}</span><input value="${esc(m.source || '')}" data-m3="${i}" data-f="source" maxlength="120" placeholder="${t('m7.sourcePh')}"></label><label class="fld"><span>${t('m7.licence')}</span><input value="${esc(m.licence || '')}" data-m3="${i}" data-f="licence" maxlength="60" placeholder="CC0 / Unsplash / …"></label>${!(m.source && m.licence) ? `<p class="note">${t('m7.needLic')}</p>` : ''}` : ''}
        <label class="fld"><span>${t('m3.capEn')}</span><input value="${esc((m.caption || {}).en || '')}" data-m3="${i}" data-f="en" maxlength="90"></label>
        <label class="fld"><span>${t('m3.capAr')}</span><input value="${esc((m.caption || {}).ar || '')}" data-m3="${i}" data-f="ar" maxlength="90" dir="rtl"></label>
        <label class="check"><input type="checkbox" data-m3="${i}" data-f="completed"${m.completed ? ' checked' : ''}><span>${t('m3.completed')}</span></label>
        <div class="row"><button class="ib" data-act="m3up" data-i="${i}" aria-label="${t('m3.up')}" ${i ? '' : 'disabled'}>${ic('up')}</button><button class="ib danger" data-act="m3del" data-i="${i}" aria-label="${t('remove')}">${ic('trash')}</button></div></figcaption></figure>`).join('')}</div>` : `<p class="mute">${t('m3.none')}</p>`}
      <p class="help">${t('m3.video')}</p></div>`;
  };
  const saveMedia = () => { E.Store.saveSettings(); E.log && E.log('Showroom imagery updated'); };
  ACT.m3del = el => E.confirm(t('m3.delQ'), t('remove'), () => { S.settings.media.splice(+el.dataset.i, 1); saveMedia(); E.render(); }, true);
  ACT.m3up = el => { const i = +el.dataset.i, a = S.settings.media; if (i > 0) { [a[i - 1], a[i]] = [a[i], a[i - 1]]; saveMedia(); E.render(); } };
  document.addEventListener('change', async e => {
    const el = e.target;
    if (el.matches('[data-media3]')) {
      if (!S.staff.authed) return; const files = [...el.files].filter(f => /^image\//.test(f.type) && f.size < 30e6).slice(0, MEDIA_MAX - S.settings.media.length);
      if (!files.length) { E.toast(t('m3.full')); return; }
      for (const f of files) { const b = await E.downscale(f, 1600); const data = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); }); S.settings.media.push({ id: E.uid('md'), kind: S.settings.media.some(m => m.kind === 'hero') ? 'project' : 'hero', data, caption: { en: '', ar: '' }, completed: false, added: Date.now() }); }
      saveMedia(); E.render(); return;
    }
    if (el.matches('[data-m3]')) { const m = S.settings.media[+el.dataset.m3]; if (!m) return; const f = el.dataset.f; if (f === 'kind') { m.kind = el.value; if (m.kind === 'reference') m.completed = false; saveMedia(); E.render(); return; } else if (f === 'completed') m.completed = m.kind !== 'reference' && el.checked; else if (f === 'source' || f === 'licence') m[f] = el.value.slice(0, 120); else { m.caption = m.caption || {}; m.caption[f] = el.value.slice(0, 90); } saveMedia(); }
  });

  /* kiosk reset also clears workspace view state */
  if (E.Kiosk) { const r0 = E.Kiosk.reset.bind(E.Kiosk); E.Kiosk.reset = function () { S.k3light = 'day'; S.wsTab = 'chat'; S.wsMax = false; S.redo = []; closeDrawer(); return r0(); }; }
})(window.ELKA);

/* ---------- v3 progress dashboard (Staff -> Progress): the V3 roadmap by priority, then the earlier detail ---------- */
(function (E) {
  'use strict';
  const S = E.S, t = (k, v) => E.t(k, v);
  const ROAD = [
    [1, [['shell', 'verified'], ['nav5', 'verified'], ['home4', 'verified'], ['touch', 'verified'], ['media', 'partial'], ['safari', 'device']]],
    [2, [['ws', 'verified'], ['empty', 'verified'], ['cards', 'verified'], ['nlu', 'verified'], ['changes', 'verified'], ['brief', 'verified'], ['hist', 'verified'], ['dash', 'verified'], ['kb', 'device'], ['aitools', 'device']]],
    [3, [['gl', 'gl'], ['walk', 'gl'], ['pbr', 'gl'], ['furn3d', 'gl'], ['light', 'verified'], ['layouts', 'verified']]],
    [4, [['catalog', 'verified'], ['spec', 'partial'], ['config', 'next'], ['inv', 'next']]],
    [5, [['mood', 'partial'], ['visual', 'next'], ['place', 'next'], ['bundle', 'next']]],
    [6, [['abc', 'verified'], ['optim', 'partial'], ['proposal', 'partial']]],
    [7, [['booking', 'next'], ['samples', 'next'], ['qr', 'next'], ['trade', 'next'], ['omni', 'partial']]],
    [8, [['crm', 'partial'], ['copilot', 'next'], ['analytics', 'next']]],
    [9, [['wo', 'next'], ['delivery', 'next'], ['tracking', 'next'], ['support', 'next']]],
    [10, [['conn', 'blocked'], ['local', 'blocked'], ['server', 'blocked'], ['install', 'blocked']]],
    [0, [['demo', 'demo']]]
  ];
  const ST = ['verified', 'device', 'partial', 'demo', 'next', 'blocked'];
  E.PROG3 = ROAD;
  const v2 = E.TABV.progress;
  E.TABV.progress = () => {
    const checks = S.settings.checks3d || [], ipad = checks.find(c => c.device === 'iPad' && c.ok), gl = ipad ? 'verified' : 'device';
    const res = s => s === 'gl' ? gl : (E.progDyn && E.progDyn[s] ? E.progDyn[s]() : s), all = ROAD.flatMap(([, it]) => it.map(([k, s]) => res(s))), counts = all.reduce((a, s) => (a[s] = (a[s] || 0) + 1, a), {});
    const head = `<div class="panel"><h3>${t('pg3.title')}</h3><p class="mute">${t('pg3.sub')}</p>
      <div class="pg-legend">${ST.map(s => `<span class="pg3-${s}"><span class="tag">${t('pg3.s.' + s)}</span> ${counts[s] || 0}</span>`).join('')}</div>
      ${ROAD.map(([n, it]) => `<h4 class="pg3-h">${t('pg3.p' + n)}</h4><ul class="prog">${it.map(([k, s0]) => { const s = res(s0), note = t('pg3.' + k + '.n'); return `<li class="pg3-${s}"><span class="tag">${t('pg3.s.' + s)}</span><span><b>${t('pg3.' + k)}</b>${note !== 'pg3.' + k + '.n' ? `<br><span class="mute sm">${note}</span>` : ''}</span></li>`; }).join('')}</ul>`).join('')}</div>`;
    return head + `<details class="ctl pg3-old"><summary>${t('pg3.earlier')}</summary>${v2()}</details>`;
  };
})(window.ELKA);
