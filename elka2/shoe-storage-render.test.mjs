import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,interiorPlan,shoeStoragePlan,worktopPlan,bounds,estimate,bom,validate} from './model.mjs';import {geometry,detailGeometry} from './render.mjs';import {groundingContactPlan,cabinetInspectionSources,photographicCameraPose,photographicViewInfo} from './pbr.mjs';import {cabinetOperationPlan} from './cabinet-operation.mjs';import {collectionConcept} from './collection-catalogue.mjs';import {planOptions} from './planner.mjs';import {walkPoseValid} from './walk-camera.mjs';import {architecturalContext} from './architectural-scene.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
test('actual level shoe-storage boards and hinged doors, all dimensions/cardinal rotations and poses',()=>{
 let count=0;const specs=[{w:600,h:900,d:320,shelves:2},{w:900,h:1200,d:350,shelves:4},{w:1500,h:1800,d:450,shelves:6}];
 for(const spec of specs)for(const rotation of [0,90,180,270])for(const front of ['open','hinged']){
 const {shelves,...dims}=spec,q=applyEdit(newProject('custom'),{op:'add',piece:{type:'shoe-storage',id:'shoe',...dims,x:1200,z:1200,rotation,finish:'walnut',interior:{front,shelves,drawers:0,hanging:'none',panelMm:18}}}),p=q.pieces[0],plan=interiorPlan(p),shoe=shoeStoragePlan(p),b=bounds(p),theta=rotation*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta),tx=b.x+b.w/2,tz=b.z+b.d/2,local=([x,y,z])=>[(x-tx)*c-(z-tz)*s,y,(x-tx)*s+(z-tz)*c];
 assert.deepEqual(validate(q),[]);assert.ok(shoe);assert.equal(worktopPlan(p),null);assert.equal(plan.config.shelves,shelves);assert.equal(plan.config.drawers,0);const snap=JSON.stringify([q,estimate(q),bom(q)]);assert.equal(estimate(q).total,0);assert.ok(estimate(q).excludedItems.some(i=>i.id===p.id));
 for(const amount of [0,.37,1]){
  const operations={shoe:{door:amount}},mesh=geometry(q,null,.58,{operations,styledFurniture:false}),actual=mesh.filter(f=>f.id==='shoe'),op=cabinetOperationPlan(p,operations.shoe);
  assert.equal(groundingContactPlan(q,mesh,operations).groundedPieces,1);assert.ok(actual.every(f=>f.material===1));assert.deepEqual(detailGeometry(q,{focusId:'shoe',operations}).faces,actual);assert.equal(actual.length,plan.boxes.length*6);
  for(const box of plan.boxes){const f=actual.filter(f=>f.part===box.part),vs=f.flatMap(f=>f.vs).map(local),t=op.transforms[box.part];assert.equal(f.length,6);const expected=[];for(const sx of [-1,1])for(const sy of [-1,1])for(const sz of [-1,1]){let x=box.x+sx*box.w/2,y=box.y+sy*box.h/2,z=box.z+sz*box.d/2;if(t?.kind==='rotate'){const dx=x-t.pivotX,dz=z-t.pivotZ,a=t.angleRadians;x=t.pivotX+dx*Math.cos(a)+dz*Math.sin(a);z=t.pivotZ-dx*Math.sin(a)+dz*Math.cos(a);}expected.push([x,y,z]);}for(const i of [0,1,2]){near(Math.min(...vs.map(v=>v[i])),Math.min(...expected.map(v=>v[i])));near(Math.max(...vs.map(v=>v[i])),Math.max(...expected.map(v=>v[i])));}count++;}
 }
 assert.ok(cabinetInspectionSources(q,'shoe',undefined,'shoe').length===1);assert.equal(JSON.stringify([q,estimate(q),bom(q)]),snap);
 }
 console.log('actual shoe-storage board poses',count);assert.ok(count>=600);
});
test('actual default catalogue and no decorative shoes or tilt-out parts',()=>{
 const {project,piece}=collectionConcept('shoe-storage'),d=detailGeometry(project,{focusId:piece.id});assert.equal(d.faces.length,54);assert.ok(d.faces.every(f=>f.id===piece.id&&/^(side-left|side-right|top|bottom|back|shelf-\d+)$/.test(f.part)));assert.equal(geometry({...project,kind:'dressing'},null,.58,{styledFurniture:true}).filter(f=>f.id===piece.id).length,54);
});
test('actual roomy entryway shoe storage, console and bench where feasible, at all UI aspects; old gallery unchanged',()=>{
 for(const [w,d,h] of [[5000,4000,2700],[4500,3500,2300]])for(const o of planOptions({kind:'entryway',w,d,h,style:'luxury',budget:6000})){
  const p=o.project,shoe=p.pieces.find(p=>p.type==='shoe-storage'),before=JSON.stringify([p,estimate(p),bom(p),geometry(p,null,.58)]);
  for(const [width,height] of [[840,560],[880,560],[960,640],[1400,900]]){const opts={width,height,view:'room'},pose=photographicCameraPose(p,opts),info=photographicViewInfo(p,opts);
   if(!shoe){assert.deepEqual(pose,photographicCameraPose(p,{...opts,entryStorageContext:false}));continue;}
   assert.ok(pose.inside&&pose.entryStorageContext.mode==='inside'&&pose.entryStorageContext.shoeStorage.some(p=>p.id===shoe.id&&p.count>=p.needed));assert.ok(pose.fov<=84);assert.equal(pose.position[1],1.55);const [x,y,z]=pose.position.map(n=>n*1000);assert.ok(walkPoseValid(p,{x,y,z,yaw:0,pitch:0}));assert.equal(info.actualView,'room');assert.deepEqual(info.entryStorageContext,pose.entryStorageContext);assert.ok(pose.entryStorageContext.consoleIds.length+pose.entryStorageContext.benchIds.length>=1);
   assert.equal(photographicCameraPose(p,{...opts,operations:{[shoe.id]:{door:1}}}).entryStorageContext,null);
  }assert.equal(JSON.stringify([p,estimate(p),bom(p),geometry(p,null,.58)]),before);
 }
});
test('actual blocked shoe-storage perspective is an honest full-model cutaway',()=>{
 const p=planOptions({kind:'entryway',w:5000,d:4000,h:2700,style:'luxury',budget:6000}).find(o=>o.id==='welcome').project,q=applyEdit(p,{op:'room',patch:{columns:[{id:'block-column',x:500,z:1200,w:1600,d:1600}]}}),opts={width:960,height:640,view:'room'},before=JSON.stringify([q,estimate(q),bom(q),geometry(q,null,.58)]);
 const a=photographicCameraPose(q,opts),full=photographicCameraPose(q,{...opts,view:'perspective'});assert.ok(!a.inside&&a.entryStorageContext.mode==='full-model-cutaway');assert.equal(photographicViewInfo(q,opts).actualView,'room-cutaway');assert.deepEqual(a.position,full.position);assert.deepEqual(a.quaternion,full.quaternion);assert.equal(JSON.stringify([q,estimate(q),bom(q),geometry(q,null,.58)]),before);
});
