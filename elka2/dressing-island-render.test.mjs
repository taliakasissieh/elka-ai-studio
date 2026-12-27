import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,interiorPlan,worktopPlan,bounds,estimate,bom,validate} from './model.mjs';import {geometry,detailGeometry} from './render.mjs';import {groundingContactPlan,cabinetInspectionSources,photographicCameraPose,photographicViewInfo} from './pbr.mjs';import {cabinetOperationPlan} from './cabinet-operation.mjs';import {collectionConcept} from './collection-catalogue.mjs';import {planOptions} from './planner.mjs';import {walkPoseValid} from './walk-camera.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
test('actual dressing-island board and drawer geometry, closed and hollow extended at all rotations and sizes',()=>{
 let count=0;
 for(const spec of [{w:800,h:700,d:450},{w:1200,h:850,d:700},{w:1800,h:1100,d:900}])for(const rotation of [0,90,180,270]){
 const q=applyEdit(newProject('custom'),{op:'add',piece:{type:'dressing-island',id:'island',...spec,x:1200,z:1200,rotation,finish:'walnut'}}),p=q.pieces[0],plan=interiorPlan(p),b=bounds(p),theta=rotation*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta),tx=b.x+b.w/2,tz=b.z+b.d/2,local=([x,y,z])=>[(x-tx)*c-(z-tz)*s,y,(x-tx)*s+(z-tz)*c];
 assert.deepEqual(validate(q),[]);assert.equal(worktopPlan(p),null);assert.equal(plan.config.drawers,3);assert.equal(plan.config.shelves,0);const snap=JSON.stringify([q,estimate(q),bom(q)]);assert.equal(estimate(q).total,0);assert.ok(estimate(q).excludedItems.some(i=>i.id===p.id));
 for(const amount of [0,.37,1]){
  const operations={island:{drawer:amount}},mesh=geometry(q,null,.58,{operations,styledFurniture:false}),actual=mesh.filter(f=>f.id==='island'),op=cabinetOperationPlan(p,operations.island);
  assert.equal(groundingContactPlan(q,mesh,operations).groundedPieces,1);assert.ok(actual.every(f=>f.material===1));assert.deepEqual(detailGeometry(q,{focusId:'island',operations}).faces,actual);
  for(const box of plan.boxes){const f=actual.filter(f=>f.part===box.part),vs=f.flatMap(f=>f.vs).map(local),t=op.transforms[box.part];assert.equal(f.length,box.material==='drawer'&&amount?30:6);for(const [i,k,d] of [[0,'x','w'],[1,'y','h'],[2,'z','d']]){const center=box[k]+(i===2?t?.dz??0:0);near(Math.min(...vs.map(v=>v[i])),center-box[d]/2);near(Math.max(...vs.map(v=>v[i])),center+box[d]/2);}count++;}
 }
 assert.ok(cabinetInspectionSources(q,'island',{island:{drawer:1}}).length===1);assert.equal(JSON.stringify([q,estimate(q),bom(q)]),snap);
 }
 console.log('actual dressing-island boxes',count);assert.ok(count>=396);
});
test('default catalogue actual 18mm top panel and three drawers',()=>{
 const {project,piece}=collectionConcept('dressing-island'),ip=interiorPlan(piece),d=detailGeometry(project,{focusId:piece.id});assert.equal(d.faces.length,66);assert.equal(ip.boxes.find(b=>b.part==='top').h,18);assert.equal(d.min[1],0);assert.equal(d.max[1],850);
});
test('new actual planner dressing-island and wardrobe context at all UI aspects, unchanged no-island rooms',()=>{
 for(const [w,d] of [[5000,4000],[5500,4500]])for(const o of planOptions({kind:'dressing',w,d,h:2700,style:'luxury',budget:8000})){
  const p=o.project,island=p.pieces.find(p=>p.type==='dressing-island'),before=JSON.stringify([p,estimate(p),bom(p),geometry(p,null,.58)]);
  for(const [width,height] of [[840,560],[880,560],[960,640],[1400,900]]){const opts={width,height,view:'room'},pose=photographicCameraPose(p,opts),info=photographicViewInfo(p,opts);
   if(!island){assert.deepEqual(pose,photographicCameraPose(p,{...opts,dressingContext:false}));continue;}
   assert.ok(pose.inside&&pose.dressingContext.mode==='inside'&&pose.dressingContext.islandId===island.id&&pose.dressingContext.wardrobes.length>=1&&pose.dressingContext.islandWidth>=.2);assert.ok(pose.fov<=84);assert.equal(pose.position[1],1.55);const [x,y,z]=pose.position.map(n=>n*1000);assert.ok(walkPoseValid(p,{x,y,z,yaw:0,pitch:0}));assert.equal(info.actualView,'room');assert.deepEqual(info.dressingContext,pose.dressingContext);if(w===5000)assert.ok(pose.dressingContext.vanities.length===1);
   assert.equal(photographicCameraPose(p,{...opts,operations:{[island.id]:{drawer:1}}}).dressingContext,null);
  }assert.equal(JSON.stringify([p,estimate(p),bom(p),geometry(p,null,.58)]),before);
 }
});
