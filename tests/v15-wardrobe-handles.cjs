'use strict';
const assert = require('node:assert/strict');
global.window = { ELKA: {} };
require('../js/data.js');
require('../js/engine.js');
require('../js/kb12.js');
require('../js/wardrobe12.js');
const E = window.ELKA, W = E.W12;
let serial = 0;
E.uid = p => p + (++serial);
E.S = { lang: 'en' };
const original = E.newFurniture('wardrobe');
original.handle = 'h-black';
const model = W.fromLegacy(original);
assert.equal(model.handle, 'h-black');
assert.equal(W.fromLegacy({...original, cat: 'tv'}).handle, 'h-black');
assert.equal(W.newModel({handle: 'h-bar'}).handle, 'h-profile');
assert.equal(W.planCat('tv', {handle: 'h-knob'}).handle, 'h-knob');
const before = JSON.stringify(model), parts = W.panels(model);
const ids = E.HANDLES.map(h => h.id);
const materials = {ID: {x: 0,z: 0,c:1,s:0}, wood:{key:'wood'}, gap:{key:'gap'}, brass:{key:'brass'}, linen:{tex:{}}, leg:{key:'leg'}, lin:hex => hex.slice(1).match(/.{2}/g).map(c => parseInt(c, 16)/255)};
const render = w => {
  let mode = 0;
  const pulls=[], picks=[], nonPulls=[];
  const capture = (shape, mat, tf, ...args) => (mat.key.startsWith('w12handle-') ? pulls : nonPulls).push({shape, color:mat.color, key:mat.key, mode, group:B.G, args});
  const B = {G:0, anim(m){mode=m;}, box(...a){capture('box',...a);}, rbox(...a){capture('rbox',...a);}, cyl(...a){capture('cyl',...a);}, pick(id,tf,...a){picks.push({id, data:a});}};
  E.W12G(B, materials, {w12:w,clothes:false});
  return {pulls,picks,nonPulls};
};
let count = 0;
for (const doors of ['hinged','glass','sliding']) {
  const testModel={...model,doors};
  let base;
  for (const id of ids) {
    const r=W.apply(testModel,{op:'set',handle:id});
    assert.ok(r.ok); count++;
    assert.equal(r.model.handle,id);
    const updated = W.syncLegacy({...original},r.model);
    assert.equal(updated.handle,id);
    const line = E.furnitureLines(updated).find(l => l.label.en.startsWith('Handles:'));
    const data=E.HANDLES.find(h=>h.id===id);
    assert.ok(line.label.en.includes(data.name.en), JSON.stringify(line));
    assert.equal(line.amount,line.qty*data.price);
    assert.deepEqual(W.panels(r.model), W.panels(testModel), 'handles must not alter panel measurements');
    const reloaded=JSON.parse(JSON.stringify(updated)); reloaded.w12=r.model;
    assert.equal(reloaded.handle,reloaded.w12.handle);
    const geo=render(r.model);
    if (!base) base=geo;
    else {
      assert.deepEqual(geo.picks,base.picks,'editable pick groups preserved');
      assert.deepEqual(geo.nonPulls,base.nonPulls,'non-hardware geometry preserved');
    }
    if (id==='h-push') assert.equal(geo.pulls.length,0,'handleless only');
    else {
      assert.ok(geo.pulls.some(x=>x.mode===2),'drawer geometry present');
      assert.ok(geo.pulls.some(x=>x.mode===5||Math.abs(x.mode)===1),'door geometry present');
      assert.ok(geo.pulls.every(x=>x.group>0 && x.key==='w12handle-'+id),'pulls follow animation group');
      const shape=id==='h-profile'?'box':id==='h-knob'?'cyl':'rbox';
      assert.ok(geo.pulls.some(x=>x.shape===shape),'distinct hardware geometry');
      if(id==='h-champ'||id==='h-black') assert.ok(geo.pulls.every(x=>JSON.stringify(x.color)===JSON.stringify(materials.lin(data.colour))));
    }
  }
}
assert.equal(JSON.stringify(model),before,'apply never mutates input');
assert.equal(W.apply(model,{op:'set',handle:'h-nonexistent'}).ok,false);
assert.deepEqual(W.panels(model),parts);
console.log('PASS',count,'catalogue × door mode model/quote/geometry cases, legacy import, unknown ID rejection and unchanged panels');
