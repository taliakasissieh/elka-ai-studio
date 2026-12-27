import test from 'node:test';import assert from 'node:assert/strict';import {newProject,applyEdit,estimate,bounds,validate} from './model.mjs';import {proposeGroupEdgeAlignment} from './group-edge-alignment.mjs';
const add=(p,id,x,z,rotation=0)=>applyEdit(p,{op:'add',piece:{type:'chair',id,x,z,rotation,finish:'oak'}});
test('match each rotated physical edge on one axis, reference and unselected stay fixed, exact prices',()=>{
 for(const edge of ['west','east','north','south']){
  const horizontal=['west','east'].includes(edge),ref=horizontal?[1000,0]:[0,1000],a=horizontal?[2000,1000]:[1000,2000],b=horizontal?[2400,2000]:[2000,2400];
  const p=add(add(add(add(newProject('custom'),'reference',...ref,90),'a',...a),'b',...b),'other',3500,3000),before=JSON.stringify(p),r=proposeGroupEdgeAlignment(p,['reference','a','b'],'reference',edge);
  assert.ok(r.valid&&r.changed,edge);assert.deepEqual(r.nextProject.pieces[0],p.pieces[0]);assert.deepEqual(r.nextProject.pieces[3],p.pieces[3]);assert.deepEqual(estimate(r.nextProject),estimate(p));assert.deepEqual(validate(r.nextProject),[]);
  const q=bounds(p.pieces[0]),coord=edge==='west'?q.x:edge==='east'?q.x+q.w:edge==='north'?q.z:q.z+q.d;
  for(let i=1;i<3;i++){const old=p.pieces[i],n=r.nextProject.pieces[i],f=bounds(n);assert.equal(edge==='west'?f.x:edge==='east'?f.x+f.w:edge==='north'?f.z:f.z+f.d,coord);assert.deepEqual(n,{...old,...(horizontal?{x:n.x}:{z:n.z})});}
  assert.equal(JSON.stringify(p),before);assert.equal(proposeGroupEdgeAlignment(r.nextProject,['reference','a','b'],'reference',edge).changed,false);
 }
});
test('overlap or missing reference rejects whole detached group',()=>{
 const p=add(add(newProject('custom'),'a',0,0),'b',1000,0),before=JSON.stringify(p);
 assert.equal(proposeGroupEdgeAlignment(p,['a','b'],'a','west').reason,'PLACEMENT_BLOCKED');assert.equal(proposeGroupEdgeAlignment(p,['a','b'],'c','west').valid,false);assert.equal(JSON.stringify(p),before);
});
