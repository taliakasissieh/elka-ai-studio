import test from 'node:test';
import assert from 'node:assert/strict';
import {planOptions} from './planner.mjs';
import {estimate,validate,interiorFor,hasUnquotedOptions} from './model.mjs';
import {reviewProject} from './review.mjs';
const brief={kind:'wardrobe',style:'warm',w:5000,d:4000,h:2800};
function actual(b){
 const options=planOptions(b);
 for(const o of options){
  assert.deepEqual(validate(o.project),[]);assert.deepEqual(estimate(o.project),o.estimate);
  assert.deepEqual(o.project.room,{w:b.w,d:b.d,h:b.h,...(b.features?{features:b.features}:{}),...(b.columns?.length?{columns:b.columns}:{})});
  const r=reviewProject(o.project);assert.equal(r.counts.errors,0);assert.ok(!r.checks.some(c=>c.severity==='warning'&&c.code!=='UNQUOTED_SLIDING_FRONTS'));
  assert.ok(o.review.clearances.every(c=>c.meetsPlanningMinimum));assert.equal(o.review.factoryApproved,false);
  if(b.storageIntent==='hanging-shelves')assert.ok(o.project.pieces.every(c=>interiorFor(c).drawers===0));
  if(b.storageIntent==='drawer-rich')assert.ok(o.review.storage.drawers>0);
  assert.equal(o.review.fullBudgetFitKnown,false);assert.equal(o.review.pricedSubtotalWithinTarget,b.budget===undefined?null:o.estimate.total<=b.budget);
  if(b.frontPreference){assert.ok(o.project.pieces.filter(c=>c.type==='wardrobe').every(c=>interiorFor(c).front===b.frontPreference));assert.ok(hasUnquotedOptions(o.estimate));assert.notEqual(o.review.withinBudget,true);}
 }
 return options;
}
test('three actual roomy wardrobe programmes, extra hanging and adaptive wall length',()=>{
 const o=actual(brief);assert.deepEqual(o.map(x=>x.id),['linear','corner','double']);assert.deepEqual(o.map(x=>x.project.pieces.length),[4,5,6]);
 assert.equal(o[0].project.pieces.reduce((a,c)=>a+c.w,0),4800);assert.deepEqual(o.map(x=>x.review.storage.longHanging+x.review.storage.shortHanging),[3,4,5]);
 assert.deepEqual(o.map(x=>x.estimate.total),[3891.92,5406.61,6130.68]);
});
test('explicit storage/front intent, low target, multiple dimensions and style',()=>{
 for(const style of ['warm','minimal'])for(const [w,d,h] of [[4000,3000,2300],[5000,4000,2800],[6200,4500,3000]])for(const intent of ['balanced','hanging-shelves','drawer-rich'])assert.ok(actual({...brief,w,d,h,style,storageIntent:intent}).length>=1);
 assert.equal(actual({...brief,frontPreference:'sliding-mirror',budget:7000}).length,3);
 const low=actual({...brief,budget:3500});assert.equal(low[0].id,'simpler-linear');assert.ok(low[0].estimate.total<3500);assert.equal(new Set(low.map(o=>o.review.topology)).size,3);
});
test('measured opening and column force valid reorientation',()=>{
 const o=actual({...brief,features:[{id:'door',type:'door',wall:'north',offsetMm:1900,widthMm:900,sillMm:0,heightMm:2100}],columns:[{id:'col',x:2000,z:1500,w:400,d:400}]});
 assert.equal(o.length,3);assert.ok(o.every(x=>x.review.orientationDegrees!==0));assert.equal(new Set(o.map(x=>x.review.topology)).size,3);
});
