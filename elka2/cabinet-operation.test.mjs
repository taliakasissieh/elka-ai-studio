import {claddingFixturePosition} from './cladding-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,interiorPlan,estimate,bom,validate,INTERIOR_TYPES} from './model.mjs';
import {cabinetOperationPlan,cabinetOperationClearance} from './cabinet-operation.mjs';
test('operation derives exact hinges, matching drawer front travel, and preserves all model data',()=>{
 const p=newProject('wardrobe'),id=p.pieces[0].id,q=applyEdit(p,{op:'update',id,patch:{interior:{front:'glass',drawers:2,shelves:2,hanging:'long'}}});
 const c=q.pieces[0],snap=JSON.stringify(q),e=JSON.stringify(estimate(q)),b=JSON.stringify(bom(q)),ip=interiorPlan(c);
 const op=cabinetOperationPlan(c,{door:1,drawer:1});
 assert.equal(op.supported,true);assert.equal(op.doors.length,2);assert.equal(op.drawers.length,2);
 for(const d of op.doors){const box=ip.boxes.find(x=>x.part===d.part),sign=d.hinge==='left'?-1:1,t=op.transforms[d.part];assert.equal(t.pivotX,box.x+sign*box.w/2);assert.equal(t.pivotZ,box.z+box.d/2);assert.equal(t.angleRadians,sign*Math.PI/2);}
 for(const d of op.drawers){const box=ip.boxes.find(x=>x.part===d.part);assert.equal(d.maxExtensionMm,box.d*.75);assert.deepEqual(op.transforms[d.part],op.transforms[d.frontPart]);}
 const selected=cabinetOperationPlan(c,{door:.5,drawer:2,doorParts:['door-1'],drawerParts:['drawer-2']});assert.equal(selected.transforms['door-1'].angleRadians,-Math.PI/4);assert.equal(selected.transforms['door-2'],undefined);assert.equal(selected.transforms['drawer-1'],undefined);
 assert.equal(selected.transforms['drawer-2'].dz,op.drawers[1].maxExtensionMm);
 assert.deepEqual(cabinetOperationPlan(c,{door:NaN,drawer:-1}).transforms,{});
 assert.equal(JSON.stringify(q),snap);assert.equal(JSON.stringify(estimate(q)),e);assert.equal(JSON.stringify(bom(q)),b);assert.deepEqual(validate(q),[]);
});
test('every supported cabinet gets operations only for actual fronts or drawers; unsupported geometry remains honest',()=>{
 for(const type of INTERIOR_TYPES){const c=applyEdit(newProject('custom'),{op:'add',piece:{type,x:100,z:type==='floating-media'?0:100}}).pieces[0],ip=interiorPlan(c),o=cabinetOperationPlan(c,{door:1,drawer:1});assert.equal(o.doors.length,ip.boxes.filter(b=>/^door-\d+$/.test(b.part)).length);assert.equal(o.drawers.length,ip.boxes.filter(b=>/^drawer-\d+$/.test(b.part)).length);}
 for(const type of ['sink','island','fridge','oven-tower','sofa','media-wall']){const p=applyEdit(newProject('custom'),{op:'add',piece:{type,x:100,z:100}}).pieces[0];assert.equal(cabinetOperationPlan(p,{door:1}).supported,false);}
});
test('conservative sweep warns at all oriented fronts and ignores closed or vertically separate neighbors',()=>{
 for(const rotation of [0,90,180,270]){
  let p=newProject('custom');p=applyEdit(p,{op:'add',piece:{type:'base',x:1000,z:1000,rotation}});const id=p.pieces[0].id;
  const positions={0:[1000,1650],90:[1650,1000],180:[1000,350],270:[350,1000]};const [x,z]=positions[rotation];
  p=applyEdit(p,{op:'add',piece:{type:'base',x,z}});assert.ok(cabinetOperationClearance(p,id,{door:1}).warnings.some(w=>w.code==='POSSIBLE_NEIGHBOR_SWEEP'));assert.equal(cabinetOperationClearance(p,id,{}).warnings.length,0);
 }
 let p=applyEdit(newProject('custom'),{op:'add',piece:{type:'drawer',x:100,z:3400}});assert.ok(cabinetOperationClearance(p,p.pieces[0].id,{drawer:1}).warnings.some(w=>w.code==='POSSIBLE_ROOM_SWEEP'));
 p=applyEdit(newProject('custom'),{op:'add',piece:{type:'base',x:500,z:500}});p=applyEdit(p,{op:'add',piece:{type:'wall',x:500,z:1150,y:1450}});assert.equal(cabinetOperationClearance(p,p.pieces[0].id,{door:1}).warnings.length,0);
});
