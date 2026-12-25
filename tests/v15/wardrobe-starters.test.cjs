const assert=require('node:assert/strict');
global.window={ELKA:{}};
for(const f of ['data','engine','kb12','wardrobe12'])require('../../js/'+f+'.js');
const E=window.ELKA,W=E.W12;E.S={};let n=0;E.uid=k=>k+(++n);
const f=E.newFurniture('wardrobe'),w=W.fromLegacy(f);
const before=JSON.stringify(w);
for(const key of W.STARTERS){
  const r=W.starter(w,key,{});assert.equal(r.ok,true,key);
  assert.deepEqual(W.errors(r.model,{}),[]);
  for(const k of ['W','H','D','t','doors','plinth','handle','light','mirror'])assert.deepEqual(r.model[k],w[k],key+':'+k);
  const items=r.model.sections.flatMap(s=>s.items);
  assert.ok(items.some(i=>i.k==='rail'&&i.use==='longDresses'));
  assert.ok(items.every(i=>i.k!=='drawers'));
  if(key==='balanced'){assert.ok(items.some(i=>i.k==='rail'&&i.use==='shirts'));assert.ok(items.some(i=>i.k==='shelf'));}
  assert.equal(JSON.stringify(w),before);
  const candidate=Object.assign({},f,{w12:r.model});W.syncLegacy(candidate,r.model);
  assert.ok(E.furnitureLines(candidate).reduce((n,l)=>n+l.amount,0)>0);
  console.log('PASS',key);
}
const shallow=structuredClone(w);shallow.D=300;
assert.equal(W.starter(shallow,'balanced',{}).ok,false);
assert.equal(W.starter(w,'unknown',{}).ok,false);
assert.equal(JSON.stringify(w),before);
console.log('PASS impossible depth and unknown starter refused without mutation');
