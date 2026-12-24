const assert=require('node:assert/strict');global.window={ELKA:{}};for(const f of ['data','engine','kb12','wardrobe12'])require('../../js/'+f+'.js');const E=window.ELKA;E.cfg={rules:E.clone(E.RULES_DEFAULT),mats:E.clone(E.MATERIALS),products:E.clone(E.PRODUCTS_DEFAULT)};let n=0;E.uid=k=>k+(++n);
const f=E.newFurniture('wardrobe');f.w12=E.W12.fromLegacy(f);E.W12.syncLegacy(f,f.w12);
const actual=f.w12.sections.flatMap(s=>s.items).filter(i=>i.k==='shelf').length,shelfLine=c=>E.furnitureLines(c).find(l=>l.label.en==='Adjustable shelves');
assert.equal(actual,19);assert.equal(f.shelves*f.sections,20);assert.equal(shelfLine(f).qty,actual);assert.equal(shelfLine(f).amount,actual*E.cfg.rules.f.shelf);assert.equal(shelfLine({...f,w12:undefined}).qty,20);assert.equal(shelfLine({...f,shelves:0}).qty,actual);
const zero=E.clone(f);zero.w12.sections.forEach(s=>s.items=s.items.filter(i=>i.k!=='shelf'));assert.equal(shelfLine(zero),undefined);
const first=f.w12.sections.flatMap(s=>s.items).find(i=>i.k==='shelf'),r=E.W12.apply(f.w12,{op:'removeItem',id:first.id});assert.ok(r.ok);const fewer={...f,w12:r.model};assert.equal(shelfLine(fewer).qty,actual-1);assert.equal(shelfLine(fewer).amount,shelfLine(f).amount-E.cfg.rules.f.shelf);assert.equal(shelfLine(f).qty,actual);
console.log('PASS authoritative shelf quantity, actual removal, zero/stale legacy and legacy fallback');
