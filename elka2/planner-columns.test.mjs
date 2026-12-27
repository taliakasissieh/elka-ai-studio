import test from 'node:test';import assert from 'node:assert/strict';
import {planOptions} from './planner.mjs';import {bounds,validate,estimate,bom} from './model.mjs';import {reviewProject} from './review.mjs';import {cabinetOperationClearance} from './cabinet-operation.mjs';
const base={w:6000,d:5000,h:2700,style:'luxury'},col={id:'column',x:2600,z:2300,w:300,d:300};
const pWarn=new Set(['EXCLUDED_APPLIANCES','UNQUOTED_SLIDING_FRONTS','UNQUOTED_CABINET_LIGHTING','UNQUOTED_TABLE_PROFILE','UNQUOTED_SECTIONAL_HAND','UNQUOTED_UPHOLSTERY_PROFILE','UNQUOTED_GLAZING_PROFILE']);
function check(o,b){const p=o.project,r=reviewProject(p);assert.deepEqual(validate(p),[]);assert.deepEqual(p.room.columns,b.columns);assert.deepEqual(p.room.features,b.features);assert.equal(p.room.w,b.w);assert.equal(p.room.d,b.d);assert.equal(p.room.h,b.h);assert.deepEqual(o.estimate,estimate(p));assert.equal(bom(p).nativeImportVerified,false);assert.ok(!r.checks.some(c=>c.severity==='error'||c.severity==='warning'&&!pWarn.has(c.code)&&!(c.code==='UNQUOTED_SHOE_STORAGE'&&p.pieces.some(x=>x.type==='shoe-storage'&&o.estimate.excludedItems.some(e=>e.id===x.id&&e.reason==='SHOE_STORAGE_SUPPLY_AND_INSTALLATION_UNQUOTED'))&&o.review.withinBudget!==true)&&!(c.code==='UNQUOTED_BLIND_CORNER_BASE'&&p.pieces.some(x=>x.type==='blind-corner-base'&&o.estimate.excludedItems.some(e=>e.id===x.id&&e.reason==='BLIND_CORNER_BASE_SUPPLY_AND_INSTALLATION_UNQUOTED'))&&o.review.withinBudget!==true)));assert.equal(o.review.measuredColumns,b.columns.length);assert.match(o.review.notice,/not a connected circulation/);assert.ok(o.review.clearances.length);
 const pieceIds=new Set(p.pieces.map(c=>c.id));for(const c of b.columns)assert.ok(!pieceIds.has(c.id));
 for(const v of o.review.clearances){assert.ok(pieceIds.has(v.component));assert.ok(['north','south','east','west'].includes(v.side));assert.ok(v.meetsPlanningMinimum&&v.gapMm>=v.planningMinimumMm);}
 for(const c of p.pieces)assert.ok(!cabinetOperationClearance(p,c.id,{door:1,drawer:1}).warnings.some(w=>w.targetType==='column'));
}
test('all eight column-aware room kinds preserve canonical measured site and actual clear access, honest no fit',()=>{
 let count=0;for(const kind of ['kitchen','wardrobe','dressing','living','bedroom','dining','office','entryway']){const b={...base,kind,columns:[col]},snap=JSON.stringify(b),o=planOptions(b);if(kind==='dining')assert.equal(o.length,0);else assert.ok(o.length,kind);for(const option of o){check(option,b);count++;}assert.equal(JSON.stringify(b),snap);}assert.ok(count>=18);
});
test('measured 5×4 kitchen still recommends complete cooking galley under 7000; partial labelled separately',()=>{
 const features=[{id:'window',type:'window',wall:'north',offsetMm:1500,widthMm:1600,sillMm:950,heightMm:1200},{id:'door',type:'door',wall:'south',offsetMm:2000,widthMm:900,sillMm:0,heightMm:2100}],b={kind:'kitchen',w:5000,d:4000,h:2700,style:'warm',budget:7000,features,columns:[{id:'column',x:2200,z:1000,w:300,d:300}]};
 const opts=planOptions(b);assert.equal(opts[0].id,'galley-r90');assert.equal(opts[0].estimate.total,4163.27);assert.ok(opts[0].review.kitchenCompleteness.completeCore);for(const o of opts)check(o,b);assert.ok(opts.some(o=>!o.review.kitchenCompleteness.completeCore));
});
test('signature island retains stricter original directional working clearance; obstruction reduces actual 1200 to 1050 and rejects signature',()=>{
 const b={...base,kind:'kitchen',columns:[{id:'col',x:5700,z:4500,w:200,d:200}]},a=planOptions(b),i=a.find(o=>o.id==='island');assert.ok(i);const north=i.review.clearances.find(c=>c.component===i.project.pieces.find(p=>p.type==='island').id&&c.side==='north');assert.equal(north.planningMinimumMm,1100);assert.ok(north.gapMm>=1100);check(i,b);
 const blocked={...b,columns:[{id:'col',x:2200,z:650,w:100,d:100}]},opts=planOptions(blocked);assert.ok(!opts.some(o=>o.id==='island'));for(const o of opts)check(o,blocked);
});
test('strict invalid columns, measured ID conflict remapped deterministically without changing site, no columns/empty exact',()=>{
 const b={...base,kind:'living'};for(const bad of [null,{},[{...col,x:-1}],[{...col,w:99}],[col,{...col,id:'other'}]])assert.throws(()=>planOptions({...b,columns:bad}),/columns/);
 assert.throws(()=>planOptions({...b,features:[{id:'column',type:'door',wall:'south',offsetMm:0,widthMm:900,sillMm:0,heightMm:2100}],columns:[col]}),/duplicate/);
 const measured={...b,columns:[{...col,id:'piece-1'}]},opts=planOptions(measured);assert.ok(opts.length);for(const o of opts){check(o,measured);assert.ok(o.project.pieces.some(p=>p.id==='layout-piece-1'));}
 const norm=opts=>opts.map(o=>({...o,project:{...o.project,id:'fixed'}}));assert.deepEqual(norm(planOptions({...b,columns:[]})),norm(planOptions(b)));
});
