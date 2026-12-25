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
