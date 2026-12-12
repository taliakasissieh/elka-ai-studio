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
