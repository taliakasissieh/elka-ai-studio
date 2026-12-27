import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom,interiorPlan,shelfElevationsMm,duplicateComponent,lightingPlan} from './model.mjs';
import {geometry} from './render.mjs';
const add=(spec={},type='wardrobe')=>applyEdit(newProject('custom'),{op:'add',piece:{id:'ward',type,x:1000,z:1000,finish:'oak',interior:{front:'open',shelves:3,drawers:0,hanging:'none',panelMm:18},...spec}});
const update=(p,patch)=>applyEdit(p,{op:'update',id:'ward',patch});
test('actual exact first shelf 300mm, real 18mm panel envelopes and mesh all rotations, unchanged subtotal and default restore',()=>{
 for(const rotation of [0,90,180,270]){
  const p=add({rotation,lighting:'vertical-led'}),old=JSON.stringify(p),q=estimate(p),custom=update(p,{shelfHeightsMm:[300,700,1300]});
  assert.deepEqual(shelfElevationsMm(custom.pieces[0]),[300,700,1300]);assert.equal(estimate(custom).total,q.total);
  const b=bom(custom);assert.deepEqual(b.pieces[0].shelfHeightsMm,[300,700,1300]);
  assert.deepEqual(b.panels.filter(x=>x.part.startsWith('shelf-')).map(x=>[x.elevationMm,x.thickness]),[[300,18],[700,18],[1300,18]]);
  assert.ok(b.issues.some(x=>x.code==='CUSTOM_SHELF_POSITION_SUPPORT_TEMPLATE_REQUIRED'));
  const faces=geometry(custom,null,0);for(const [i,h] of [300,700,1300].entries()){
   const ys=faces.filter(x=>x.id==='ward'&&x.part==='shelf-'+(i+1)).flatMap(f=>f.vs.map(v=>v[1]));
   assert.ok(ys.length);assert.ok(Math.abs(Math.min(...ys)-h)<1e-6);assert.ok(Math.abs(Math.max(...ys)-h-18)<1e-6);
  }
  const light=lightingPlan(custom.pieces[0]);assert.ok(light.segments.every(seg=>![300,700,1300].some(y=>seg.y0<y+18&&seg.y1>y)));
  const restored=update(custom,{shelfHeightsMm:[]});assert.deepEqual(restored,p);assert.equal(JSON.stringify(p),old);
 }
});
test('exact count, integer, minimum gaps, top gap, drawer and hanging reservations, invalid type rejected atomically',()=>{
 const p=add(),old=JSON.stringify(p);for(const custom of [[300,400,700],[100,700,1300],[300,700,2300],[300,700],[300,700,1300.5],null,{},[300,700,1300,1600]])assert.throws(()=>update(p,{shelfHeightsMm:custom}));
 assert.equal(JSON.stringify(p),old);assert.throws(()=>add({shelfHeightsMm:[300,700,1300]},'display'));
 const hanging=add({interior:{front:'hinged',shelves:2,drawers:0,hanging:'long',panelMm:18}});
 assert.throws(()=>update(hanging,{shelfHeightsMm:[300,2000]}));assert.doesNotThrow(()=>update(hanging,{shelfHeightsMm:[1606,2000]}));
 const drawers=add({interior:{front:'hinged',shelves:2,drawers:2,hanging:'none',panelMm:18}});
 assert.throws(()=>update(drawers,{shelfHeightsMm:[300,1500]}));assert.doesNotThrow(()=>update(drawers,{shelfHeightsMm:[900,1500]}));
 const custom=update(p,{shelfHeightsMm:[300,700,1300]});assert.throws(()=>update(custom,{interior:{shelves:2}}));assert.doesNotThrow(()=>update(custom,{interior:{shelves:2},shelfHeightsMm:[]}));
});
test('custom persisted geometry survives save, exact duplicate and legal movement; invalid resize rejected',()=>{
 const p=update(add(),{shelfHeightsMm:[300,700,1300]}),saved=JSON.parse(JSON.stringify(p));assert.deepEqual(validate(saved),[]);
 const duplicate=duplicateComponent(saved,'ward','ward-copy');assert.deepEqual(duplicate.pieces[1].shelfHeightsMm,[300,700,1300]);
 const moved=update(saved,{x:1500,rotation:90});assert.deepEqual(shelfElevationsMm(moved.pieces[0]),[300,700,1300]);
 assert.throws(()=>update(saved,{h:1400}));
 assert.equal(interiorPlan(saved.pieces[0]).boxes.filter(x=>x.part.startsWith('shelf')).length,3);
});
