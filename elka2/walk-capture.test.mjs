import test from 'node:test';import assert from 'node:assert/strict';
import * as THREE from './vendor/three.module.min.js';
import {newProject,validate,estimate,bom} from './model.mjs';
import {initialWalkPose,moveWalkPose} from './walk-camera.mjs';
import {validatedWalkCapture,walkOperatedObstacles,geometry} from './render.mjs';
import {photographicCameraPose,photographicViewInfo,renderPhotographicPreview} from './pbr.mjs';
import {renderDesignPreview} from './preview.mjs';
const p={...newProject('custom'),room:{w:5000,d:4000,h:2700,columns:[{id:'pillar',x:3000,z:2200,w:300,d:300}],features:[{id:'window',type:'window',wall:'north',offsetMm:2100,widthMm:1200,sillMm:1000,heightMm:1100}]},pieces:[{id:'console',type:'console',x:1000,z:0,w:1200,d:350,h:800,rotation:0,finish:'oak'}]};
test('exact camera orientation, 62 degree vertical FOV, 45 mm near and immutable actual snapshots',()=>{
 assert.deepEqual(validate(p),[]);const before=JSON.stringify([p,estimate(p),bom(p)]),start=initialWalkPose(p);assert.ok(start);
 let n=0;
 for(const yaw of [-Math.PI,-1,0,1,Math.PI])for(const pitch of [-.75,-.12,0,.6])for(const [width,height]of [[820,1180],[1400,900],[940,680]]){
  const walkPose={...start,yaw,pitch};const opts={view:'walk',walkPose,width,height};
  const actual=photographicCameraPose(p,opts),info=photographicViewInfo(p,opts);
  assert.deepEqual(actual.position,[walkPose.x/1000,1.55,walkPose.z/1000]);assert.equal(actual.fov,62);assert.equal(actual.nearMm,45);assert.equal(actual.inside,true);
  assert.deepEqual(actual.walkPose,walkPose);assert.deepEqual(info,{actualView:'walk',inside:true,walkPose});assert.notEqual(actual.walkPose,walkPose);
  const actualDir=new THREE.Vector3(0,0,-1).applyQuaternion(new THREE.Quaternion(...actual.quaternion));
  const expected=new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
  assert.ok(actualDir.distanceTo(expected)<1e-9);n++;
 }
 assert.equal(n,60);assert.equal(JSON.stringify([p,estimate(p),bom(p)]),before);
});
test('invalid/occupied/stale pose fails before any native or enhanced canvas and no generic fallback',async()=>{
 const start=initialWalkPose(p);
 for(const walkPose of [null,{...start,y:1549},{...start,x:0},{...start,x:3100,z:2300},{...start,x:1300,z:200},{...start,yaw:4},{...start,pitch:.61},{...start,pitch:NaN},{...start,extra:1}]){
  assert.throws(()=>validatedWalkCapture(p,walkPose),/Exact walkthrough position unavailable/);
  assert.throws(()=>photographicViewInfo(p,{view:'walk',walkPose}),/Exact walkthrough position unavailable/);
  assert.throws(()=>renderPhotographicPreview(p,{view:'walk',walkPose}),/Exact walkthrough position unavailable/);
  await assert.rejects(renderDesignPreview(p,{view:'walk',walkPose}),/Exact walkthrough position unavailable/);
 }
 const edited={...p,room:{...p.room,columns:[{id:'replacement',x:Math.round(start.x)-100,z:Math.round(start.z)-100,w:200,d:200}]}};
 if(!validate(edited).length)assert.throws(()=>validatedWalkCapture(edited,start),/Exact walkthrough position unavailable/);
});
test('actual operated drawer envelope blocks exact standing capture',()=>{
 const operations={console:{drawer:1}},b=walkOperatedObstacles(p,operations)[0];
 assert.ok(b.d>p.pieces[0].d);
 const pose={x:1600,y:1550,z:580,yaw:0,pitch:0};
 assert.deepEqual(validatedWalkCapture(p,pose),pose);
 assert.throws(()=>validatedWalkCapture(p,pose,{operations}),/Exact walkthrough position unavailable/);
 const a=geometry(p,null,0,{operations,fullWalls:true});assert.ok(a.some(f=>f.id==='console'));assert.ok(a.some(f=>f.part==='site-column-pillar'));assert.ok(a.some(f=>f.part?.startsWith('site-window-window-')));
});
