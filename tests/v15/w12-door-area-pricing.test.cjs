const assert=require('node:assert/strict');global.window={ELKA:{}};for(const f of ['data','engine','kb12','wardrobe12'])require('../../js/'+f+'.js');const E=window.ELKA;E.cfg={rules:E.clone(E.RULES_DEFAULT),mats:E.clone(E.MATERIALS),products:E.clone(E.PRODUCTS_DEFAULT)};let n=0;E.uid=k=>k+(++n);const r2=n=>Math.round(n*100)/100;let checks=0;
for(const cat of ['wardrobe','tv','office','dining','bedroom','custom','shelving','storage','dressing','living']){
 const f=E.newFurniture(cat);f.w12=E.W12.fromLegacy(f);E.W12.syncLegacy(f,f.w12);
 for(const doors of ['hinged','glass','open',...(cat==='wardrobe'?['sliding']:[])]){
 const w={...f.w12,doors};if(E.W12.errors(w).length)continue;const c={...f,w12:w};const panels=E.W12.panels(w),areas={glass:0,door:0};
 for(const d of E.W12.doorsOf(w)){const panel=panels.find(p=>p.id===(d.k==='slide'?'SD-'+d.i:'DR-'+d.id));assert.ok(panel);const sec=w.sections.find(s=>s.id===d.sec);areas[doors==='glass'||sec?.kind==='display'?'glass':'door']+=panel.sx*panel.sy/1e6;}
 const q=E.furnitureLines(c);for(const key of ['glass','door']){const line=q.find(x=>x.key.startsWith(key));assert.equal(line?.qty||0,r2(areas[key]),cat+':'+doors+':'+key);if(line)assert.equal(line.rate,key==='glass'?E.cfg.rules.f.glassM2:r2(E.cfg.rules.f.doorM2*E.mat(c.mat).factor));}checks++;
 }}
const tv=E.newFurniture('tv');tv.w12=E.W12.fromLegacy(tv);E.W12.syncLegacy(tv,tv.w12);const line=E.furnitureLines(tv).find(l=>l.key.startsWith('door'));assert.equal(line.qty,.21);const stale=E.furnitureLines({...tv,doors:'open',drawers:99}).find(l=>l.key.startsWith('door'));assert.equal(stale.qty,line.qty);
const living=E.newFurniture('living');living.w12=E.W12.fromLegacy(living);living.w12.doors='hinged';let q=E.furnitureLines(living);assert.ok(q.some(l=>l.key.startsWith('glass'))&&q.some(l=>l.key.startsWith('door')));console.log('PASS',checks,'model category × door type, mixed display, stale legacy, unchanged rates');
