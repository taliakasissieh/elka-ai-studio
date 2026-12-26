import test from 'node:test';import assert from 'node:assert/strict';
import {planOptions} from './planner.mjs';
import {interiorFor,validate,estimate} from './model.mjs';
import {reviewProject} from './review.mjs';
test('explicit mirrored or timber sliding fronts generate real guided layouts with incomplete baseline pricing',()=>{
 for(const kind of ['wardrobe','dressing'])for(const frontPreference of ['sliding','sliding-mirror']){
  const brief={kind,w:5000,d:4000,h:2800,style:'luxury',storageIntent:'balanced',frontPreference,budget:100000};
  const options=planOptions(brief);assert.equal(options.length,3);
  for(const option of options){const {project,review}=option;
   assert.deepEqual(validate(project),[]);assert.deepEqual(estimate(project),option.estimate);
   const wardrobes=project.pieces.filter(p=>p.type==='wardrobe');assert.ok(wardrobes.length);
   assert.ok(wardrobes.every(p=>interiorFor(p).front===frontPreference&&interiorFor(p).drawers===0));
   assert.equal(option.estimate.unquotedFronts.length,wardrobes.length);
   assert.equal(review.withinBudget,null);assert.equal(review.budgetScope,'incomplete-baseline-reference');
   assert.match(option.description,/not the full price/);
   const result=reviewProject(project,100000);assert.ok(result.checks.some(x=>x.code==='UNQUOTED_SLIDING_FRONTS'));assert.ok(result.checks.some(x=>x.code==='BUDGET_INCOMPLETE'));assert.ok(!result.checks.some(x=>x.code==='BUDGET_WITHIN'));
   assert.ok(reviewProject(project,1).checks.some(x=>x.code==='BUDGET_OVER'));
  }
 }
});
test('guided front never silently deletes requested external drawers; measured opening retained',()=>{
 const b={kind:'wardrobe',w:4000,d:3300,h:2800,style:'warm',frontPreference:'sliding-mirror'};
 assert.throws(()=>planOptions({...b,storageIntent:'drawer-rich'}),/without exposed drawers/);
 const window={id:'window',type:'window',wall:'north',offsetMm:2300,widthMm:1000,sillMm:1000,heightMm:1100};
 const opts=planOptions({...b,storageIntent:'hanging-shelves',features:[window],budget:100000});
 assert.ok(opts.length>=1);
 for(const o of opts){assert.deepEqual(o.project.room.features,[window]);assert.deepEqual(validate(o.project),[]);assert.ok(o.project.pieces.filter(p=>p.type==='wardrobe').every(p=>interiorFor(p).front==='sliding-mirror'));assert.equal(o.review.withinBudget,null);assert.equal(o.review.storage.drawers,0);}
 assert.throws(()=>planOptions({...b,kind:'kitchen'}),/Sliding wardrobe/);
});
