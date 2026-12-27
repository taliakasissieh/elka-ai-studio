import assert from 'node:assert/strict';
import * as THREE from './vendor/three.module.min.js';
import {planOptions} from './planner.mjs';
import {photographicCameraPose,photographicViewInfo} from './pbr.mjs';
import {estimate,bom,validate} from './model.mjs';
const opts={width:840,height:560};
let focused=0,retained=0;
const ext=o=>({x:o.x/1000,z:o.z/1000,w:(o.rotation%180?o.d:o.w)/1000,d:(o.rotation%180?o.w:o.d)/1000,y:(o.y??0)/1000,h:o.h/1000});
for(const [style,w,d] of [['luxury',5000,4000],['luxury',6000,5000],['warm',5000,4000],['warm',4000,3300]])for(const option of planOptions({kind:'bedroom',style,w,d,h:2700,budget:10000},{allowPlatformBed:false})){
 const project=option.project,original=JSON.stringify([project,estimate(project),bom(project)]);assert.deepEqual(validate(project),[]);
 for(const dims of [opts,{width:720,height:480},{width:640,height:480},{width:880,height:560},{width:1400,height:900}]){
   const pose=photographicCameraPose(project,dims);assert.deepEqual(photographicCameraPose(project,dims),pose);
   assert.equal(photographicViewInfo(project,dims).inside,pose.inside);
   if(!pose.bedroomFocus){retained++;continue}
   focused++;const [x,y,z]=pose.position;
   assert.ok(pose.inside&&x>=.16-1e-8&&x<=w/1000-.16+1e-8&&z>=.16-1e-8&&z<=d/1000-.16+1e-8);
   assert.equal(y,1.55);assert.ok(pose.bedroomFocus.headboardVisible&&pose.bedroomFocus.foreground<.34&&pose.bedroomFocus.facing>=.43&&pose.fov<=81);
   // A floor cabinet never serves as a standing spot, even when shorter than eye level.
   for(const p of project.pieces){const b=ext(p);if(b.y>=.35)continue;assert.ok(x<=b.x-.22+1e-8||x>=b.x+b.w+.22-1e-8||z<=b.z-.22+1e-8||z>=b.z+b.d+.22-1e-8);}
   const bed=project.pieces.find(p=>p.type==='bed'),b=ext(bed),cam=new THREE.PerspectiveCamera(pose.fov,dims.width/dims.height,.035,30);cam.position.fromArray(pose.position);cam.quaternion.fromArray(pose.quaternion);cam.updateMatrixWorld();
   for(const x of [b.x,b.x+b.w])for(const y of [b.y,b.y+b.h])for(const z of [b.z,b.z+b.d]){const ndc=new THREE.Vector3(x,y,z).project(cam);assert.ok(Math.abs(ndc.x)<1&&Math.abs(ndc.y)<1&&Math.abs(ndc.z)<1,'Actual entire bed bound is projected in frame');}
 }
 assert.equal(JSON.stringify([project,estimate(project),bom(project)]),original);
 const pure=photographicCameraPose(project,{...opts,view:'perspective'});assert.equal(pure.bedroomFocus,null);
 if(style==='luxury'&&w===5000&&['rest','suite'].includes(option.id))for(const dims of [opts,{width:880,height:560},{width:1400,height:900}])assert.ok(photographicCameraPose(project,dims).bedroomFocus,option.id+' '+dims.width+'×'+dims.height);
}
const measured=structuredClone(planOptions({kind:'bedroom',style:'luxury',w:6000,d:5000,h:2700,budget:10000},{allowPlatformBed:false}).find(x=>x.id==='rest').project);
measured.room.features=[{id:'opening',type:'door',wall:'south',offsetMm:50,widthMm:900,sillMm:0,heightMm:2100},{id:'window',type:'window',wall:'west',offsetMm:500,widthMm:1000,sillMm:1000,heightMm:1000}];
const before=JSON.stringify(measured),pose=photographicCameraPose(measured,opts);assert.ok(pose.inside);assert.equal(JSON.stringify(measured),before);
for(const kind of ['kitchen','living','dressing','dining'])for(const o of planOptions({kind,w:5000,d:4000,h:2700,style:'luxury',budget:10000})){assert.equal(photographicCameraPose(o.project,opts).bedroomFocus,null);}
assert.ok(focused>20);
console.log('PASS',focused,'actual fully framed bed-focused camera poses,',retained,'honest existing safe fallback angles; exact immutable models and measured openings; camera branch isolated to bedroom');
