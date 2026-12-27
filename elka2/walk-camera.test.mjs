import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,bom,validate} from './model.mjs';
import {initialWalkPose,walkPoseValid,moveWalkPose,walkObstacles,WALK_EYE_MM,WALK_MARGIN_MM} from './walk-camera.mjs';
import {geometry} from './render.mjs';
const room={w:5000,d:4000,h:2700};
const empty={...newProject('custom'),room,pieces:[]};
const pose=(x,z,yaw=0,pitch=0)=>({x,z,y:WALK_EYE_MM,yaw,pitch});
const piece=(id,opts={})=>({id,type:'base',x:1300,z:1700,w:1400,d:600,h:820,rotation:0,finish:'oak',...opts});
const project=(parts,cols=[])=>({...empty,room:{...room,columns:cols},pieces:parts});
test('safe start + camera movement, pitch and strafe view-only',()=>{
 const p=project([piece('a')]),before=JSON.stringify([p,estimate(p),bom(p)]),a=initialWalkPose(p);
 assert.ok(walkPoseValid(p,a));assert.deepEqual(a,initialWalkPose(p));assert.equal(a.y,1550);
 const b=moveWalkPose(empty,pose(2500,2000),{forwardMm:200,strafeMm:100});assert.equal(b.pose.z,2200);assert.equal(b.pose.x,2400);assert.equal(b.blocked,false);
 const c=moveWalkPose(empty,b.pose,{yawDelta:Math.PI/2,pitchDelta:1});assert.equal(c.pose.pitch,.60);
 const d=moveWalkPose(empty,c.pose,{forwardMm:200});assert.equal(Math.round(d.pose.x),2600);
 assert.equal(JSON.stringify([p,estimate(p),bom(p)]),before);
});
test('continuous obstacle/column/wall test cannot tunnel, preserves room',()=>{
 const p=project([piece('thin',{x:2300,z:900,w:200,d:180,h:820})],[{id:'col',x:3300,z:1700,w:300,d:300}]);
 assert.deepEqual(validate(p),[]);
 const a=pose(2400,400),r=moveWalkPose(p,a,{forwardMm:1000});assert.equal(r.blocked,true);assert.equal(r.reason,'obstacle');assert.ok(r.pose.z<900-WALK_MARGIN_MM);assert.ok(walkPoseValid(p,r.pose));
 const c=moveWalkPose(p,pose(3450,1200),{forwardMm:900});assert.equal(c.reason,'obstacle');assert.ok(c.pose.z<1700-WALK_MARGIN_MM);
 const w=moveWalkPose(p,pose(500,250),{forwardMm:-900});assert.equal(w.reason,'wall-boundary');assert.ok(w.pose.z>=WALK_MARGIN_MM);
 assert.equal(moveWalkPose(p,a,{forwardMm:1001}).reason,'invalid-motion');
});
test('rotated footprints, elevated head clearance, operated envelopes',()=>{
 const p=project([piece('r',{x:1700,z:1000,w:1200,d:350,rotation:90}),piece('wall',{type:'wall',x:0,z:0,w:500,d:300,h:600,y:1850}),piece('lower',{type:'wall',x:4500,z:0,w:500,d:300,h:600,y:1450})]);
 assert.ok(walkPoseValid(p,pose(1000,1800)));
 assert.equal(walkPoseValid(p,pose(1800,2100)),false);
 assert.equal(walkPoseValid(p,pose(250,250)),true);
 assert.equal(walkPoseValid(p,pose(4750,250)),false);
 const extra=[{x:2500,z:1700,w:500,d:400,y:600,h:250}];
 assert.equal(walkPoseValid(p,pose(2750,1900),{extraObstacles:extra}),false);
 assert.ok(walkObstacles(p,extra).some(b=>b.x===2280&&b.z===1480));
});
test('impossible eye-height start and blocked room return null honestly',()=>{
 const p={...empty,room:{w:1000,d:1000,h:2700},pieces:[piece('fill',{x:0,z:0,w:1000,d:1000})]};
 assert.equal(initialWalkPose(p),null);assert.equal(initialWalkPose({...empty,room:{...room,h:1600}}),null);
 assert.equal(moveWalkPose(p,null,{forwardMm:200}).reason,'no-clear-position');
});
test('walk-only full architectural walls and measured ceiling leave ordinary meshes exact',()=>{
 const p=project([piece('a')],[{id:'col',x:3500,z:1000,w:300,d:300}]);
 const ordinary=geometry(p,null,.58),walking=geometry(p,null,.58,{fullWalls:true,walkCeiling:true});
 assert.deepEqual(walking.filter(f=>f.id!==null),ordinary.filter(f=>f.id!==null));
 for(const side of ['north','south','west','east'])assert.ok(walking.some(f=>f.part==='room-wall-'+side));
 const ceiling=walking.filter(f=>f.part==='room-ceiling');assert.equal(ceiling.length,6);assert.ok(ceiling.every(f=>f.id===null&&f.vs.every(v=>v[1]>=room.h)));
 assert.equal(ordinary.some(f=>f.part==='room-ceiling'),false);
 assert.equal(walking.filter(f=>f.part==='site-column-col').length,6);
});
