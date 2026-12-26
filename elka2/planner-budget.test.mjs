import test from 'node:test';
import assert from 'node:assert/strict';
import {planOptions} from './planner.mjs';
import {estimate,validate} from './model.mjs';
const b={kind:'kitchen',w:5000,d:4000,h:2700,style:'warm'};
test('unmeasured budget never recommends incomplete kitchen over cheapest complete option',()=>{
 const opt=planOptions({...b,budget:3000});
 assert.equal(opt[0].id,'corner');assert.equal(opt[0].estimate.total,3467.32);assert.equal(opt[0].review.aboveBudgetJOD,467.32);assert.equal(opt[0].review.kitchenCompleteness.completeCore,true);assert.equal(opt[0].review.recommendationStatus,'complete-over-budget');
 assert.equal(opt[1].id,'wall');assert.equal(opt[1].estimate.total,2181.65);assert.ok(opt[1].review.withinBudget);assert.ok(opt[1].label.includes('Partial'));assert.ok(opt[1].review.kitchenCompleteness.missingCoreZones.includes('cooking'));assert.equal(opt[1].review.recommendationStatus,'partial-compromise');
 for(const o of opt){assert.deepEqual(validate(o.project),[]);assert.deepEqual(estimate(o.project),o.estimate);}
 const mid=planOptions({...b,budget:4500});assert.equal(mid[0].id,'corner');assert.equal(mid[0].review.recommendationStatus,'complete-within-budget');
 const high=planOptions({...b,budget:7000});assert.deepEqual(high.map(x=>x.project.pieces.length),[16,21,24]);assert.ok(high.every(o=>o.review.kitchenCompleteness.completeCore));
 const unpriced=planOptions(b);assert.deepEqual(unpriced.map(x=>x.project.pieces.length),[16,21,24]);assert.deepEqual(unpriced.map(x=>x.id),['island','u-shape','galley']);
});
test('no complete option is stated explicitly rather than calling a partial concept complete',()=>{
 for(const budget of [undefined,3000]){
 const opts=planOptions({...b,w:2300,d:1800,h:2100,budget});
 assert.ok(opts.length);for(const o of opts){assert.equal(o.review.kitchenCompleteness.completeCore,false);assert.equal(o.review.completeOptionAvailable,false);assert.match(o.description,/No complete validated layout/);assert.match(o.label,/Partial/);}
 }
});
