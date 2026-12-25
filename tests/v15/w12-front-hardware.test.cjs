const assert=require('node:assert/strict');global.window={ELKA:{}};for(const f of ['data','engine','kb12','wardrobe12'])require('../../js/'+f+'.js');const E=window.ELKA;E.S={};let n=0;E.uid=k=>k+(++n);
for(const cat of E.W12.CASE)for(const h of E.HANDLES){
 const f=E.newFurniture(cat);f.w12=E.W12.fromLegacy(f);E.W12.syncLegacy(f,f.w12);f.handle=h.id;f.w12.handle=h.id;
 const expected=E.W12.doorsOf(f.w12).length+f.w12.sections.flatMap(s=>s.items).filter(i=>i.k==='drawers').reduce((n,i)=>n+(i.n||1),0);
 const l=E.furnitureLines(f).find(l=>l.key.startsWith('hd'));assert.equal(l?.qty||0,expected,cat+' '+h.id);assert.equal(l?.amount||0,expected*h.price);
}
console.log('PASS 10 editable furniture templates × 5 hardware choices: exact opening allocations');
