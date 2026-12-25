import test from 'node:test';
import assert from 'node:assert/strict';
import {architecturalContext} from './architectural-scene.mjs';
import {newProject,estimate,bom,applyEdit} from './model.mjs';
import {wallSegments} from './room-features.mjs';
test('optional context never mutates canonical furniture or pricing; measured wall apertures remain unpainted',()=>{
 for(const kind of ['kitchen','wardrobe','bedroom','living','dining','office','dressing','entryway']){
  const p=newProject(kind),before=JSON.stringify(p),q=estimate(p),b=bom(p);
  const plan=architecturalContext(p,.58,true);
  assert.equal(JSON.stringify(p),before);assert.deepEqual(estimate(p),q);assert.deepEqual(bom(p),b);
  if(plan.rug){const a=plan.rug;assert.ok(a.x>=0&&a.z>=0&&a.x+a.w<=p.room.w&&a.z+a.d<=p.room.d);}
  if(plan.pendant)assert.ok(plan.pendant.top<=p.room.h&&plan.pendant.bottom>0);
 }
 const empty=newProject('custom'),withOpening=applyEdit(empty,{op:'room',patch:{features:[{id:'measured-window',type:'window',wall:'north',offsetMm:700,widthMm:2200,sillMm:700,heightMm:1400}]}});
 const p=architecturalContext(withOpening,.58,true);
 for(const a of p.art)assert.ok(wallSegments(withOpening.room,a.wall).some(s=>a.x>=s.offsetMm&&a.x+a.w<=s.offsetMm+s.widthMm&&a.y>=s.yMm&&a.y+a.h<=s.yMm+s.heightMm));
});

test('styled kitchen work zones follow measured walls without covering openings or altering furniture',()=>{
 let p=newProject('kitchen');
 const win={id:'test-kitchen-window',type:'window',wall:'south',offsetMm:600,widthMm:1500,sillMm:1000,heightMm:1000};
 p=applyEdit(p,{op:'room',patch:{features:[win]}});
 const before=JSON.stringify(p),price=estimate(p),parts=bom(p);
 const context=architecturalContext(p,.58,true);
 assert.ok(context.backsplash.length>0);assert.ok(context.underlights.length>0);
 for(const a of [...context.backsplash,...context.underlights])assert.ok(wallSegments(p.room,a.wall).some(s=>a.x>=s.offsetMm&&a.x+a.w<=s.offsetMm+s.widthMm&&a.y>=s.yMm&&a.y+a.h<=s.yMm+s.heightMm));
 assert.equal(JSON.stringify(p),before);assert.deepEqual(estimate(p),price);assert.deepEqual(bom(p),parts);
});

test('optional bedside lamps fit actual surfaces and never alter designs, estimates or BOM',()=>{
 const p=newProject('bedroom'),snapshot=JSON.stringify(p),price=estimate(p),parts=bom(p);
 const lamps=architecturalContext(p).bedsideLamps;
 assert.equal(lamps.length,2);
 for(const a of lamps){
  const q=p.pieces.find(q=>q.id===a.id);
  assert.equal(q.type,'bedside');assert.equal(a.y,q.h);
  assert.ok(a.x-a.rad>=q.x&&a.x+a.rad<=q.x+q.w&&a.z-a.rad>=q.z&&a.z+a.rad<=q.z+q.d);
  assert.ok(a.y+a.h<p.room.h);
 }
 assert.equal(JSON.stringify(p),snapshot);assert.deepEqual(estimate(p),price);assert.deepEqual(bom(p),parts);
 assert.equal(architecturalContext(newProject('living')).bedsideLamps.length,0);
 const id=lamps[0].id,smaller=applyEdit(p,{op:'update',id,patch:{w:300}});
 assert.equal(architecturalContext(smaller).bedsideLamps.length,1);
});
