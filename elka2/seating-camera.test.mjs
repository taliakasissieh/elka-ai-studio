import assert from 'node:assert/strict';
import * as THREE from './vendor/three.module.min.js';
import {photographicCameraPose,photographicViewInfo} from './pbr.mjs';
import {geometry} from './render.mjs';
import {planOptions} from './planner.mjs';
import {estimate,bom,applyEdit,validate,bounds} from './model.mjs';
const sizes=[[840,560],[880,560],[1400,900]],opts={view:'room',az:.58,el:.24};let focused=0,retained=0;
function verify(project,requireFocus=false){
 assert.deepEqual(validate(project),[]);const state=JSON.stringify([project,estimate(project),bom(project)]),mesh=geometry(project,null,.58,{styledFurniture:false});
 for(const [width,height]of sizes){
  const o={...opts,width,height,seatingFocus:true},p=photographicCameraPose(project,o),view=photographicViewInfo(project,o),base=photographicCameraPose(project,{...o,seatingFocus:false});assert.deepEqual(p,photographicCameraPose(project,o));assert.equal(base.seatingFocus,null);assert.equal(p.inside,view.inside);
  const f=p.seatingFocus;
  if(!f){assert.ok(!requireFocus);assert.deepEqual(p,base);assert.equal(view.seatingFocus,undefined);retained++;continue;}focused++;
  assert.equal(view.actualView,'room');assert.deepEqual(f,view.seatingFocus);assert.equal(p.position[1],Math.min(1.55,project.room.h/1000*.76));assert.ok(p.fov<=86&&f.facing>=.64&&f.foreground<=.32&&f.seatFit===1);assert.ok(f.frontSamplesVisible>=Math.ceil(f.totalFrontSamples*.66)&&f.topSamplesVisible>=Math.ceil(f.totalTopSamples*.66));
  const hero=project.pieces.find(p=>p.id===f.pieceId),b=bounds(hero),[x,y,z]=p.position,room=project.room;
  assert.ok(x>=.16-1e-8&&x<=room.w/1000-.16+1e-8&&z>=.16-1e-8&&z<=room.d/1000-.16+1e-8);
  const n=[Math.sin(hero.rotation*Math.PI/180),Math.cos(hero.rotation*Math.PI/180)],v=[x-(b.x+b.w/2)/1000,z-(b.z+b.d/2)/1000];assert.ok((v[0]*n[0]+v[1]*n[1])/Math.hypot(...v)>=.64-1e-8);
  for(const piece of project.pieces){const q=bounds(piece),lo=(piece.y??(piece.type==='wall'?1450:0))/1000,hi=lo+piece.h/1000;if(lo<.35||y>lo-.12&&y<hi+.12)assert.ok(x<=q.x/1000-.22+1e-8||x>=(q.x+q.w)/1000+.22-1e-8||z<=q.z/1000-.22+1e-8||z>=(q.z+q.d)/1000+.22-1e-8,'actual floor and eye clearance');}
  const cam=new THREE.PerspectiveCamera(p.fov,width/height,.035,30);cam.position.fromArray(p.position);cam.quaternion.fromArray(p.quaternion);cam.updateMatrixWorld();
  for(const xx of [b.x,b.x+b.w])for(const yy of [hero.y??0,(hero.y??0)+hero.h])for(const zz of [b.z,b.z+b.d]){const q=new THREE.Vector3(xx/1000,yy/1000,zz/1000).project(cam);assert.ok(Math.abs(q.x)<1&&Math.abs(q.y)<1&&Math.abs(q.z)<1);}
  for(const v of mesh.filter(face=>face.id===hero.id).flatMap(f=>f.vs)){const q=new THREE.Vector3(...v.map(x=>x/1000)).project(cam);assert.ok(Math.abs(q.x)<1&&Math.abs(q.y)<1&&Math.abs(q.z)<1,'whole actual sofa surface in frame');}
  for(const patch of [{inspectId:'anything'},{operations:{anything:{door:.5}}},{operations:{anything:{drawer:1}}},{view:'perspective'},{view:'front'},{view:'overhead'}]){
   // View-only camera metadata cannot claim seating composition for detail/other views.
   const q=photographicCameraPose(project,{...o,...patch});assert.equal(q.seatingFocus,null);
  }
 }
 assert.equal(JSON.stringify([project,estimate(project),bom(project)]),state);
}
const fixtures=planOptions({kind:'living',style:'luxury',w:5000,d:4200,h:2700,budget:10000});
for(const row of fixtures){let p=row.project;const id=p.pieces.find(p=>['sofa','sectional'].includes(p.type)).id;if(row.id==='corner')p=applyEdit(p,{op:'update',id,patch:{sectionalHand:'right',upholsteryProfile:'linen-ivory'}});else p=applyEdit(p,{op:'update',id,patch:{upholsteryProfile:'linen-charcoal'}});verify(p,true);}
const media=fixtures.find(o=>o.id==='media').project,rot=structuredClone(media);rot.room={...rot.room,w:media.room.d,d:media.room.w};rot.pieces=rot.pieces.map(p=>({...p,x:media.room.d-p.z-bounds(p).d,z:p.x,rotation:(p.rotation+270)%360}));verify(rot,true);
const measured=structuredClone(media);measured.room.features=[{id:'window',type:'window',wall:'west',offsetMm:500,widthMm:1000,sillMm:1100,heightMm:1000}];verify(measured,true);
const tight={id:'tight',name:'No safe focus',kind:'living',room:{w:1500,d:1000,h:1800},pieces:[{id:'sofa',type:'sofa',x:50,z:20,w:1400,d:950,h:800,rotation:0,finish:'sand'}]};verify(tight);
for(const kind of ['kitchen','bedroom','dining','office','entryway','dressing'])for(const c of planOptions({kind,style:'luxury',w:5000,d:4000,h:2700,budget:10000})){const a=photographicCameraPose(c.project,{...opts,seatingFocus:true}),b=photographicCameraPose(c.project,opts);assert.deepEqual(a,b);}
assert.ok(focused>=15&&retained===3);console.log('PASS',focused,'actual seating-focus poses',retained,'honest fallback, all actual mesh bounds in frame, eye/floor clearance, orientation, model and other modes unchanged');
