import {test} from 'node:test';import assert from 'node:assert/strict';
import {planOptions} from './planner.mjs';import {planNotchedOptions} from './notch-planner.mjs';
import {validate,estimate,interiorFor} from './model.mjs';import {reviewProject} from './review.mjs';
const b={kind:'entryway',style:'luxury',w:5000,d:4000,h:2700};
function check(brief,options){for(const o of options){const p=o.project;assert.deepEqual(validate(p),[]);assert.deepEqual(estimate(p),o.estimate);assert.ok(o.review.clearances.every(c=>c.meetsPlanningMinimum));const r=reviewProject(p);assert.equal(r.counts.errors,0);assert.ok(!r.checks.some(c=>c.severity==='warning'&&!['UNQUOTED_SHOE_STORAGE','EXCLUDED_APPLIANCES','BUDGET_INCOMPLETE'].includes(c.code)));assert.deepEqual(p.room,{w:brief.w,d:brief.d,h:brief.h,...(brief.features?{features:brief.features}:{}),...(brief.columns?{columns:brief.columns}:{}),...(brief.notch?{notch:brief.notch}:{}),...(brief.utilities?{utilities:brief.utilities}:{})});
 const shoe=p.pieces.find(x=>x.type==='shoe-storage');if(shoe){assert.equal(interiorFor(shoe).shelves,4);assert.equal(interiorFor(shoe).drawers,0);assert.ok(r.clearances.some(c=>c.pieceId===shoe.id&&c.code==='SHOE_STORAGE_FRONT_ACCESS'&&c.mm>=800));assert.ok(o.review.clearances.some(c=>c.component===shoe.id&&c.gapMm>=800));assert.ok(o.estimate.excludedItems.some(x=>x.id===shoe.id&&x.reason==='SHOE_STORAGE_SUPPLY_AND_INSTALLATION_UNQUOTED'));assert.notEqual(o.review.withinBudget,true);}
 }return options;}
test('three actual distinct luxury arrival rooms, actual open/hinged shoe shelves and no-shoe gallery',()=>{
 const o=check(b,planOptions(b));assert.deepEqual(o.map(x=>x.id),['welcome','storage','gallery']);assert.deepEqual(o.map(x=>x.project.pieces.length),[4,5,5]);assert.deepEqual(o.map(x=>x.estimate.total),[1706,2446.73,3541.42]);
 assert.equal(interiorFor(o[0].project.pieces.find(x=>x.type==='shoe-storage')).front,'open');assert.equal(interiorFor(o[1].project.pieces.find(x=>x.type==='shoe-storage')).front,'hinged');assert.ok(o[1].project.pieces.some(x=>x.type==='wardrobe'&&interiorFor(x).hanging==='short'));assert.ok(o[2].project.pieces.filter(x=>x.type==='display').length===2&&!o[2].project.pieces.some(x=>x.type==='shoe-storage'));assert.ok(o.every(x=>x.project.pieces.some(c=>c.type==='console')&&x.project.pieces.some(c=>c.type==='bench')));
});
test('larger sizes, price-aware old alternatives, explicit unknown supply',()=>{
 for(const [w,d,h] of [[4500,3500,2300],[5000,4000,2700],[6000,4500,2800]]){const x={...b,w,d,h};assert.equal(check(x,planOptions(x)).length,3);}
 const low={...b,budget:1600},l=check(low,planOptions(low));assert.equal(l[0].estimate.total,1583.2);assert.ok(l.every(o=>o.review.simplerPricedAlternative&&!o.project.pieces.some(x=>x.type==='shoe-storage')));
 const high={...b,budget:4000},o=check(high,planOptions(high));assert.equal(o[0].id,'gallery');assert.ok(o.every(x=>x.review.fullBudgetFitKnown===false));assert.ok(o.filter(x=>x.project.pieces.some(y=>y.type==='shoe-storage')).every(x=>x.review.withinBudget===null&&x.review.pricedSubtotalWithinTarget));
});
test('measured door/column and L-notch utility exact, safe directional shoe access rechecked',()=>{
 const x={...b,features:[{id:'door',type:'door',wall:'south',offsetMm:2200,widthMm:900,sillMm:0,heightMm:2100}],columns:[{id:'col',x:2500,z:1500,w:400,d:400}]};const o=check(x,planOptions(x));assert.ok(o.length);assert.ok(o.some(y=>y.review.simplerMeasuredAlternative));
 const n={...b,w:6000,d:4500,notch:{corner:'north-west',w:1500,d:1500},utilities:[{id:'light',type:'electrical',wall:'south',offsetMm:1000,heightMm:500}]};const plans=check(n,planNotchedOptions(n));assert.ok(plans.length);assert.ok(plans.some(o=>o.project.pieces.some(p=>p.type==='shoe-storage')));
});
