import test from 'node:test';
import assert from 'node:assert/strict';
import {brushedMetalSurfacePlan,brushedMetalUV,brushedMetalSample} from './pbr.mjs';
import {geometry} from './render.mjs';
import {estimate,bom,validate} from './model.mjs';
import {collectionConcept} from './collection-catalogue.mjs';
test('actual eligible appliance allowance and sink faces only, four rotations, local stable directional coordinates',()=>{
 let count=0;
 for(const type of ['fridge','dishwasher','sink','oven-tower','washer-space','display','wardrobe','base'])for(const rotation of [0,90,180,270]){
  const {project,piece}=collectionConcept(type),p=project.pieces[0];p.rotation=rotation;p.x=100;p.z=100;project.room={w:6000,d:6000,h:3000};
  assert.deepEqual(validate(project),[]);const faces=geometry(project,null,.58),before=JSON.stringify([project,faces,estimate(project),bom(project)]),selected=faces.filter(f=>brushedMetalSurfacePlan(p,f)&&f.id===p.id);
  if(['fridge','dishwasher','sink'].includes(type))assert.ok(selected.length>0,type);else assert.equal(selected.length,0,type);
  for(const f of selected){assert.ok([6,11].includes(f.material));for(const v of f.vs){const uv=brushedMetalUV(p,f,v);assert.ok(uv.every(Number.isFinite));}count++;}
  assert.equal(JSON.stringify([project,geometry(project,null,.58),estimate(project),bom(project)]),before);
 }
 assert.ok(count>200,count);
});
test('bounded smoothly periodic directional map and no unrelated metal',()=>{
 for(let y=0;y<32;y++)for(let x=0;x<256;x++){
  const u=x/256,v=y/32,q=brushedMetalSample(u,v),r=brushedMetalSample(u+1,v+1);
  assert.ok(q.albedo>=224&&q.albedo<=255&&q.roughness>=185&&q.roughness<=250);
  assert.ok(Math.abs(q.albedo-r.albedo)<1e-8&&Math.abs(q.roughness-r.roughness)<1e-8);
 }
 assert.equal(brushedMetalSurfacePlan({type:'wardrobe'},{part:'rail-0',material:6}),null);
 assert.equal(brushedMetalSurfacePlan({type:'fridge'},{part:'fridge-envelope',material:11}),null);
});
