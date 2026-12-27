import {test} from 'node:test';import assert from 'node:assert/strict';
import {planOptions} from './planner.mjs';import {validate,estimate} from './model.mjs';import {reviewProject} from './review.mjs';import {validateRoomFeatures,validateRoomColumns} from './room-features.mjs';
const f=(wall,offsetMm,widthMm)=>({id:wall,type:'window',wall,offsetMm,widthMm,sillMm:950,heightMm:1250});
const b={kind:'kitchen',style:'warm',w:5000,d:4000,h:2700,budget:7000,features:[f('north',400,2200),f('west',200,1300),f('east',800,1300)]};
test('three complete distinct measured-window rescues, actual upper-only omissions and exact cost',()=>{
 const opts=planOptions(b);assert.deepEqual(opts.map(x=>x.id),['window-adapted-galley','window-adapted-island','window-adapted-corner']);assert.deepEqual(opts.map(x=>x.estimate.total),[4969.31,4861,2995.44]);
 assert.deepEqual(opts.map(x=>x.review.measuredWindowAdaptation.omittedUpperCount),[3,3,3]);assert.deepEqual(opts.map(x=>x.review.measuredWindowAdaptation.cooktopAdjacentWindowCount),[0,0,0]);
 for(const o of opts){const p=o.project,a=o.review.measuredWindowAdaptation;assert.deepEqual(p.room.features,b.features);assert.deepEqual(validate(p),[]);assert.deepEqual(estimate(p),o.estimate);assert.ok(o.review.kitchenCompleteness.completeCore);assert.ok(o.review.clearances.every(c=>c.meetsPlanningMinimum));assert.ok(reviewProject(p).checks.every(c=>c.severity!=='error'&&(c.severity!=='warning'||c.code==='EXCLUDED_APPLIANCES')));assert.equal(a.lowerComponentsPreserved,true);assert.equal(a.windowOperationVerified,false);
  for(const x of a.omittedUpperCabinets){assert.ok(!p.pieces.some(c=>c.id===x.id));assert.ok(validateRoomFeatures(p.room,[{...x,type:'wall',y:1450}]).length);assert.equal(validateRoomFeatures({...p.room,features:[]},[{...x,type:'wall',y:1450}]).length,0);}
  assert.match(o.description,/omitted solely to keep measured windows clear/);assert.match(o.descriptionAr,/استبعاد/);
  assert.equal(a.cooktopAdjacentWindowCount,0);
 }
});
test('existing complete measured geometry untouched; blocked lower envelope remains blocked',()=>{
 const old={...b,features:[f('north',1400,1600),f('south',1400,1600)]};const o=planOptions(old);assert.deepEqual(o.map(x=>x.id),['galley-island-r90','galley-r90','island-r90']);assert.deepEqual(o.map(x=>x.estimate.total),[5623.27,4163.27,3509.2]);assert.ok(o.every(x=>!x.review.measuredWindowAdaptation));
 const blocked={...b,features:[...b.features.map(x=>({...x,sillMm:100,heightMm:2000})),{...f('south',1000,2800),sillMm:100,heightMm:2000}]};assert.ok(planOptions(blocked).every(x=>!x.review.measuredWindowAdaptation&&!x.review.kitchenCompleteness.completeCore));
});
test('cooktop immediately behind actual window is not offered as rescued complete core',()=>{
 const x={...b,features:[f('north',600,2200),f('west',800,1600),f('east',800,1600)]};const o=planOptions(x);
 assert.deepEqual(o.filter(c=>c.review.measuredWindowAdaptation).map(c=>c.id),['window-adapted-galley']);assert.ok(!o.some(c=>['window-adapted-island-r180','window-adapted-corner-r180'].includes(c.id)));
});
test('measured column does not get used as omission permission',()=>{
 const x={...b,columns:[{id:'col',x:2000,z:1600,w:300,d:300}]};for(const o of planOptions(x)){assert.deepEqual(o.project.room.columns,x.columns);assert.deepEqual(validate(o.project),[]);assert.deepEqual(estimate(o.project),o.estimate);if(o.review.measuredWindowAdaptation)for(const c of o.review.measuredWindowAdaptation.omittedUpperCabinets)assert.equal(validateRoomColumns(o.project.room,[{...c,type:'wall',y:1450}]).length,0);}
});
