import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,validate,estimate,bom} from './model.mjs';
import {geometry,detailGeometry,validatedWalkCapture} from './render.mjs';
import {roomNotchRect,roomFloorRectangles,roomWallRuns} from './room-footprint.mjs';
import {initialWalkPose,walkPoseValid,moveWalkPose,WALK_MARGIN_MM} from './walk-camera.mjs';
import {photographicCameraPose,photographicViewInfo,roomIrradianceSources} from './pbr.mjs';
import * as THREE from './vendor/three.module.min.js';
const corners=['north-west','north-east','south-west','south-east'];
const area=f=>{let a=0;for(let i=0;i<f.vs.length;i++){const q=f.vs[i],b=f.vs[(i+1)%f.vs.length];a+=q[0]*b[2]-b[0]*q[2];}return Math.abs(a)/2;};
const near=(a,b)=>Math.abs(a-b)<1e-6;
const project=corner=>({...newProject('custom'),room:{w:5000,d:4000,h:2700,notch:{corner,w:1500,d:1200}},pieces:[{id:'cab',type:'wardrobe',x:2000,z:1600,w:1200,d:600,h:2200,rotation:0,finish:'oak'}]});
test('actual six-wall L shape, exact floor/ceiling area and clipped shadow/plank geometry, all corners',()=>{
 for(const corner of corners){
  const p=project(corner),r=p.room,n=roomNotchRect(r);assert.deepEqual(validate(p),[]);
  const before=JSON.stringify([p,estimate(p),bom(p)]),fs=geometry(p,null,.58,{fullWalls:true,walkCeiling:true});
  const ground=fs.filter(f=>f.part==='room-floor'&&f.n[1]>.99),ceiling=fs.filter(f=>f.part==='room-ceiling'&&f.n[1]<-.99);
  assert.equal(ground.length,2);assert.equal(ceiling.length,2);assert.equal(ground.reduce((v,f)=>v+area(f),0),r.w*r.d-n.w*n.d);assert.equal(ceiling.reduce((v,f)=>v+area(f),0),r.w*r.d-n.w*n.d);
  const offFloor=([x,y,z])=>x>n.x+1e-6&&x<n.x+n.w-1e-6&&z>n.z+1e-6&&z<n.z+n.d-1e-6;
  assert.ok(fs.filter(f=>f.part==='room-floor'||f.part==='room-floor-joint'||f.part==='room-ceiling'||f.id==null&&!f.part&&f.vs.every(v=>v[1]<0)).every(f=>f.vs.every(v=>!offFloor(v))));
  const runs=roomWallRuns(r);assert.equal(runs.length,6);
  for(const run of runs){const tag='room-wall-'+run.id,surfaces=fs.filter(f=>f.part===tag);assert.equal(surfaces.length,6);const points=surfaces.flatMap(f=>f.vs),axis=run.dx?0:2,min=Math.min(...points.map(v=>v[axis])),max=Math.max(...points.map(v=>v[axis]));assert.ok(near(max-min,run.widthMm));assert.ok(points.every(v=>v[1]>=0&&v[1]<=r.h));}
  assert.equal(fs.some(f=>f.part?.startsWith('site-column-')),false);
  assert.deepEqual(fs.filter(f=>f.id==='cab'),geometry(p,null,.58,{focusId:'cab'}));
  assert.deepEqual(detailGeometry(p,{focusId:'cab'}).faces,detailGeometry({...p,room:{w:r.w,d:r.d,h:r.h}},{focusId:'cab'}).faces);
  assert.equal(JSON.stringify([p,estimate(p),bom(p)]),before);
 }
});
test('missing corner camera/walk excluded, continuous collision and exact capture fail closed',()=>{
 for(const corner of corners){
  const p=project(corner),r=p.room,n=roomNotchRect(r),start=initialWalkPose(p);assert.ok(start&&walkPoseValid(p,start));assert.deepEqual(validatedWalkCapture(p,start),start);
  const bad={...start,x:n.x+n.w/2,z:n.z+n.d/2};assert.equal(walkPoseValid(p,bad),false);assert.throws(()=>validatedWalkCapture(p,bad));
  // Approach the notch from the remaining vertical arm.
  const x=n.x===0?n.w+WALK_MARGIN_MM+160:n.x-WALK_MARGIN_MM-160,z=n.z+n.d/2,yaw=n.x===0?-Math.PI/2:Math.PI/2;
  const pose={x,y:1550,z,yaw,pitch:0};assert.ok(walkPoseValid(p,pose));const motion=moveWalkPose(p,pose,{forwardMm:900});assert.equal(motion.reason,'wall-boundary');assert.ok(motion.blocked&&walkPoseValid(p,motion.pose));
  for(const [width,height] of [[840,560],[820,1180],[1400,900]])for(const az of [.58,2,4]){
   const v=photographicCameraPose(p,{view:'room',width,height,az});if(v.inside){const [x,y,z]=v.position.map(a=>a*1000);assert.ok(!(x>=n.x&&x<=n.x+n.w&&z>=n.z&&z<=n.z+n.d));}else assert.equal(photographicViewInfo(p,{view:'room',width,height,az}).actualView,'room-cutaway');
  }
  const sources=roomIrradianceSources(p,new THREE.Vector3(r.w/1000,r.h/1000,r.d/1000),{position:new THREE.Vector3(start.x/1000,1.55,start.z/1000)});assert.equal(sources.some(s=>s.kind==='measured-window'),false);const c=sources.find(s=>s.kind==='ceiling-bounce').position;assert.ok(!(c.x*1000>=n.x&&c.x*1000<=n.x+n.w&&c.z*1000>=n.z&&c.z*1000<=n.z+n.d));
 }
});
test('measured exterior apertures remain actual clipped runs; inner walls are solid',()=>{
 const p=project('north-west');p.room.features=[{id:'window',type:'window',wall:'north',offsetMm:2000,widthMm:1200,sillMm:950,heightMm:1100},{id:'door',type:'door',wall:'west',offsetMm:1600,widthMm:900,sillMm:0,heightMm:2100}];assert.deepEqual(validate(p),[]);
 const fs=geometry(p,null,.58,{fullWalls:true}),site=fs.filter(f=>f.part?.startsWith('site-window-window-')||f.part?.startsWith('site-door-door-'));
 assert.ok(site.length>0);assert.ok(site.filter(f=>f.part.startsWith('site-window')).every(f=>f.vs.every(v=>v[0]>=2000-1e-6&&v[0]<=3200+1e-6&&v[1]>=950-1e-6&&v[1]<=2050+1e-6)));
 assert.ok(site.filter(f=>f.part.startsWith('site-door')).every(f=>f.vs.every(v=>v[2]>=1600-1e-6&&v[2]<=2500+1e-6)));
 assert.equal(fs.filter(f=>f.part==='room-wall-notch-horizontal').length,6);assert.equal(fs.filter(f=>f.part==='room-wall-notch-vertical').length,6);
});
