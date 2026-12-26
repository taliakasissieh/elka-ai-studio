import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,validate,estimate,bom} from './model.mjs';
import {geometry,detailGeometry} from './render.mjs';
import {groundingContactPlan} from './pbr.mjs';
import {planOptions} from './planner.mjs';
const xy=f=>f.vs.map(v=>[v[0],v[2]]);
test('actual contact and low supported underbody polygons from premium rooms, model/quote immutable',()=>{
 let contacts=0,underbody=0;
 for(const kind of ['living','bedroom','dining','office','entryway']){
  const p=planOptions({kind,style:'luxury',w:6000,d:5000,h:2700,budget:10000})[0].project;assert.deepEqual(validate(p),[]);
  const before=JSON.stringify([p,estimate(p),bom(p)]),fs=geometry(p,null,.58),g=groundingContactPlan(p,fs),support=new Set(g.contacts.map(x=>x.id));
  assert.ok(g.contacts.length>0&&g.groundedPieces>0);
  for(const c of [...g.contacts,...g.underbody]){assert.ok(support.has(c.id));assert.ok(c.polygon.length>=3);const source=fs.find(f=>f.id===c.id&&(f.part??null)===c.part&&f.n[1]<-.85&&c.polygon.every(v=>xy(f).some(w=>Math.hypot(v[0]-w[0],v[1]-w[1])<1e-6)));assert.ok(source);assert.ok(c.polygon.every(([x,z])=>x>=-.1&&z>=-.1&&x<=p.room.w+.1&&z<=p.room.d+.1));}
  assert.ok(g.contacts.every(f=>f.heightMm<=40));assert.ok(g.underbody.every(f=>f.heightMm>40&&f.heightMm<=420));
  assert.equal(JSON.stringify([p,estimate(p),bom(p)]),before);contacts+=g.contacts.length;underbody+=g.underbody.length;
 }
 assert.ok(contacts>20&&underbody>20);console.log('Actual grounding polygons',contacts,'contact',underbody,'underbody');
});
test('elevated/floating/operated parts and site objects cannot create fake floor grounding',()=>{
 const p={...newProject('custom'),room:{w:5000,d:4000,h:2700,columns:[{id:'c',x:4000,z:3000,w:300,d:300}]},pieces:[{id:'drawer',type:'drawer',x:1000,z:1000,w:900,d:600,h:820,rotation:0,finish:'oak'},{id:'wall',type:'wall',x:2000,z:0,y:1450,w:900,d:350,h:750,rotation:0,finish:'oak'}]};assert.deepEqual(validate(p),[]);
 const ops={drawer:{drawer:1}},g=groundingContactPlan(p,geometry(p,null,.58,{operations:ops}),ops);
 assert.ok(g.contacts.some(f=>f.id==='drawer'));assert.ok([...g.contacts,...g.underbody].every(f=>f.id==='drawer'&&!/^drawer-(?:front-)?\d+$/.test(f.part||'')));
 const fake=[{id:'drawer',part:'floating',n:[0,-1,0],vs:[[1500,150,1500],[1600,150,1500],[1600,150,1600],[1500,150,1600]]}];
 assert.deepEqual(groundingContactPlan(p,fake),{contacts:[],underbody:[],groundedPieces:0});
});
