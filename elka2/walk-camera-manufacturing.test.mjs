// Independent canonical geometry audit of the view-only interior walkthrough.
// Camera clearance is a conservative visualization guard, not building code.
import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom,bounds} from './model.mjs';
import {initialWalkPose,walkPoseValid,moveWalkPose,walkObstacles} from './walk-camera.mjs';

const at=(x,z,yaw=0,pitch=0)=>({x,y:1550,z,yaw,pitch});
const room=(w=5000,d=4000,h=2700)=>applyEdit(newProject('custom'),{op:'room',patch:{w,d,h}});
const add=(p,piece)=>applyEdit(p,{op:'add',piece:{finish:'oak',rotation:0,...piece}});
const snap=p=>({project:JSON.stringify(p),price:estimate(p),bom:bom(p)});
const keep=(p,s)=>{assert.equal(JSON.stringify(p),s.project);assert.deepEqual(estimate(p),s.price);assert.deepEqual(bom(p),s.bom);};
const near=(a,b,t=2)=>Math.abs(a-b)<=t;

test('long thin cardinal component uses actual rotated footprint and continuous collision, not endpoint sampling',()=>{
 for(const rotation of [0,90,180,270]){
  const p=add(room(),{id:'thin',type:'sideboard',x:1900,z:700,w:2500,d:200,h:800,rotation}),s=snap(p),b=bounds(p.pieces[0]);
  assert.deepEqual(validate(p),[]);
  const vertical=rotation%180!==0;
  const start=vertical?at(b.x-500,b.z+b.d/2,Math.PI/2):at(b.x+b.w/2,b.z-450,0);
  // For the horizontal long object the start at z250 lies inside the room.
  assert.equal(walkPoseValid(p,start),true);
  const result=moveWalkPose(p,start,{forwardMm:1000});
  assert.equal(result.blocked,true);assert.equal(walkPoseValid(p,result.pose),true);
  assert.ok(vertical?near(result.pose.x,b.x-220):near(result.pose.z,b.z-220),JSON.stringify(result));
  assert.ok(vertical?near(result.pose.z,start.z):near(result.pose.x,start.x));
  // The nominal endpoint beyond the thin inflated object is safe, but the
  // continuous path crossing it is not; ensure no teleport through the slab.
  const target=vertical?at(start.x+1000,start.z,Math.PI/2):at(start.x,start.z+1000);
  assert.equal(walkPoseValid(p,target),true);
  keep(p,s);
 }
});

test('low seating blocks whole-body walking; genuinely high overhead is passable; default wall cabinet blocks',()=>{
 for(const y of [0,1450,1749,1750,1900]){
  let p=room(5000,4000,3000);
  if(y===0)p=add(p,{id:'unit',type:'bench',x:2000,z:1000,w:500,d:500,h:400});
  else p=add(p,{id:'unit',type:'wall',x:2000,z:1000,w:500,d:500,h:500,y});
  const s=snap(p),start=at(1500,1250,Math.PI/2);
  assert.equal(walkPoseValid(p,start),true);
  assert.equal(walkPoseValid(p,at(2250,1250)),y>=1750);
  const result=moveWalkPose(p,start,{forwardMm:1000});
  assert.equal(result.blocked,y<1750);
  if(y>=1750)assert.ok(near(result.pose.x,2500));
  else assert.ok(near(result.pose.x,1780));
  keep(p,s);
 }
});

test('full-height measured columns and room boundaries block swept translation across cardinal directions',()=>{
 const p=applyEdit(room(),{op:'room',patch:{columns:[{id:'measured-column',x:2000,z:1500,w:300,d:400}]}});
 const s=snap(p);
 const pairs=[
  [at(1500,1700,Math.PI/2),'x',1780],
  [at(2800,1700,-Math.PI/2),'x',2520],
  [at(2150,1000,0),'z',1280],
  [at(2150,2400,Math.PI),'z',2120],
  [at(500,500,-Math.PI/2),'x',220],
  [at(4500,500,Math.PI/2),'x',4780],
  [at(500,500,Math.PI),'z',220],
  [at(500,3500,0),'z',3780],
 ];
 for(const [start,axis,limit] of pairs){
  assert.equal(walkPoseValid(p,start),true);
  const result=moveWalkPose(p,start,{forwardMm:1000});
  assert.equal(result.blocked,true);assert.equal(walkPoseValid(p,result.pose),true);
  assert.ok(near(result.pose[axis],limit),JSON.stringify(result));
 }
 assert.equal(walkPoseValid(p,at(2150,1700)),false);
 assert.equal(walkPoseValid(p,at(219,500)),false);
 keep(p,s);
});

