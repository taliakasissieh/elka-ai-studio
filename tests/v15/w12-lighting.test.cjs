const assert=require('node:assert/strict');global.window={ELKA:{}};for(const f of ['data','engine','kb12','wardrobe12'])require('../../js/'+f+'.js');const E=window.ELKA,W=E.W12;E.S={};let n=0;E.uid=k=>k+(++n);
const M={ID:{x:0,z:0,c:1,s:0},wood:{key:'wood'},gap:{key:'gap'},brass:{key:'brass'},linen:{tex:{}},leg:{key:'leg'},lin:hex=>hex.slice(1).match(/.{2}/g).map(c=>parseInt(c,16)/255)};
function capture(w,hidden=[]){const boxes=[],picks=[];const B={G:0,anim(){},box(mat,tf,...args){boxes.push({mat,group:B.G,args})},cyl(){},rbox(){},pick(id,tf,...a){picks.push({id,a})}};const r=E.W12G(B,M,{w12:w,clothes:false,hidden});return {boxes,picks,lights:r.lights};}
for(const cat of ['wardrobe','dressing','living','office']){
const c=E.newFurniture(cat),w=W.fromLegacy(c);c.w12=w;w.light=false;W.syncLegacy(c,w);const base=capture(w),panels=JSON.stringify(W.panels(w));
w.light=true;W.syncLegacy(c,w);const before=JSON.stringify(w),layout=W.lightLayout(w),a=capture(w),strips=a.boxes.filter(b=>b.mat.key==='w12led');
assert.equal(layout.length,w.sections.filter(s=>s.kind!=='knee').length);assert.equal(strips.length,layout.length);assert.equal(a.lights.length,Math.min(4,layout.length));assert.equal(a.boxes.length-base.boxes.length,layout.length*2);assert.deepEqual(a.picks,base.picks);
for(const [i,b] of strips.entries()){assert.equal(b.group,0);assert.ok(b.mat.emis&&b.args[4]>b.args[3]&&b.args[4]>b.args[5]);assert.ok(Math.abs(b.args[0]-(layout[i].x/1000-w.W/2000+.001))<1e-9);}
const led=E.furnitureLines(c).find(l=>l.key?.startsWith('led')||l.id?.startsWith('led')||l.label?.en==='LED section lighting'||l.name?.en==='LED section lighting');
assert.equal(led?.qty,layout.length,JSON.stringify(E.furnitureLines(c)));
assert.equal(capture(w,['carcass']).lights.length,0);assert.equal(JSON.stringify(w),before);assert.equal(JSON.stringify(W.panels(w)),panels);console.log('PASS',cat,layout.length,'section LEDs');
}
