global.window = { ELKA: { clamp: (v, a, b) => Math.min(b, Math.max(a, v)), S: { lang: 'en' }, FCATS: {}, FNAME: {} } }; let n = 0; window.ELKA.uid = p => p + (++n);
require('../../js/kb12.js'); require('../../js/wardrobe12.js');
const W = window.ELKA.W12;
for (const cat of ['tv', 'office', 'shelving', 'dressing', 'dining', 'bedroom', 'living', 'storage', 'custom']) {
  const c = W.CAT[cat] || W.CAT.custom; const w = W.planCat(cat, { W: c.W, H: c.H, D: c.D }, {});
  const v = W.validate(w); console.log(cat, w.W + 'x' + w.H + 'x' + w.D, w.sections.map(s => s.kind + ':' + s.w + '[' + s.items.map(i => i.k + (i.n ? 'x' + i.n : '')).join(',') + ']').join(' '), '|', v.map(x => x.sev + ':' + x.code).join(','));
}
const d = W.planCat('office', { W: 1000, H: 750, D: 600 }, { monitors: 1 }); console.log('narrow desk W', d.W, W.validate(d).map(x => x.code).join());
