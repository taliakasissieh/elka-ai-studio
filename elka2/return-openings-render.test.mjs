import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,validate,estimate,bom} from './model.mjs';
import {roomWallRuns,roomNotchRect} from './room-footprint.mjs';
import {featureWorldSpan,wallSegments} from './room-features.mjs';
import {geometry,validatedWalkCapture} from './render.mjs';
import {walkPoseValid,moveWalkPose,WALK_MARGIN_MM} from './walk-camera.mjs';
import {returnOpeningFrame,returnDoorCameraCandidate,returnWindowLightFrame,roomIrradianceSources,photographicCameraPose,photographicViewInfo} from './pbr.mjs';
import * as THREE from './vendor/three.module.min.js';
const corners=['north-west','north-east','south-west','south-east'];
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const feature=(id,type,wall)=>({id,type,wall,offsetMm:200,widthMm:type==='window'?1200:900,sillMm:type==='window'?900:0,heightMm:type==='window'?1200:2100});
const fixture=corner=>({...newProject('custom'),room:{w:5000,d:4000,h:2700,notch:{corner,w:1800,d:1800},features:[feature('return-window','window','notch-horizontal'),feature('return-door','door','notch-vertical')]},pieces:[{id:'cab',type:'shelving',x:2450,z:1900,w:600,d:300,h:2200,rotation:0,finish:'oak'}]});
const inNotch=(r,x,z)=>{const n=roomNotchRect(r);return x>n.x&&x<n.x+n.w&&z>n.z&&z<n.z+n.d;};
test('actual return walls omit precisely measured apertures, frames and glazing fit the true return axes, all corners',()=>{
 let checks=0;
 for(const corner of corners){
  const q=fixture(corner),r=q.room;assert.deepEqual(validate(q),[]);const before=JSON.stringify([q,estimate(q),bom(q)]),faces=geometry(q,null,.58,{fullWalls:true,walkCeiling:true});
  const bare={...q,room:{...r,features:[]}};assert.deepEqual(faces.filter(f=>f.id==='cab'),geometry(bare,null,.58,{fullWalls:true,walkCeiling:true}).filter(f=>f.id==='cab'));
  for(const feature of r.features){
   const span=featureWorldSpan(r,feature),run=span.run,axis=run.dx?0:2,cross=run.dx?2:0,normal=run.dx?run.nz:run.nx,start=run.dx?span.start.x:span.start.z,end=start+feature.widthMm,plane=run.dx?run.z:run.x;
   const inward=faces.filter(f=>f.part==='room-wall-'+feature.wall&&f.n[cross]*normal>.99),solids=inward.map(f=>({lo:Math.min(...f.vs.map(v=>v[axis])),hi:Math.max(...f.vs.map(v=>v[axis])),y0:Math.min(...f.vs.map(v=>v[1])),y1:Math.max(...f.vs.map(v=>v[1]))}));
   close(solids.reduce((a,b)=>a+(b.hi-b.lo)*(b.y1-b.y0),0),run.widthMm*r.h-feature.widthMm*feature.heightMm);
   assert.equal(solids.length,wallSegments(r,feature.wall).length);
   for(const b of solids)assert.ok(!(b.lo<end&&b.hi>start&&b.y0<feature.sillMm+feature.heightMm&&b.y1>feature.sillMm));
   const frame=faces.filter(f=>f.part?.startsWith('site-'+feature.type+'-'+feature.id+'-'));
   assert.ok(frame.length>0&&frame.every(f=>f.id===null));
   for(const f of frame)for(const v of f.vs){assert.ok(v[axis]>=start-1e-6&&v[axis]<=end+1e-6);assert.ok(v[1]>=feature.sillMm-1e-6&&v[1]<=feature.sillMm+feature.heightMm+1e-6);assert.ok((v[cross]-plane)*normal<=-1e-6&&(v[cross]-plane)*normal>=-70);checks++;}
   if(feature.type==='window')assert.ok(frame.some(f=>f.material===13));
   else {assert.ok(frame.every(f=>f.material===14));assert.equal(frame.length,18);for(const f of frame)assert.ok(!f.vs.every(v=>v[axis]>start+100&&v[axis]<end-100&&v[1]>100&&v[1]<feature.heightMm-100),'door portal remains clear');}
   const visibleAz=run.wall==='north'?.58:run.wall==='south'?Math.PI+.58:run.wall==='west'?.58:-.58,hiddenAz=visibleAz+Math.PI;
   assert.ok(geometry(q,null,visibleAz).some(f=>f.part?.startsWith('site-'+feature.type+'-'+feature.id+'-')));
   assert.ok(!geometry(q,null,hiddenAz).some(f=>f.part?.startsWith('site-'+feature.type+'-'+feature.id+'-')));
   assert.equal(JSON.stringify([q,estimate(q),bom(q)]),before);
  }
 }
 console.log('Actual return frame vertex checks',checks);assert.ok(checks>500);
});
test('inner window light uses true aperture/inward normal; inner portal camera remains inside and walkthrough cannot enter missing corner',()=>{
 for(const corner of corners){const q=fixture(corner),r=q.room,win=r.features[0],door=r.features[1],span=featureWorldSpan(r,win),normal=[span.run.nx,0,span.run.nz],f=returnOpeningFrame(r,win);
  f.position.forEach((v,i)=>close(v,[span.center.x/1000,span.center.y/1000,span.center.z/1000][i]));assert.deepEqual(f.normal,normal);
  const beam=returnWindowLightFrame(r,win,[0,0,0]);close(Math.hypot(...beam.direction),1);assert.ok(beam.direction.reduce((a,b,i)=>a+b*normal[i],0)>0);close(beam.aperture[0],span.center.x/1000);close(beam.aperture[2],span.center.z/1000);
  const sources=roomIrradianceSources(q,new THREE.Vector3(r.w/1000,r.h/1000,r.d/1000),{position:new THREE.Vector3(2.5,1.55,2)},'day'),light=sources.find(v=>v.kind==='measured-window');assert.equal(light.id,win.id);assert.deepEqual(light.normal.toArray(),normal);light.position.toArray().forEach((v,i)=>close(v,f.position[i]-normal[i]*.025));
  const d=featureWorldSpan(r,door),candidate=returnDoorCameraCandidate(r,door,.5,.16);assert.ok(!inNotch(r,candidate[0]*1000,candidate[1]*1000));const pose={x:d.center.x+d.run.nx*(WALK_MARGIN_MM+160),y:1550,z:d.center.z+d.run.nz*(WALK_MARGIN_MM+160),yaw:Math.atan2(-d.run.nx,-d.run.nz),pitch:0};assert.ok(walkPoseValid(q,pose));assert.deepEqual(validatedWalkCapture(q,pose),pose);const step=moveWalkPose(q,pose,{forwardMm:900});assert.equal(step.reason,'wall-boundary');assert.ok(step.blocked&&walkPoseValid(q,step.pose));
  for(const [width,height] of [[840,560],[880,560],[1400,900]])for(const az of [.58,2,4]){const c=photographicCameraPose(q,{view:'room',width,height,az});if(c.inside)assert.ok(!inNotch(r,c.position[0]*1000,c.position[2]*1000));else assert.equal(photographicViewInfo(q,{view:'room',width,height,az}).actualView,'room-cutaway');}
 }
});
