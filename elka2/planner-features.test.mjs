import test from 'node:test';
import assert from 'node:assert/strict';
import {planOptions} from './planner.mjs';
import {validate,estimate,bounds} from './model.mjs';
import {validateRoomFeatures} from './room-features.mjs';
const brief={kind:'kitchen',w:5000,d:4000,h:2700,style:'warm'};
const window={id:'measured-window',type:'window',wall:'north',offsetMm:100,widthMm:4800,sillMm:700,heightMm:1300};
const door={id:'measured-door',type:'door',wall:'south',offsetMm:2000,widthMm:900,sillMm:0,heightMm:2100};
const kitchenGaps=(project,island)=>{
 const b=bounds(island),g={north:b.z,south:project.room.d-b.z-b.d,west:b.x,east:project.room.w-b.x-b.w};
 for(const p of project.pieces.filter(c=>c.id!==island.id&&c.type!=='wall'&&(c.y??0)===0)){
 const o=bounds(p);if(o.x<b.x+b.w&&b.x<o.x+o.w){if(o.z+o.d<=b.z)g.north=Math.min(g.north,b.z-o.z-o.d);if(o.z>=b.z+b.d)g.south=Math.min(g.south,o.z-b.z-b.d);}
 if(o.z<b.z+b.d&&b.z<o.z+o.d){if(o.x+o.w<=b.x)g.west=Math.min(g.west,b.x-o.x-o.w);if(o.x>=b.x+b.w)g.east=Math.min(g.east,o.x-b.x-b.w);}
 }return g;
};
test('measured windows force layout rotation, persist exact data and map actual aisle directions',()=>{
 const features=[window],b={...brief,features},snap=JSON.stringify(b),opts=planOptions(b);
 assert.equal(opts.length,3);assert.equal(new Set(opts.map(o=>o.review.topology)).size,3);
 assert.ok(opts.every(o=>o.review.orientationDegrees!==0));
 for(const o of opts){
  assert.deepEqual(o.project.room,{w:5000,d:4000,h:2700,features});assert.deepEqual(validate(o.project),[]);assert.deepEqual(validateRoomFeatures(o.project.room,o.project.pieces),[]);assert.equal(o.estimate.total,estimate(o.project).total);assert.equal(o.review.measuredFeatures,1);assert.equal(o.review.factoryApproved,false);
  const i=o.project.pieces.find(p=>p.type==='island');if(i){const g=kitchenGaps(o.project,i);for(const c of o.review.clearances)assert.equal(c.gapMm,g[c.side]);const work=o.review.clearances.find(c=>c.planningMinimumMm===1100);assert.equal(work.side,{90:'west',180:'south',270:'east'}[o.review.orientationDegrees]);}
 }
 assert.equal(JSON.stringify(b),snap);
});
test('door plus window reserves stay clear, swapped narrow measured room can rotate, blocked rooms honestly have no design',()=>{
 const opts=planOptions({...brief,features:[window,door]});
 assert.ok(opts.length>0&&opts.length<=3);for(const o of opts)assert.deepEqual(validate(o.project),[]);
 const narrow=planOptions({...brief,w:2200,d:5000,features:[{...door,wall:'north',offsetMm:0,widthMm:800}]});
 assert.ok(narrow.length);assert.ok(narrow.every(o=>[90,270].includes(o.review.orientationDegrees)));
 assert.ok(narrow.every(o=>o.project.room.w===2200&&o.project.room.d===5000&&!validate(o.project).length));
 const features=['north','south','west','east'].map(wall=>({id:wall,type:'window',wall,offsetMm:0,widthMm:['north','south'].includes(wall)?5000:4000,sillMm:0,heightMm:2500}));
 assert.deepEqual(planOptions({...brief,features}),[]);
});
test('invalid or invented openings are rejected; absent features unchanged and explicit empty preserved',()=>{
 for(const features of [null,[{...window,widthMm:9999}],[{...window,heightMm:4000}],[{...window,source:'invented'}],[window,{...door,id:window.id}],[{...door,sillMm:10}]])assert.throws(()=>planOptions({...brief,features}),/Measured room openings/);
 const a=planOptions(brief),b=planOptions({...brief,features:[]});
 assert.deepEqual(a.map(o=>[o.id,o.project.pieces,o.estimate.total,o.review.clearances]),b.map(o=>[o.id,o.project.pieces,o.estimate.total,o.review.clearances]));
 assert.ok(a.every(o=>!Object.hasOwn(o.project.room,'features')));assert.ok(b.every(o=>o.project.room.features.length===0));
});
test('measured opening kitchen ranks complete functional layout before sparse island, while respecting actual budget',()=>{
 const features=[{...window,offsetMm:1500,widthMm:1600,sillMm:950,heightMm:1200},door];
 const b={...brief,features},opts=planOptions(b);
 assert.equal(opts.length,3);assert.equal(new Set(opts.map(o=>o.review.topology)).size,3);
 const best=opts[0],metrics=best.review.kitchenCompleteness;
 assert.equal(best.review.topology,'galley-with-island');assert.equal(best.review.recommended,true);assert.equal(best.project.pieces.length,19);
 assert.equal(metrics.completeCore,true);assert.deepEqual(metrics.missingCoreZones,[]);assert.equal(metrics.longestWorktopRunMm,3400);assert.equal(metrics.longestPrepRunMm,2000);assert.equal(metrics.storageModules,15);
 assert.ok(best.project.pieces.some(p=>p.type==='hob-base'));assert.equal(opts[1].review.topology,'galley');assert.equal(opts[1].project.pieces.length,18);assert.equal(opts[2].review.kitchenCompleteness.completeCore,false);
 const island=best.project.pieces.find(p=>p.type==='island');assert.deepEqual([island.w,island.d,island.rotation,island.x,island.z],[1800,900,90,2050,1100]);assert.deepEqual(best.review.clearances.map(c=>c.gapMm),[1100,1100,1450,1450]);assert.deepEqual(best.review.clearances.map(c=>c.gapMm),Object.values(kitchenGaps(best.project,island)));
 assert.equal(best.estimate.total,5623.27);assert.equal(best.estimate.total,estimate(best.project).total);
 assert.ok(opts.every(o=>!validate(o.project).length));
 const affordable=planOptions({...b,budget:3000});assert.equal(affordable[0].review.withinBudget,false);assert.equal(affordable[0].review.kitchenCompleteness.completeCore,true);assert.equal(affordable[0].review.aboveBudgetJOD,1163.27);assert.equal(affordable[0].review.recommendationStatus,'complete-over-budget');assert.ok(affordable[1].review.withinBudget);assert.ok(affordable[1].review.kitchenCompleteness.missingCoreZones.includes('cooking'));assert.equal(affordable[1].review.recommendationStatus,'partial-compromise');
 const mid=planOptions({...b,budget:4500});assert.equal(mid[0].review.topology,'galley');assert.ok(mid.every(o=>o.review.topology!=='galley-with-island'));
 const impossible=planOptions({...b,budget:1500});assert.ok(impossible.every(o=>o.review.withinBudget===false&&o.review.aboveBudgetJOD>0));
});

test('measured narrow complete galley is retained when the island cannot preserve four aisles',()=>{
 const b={...brief,d:3000,features:[{...door,wall:'west',offsetMm:1300}]};const opts=planOptions(b);
 assert.ok(opts.some(o=>o.review.topology==='galley'&&o.review.kitchenCompleteness.completeCore));
 assert.ok(opts.every(o=>o.review.topology!=='galley-with-island'&&!validate(o.project).length));
});
