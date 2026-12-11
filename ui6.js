/* ELKA AI V6 — small interface behaviours for the design-system pass: the studio "More" menu,
   navigation membership for the new views, and press feedback on touch screens. */
(function (E) {
  'use strict';
  const S = E.S;
  /* new views belong to existing navigation areas */
  if (E.NAV5_ACTIVE && E.NAV5_ACTIVE.designs && !E.NAV5_ACTIVE.designs.includes('proposal')) E.NAV5_ACTIVE.designs.push('proposal');
  const g = (E.staffSG || []).find(x => x[0] === 'inventory'); if (g && !g[1].includes('inventory')) g[1].unshift('inventory');

  /* the studio "More" menu closes after a choice, on Escape and on an outside tap */
  const closeMore = except => document.querySelectorAll('details.ws-more[open]').forEach(d => { if (d !== except) d.open = false; });
  document.addEventListener('click', e => {
    const m = e.target.closest && e.target.closest('details.ws-more');
    if (!m) closeMore(); else if (e.target.closest('.ws-more-m button')) setTimeout(() => { m.open = false; }, 0);
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMore(); });

  /* remember that the visitor has seen the canvas-first studio, so the details panel stays as they leave it */
  /* home: go straight to the studio in live-voice mode (the microphone still needs the visitor's consent) */
  E.ACT.h6talk = () => { E.go('studio'); setTimeout(() => { if (E.Voice && E.Voice.setMode) E.Voice.setMode('live'); }, 120); };
  /* progress dashboard: V6 results (statuses follow the test results in docs/TESTING.md) */
  if (E.PROG3) {
    const row = n => E.PROG3.find(r => r[0] === n), set = (n, k, st) => { const r = row(n); if (!r) return; const it = r[1].find(x => x[0] === k); if (it) it[1] = st; else r[1].push([k, st]); };
    set(4, 'spec', 'partial'); set(4, 'inv', 'verified'); set(4, 'fitroute', 'verified');
    set(6, 'optim', 'verified'); set(6, 'proposal', 'verified'); set(6, 'pdfdev', 'device');
    set(0, 'demo', 'demo');
    if (!row(13)) { const at = E.PROG3.findIndex(r => r[0] === 0); E.PROG3.splice(at < 0 ? E.PROG3.length : at, 0, [13, [['ds', 'verified'], ['figma', 'verified'], ['audit6', 'verified'], ['canvas6', 'verified'], ['targets6', 'partial'], ['res6', 'partial'], ['safari6', 'device']]]); }
  }
  E.ui6 = { version: '6.0.0', closeMore };
  if (S && S.settings) S.settings.uiVersion = '6';
})(window.ELKA);
