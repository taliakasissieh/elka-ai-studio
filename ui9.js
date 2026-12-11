/* ELKA AI V9 — workspace additions: presentation still, technical view entry, 2020 Design marked optional, progress. */
(function (E) {
  'use strict';
  const S = E.S, t = (k, v) => E.t(k, v), ACT = E.ACT, TABV = E.TABV, esc = E.esc;
  /* presentation image: same project and camera as the live view, rendered by the high-quality still renderer */
  ACT.k3still = () => { if (!E.K3D || !E.K3D.still) return; const host = document.querySelector('.ws-fig') || document.querySelector('.canvas-box'), r = host ? host.getBoundingClientRect() : { width: 1600, height: 900 };
    const asp = Math.max(1.2, Math.min(2.2, (r.width || 16) / (r.height || 9))), w = 1600, h = Math.round(w / asp);
    E.modal(`<h3 class="mdl-t">${t('r9.stillT')}</h3><p class="mute" id="r9st">${t('r9.rendering')}</p>`, 'wide');
    setTimeout(() => { const url = E.K3D.still(w, h, { ss: 2 }), st = E.K3D.lastStill;
      if (!url) { E.modal(`<h3 class="mdl-t">${t('r9.stillT')}</h3><p>${t('r9.stillFail')}</p><div class="row end"><button class="btn" data-act="mclose">${t('close')}</button></div>`, 'small'); return; }
      E._r9 = url; E.modal(`<h3 class="mdl-t">${t('r9.stillT')}</h3><img class="r9img" src="${url}" alt="${esc(t('r9.stillT'))}"><p class="help">${t('r9.stillNote', { w: st.w, h: st.h, ss: st.ss, ms: st.ms })}</p><div class="row end"><button class="btn ghost" data-act="mclose">${t('close')}</button><button class="btn" data-act="k3stillSave">${t('r9.save')}</button></div>`, 'wide'); }, 60); };
  ACT.k3stillSave = () => { if (!E._r9) return; fetch(E._r9).then(r => r.blob()).then(b => E.saveFile(`ELKA-${S.project.ref}-${E.Mfg ? E.Mfg.rev(S.project).slice(0, 8) : ''}-presentation.jpg`, b)); };
  /* the proposal's hero image now comes from the high-quality still renderer when it can run */
  if (E.K3D && E.K3D.thumb) { const th0 = E.K3D.thumb; E.K3D.thumb = (p, w, h, cam, bgc) => { if (w >= 900 && !cam && E.K3D.still && p === S.project) { const u = E.K3D.still(w, h, { ss: 2, project: p }); if (u) return u; } return th0(p, w, h, cam, bgc); }; }
  /* toolbar: presentation image and the technical view, available to everyone */
  const injectTools = () => { const bar = document.querySelector('.ws-tool'); if (!bar || bar.querySelector('[data-act="k3still"]')) return; const g = bar.querySelector('.grow'); if (!g || !S.k3) return;
    g.insertAdjacentHTML('beforebegin', `<button class="ib" data-act="k3still" aria-label="${t('r9.still')}" title="${t('r9.still')}">${E.ic('image')}</button><a class="ib" href="#mfg" aria-label="${t('m9.title')}" title="${t('m9.title')}"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6"/></svg></a>`); };
  new MutationObserver(injectTools).observe(document.body, { childList: true, subtree: true });
  /* 2020 Design: kept, optional, off the critical path */
  const d0 = TABV.d2020; if (d0) TABV.d2020 = () => `<p class="banner">${t('d9.optional')}</p>` + d0();
  const sg = (E.staffSG || []).find(x => x[0] === 'design'); if (sg) { sg[1] = ['mfgrules'].concat(sg[1].filter(x => x !== 'mfgrules' && x !== 'd2020'), ['d2020']); }
  /* the status ribbon now reports the manufacturing blocker that matters (2020 Design is optional) */
  const I = E.I18N; if (I) { const rb = { en: ['Factory rules: demonstration values', 'Factory rules: confirmed'], ar: ['قواعد المصنع: قيم تجريبية', 'قواعد المصنع: مؤكدة'] };
    ['en', 'ar'].forEach(l => Object.defineProperty(I[l], 'ribbon.2020', { configurable: true, enumerable: true, get: () => rb[l][E.Mfg && !E.Mfg.isDemoRules() ? 1 : 0] })); }
  /* progress */
  if (E.PROG3 && !E.PROG3.find(r => r[0] === 16)) { const at = E.PROG3.findIndex(r => r[0] === 0); E.PROG3.splice(at < 0 ? E.PROG3.length : at, 0, [16, [['v9ai', 'partial'], ['v9txn', 'verified'], ['v9model', 'verified'], ['v9draw', 'verified'], ['v9cut', 'verified'], ['v9nest', 'verified'], ['v9appr', 'verified'], ['v9wo', 'verified'], ['v9rules', 'blocked'], ['v9render', 'verified'], ['v9pbr', 'partial'], ['v9blend', 'device'], ['v9cnc', 'blocked']]]); }
})(window.ELKA);
