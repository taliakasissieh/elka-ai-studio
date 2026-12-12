const assert = require('node:assert/strict');
global.window={ELKA:{S:{},ACT:{},t:k=>k,MOD:{island:{level:'base'}},fp:m=>({x:m.x,y:m.y,w:m.rot%180?m.d:m.w,h:m.rot%180?m.w:m.d})}};
require('../../js/kitchen12.js');
const K=window.ELKA.Kit12;
for(const [rot,x,y] of [[0,150,70],[90,70,150],[180,150,330],[270,330,150]]){
 const p={type:'kitchen',room:{L:500,W:500},modules:[{id:'I',type:'island',run:'I',rot,x,y,w:180,d:90}]};
 assert(K.analyse(p).issues.some(i=>i.k==='k12.seatClear'));
 p.modules[0].pen=true;assert(!K.analyse(p).issues.some(i=>i.k==='k12.seatClear'));
}
console.log('PASS seating warning on all four orientations; peninsula excluded');
const island={id:'test',type:'island',run:'I',rot:0,x:150,y:112,w:195,d:90};
const plan={type:'kitchen',room:{L:520,W:500},modules:[island]};
const review=K.analyse(plan);
assert.equal(review.seating[0].seats,3);
assert(review.issues.some(i=>i.k==='k12.knee'&&i.sev==='warn'));
assert(!review.issues.some(i=>i.k==='k12.seatClear'));
island.d=100;
assert(!K.analyse(plan).issues.some(i=>i.k==='k12.knee'));
