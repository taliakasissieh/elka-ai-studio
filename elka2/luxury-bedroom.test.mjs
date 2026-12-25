import test from 'node:test';import assert from 'node:assert/strict';import {planOptions} from './planner.mjs';import {validate,estimate,bom,bounds} from './model.mjs';import {reviewProject} from './review.mjs';
const base={kind:'bedroom',w:5000,d:4000,h:2700,style:'luxury'};
function check(o){assert.deepEqual(validate(o.project),[]);assert.deepEqual(o.estimate,estimate(o.project));assert.equal(bom(o.project).nativeImportVerified,false);const r=reviewProject(o.project);assert.equal(r.counts.errors,0);assert.equal(r.counts.warnings,0);for(const c of r.clearances){const a=o.review.clearances.find(v=>v.component===c.pieceId&&v.side===c.direction);assert.ok(a);assert.equal(a.gapMm,c.mm);assert.ok(a.meetsPlanningMinimum);}assert.ok(o.review.clearances.every(c=>c.meetsPlanningMinimum));}
test('large luxury bedroom suites have actual generous bed, seating and functional storage access',()=>{const opts=planOptions(base);assert.deepEqual(opts.map(o=>o.id),['rest','storage','suite']);assert.deepEqual(opts.map(o=>o.estimate.total),[5640.19,6057.45,5516.56]);for(const o of opts){check(o);assert.equal(o.project.pieces.length,8);const p=o.project,bed=p.pieces.find(c=>c.type==='bed');assert.deepEqual([bed.w,bed.d,bed.finish],[2000,2100,'sand']);assert.equal(p.pieces.filter(c=>c.type==='bedside'&&c.w===600&&c.finish==='oak').length,2);assert.ok(p.pieces.some(c=>c.type==='vanity'&&c.finish==='oak'));assert.ok(p.pieces.some(c=>c.type==='chair'&&c.finish==='sand'));assert.ok(p.pieces.some(c=>c.type==='dresser'));assert.ok(p.pieces.filter(c=>c.type==='wardrobe').every(c=>c.h===2600&&c.finish==='walnut'));}const rest=opts[0].project,b=rest.pieces.find(c=>c.type==='bench');assert.deepEqual([b.x,b.z,b.w,b.rotation],[0,900,1400,90]);assert.equal(reviewProject(rest).clearances.find(c=>c.code==='BED_FOOT_ACCESS').mm,1400);assert.equal(opts[1].project.pieces.some(c=>c.type==='bench'),false);assert.equal(opts[2].project.pieces.find(c=>c.type==='bed').rotation,270);});
test('luxury bedroom enlarged geometry remains valid across room size boundaries',()=>{for(const w of [5000,5100,5500,6000,7000,10000])for(const d of [4000,4200,4500,4650,4800,6000])for(const h of [2300,2500,2700,3000]){const opts=planOptions({...base,w,d,h,budget:1000});assert.equal(opts.length,3);for(const o of opts){check(o);assert.equal(o.review.withinBudget,false);}const bench=opts.find(o=>o.id==='storage').project.pieces.find(c=>c.type==='bench');assert.equal(!!bench,d>=4650);}});

test('measured opening constraints retain clean premium and honest simpler layout alternatives',()=>{
 const features=[{id:'door',type:'door',wall:'south',offsetMm:3500,widthMm:700,heightMm:2100,sillMm:0},{id:'window',type:'window',wall:'east',offsetMm:0,widthMm:900,heightMm:1000,sillMm:1300}],opts=planOptions({...base,features});
 assert.equal(opts.length,3);assert.ok(opts.filter(o=>o.project.pieces.length>=8).length>=2);
 assert.ok(opts.some(o=>o.review.simplerMeasuredAlternative&&o.id.startsWith('simpler-')));
 for(const o of opts){assert.deepEqual(o.project.room.features,features);check(o);}
 const restrictive=[{id:'door',type:'door',wall:'north',offsetMm:2000,widthMm:900,heightMm:2100,sillMm:0}];
 const fallback=planOptions({...base,features:restrictive});assert.equal(fallback.length,3);
 for(const o of fallback){assert.equal(o.review.simplerMeasuredAlternative,true);assert.ok(!o.project.pieces.some(c=>c.type==='bench'));assert.deepEqual(o.project.room.features,restrictive);check(o);}
});

test('restrictive measured room recovers a simpler clean design without pretending to fit every brief',()=>{
 const features=[{id:'door',type:'door',wall:'north',offsetMm:977,widthMm:900,sillMm:0,heightMm:2100},{id:'window',type:'window',wall:'east',offsetMm:1320,widthMm:1431,sillMm:500,heightMm:1600}];
 const opts=planOptions({...base,features});assert.ok(opts.length);for(const o of opts){assert.equal(o.review.simplerMeasuredAlternative,true);assert.deepEqual(o.project.room.features,features);check(o);}
});

test('actual vanity drawer clearance is preserved for bedroom and dressing suites with paired chairs',async()=>{
 const {cabinetOperationClearance}=await import('./cabinet-operation.mjs');
 for(const b of [base,{kind:'dressing',w:4000,d:3300,h:2800,style:'luxury'},{kind:'bedroom',w:4800,d:4000,h:2700,style:'warm'}]){
  let count=0;for(const o of planOptions(b))for(const p of o.project.pieces.filter(c=>c.type==='vanity')){assert.deepEqual(cabinetOperationClearance(o.project,p.id,{drawer:1}).warnings,[]);count++}assert.ok(count);
 }
});
