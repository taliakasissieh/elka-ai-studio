import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,interiorPlan,bounds,estimate,bom,validate} from './model.mjs';import {geometry,detailGeometry,defaultNativeOrbit} from './render.mjs';
import {groundingContactPlan,photographicCameraPose} from './pbr.mjs';import {cabinetOperationPlan} from './cabinet-operation.mjs';import {architecturalContext} from './architectural-scene.mjs';import {collectionConcept} from './collection-catalogue.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
test('actual suspended cabinet board, operated front and hollow drawer geometry all elevations and wall orientations; no floor support',()=>{
 let count=0;
 for(const spec of [{w:600,h:300,d:250,y:150},{w:1800,h:400,d:450,y:250},{w:3000,h:900,d:550,y:700},{w:1200,h:600,d:400,y:350,interior:{front:'hinged',shelves:0,drawers:2,hanging:'none',panelMm:18}},{w:1200,h:500,d:350,y:500,interior:{front:'glass',shelves:1,drawers:0,hanging:'none',panelMm:18}}])for(const rotation of [0,90,180,270]){
  const room={w:6000,d:5000,h:3000},p0={...newProject('custom'),room,kind:'living'},p1={id:'float',type:'floating-media',...spec,x:rotation===90?0:rotation===270?room.w-spec.d:500,z:rotation===0?0:rotation===180?room.d-spec.d:500,finish:'oak',rotation},q=applyEdit(p0,{op:'add',piece:p1}),p=q.pieces[0],plan=interiorPlan(p),b=bounds(p),theta=rotation*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta),tx=b.x+b.w/2,tz=b.z+b.d/2,local=([x,y,z])=>[(x-tx)*c-(z-tz)*s,y-p.y,(x-tx)*s+(z-tz)*c];
  assert.deepEqual(validate(q),[]);assert.ok(plan.boxes.length);const snap=JSON.stringify([q,estimate(q),bom(q)]);assert.equal(estimate(q).total,0);assert.ok(estimate(q).excludedItems.some(i=>i.id===p.id));assert.equal(architecturalContext(q,.58,true).mediaScreens.length,0);
  for(const amount of [0,.37,1]){
   const operations={float:{door:amount,drawer:amount}},mesh=geometry(q,null,.58,{operations,styledFurniture:false}),actual=mesh.filter(f=>f.id==='float'),op=cabinetOperationPlan(p,operations.float);
   assert.equal(groundingContactPlan(q,mesh,operations).groundedPieces,0);assert.ok(actual.every(f=>f.vs.every(v=>v[1]>=p.y-1e-6)));
   assert.deepEqual(detailGeometry(q,{focusId:'float',operations}).faces,actual);
   for(const box of plan.boxes){const f=actual.filter(f=>f.part===box.part),vs=f.flatMap(f=>f.vs).map(local),t=op.transforms[box.part];assert.equal(f.length,box.material==='drawer'&&amount?30:6);const expected=[];
    for(const sx of [-1,1])for(const sy of [-1,1])for(const sz of [-1,1]){let x=box.x+sx*box.w/2,y=box.y+sy*box.h/2,z=box.z+sz*box.d/2;if(t?.kind==='translate')z+=t.dz;if(t?.kind==='rotate'){const dx=x-t.pivotX,dz=z-t.pivotZ,a=t.angleRadians;x=t.pivotX+dx*Math.cos(a)+dz*Math.sin(a);z=t.pivotZ-dx*Math.sin(a)+dz*Math.cos(a);}expected.push([x,y,z]);}
    for(const i of [0,1,2]){near(Math.min(...vs.map(v=>v[i])),Math.min(...expected.map(v=>v[i])));near(Math.max(...vs.map(v=>v[i])),Math.max(...expected.map(v=>v[i])));}count++;}
  }
  const pose=defaultNativeOrbit(q);assert.ok(Math.cos(pose.az-rotation*Math.PI/180)>=.65);
  assert.equal(JSON.stringify([q,estimate(q),bom(q)]),snap);
 }
 console.log('canonical actual suspended cabinet boxes',count);assert.ok(count>400);
});
test('actual isolated catalogue geometry begins at explicit y250 and no legs, screen or mount mesh',()=>{
 const {project,piece}=collectionConcept('floating-media'),d=detailGeometry(project,{focusId:piece.id});assert.equal(d.min[1],250);assert.equal(d.max[1],650);assert.ok(d.faces.every(f=>f.id===piece.id&&/^(side-left|side-right|top|bottom|back|shelf-\d+|door-\d+)$/.test(f.part)));assert.equal(d.faces.length,54);assert.equal(groundingContactPlan(project,geometry(project,null,.58)).groundedPieces,0);
});
test('actual floating-media room focal camera includes wall-mounted cabinet and real seating',()=>{
 let q={...newProject('custom'),kind:'living',room:{w:5000,d:4200,h:2700}};
 for(const p of [{type:'sofa',id:'sofa',x:1300,z:0,w:2400,h:800,d:950,rotation:0,finish:'sand'},{type:'coffee-table',id:'table',x:1900,z:1550,w:1200,d:620,h:380,rotation:0,finish:'oak'},{type:'floating-media',id:'float',x:1400,z:3750,w:2200,d:450,h:500,y:350,rotation:180,finish:'walnut'}])q=applyEdit(q,{op:'add',piece:p});
 const before=JSON.stringify([q,estimate(q),bom(q),geometry(q,null,.58)]);
 for(const [width,height] of [[840,560],[880,560],[960,640],[1400,900]]){const pose=photographicCameraPose(q,{width,height});assert.ok(pose.inside&&pose.livingFocus.mediaVisible&&pose.livingFocus.seatVisible>=2);assert.equal(pose.position[1],1.55);}
 assert.equal(JSON.stringify([q,estimate(q),bom(q),geometry(q,null,.58)]),before);
});
