// Independent witness of exact canonical walk-view capture, not a GPU,
// accessibility or manufacturing approval. No physical data mutation.
import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom,bounds} from './model.mjs';
import {geometry,validatedWalkCapture,walkOperatedObstacles} from './render.mjs';
import {initialWalkPose,walkPoseValid} from './walk-camera.mjs';
import {photographicCameraPose,photographicViewInfo} from "./pbr.mjs";
const at=(x,z,yaw=0,pitch=-.12)=>({x,y:1550,z,yaw,pitch});
const seed=(w=5000,d=4000,h=2700)=>applyEdit(newProject('custom'),{op:'room',patch:{w,d,h}});
const add=(p,piece)=>applyEdit(p,{op:'add',piece:{finish:'oak',rotation:0,...piece}});
const freezeWitness=p=>({model:JSON.stringify(p),estimate:estimate(p),bom:bom(p)});
const unchanged=(p,s)=>{assert.equal(JSON.stringify(p),s.model);assert.deepEqual(estimate(p),s.estimate);assert.deepEqual(bom(p),s.bom);};
function actualBounds(p,id,ops){
 const pts=geometry(p,null,0,{operations:ops}).filter(f=>f.id===id).flatMap(f=>f.vs);
 assert.ok(pts.length);
 const lo=[0,1,2].map(i=>Math.min(...pts.map(v=>v[i]))),hi=[0,1,2].map(i=>Math.max(...pts.map(v=>v[i])));
 return {x:lo[0],y:lo[1],z:lo[2],w:hi[0]-lo[0],h:hi[1]-lo[1],d:hi[2]-lo[2]};
}
test('exact active drawer envelope equals actual rendered mesh bounds across all cardinal rotations; invalid viewpoint never silently retreats',()=>{
 for(const rotation of [0,90,180,270]){
  const p=add(seed(),{id:'console',type:'console',x:1900,z:1400,rotation}),s=freezeWitness(p);
  const operations={console:{door:0,drawer:1}},opsBefore=JSON.stringify(operations);
  const extra=walkOperatedObstacles(p,operations),actual=actualBounds(p,'console',operations);
  assert.equal(extra.length,1);
  for(const k of Object.keys(actual))assert.ok(Math.abs(extra[0][k]-actual[k])<1e-6,k);
  const b=bounds(p.pieces[0]),xMid=b.x+b.w/2,zMid=b.z+b.d/2;
  const pose=rotation===0?at(xMid,b.z+b.d+280):rotation===90?at(b.x+b.w+280,zMid):rotation===180?at(xMid,b.z-280):at(b.x-280,zMid);
  assert.equal(walkPoseValid(p,pose),true);
  assert.equal(walkPoseValid(p,pose,{extraObstacles:extra}),false);
  assert.deepEqual(validatedWalkCapture(p,pose),pose);
  assert.throws(()=>validatedWalkCapture(p,pose,{operations}));
  const safe=initialWalkPose(p,{extraObstacles:extra}),capture=validatedWalkCapture(p,safe,{operations});
  assert.deepEqual(capture,safe);assert.notEqual(capture,safe);capture.x+=5;assert.notEqual(capture.x,safe.x);
  assert.equal(JSON.stringify(operations),opsBefore);
  unchanged(p,s);
 }
});

test('measured room openings and columns stay exact; outside, occupied, stale-obstruction and invalid-height poses rejected',()=>{
 let p=applyEdit(seed(),{op:'room',patch:{
  features:[{id:'window',type:'window',wall:'north',offsetMm:1500,widthMm:1600,sillMm:950,heightMm:1200},
   {id:'door',type:'door',wall:'south',offsetMm:2000,widthMm:900,sillMm:0,heightMm:2100}],
  columns:[{id:'column',x:2500,z:1500,w:300,d:350}]
 }});
 p=add(p,{id:'bench',type:'bench',x:1000,z:1000,w:1200,d:450,h:480});
 const s=freezeWitness(p),safe=at(3500,2500,Math.PI/4,.2);
 assert.deepEqual(validate(p),[]);assert.deepEqual(validatedWalkCapture(p,safe),safe);
 for(const q of [null,{...safe,y:1549},{...safe,pitch:.61},{...safe,yaw:Infinity},at(2600,1600),at(1500,1200),at(219,1800),at(4500,3781)])assert.throws(()=>validatedWalkCapture(p,q));
 // Door opening does not permit a camera to leave the measured room.
 assert.throws(()=>validatedWalkCapture(p,at(2450,4100)));
 const moved=applyEdit(p,{op:'room',patch:{columns:[{id:'column',x:3400,z:2400,w:300,d:350}]}});
 assert.throws(()=>validatedWalkCapture(moved,safe));
 assert.deepEqual(validatedWalkCapture(p,safe),safe);
 unchanged(p,s);
});

test('walk capture permits genuinely high overhead while respecting low/elevated furniture and rejects invalid canonical model',()=>{
 for(const y of [1450,1749,1750,1900]){
  const p=add(seed(5000,4000,3000),{id:'wall',type:'wall',x:2000,z:1400,w:600,d:350,h:500,y}),s=freezeWitness(p),pose=at(2300,1600);
  if(y<1750)assert.throws(()=>validatedWalkCapture(p,pose));
  else assert.deepEqual(validatedWalkCapture(p,pose),pose);
  unchanged(p,s);
 }
 const p=seed(),s=freezeWitness(p);
 assert.throws(()=>validatedWalkCapture({...p,room:{w:100,d:4000,h:2700}},at(2000,1600)));
 unchanged(p,s);
});
test('actual enhanced camera agrees exactly with saved world eye/heading/tilt and 62°/45mm native frustum; no generic substitute metadata',()=>{
 const p=applyEdit(seed(),{op:'room',patch:{features:[{id:'win',type:'window',wall:'north',offsetMm:1500,widthMm:1600,sillMm:950,heightMm:1200}],columns:[{id:'pillar',x:2500,z:1500,w:300,d:300}]}}),s=freezeWitness(p);
 let count=0;
 for(const yaw of [-Math.PI,-Math.PI/2,-.2,0,.7,Math.PI/2,Math.PI])for(const pitch of [-.75,-.2,0,.6])for(const [width,height] of [[840,560],[1400,900],[393,852]]){
  const walkPose=at(1200,2600,yaw,pitch),options={view:'walk',walkPose,width,height};
  const actual=photographicCameraPose(p,options),info=photographicViewInfo(p,options);
  assert.deepEqual(actual.position,[1.2,1.55,2.6]);assert.equal(actual.fov,62);assert.equal(actual.nearMm,45);assert.equal(actual.inside,true);
  assert.deepEqual(actual.walkPose,walkPose);assert.deepEqual(info,{actualView:'walk',inside:true,walkPose});
  const [x,y,z,w]=actual.quaternion,forward=[-2*(x*z+w*y),-2*(y*z-w*x),-(1-2*(x*x+y*y))];
  const expected=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
  forward.forEach((v,i)=>assert.ok(Math.abs(v-expected[i])<1e-10));
  count++;
 }
 for(const bad of [at(2600,1600),at(200,2600),{...at(1200,2600),yaw:Math.PI+.01},{...at(1200,2600),extra:true}]){
  assert.throws(()=>photographicCameraPose(p,{view:'walk',walkPose:bad}));assert.throws(()=>photographicViewInfo(p,{view:'walk',walkPose:bad}));
 }
 unchanged(p,s);console.log('Independent exact PBR pose witness:',count,'camera poses, all true world heading/tilt');
});
