// Node check of the wardrobe planner, operations and validation. Run: node tests/v12/wardrobe_engine_check.js (from tests/v12)
global.window = { ELKA: { clamp: (v, a, b) => Math.min(b, Math.max(a, v)), S: { lang: 'en' } } }; let n = 0; window.ELKA.uid = p => p + (++n);
require('../../js/kb12.js'); require('../../js/wardrobe12.js');
const E = window.ELKA, W = E.W12;
const show = (w, label) => { console.log('==', label, 'W', w.W, 'H', w.H, 'D', w.D, 'innerD', W.innerD(w)); w.sections.forEach((s, i) => console.log(' sec', i + 1, s.kind, s.w + 'mm', W.sorted(s).map(it => it.k + (it.use ? '(' + it.use + ')' : '') + (it.n ? 'x' + it.n : '') + '@' + it.y).join(' '))); const v = W.validate(w); console.log(' checks:', v.map(x => x.sev + ':' + x.code + (x.id ? '' : '')).join(', ')); };
const suits = W.plan({ W: 2400, H: 2400, D: 600 }, { who: 'adult', items: { shirts: 25, jackets: 10, trousers: 12 }, folded: 3, shoes: 8 }); show(suits, 'suits & shirts');
const dresses = W.plan({ W: 2700, H: 2500, D: 620 }, { who: 'adult', items: { longDresses: 12, abayas: 8, shortDresses: 6 }, folded: 2, shoes: 12, bags: 6, jewellery: true }); show(dresses, 'long dresses & abayas');
const shared = W.plan({ W: 3000, H: 2400, D: 600 }, [{ items: { shirts: 20, jackets: 6 }, shoes: 6 }, { items: { longDresses: 8, shortDresses: 6 }, bags: 4 }]); show(shared, 'shared');
const kid = W.plan({ W: 1600, H: 2200, D: 580 }, { who: 'child', folded: 3, shoes: 4 }); show(kid, 'child');
// ops
const s0 = suits.sections.find(s => s.items.some(i => i.k === 'shelf')), sh = W.sorted(s0).filter(i => i.k === 'shelf');
let r = W.apply(suits, { op: 'moveItem', id: sh[sh.length - 1].id, dy: 100 }); console.log('move shelf +10cm:', r.ok, r.reason || '', r.errors ? r.errors.map(e => e.code) : '');
r = W.apply(suits, { op: 'moveItem', id: sh[0].id, dy: 5000 }); console.log('move shelf out of box:', r.ok, r.reason, (r.errors || []).map(e => e.code).join());
const rs = suits.sections.find(s => s.items.some(i => i.k === 'rail')); r = W.apply(suits, { op: 'makeLong', sec: rs.id, use: 'longDresses' }); console.log('make long:', r.ok, r.reason || '', r.ok ? W.sorted(r.model.sections.find(s => s.id === rs.id)).map(i => i.k + '@' + i.y).join(' ') : (r.errors || []).map(e => e.code + JSON.stringify(e.p)).join());
r = W.apply(dresses, { op: 'addDrawers', sec: dresses.sections[0].id, n: 3 }); console.log('3 drawers under long dresses:', r.ok, r.reason, JSON.stringify(r.detail || (r.errors || []).map(e => e.code)));
const shs = suits.sections.find(s => s.items.filter(i => i.k === 'shelf').length >= 2); r = W.apply(suits, { op: 'spaceShelves', sec: shs.id, gap: 350 }); console.log('shelves 35cm:', r.ok, r.reason || '', r.ok ? W.sorted(r.model.sections.find(s => s.id === shs.id)).filter(i => i.k === 'shelf').map(i => i.y).join(',') : (r.errors || []).map(e => e.code).join());
r = W.apply(suits, { op: 'moveSection', sec: suits.sections[1].id, dir: -1 }); console.log('move section left:', r.ok, r.model && r.model.sections.map(s => s.kind).join('|'));
r = W.apply(suits, { op: 'setSize', D: 480 }); console.log('depth 48cm with rails:', r.ok, r.reason, (r.errors || []).map(e => e.code).join());
r = W.apply(suits, { op: 'setSectionW', sec: suits.sections[0].id, w: 1100 }); console.log('section 110cm:', r.ok, r.reason, (r.errors || []).map(e => e.code).join());
