import test from 'node:test';import assert from 'node:assert/strict';import {newProject,applyEdit,estimate,validate} from './model.mjs';import {proposeCenteredRotation} from './centered-rotation.mjs';
test('exact center quarter/half turns preserved, price unchanged, invalid fractions or collisions rejected',()=>{
 const p=applyEdit(newProject('custom'),{op:'add',piece:{id:'chair',type:'chair',x:1000,z:1000,w:500,d:550,finish:'walnut'}}),before=JSON.stringify(p);
 for(const d of [90,-90,180]){const r=proposeCenteredRotation(p,'chair',d);assert.ok(r.valid);assert.deepEqual(r.center,{x:1250,z:1275});assert.equal(r.position.x,d===180?1000:975);assert.equal(r.position.z,d===180?1000:1025);assert.deepEqual(r.nextProject.pieces[0],{...p.pieces[0],...r.position});assert.deepEqual(estimate(r.nextProject),estimate(p));assert.deepEqual(validate(r.nextProject),[]);}
 assert.equal(JSON.stringify(p),before);
 const odd=applyEdit(p,{op:'update',id:'chair',patch:{w:501}});assert.equal(proposeCenteredRotation(odd,'chair',90).reason,'FRACTIONAL_CENTER');
 const edge=applyEdit(p,{op:'update',id:'chair',patch:{x:0,z:0}});assert.equal(proposeCenteredRotation(edge,'chair',90).reason,'PLACEMENT_BLOCKED');
});
