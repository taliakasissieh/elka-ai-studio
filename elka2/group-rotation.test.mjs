import test from 'node:test';import assert from 'node:assert/strict';import {newProject,applyEdit,bounds,estimate,validate} from './model.mjs';import {proposeGroupRotation} from './group-rotation.mjs';
test('exact measured group center and world rotation, source/unselected fields preserved, priced subtotal unchanged',()=>{
 let p=newProject('custom');p=applyEdit(p,{op:'add',piece:{id:'shoe',type:'shoe-storage',x:1000,z:1400,finish:'oak'}});p=applyEdit(p,{op:'add',piece:{id:'chair',type:'chair',x:2300,z:1300,finish:'walnut'}});p=applyEdit(p,{op:'add',piece:{id:'other',type:'chair',x:3500,z:3000,finish:'white'}});
 const before=JSON.stringify(p),r=proposeGroupRotation(p,['shoe','chair'],90);
 assert.ok(r.valid&&r.changed&&r.quoteIncomplete);assert.deepEqual(r.center,{x:1900,z:1575});assert.deepEqual(r.moves.map(m=>[m.id,m.x,m.z,m.rotation]),[['shoe',1725,1575,90],['chair',1625,675,90]]);assert.deepEqual(r.nextProject.pieces[2],p.pieces[2]);
 assert.deepEqual(r.nextProject.pieces.slice(0,2),p.pieces.slice(0,2).map((v,i)=>({...v,x:r.moves[i].x,z:r.moves[i].z,rotation:90})));assert.deepEqual(estimate(r.nextProject),estimate(p));assert.deepEqual(validate(r.nextProject),[]);assert.equal(JSON.stringify(p),before);
 const reverse=proposeGroupRotation(r.nextProject,['shoe','chair'],-90);assert.deepEqual(reverse.nextProject,p);
 const half=proposeGroupRotation(p,['shoe','chair'],180);assert.ok(half.valid);assert.equal(half.nextProject.pieces[0].rotation,180);
});
test('fractional mm, wall contact, collisions and missing/duplicate IDs fail closed',()=>{
 let p=newProject('custom');p=applyEdit(p,{op:'add',piece:{id:'a',type:'chair',x:1000,z:1000,w:501,d:550}});p=applyEdit(p,{op:'add',piece:{id:'b',type:'chair',x:2300,z:1000,w:501}});assert.equal(proposeGroupRotation(p,['a','b'],90).reason,'FRACTIONAL_CENTER');
 const q=applyEdit(applyEdit(newProject('custom'),{op:'add',piece:{id:'clad',type:'wall-cladding',x:0,z:0}}),{op:'add',piece:{id:'chair',type:'chair',x:1800,z:0}});
 assert.equal(proposeGroupRotation(q,['clad','chair'],90).valid,false);assert.equal(proposeGroupRotation(q,['clad','clad'],180).valid,false);assert.equal(proposeGroupRotation(q,['clad','missing'],180).valid,false);
});
