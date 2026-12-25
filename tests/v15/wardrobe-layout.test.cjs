const test=require('node:test'), assert=require('node:assert/strict');
global.window={ELKA:{}};
for(const f of ['data','engine','kb12','wardrobe12'])require('../../js/'+f+'.js');
const E=window.ELKA,W=E.W12;let id=0;E.uid=k=>k+(++id);
E.cfg={rules:E.clone(E.RULES_DEFAULT),products:E.clone(E.PRODUCTS_DEFAULT),mats:E.clone(E.MATERIALS)};
const piece=(extra={})=>({...E.newFurniture('wardrobe'),w:240,h:250,d:60,drawers:0,mat:'m-oak',doors:'hinged',...extra});
const modes=['shelves','long','short','shelves'];

test('exact ordered no-drawer wardrobe has real editable long and short hanging and shelves',()=>{
  const c=piece(), before=JSON.stringify(c), r=W.layoutFromLegacy(c,modes,{ceiling:2800});
  assert.equal(r.ok,true,JSON.stringify(r));assert.equal(JSON.stringify(c),before);
  const w=r.model;assert.deepEqual([w.W,w.H,w.D],[2400,2500,600]);assert.equal(w.t,18);
  assert.deepEqual(w.sections.map(s=>s.kind),modes);
  assert.ok(w.sections[1].items.some(i=>i.k==='rail'&&i.use==='longDresses'));
  assert.ok(w.sections[2].items.some(i=>i.k==='rail'&&i.use==='shirts'));
  assert.ok(w.sections[0].items.some(i=>i.k==='shelf')&&w.sections[3].items.some(i=>i.k==='shelf'));
  assert.ok(w.sections.every(s=>s.items.every(i=>i.k!=='drawers')));
  assert.equal(W.errors(w,{ceiling:2800}).length,0);
  assert.equal(new Set(w.sections.flatMap(s=>[s.id,...s.items.map(i=>i.id)])).size,w.sections.reduce((n,s)=>n+1+s.items.length,0));
  const f={...c,w12:w};W.syncLegacy(f,w);
  assert.equal(f.drawers,0);assert.equal(f.mat,'m-oak');
  const q=E.buildQuote({type:'wardrobe',modules:[],furniture:[f],extras:[]});
  assert.ok(q.total>0);assert.equal(q.sections[0].key,f.id);
  assert.ok(!q.sections[0].lines.some(l=>l.code?.startsWith('drw')));
  const rail=w.sections[1].items.find(i=>i.k==='rail');
  const edit=W.apply(w,{op:'setRailUse',id:rail.id,use:'abayas'},{ceiling:2800});
  assert.equal(edit.ok,true);assert.equal(W.find(edit.model,rail.id).item.use,'abayas');
});
test('unsupported layouts and engineering failures never mutate original furniture',()=>{
  for(const [c,layout,ctx] of [
    [piece({cat:'tv'}),modes,{}],[piece({drawers:1}),modes,{}],[piece(),[],{}],
    [piece(),Array(9).fill('short'),{}],[piece(),['drawers'],{}],
    [piece({h:100}),['long'],{}],[piece({d:40}),modes,{}],
    [piece(),modes,{ceiling:2400}]
  ]){
    const before=JSON.stringify(c);assert.equal(W.layoutFromLegacy(c,layout,ctx).ok,false);assert.equal(JSON.stringify(c),before);
  }
});
