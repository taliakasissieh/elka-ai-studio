const assert=require('node:assert/strict');global.window={ELKA:{}};global.document={addEventListener(){}};
for(const f of ['data','engine'])require('../../js/'+f+'.js');
const E=window.ELKA;E.S={settings:{},lang:'en'};E.ACT={};E.t=k=>k;E.L=x=>x.en||x;E.esc=String;E.m=String;
for(const f of ['mfg9','kitchen12','library15'])require('../../js/'+f+'.js');
let i=0;const create=()=>({id:'test'+(++i),ref:'test',type:'kitchen',room:{L:500,W:400,H:270,doors:[],windows:[]},cabMat:'m-walnut',counterMat:'m-quartz',handle:'h-profile',modules:[],lighting:{},hidden:{},appliances:{}});
const qty=(p,k)=>E.kitchenLines(p).find(l=>l.key===k)?.qty||0;
for(const item of E.KLibrary.items){
 for(const handle of ['h-profile','h-push']){
 const p=create();p.handle=handle;const r=E.KLibrary.propose(p,item.id,250,item.type==='island'?200:10);assert.ok(r.ok,item.id);p.modules=[r.module];const a=E.Mfg.model(p);
 assert.equal(qty(p,'drawers'),a.hw.runner||0,item.id+' runners');
 assert.equal(qty(p,'handles'),(a.hw.handle||0)+(a.hw.push||0),item.id+' opening hardware');
 assert.equal(a.parts.filter(v=>/^DF/.test(v.part)).length,a.hw.runner||0,item.id+' drawer fronts');
 assert.equal(new Set(a.parts.map(v=>v.id)).size,a.parts.length,item.id+' IDs');
 assert.equal(a.cabs.reduce((n,c)=>n+c.W,0),item.w*10,item.id+' width');
 if(item.type==='island')assert.equal(a.cabs.length,E.kitchenFrontConfig(r.module,p).banks);
 if(item.type==='fridge'){p.hidden.fridge=true;const b=E.Mfg.model(p);assert.notEqual(a.rev,b.rev);assert.equal(qty(p,'handles'),(b.hw.handle||0)+(b.hw.push||0));}
 if(item.type==='hob'){p.modules[0].oven=true;const b=E.Mfg.model(p);assert.equal(qty(p,'drawers'),0);assert.equal(b.hw.runner||0,0);}
 }
}
E.TABV={};require('../../js/cv10.js');const island=create();island.modules=[E.KLibrary.propose(island,'IS-180',250,200).module];E.S.settings.cvMap={assemblies:{island:{name:'fixture-assembly',verified:true}},materials:{carcass:{name:'fixture-carcass',verified:true},fronts:{name:'fixture-front',verified:true}}};E.S.project=island;
const cv=E.CV.convert(island);assert.equal(cv.readyToTest,false);assert.ok(cv.items.every(x=>x.status==='blocked'&&x.reasons.some(s=>s.includes('finished back'))));
console.log('PASS 37 catalogue variants x 2 handle styles: exact quote/BOM opening hardware and drawer runner quantities, unique IDs and widths');
