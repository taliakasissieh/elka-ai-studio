// Preserve historic demo rates and non-hardware lines; V15 explicitly removes two phantom drawer runner/handle allocations from an undercounter oven cabinet.
function load(dir) { global.window = {}; const E = window.ELKA = {}; ['data', 'engine'].forEach(f => { delete require.cache[require.resolve(dir + f + '.js')]; require(dir + f + '.js'); }); E.cfg = { rules: E.clone(E.RULES_DEFAULT), products: E.clone(E.PRODUCTS_DEFAULT), mats: E.clone(E.MATERIALS) }; return E; }
const V2 = load('/tmp/v2/elka/js/'), V3 = load('/home/claude/elka/js/');
const mk = (E, o) => { const p = Object.assign({ room: { L: 400, W: 500, H: 270, doors: [{ wall: 'S', pos: 60, w: 90 }], windows: [{ wall: 'N', pos: 140, w: 120 }], plumbing: 'N' }, layout: 'L', appliances: { fridge: true, hob: true, oven: true, hood: true, dw: true, micro: false }, storage: 'medium', extraTall: 0, cabMat: 'm-walnut', counterMat: 'm-quartz', handle: 'h-profile', modules: [], furniture: [], extras: [], answered: {} }, JSON.parse(JSON.stringify(o))); p.modules = E.generateLayout(p); return p; };
let bad = 0, n = 0, relaid = 0, corrected=0;
for (const lay of ['straight', 'L', 'U', 'galley', 'island', 'peninsula']) for (const [L, W] of [[300, 300], [400, 500], [520, 440], [600, 380]]) for (const cab of ['m-walnut', 'm-melamine', 'm-lacquer']) for (const st of ['low', 'high']) {
  const o = { room: { L, W, H: 270, doors: [{ wall: 'S', pos: 60, w: 90 }], windows: [{ wall: 'N', pos: 100, w: 120 }], plumbing: 'N' }, layout: lay, cabMat: cab, storage: st };
  const pa=mk(V2,o), old=V2.buildQuote(pa), actual=V3.buildQuote(JSON.parse(JSON.stringify(pa))), a=old.total,b=actual.total;n++;
  const phantom=pa.modules.filter(m=>m.type==='hob'&&m.oven).length*2;
  const oldLines=old.sections.flatMap(x=>x.lines),newLines=actual.sections.flatMap(x=>x.lines);
  const shape=xs=>JSON.stringify(xs.filter(x=>!['drawers','handles'].includes(x.key)).map(x=>[x.key,x.qty,x.rate,x.amount]));
  const qty=(xs,k)=>xs.find(x=>x.key===k)?.qty||0;
  const rate=(xs,k)=>xs.find(x=>x.key===k)?.rate||0;
  const goods=old.goods-phantom*(rate(oldLines,'drawers')+rate(oldLines,'handles'));
  const install=Math.round((goods-old.appl)*old.installPct/100), subtotal=goods+install+old.delivery, discount=Math.round(subtotal*old.discountPct/100), net=subtotal-discount, expected=net+Math.round(net*old.taxPct/100);
  if(shape(oldLines)!==shape(newLines)||qty(oldLines,'drawers')-qty(newLines,'drawers')!==phantom||qty(oldLines,'handles')-qty(newLines,'handles')!==phantom||expected!==b){bad++;console.log('DIFF',lay,L,W,cab,st,a,b,expected,phantom);}
  if(a!==b)corrected++;
  if (V3.total(mk(V3, o)) !== a) relaid++;
}
console.log('old projects (same cabinets) compared:', n, 'unexpected price differences:', bad, '| expected oven corrections:',corrected, '| new layouts generated differently (better work triangle):', relaid);
const base = mk(V3, {}), t0 = V3.total(base);
const withF = mk(V3, { hidden: { fridge: true, hood: true } }), withC = mk(V3, { coffee: true, layout: 'U', room: { L: 500, W: 450, H: 270, doors: [{ wall: 'S', pos: 60, w: 90 }], windows: [{ wall: 'N', pos: 140, w: 120 }], plumbing: 'N' } }), withL = mk(V3, { lighting: { plinth: true, inside: true } });
const lines = p => V3.buildQuote(p).sections.flatMap(s => s.lines.map(l => l.label.en));
console.log('hidden fridge+hood adds:', V3.total(withF) - t0, lines(withF).filter(x => /Integrated fridge|Concealed hood/.test(x)));
console.log('coffee placed:', withC.modules.some(m => m.type === 'coffee'), lines(withC).filter(x => /Coffee/.test(x)));
console.log('lighting adds:', V3.total(withL) - t0, lines(withL).filter(x => /LED/.test(x)));
if (bad) process.exit(1);
