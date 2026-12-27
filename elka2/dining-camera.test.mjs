import assert from 'node:assert/strict';
import * as THREE from './vendor/three.module.min.js';
import {photographicCameraPose,photographicViewInfo} from './pbr.mjs';
import {planOptions} from './planner.mjs';
import {estimate,bom,validate} from './model.mjs';
const sizes=[[840,560],[880,560],[1400,900]],opts={view:'room',az:.58,el:.24};
let focus=0,fallback=0;
const check=project=>{
 const original=JSON.stringify([project,estimate(project),bom(project)]);
 for(const [width,height] of sizes){
  const o={...opts,width,height},p=photographicCameraPose(project,o),info=photographicViewInfo(project,o);
  assert.deepEqual(p,photographicCameraPose(project,o));assert.equal(p.inside,info.inside);
  const f=p.diningFocus;if(!f){fallback++;continue} focus++;
  assert.deepEqual(info.diningFocus,f);assert.equal(info.actualView,'room');assert.equal(p.position[1],Math.min(1.55,project.room.h/1000*.76));
  const [x,y,z]=p.position;assert.ok(x>=.16-1e-8&&x<=project.room.w/1000-.16+1e-8&&z>=.16-1e-8&&z<=project.room.d/1000-.16+1e-8);
  assert.ok(f.seatFit>=.8&&f.seatVisible>=Math.ceil(f.seatCount*.6)&&f.topSamplesVisible>=4&&f.foreground<=.31&&p.fov<=79);
  const cam=new THREE.PerspectiveCamera(p.fov,width/height,.035,30);cam.position.fromArray(p.position);cam.quaternion.fromArray(p.quaternion);cam.updateMatrixWorld();
  for(const item of project.pieces){const sw=item.rotation%180,w=(sw?item.d:item.w)/1000,d=(sw?item.w:item.d)/1000,loX=item.x/1000,loZ=item.z/1000,loY=(item.y??0)/1000,hiY=loY+item.h/1000;
   if(loY<.35||y>loY-.12&&y<hiY+.12)assert.ok(x<=loX-.22+1e-8||x>=loX+w+.22-1e-8||z<=loZ-.22+1e-8||z>=loZ+d+.22-1e-8,'standing footprint clearance');
   if(item.id===f.tableId)for(const xx of [loX,loX+w])for(const yy of [loY,hiY])for(const zz of [loZ,loZ+d]){const q=new THREE.Vector3(xx,yy,zz).project(cam);assert.ok(Math.abs(q.x)<1&&Math.abs(q.y)<1&&Math.abs(q.z)<1,'actual tabletop/legs bound fully framed');}
  }
  const id=project.pieces.find(p=>p.type==='display')?.id??'test';
  for(const patch of [{diningFocus:false},{inspectId:id},{operations:{[id]:{door:.5}}},{operations:{[id]:{drawer:.5}}},{view:'perspective'},{view:'front'},{view:'overhead'}])assert.equal(photographicCameraPose(project,{...o,...patch}).diningFocus,null);
 }
 assert.equal(JSON.stringify([project,estimate(project),bom(project)]),original);
};
for(const [style,w,d] of [['luxury',4500,4500],['luxury',5000,5000],['warm',3500,3300],['warm',5000,4000],['minimal',3000,3000]])for(const c of planOptions({kind:'dining',style,w,d,h:2700,budget:10000})){assert.deepEqual(validate(c.project),[]);check(c.project);if(style==='luxury'&&w===4500)for(const [width,height] of sizes)assert.ok(photographicCameraPose(c.project,{...opts,width,height}).diningFocus,c.id);}
const formal=planOptions({kind:'dining',style:'luxury',w:4500,d:4500,h:2700,budget:10000}).find(o=>o.id==='service').project;
const rotated=structuredClone(formal);rotated.pieces=rotated.pieces.map(p=>({...p,x:formal.room.d-p.z-(p.rotation%180?p.w:p.d),z:p.x,rotation:(p.rotation+270)%360}));assert.deepEqual(validate(rotated),[]);check(rotated);
const measured=structuredClone(formal);measured.room.features=[{id:'door',type:'door',wall:'south',offsetMm:100,widthMm:900,sillMm:0,heightMm:2100},{id:'window',type:'window',wall:'east',offsetMm:800,widthMm:1400,sillMm:1100,heightMm:1000}];assert.deepEqual(validate(measured),[]);check(measured);
const tight=structuredClone(formal);tight.pieces=tight.pieces.filter(p=>p.type!=='chair');check(tight);
for(const kind of ['kitchen','bedroom','living','office','entryway','dressing'])for(const c of planOptions({kind,style:'luxury',w:5000,d:4000,h:2700,budget:10000})){assert.equal(photographicCameraPose(c.project,opts).diningFocus,null);}
assert.ok(focus>=15&&fallback>0);console.log('PASS',focus,'actual focused poses',fallback,'generic fallbacks; measured and rotated layouts, metadata/gates/clearance/framing/model invariance');
