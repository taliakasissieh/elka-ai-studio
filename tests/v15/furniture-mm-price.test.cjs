/* Exact W12 millimetres remain authoritative for legacy quote projection. */
const assert=require('node:assert/strict');
global.window={ELKA:{}};
for(const f of ['data','engine','kb12','wardrobe12'])require('../../js/'+f+'.js');
const E=window.ELKA;E.cfg={rules:E.clone(E.RULES_DEFAULT),products:E.clone(E.PRODUCTS_DEFAULT),mats:E.clone(E.MATERIALS)};E.S={};
let n=0;E.uid=k=>k+(++n);
const f=E.newFurniture('wardrobe');f.w12=E.W12.fromLegacy(f);
const result=E.W12.apply(f.w12,[{op:'setSize',W:2605,H:2500,D:600}]);assert.ok(result.ok);
f.w12=result.model;E.W12.syncLegacy(f,f.w12);
assert.equal(f.w,260.5);assert.equal(f.w12.W,2605);
const p={type:'wardrobe',furniture:[f],modules:[],extras:[]};
const exact=E.buildQuote(p);
const stale=E.clone(p);stale.furniture[0].w=261;
assert.equal(E.buildQuote(stale).total,exact.total);
const obsolete=E.clone(stale);delete obsolete.furniture[0].w12;
assert.notEqual(E.buildQuote(obsolete).total,exact.total);
const r=E.W12.apply(f.w12,{op:'setSize',W:f.w*10,H:f.h*10,D:f.d*10});assert.ok(r.ok);assert.equal(r.model.W,2605);
assert.deepEqual(E.W12.panels(r.model),E.W12.panels(f.w12));
console.log('PASS exact 2605 mm quote and projection; stale whole-cm values do not affect W12 pricing',exact.total,E.buildQuote(obsolete).total);