test('detached camera start and turns preserve project history identity; occupied starts and fully blocked rooms are refused',()=>{
 let p=add(room(),{id:'sofa',type:'sofa',x:1500,z:1200,w:2200,d:950,h:800});
 const s=snap(p),start=initialWalkPose(p);assert.ok(start);assert.equal(walkPoseValid(p,start),true);
 const altered=moveWalkPose(p,start,{yawDelta:Math.PI/2,pitchDelta:.1});
 assert.equal(altered.blocked,false);assert.equal(altered.changed,true);assert.equal(altered.pose.x,start.x);assert.equal(altered.pose.z,start.z);
 assert.equal(walkPoseValid(p,at(2000,1500)),false);
 const occupied=moveWalkPose(p,at(2000,1500),{forwardMm:500});
 assert.equal(occupied.blocked,true);
 keep(p,s);
 p=add(room(1000,1000,1800),{id:'fully-occupied',type:'bench',x:0,z:0,w:1000,d:1000,h:400});
 const filled=snap(p);assert.deepEqual(validate(p),[]);assert.equal(initialWalkPose(p),null);
 keep(p,filled);
});

test('operated view-only obstruction and head clearance use same actual swept reserve; malformed motion leaves pose unchanged',()=>{
 const p=room(),s=snap(p),start=at(1000,2000,Math.PI/2);
 const extraObstacles=[{x:1500,z:1800,w:200,d:500,y:300,h:500}];
 assert.equal(walkPoseValid(p,at(1600,2000),{extraObstacles}),false);
 assert.equal(walkPoseValid(p,at(1600,2000)),true);
 const next=moveWalkPose(p,start,{forwardMm:1000,extraObstacles});
 assert.equal(next.blocked,true);assert.ok(near(next.pose.x,1280));assert.ok(walkPoseValid(p,next.pose,{extraObstacles}));
 const high=extraObstacles.map(o=>({...o,y:1750}));
 assert.equal(moveWalkPose(p,start,{forwardMm:1000,extraObstacles:high}).blocked,false);
 for(const action of [{forwardMm:1001},{forwardMm:800,strafeMm:800},{yawDelta:NaN},{pitchDelta:4}]){
  const result=moveWalkPose(p,start,action);assert.equal(result.blocked,true);assert.equal(result.changed,false);assert.deepEqual(result.pose,start);
 }
 keep(p,s);
});

test('independent sampled straight path remains within room and outside all expanded actual cardinal and column envelopes',()=>{
 let checked=0,blocked=0;
 for(const rotation of [0,90,180,270]){
  let p=applyEdit(room(),{op:'room',patch:{columns:[{id:'post',x:3500,z:2400,w:250,d:350}]}});
  p=add(p,{id:'lower',type:'bench',x:1800,z:1200,w:1600,d:450,h:480,rotation});
  const s=snap(p),obstacles=[bounds(p.pieces[0]),...p.room.columns].map(b=>({x0:b.x-220,x1:b.x+b.w+220,z0:b.z-220,z1:b.z+b.d+220}));
  const independent=(x,z)=>x>=220-1e-7&&z>=220-1e-7&&x<=p.room.w-220+1e-7&&z<=p.room.d-220+1e-7&&!obstacles.some(o=>x>=o.x0&&x<=o.x1&&z>=o.z0&&z<=o.z1);
  for(const x of [300,700,1400,2300,3100,4300,4700])for(const z of [300,900,1800,2600,3500,3700])for(const yaw of [0,Math.PI/4,Math.PI/2,Math.PI*3/4,Math.PI,-Math.PI/4,-Math.PI/2,-Math.PI*3/4]){
   const start=at(x,z,yaw);
   if(!independent(x,z)){assert.equal(walkPoseValid(p,start),false);continue}
   assert.equal(walkPoseValid(p,start),true);
   const result=moveWalkPose(p,start,{forwardMm:600,strafeMm:400});
   assert.ok(independent(result.pose.x,result.pose.z));
   for(let i=0;i<=50;i++)assert.ok(independent(x+(result.pose.x-x)*i/50,z+(result.pose.z-z)*i/50));
   if(result.blocked)blocked++;checked++;
  }
  keep(p,s);
 }
 assert.ok(checked>900);assert.ok(blocked>100);
 console.log('Independent walk sweep:',checked,'valid starts,',blocked,'blocked motions,',checked*51,'sampled actual path points');
});
