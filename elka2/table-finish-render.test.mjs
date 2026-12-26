import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom,bounds} from './model.mjs';
import {geometry,detailGeometry} from './render.mjs';
const finishColors={oak:'#bf9568',walnut:'#795037',white:'#e6e2db',charcoal:'#333433'};
const rgb=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);
test('coffee and dining tables use actual editable finishes, rounded top & four tapered connected legs, same envelope across rotations',()=>{
 for(const type of ['coffee-table','dining-table'])for(const rotation of [0,90,180,270])for(const finish of Object.keys(finishColors)){
  const p=applyEdit(newProject('custom'),{op:'add',piece:{id:'table',type,x:500,z:500,rotation,finish}}),piece=p.pieces[0],box=bounds(piece),snap=JSON.stringify([p,estimate(p),bom(p)]);
  const f=geometry(p,null,.58,{styledFurniture:false}).filter(f=>f.id==='table');
  assert.ok(f.length>60);assert.ok(f.every(x=>x.material===(['oak','walnut'].includes(finish)?1:0)));
  for(const x of f)assert.deepEqual(x.c,rgb(finishColors[finish]));
  const top=f.filter(x=>x.part===type+'-top');assert.ok(top.length>6&&top.some(x=>x.vn));
  const legs=[...new Set(f.filter(x=>x.part?.startsWith(type+'-leg-')).map(x=>x.part))];assert.equal(legs.length,4);
  const ct=Math.min(type==='coffee-table'?36:42,piece.h*.12),lh=piece.h-ct;
  for(const name of legs){
   const points=f.filter(x=>x.part===name).flatMap(x=>x.vs);near(Math.min(...points.map(v=>v[1])),0);near(Math.max(...points.map(v=>v[1])),lh);
   const span=y=>{const v=points.filter(p=>Math.abs(p[1]-y)<1e-6);return Math.max(...v.map(p=>p[0]))-Math.min(...v.map(p=>p[0]));};assert.ok(span(0)<span(lh));
  }
  const vs=f.flatMap(x=>x.vs);near(Math.min(...vs.map(x=>x[0])),box.x);near(Math.max(...vs.map(x=>x[0])),box.x+box.w);near(Math.min(...vs.map(x=>x[2])),box.z);near(Math.max(...vs.map(x=>x[2])),box.z+box.d);near(Math.min(...vs.map(x=>x[1])),0);near(Math.max(...vs.map(x=>x[1])),piece.h);
  assert.equal(f.filter(x=>x.part?.startsWith(type+'-apron-')).length,type==='dining-table'?12:0);
  assert.deepEqual(geometry(p,null,.58,{styledFurniture:true}).filter(x=>x.id==='table'),f);
  assert.deepEqual(detailGeometry(p,{focusId:'table'}).faces,f);
  assert.deepEqual(validate(p),[]);assert.equal(JSON.stringify([p,estimate(p),bom(p)]),snap);
  const m=bom(p);assert.equal(m.panels.length,0);assert.ok(m.issues.some(x=>x.code==='ASSEMBLY_TEMPLATE_REQUIRED'));assert.equal(m.nativeImportVerified,false);
 }
});
test('minimum editable dimensions keep table detail within authoritative footprint',()=>{
 for(const type of ['coffee-table','dining-table']){
  const p=applyEdit(newProject('custom'),{op:'add',piece:{id:'table',type,x:500,z:500,w:200,d:180,h:150,rotation:90}}),b=bounds(p.pieces[0]);
  for(const f of geometry(p,null,.58).filter(f=>f.id==='table'))for(const [x,y,z] of f.vs)assert.ok(x>=b.x-1e-6&&x<=b.x+b.w+1e-6&&z>=b.z-1e-6&&z<=b.z+b.d+1e-6&&y>=-1e-6&&y<=150+1e-6);
 }
});
