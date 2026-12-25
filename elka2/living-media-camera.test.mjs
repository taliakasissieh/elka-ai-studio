import assert from 'node:assert/strict';
import * as THREE from './vendor/three.module.min.js';
import {planOptions} from './planner.mjs';
import {photographicCameraPose,photographicViewInfo} from './pbr.mjs';
import {geometry} from './render.mjs';
import {estimate,bom,validate,newProject} from './model.mjs';
const dims=[{width:840,height:560},{width:880,height:560},{width:1400,height:900}],ext=o=>({x:o.x/1000,z:o.z/1000,w:(o.rotation%180?o.d:o.w)/1000,d:(o.rotation%180?o.w:o.d)/1000,y:(o.y??0)/1000,h:o.h/1000});
let poses=0,fallbacks=0;
for(const [style,w,d] of [['luxury',5000,4200],['luxury',6000,5000],['warm',5000,4200],['warm',4200,3900]])for(const option of planOptions({kind:'living',style,w,d,h:2700,budget:10000})){
 const project=option.project,original=JSON.stringify([project,estimate(project),bom(project)]);assert.deepEqual(validate(project),[]);
 for(const size of dims){
  const pose=photographicCameraPose(project,size);assert.deepEqual(photographicCameraPose(project,size),pose);assert.equal(photographicViewInfo(project,size).inside,pose.inside);
  if(style==='luxury'&&w===5000&&['media','corner'].includes(option.id))assert.ok(pose.livingFocus,option.id+' '+size.width);
  if(!pose.livingFocus){fallbacks++;continue}
  poses++;const [x,y,z]=pose.position,focus=pose.livingFocus;assert.ok(pose.inside&&x>=.16-1e-8&&x<=w/1000-.16+1e-8&&z>=.16-1e-8&&z<=d/1000-.16+1e-8);assert.equal(y,1.55);
  assert.ok(focus.mediaVisible&&focus.mediaFacing>=.4&&focus.seatFacing>=.05&&focus.seatVisible>=2&&focus.foreground<=.27);
  for(const p of project.pieces){const b=ext(p);if(b.y>=.35)continue;assert.ok(x<=b.x-.22+1e-8||x>=b.x+b.w+.22-1e-8||z<=b.z-.22+1e-8||z>=b.z+b.d+.22-1e-8);}
  const cam=new THREE.PerspectiveCamera(pose.fov,size.width/size.height,.035,30);cam.position.fromArray(pose.position);cam.quaternion.fromArray(pose.quaternion);cam.updateMatrixWorld();
  for(const p of project.pieces.filter(p=>['media-wall','coffee-table'].includes(p.type))){const b=ext(p);for(const x of [b.x,b.x+b.w])for(const y of [b.y,b.y+b.h])for(const z of [b.z,b.z+b.d]){const ndc=new THREE.Vector3(x,y,z).project(cam);assert.ok(Math.abs(ndc.x)<1&&Math.abs(ndc.y)<1&&Math.abs(ndc.z)<1,p.type+' entire bounds fit');}}
 }
 assert.equal(JSON.stringify([project,estimate(project),bom(project)]),original);
 assert.equal(photographicCameraPose(project,{...dims[0],view:'perspective'}).livingFocus,null);
}
assert.ok(poses>=15);
let geometryCases=0;
for(const rotation of [0,90,180,270])for(const finish of ['charcoal','walnut','oak'])for(const [w,h,d] of [[200,150,180],[2600,2300,420],[3500,2500,700]]){
 const p={id:'media',type:'media-wall',x:100,z:120,w,h,d,rotation,finish},q={...newProject('living'),room:{w:6000,d:6000,h:3000},pieces:[p]},snapshot=JSON.stringify([q,estimate(q),bom(q)]),g=geometry(q,null,.58,{styledFurniture:false}).filter(f=>f.id===p.id),W=rotation%180?d:w,D=rotation%180?w:d;
 assert.deepEqual(g,geometry(q,null,.58,{styledFurniture:true}).filter(f=>f.id===p.id));assert.ok(!g.some(f=>/screen|television/.test(f.part||'')));
 for(const f of g)for(const [x,y,z] of f.vs)assert.ok(x>=p.x-1e-6&&x<=p.x+W+1e-6&&y>=-1e-6&&y<=h+1e-6&&z>=p.z-1e-6&&z<=p.z+D+1e-6,f.part);
 for(const sign of [-1,1]){const ys=g.filter(f=>f.part==='media-niche-side-'+sign).flatMap(f=>f.vs.map(v=>v[1]));assert.ok(Math.min(...ys)<1e-6&&Math.abs(Math.max(...ys)-h)<1e-6);}
 const slats=g.filter(f=>f.part?.startsWith('media-slat-'));assert.ok(slats.length>6*new Set(slats.map(f=>f.part)).size&&slats.some(f=>f.vn));
 assert.equal(JSON.stringify([q,estimate(q),bom(q)]),snapshot);geometryCases++;
}
console.log('PASS',poses,'actual media-focused camera poses +',fallbacks,'safe existing nonmedia/fallback poses; ',geometryCases,'bounded grounded media niche/slat concept geometries, immutable price/BOM and no screen parts');
