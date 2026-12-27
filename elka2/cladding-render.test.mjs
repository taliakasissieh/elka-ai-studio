import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,claddingWallContact,claddingPlan,estimate,bom,bounds,validate} from './model.mjs';
import {geometry,detailGeometry} from './render.mjs';
import {architecturalContext} from './architectural-scene.mjs';
import {timberGrainLayout} from './pbr.mjs';
import {collectionConcept} from './collection-catalogue.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
test('actual cladding backing and slat boxes exact across all wall orientations, dimensions and material finishes',()=>{
 let count=0;
 for(const [w,h] of [[400,600],[1200,2400],[1237,2200],[3500,3000]])for(const rotation of [0,90,180,270])for(const finish of ['oak','walnut','white']){
  const room={w:6000,d:5000,h:3200},x=rotation===90?0:rotation===270?room.w-40:400,z=rotation===0?0:rotation===180?room.d-40:400;
  const p0={...newProject('custom'),room};const q=applyEdit(p0,{op:'add',piece:{id:'clad',type:'wall-cladding',x,z,w,h,d:40,rotation,finish}}),p=q.pieces[0],plan=claddingPlan(p),b=bounds(p),theta=rotation*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta),tx=b.x+b.w/2,tz=b.z+b.d/2,local=([x,y,z])=>[(x-tx)*c-(z-tz)*s,y,(x-tx)*s+(z-tz)*c];
  assert.deepEqual(validate(q),[]);assert.ok(claddingWallContact(room,p));const snap=JSON.stringify([q,estimate(q),bom(q)]),mesh=geometry(q,null,.58,{styledFurniture:false}).filter(f=>f.id==='clad');
  assert.equal(mesh.length,plan.boxes.length*6);assert.deepEqual(detailGeometry(q,{focusId:'clad'}).faces,mesh);const grain=timberGrainLayout(q,mesh);
  for(const box of plan.boxes){const f=mesh.filter(f=>f.part===box.part);assert.equal(f.length,6);const vs=f.flatMap(f=>f.vs).map(local);for(const [i,k,d] of [[0,'x','w'],[1,'y','h'],[2,'z','d']]){near(Math.min(...vs.map(v=>v[i])),box[k]-box[d]/2);near(Math.max(...vs.map(v=>v[i])),box[k]+box[d]/2);}assert.ok(f.every(f=>f.vs.every(v=>v.every(Number.isFinite))));if(finish!=='white')for(const face of f)for(const v of face.vs)assert.ok(grain.uv(face,v).every(Number.isFinite));count++;}
  assert.equal(JSON.stringify([q,estimate(q),bom(q)]),snap);assert.equal(estimate(q).total,0);assert.ok(estimate(q).excludedItems.length);const context=architecturalContext({...q,kind:'bedroom'},.58,true),wall=['north','west','south','east'][rotation/90];assert.ok(!context.walls.some(v=>v.wall===wall));assert.ok(!context.art.some(v=>v.wall===wall));assert.equal(context.walls.length,3);
 }
 assert.ok(count>900);console.log('Canonical actual cladding boxes',count);
});
test('actual default catalogue mesh, notch return physical contact, and no faux decorative wall',()=>{
 const {project,piece}=collectionConcept('wall-cladding'),mesh=detailGeometry(project,{focusId:piece.id}).faces;assert.equal(mesh.length,96);
 const r={w:6000,d:5000,h:2700,notch:{corner:'north-west',w:2000,d:1500}};const q={...newProject('custom'),room:r};const p=applyEdit(q,{op:'add',piece:{type:'wall-cladding',id:'return',x:200,z:1500,w:1200,d:40,h:2400,rotation:0,finish:'oak'}});
 assert.deepEqual(validate(p),[]);assert.equal(claddingWallContact(r,p.pieces[0]).id,'notch-horizontal');assert.equal(geometry(p,null,.58).filter(f=>f.id==='return').length,96);
});
