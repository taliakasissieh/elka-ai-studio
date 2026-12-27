import {test} from 'node:test';import assert from 'node:assert/strict';
import {planOptions} from './planner.mjs';import {planNotchedOptions} from './notch-planner.mjs';import {validate,estimate,blindCornerPlan} from './model.mjs';import {reviewProject} from './review.mjs';import {cabinetOperationClearance} from './cabinet-operation.mjs';import {cooktopWindowAdjacency} from './kitchen-placement.mjs';
const b={kind:'kitchen',style:'luxury',w:6000,d:4500,h:2700,budget:9000};
function check(o,brief){const p=o.project;assert.deepEqual(validate(p),[]);assert.deepEqual(estimate(p),o.estimate);assert.deepEqual(p.room,{w:brief.w,d:brief.d,h:brief.h,...(brief.features?{features:brief.features}:{}),...(brief.columns?{columns:brief.columns}:{})});assert.ok(o.review.clearances.every(c=>c.meetsPlanningMinimum));
 if(o.review.optionalBlindCorner){assert.ok(o.review.kitchenCompleteness.completeCore);assert.equal(o.review.withinBudget,null);assert.equal(o.review.fullBudgetFitKnown,false);assert.equal(o.review.blindCornerSupplyExcluded,true);const c=p.pieces.find(x=>x.type==='blind-corner-base'),plan=blindCornerPlan(c);assert.deepEqual([plan.accessBayWidthMm,plan.accessDoorWidthMm,plan.blindFrontWidthMm],[500,496,560]);assert.ok(o.estimate.excludedItems.some(x=>x.id===c.id&&x.reason==='BLIND_CORNER_BASE_SUPPLY_AND_INSTALLATION_UNQUOTED'));assert.ok(!cabinetOperationClearance(p,c.id,{door:1,drawer:1}).warnings.length);assert.ok(reviewProject(p).clearances.some(x=>x.pieceId===c.id&&x.code==='BLIND_CORNER_FRONT_ACCESS'&&x.mm>=900));assert.ok(!reviewProject(p).checks.some(x=>x.severity==='warning'&&!['UNQUOTED_BLIND_CORNER_BASE','EXCLUDED_APPLIANCES'].includes(x.code)));assert.equal(cooktopWindowAdjacency(p.pieces,p.room).length,0);}
}
test('optional actual accessible north-facing blind corner distinct third complete concept with original first two exact',()=>{
 const o=planOptions(b);assert.deepEqual(o.map(x=>x.id),['island','u-shape','blind-corner']);assert.deepEqual(o.map(x=>x.estimate.total),[6946.35,7261.78,4524.73]);assert.deepEqual(o.map(x=>x.project.pieces.length),[20,26,16]);for(const x of o)check(x,b);const c=o[2].project.pieces.find(x=>x.type==='blind-corner-base');assert.deepEqual([c.x,c.z,c.rotation],[0,0,0]);assert.equal(o[2].review.clearances.find(x=>x.component===c.id).gapMm,950);assert.equal(o[2].review.recommendationStatus,'complete-priced-scope-unknown');
});
test('larger size preserves ordinary options, low target never picks excluded corner as cheap, old 5m fixture unchanged',()=>{
 for(const [w,d,h] of [[5500,4300,2400],[6500,5000,2800]]){const x={...b,w,d,h,budget:10000};const a=planOptions(x);assert.ok(a.some(x=>x.review.optionalBlindCorner));for(const y of a)check(y,x);}
 const low=planOptions({...b,budget:5000});assert.deepEqual(low.map(o=>o.id),['corner','wall','island']);assert.deepEqual(low.map(o=>o.estimate.total),[5217.37,3075.09,6946.35]);assert.ok(low.every(x=>!x.review.optionalBlindCorner));
 const old=planOptions({...b,w:5000,d:4000,budget:7000});assert.ok(old.every(x=>!x.review.optionalBlindCorner));
});
test('measured door/column verified optional placement; blocked site and L-notch preserve ordinary layouts',()=>{
 const fixtures=[{features:[{id:'d',type:'door',wall:'south',offsetMm:5000,widthMm:900,sillMm:0,heightMm:2100}]},{columns:[{id:'c',x:2600,z:2000,w:300,d:300}]}];
 for(const f of fixtures){const x={...b,...f},a=planOptions(x);assert.ok(a.some(x=>x.review.optionalBlindCorner));for(const o of a)check(o,x);}
 const blocked={...b,features:[{id:'d',type:'door',wall:'north',offsetMm:0,widthMm:1000,sillMm:0,heightMm:2100}],columns:fixtures[1].columns};assert.ok(planOptions(blocked).every(o=>!o.review.optionalBlindCorner));
 const n={...b,notch:{corner:'north-west',w:1000,d:1000}},a=planNotchedOptions(n);assert.deepEqual(a.map(o=>o.estimate.total),[6946.35,6129.87,5179.7]);assert.ok(a.every(o=>!o.project.pieces.some(p=>p.type==='blind-corner-base')));
});
