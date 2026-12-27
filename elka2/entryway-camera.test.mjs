import assert from 'node:assert/strict';
import * as THREE from './vendor/three.module.min.js';
import {planOptions} from './planner.mjs';
import {photographicCameraPose,photographicViewInfo} from './pbr.mjs';
import {geometry} from './render.mjs';
import {estimate,bom,validate,newProject,consoleConceptPlan} from './model.mjs';
const dims=[{width:840,height:560},{width:880,height:560},{width:1400,height:900}],ext=o=>({x:o.x/1000,z:o.z/1000,w:(o.rotation%180?o.d:o.w)/1000,d:(o.rotation%180?o.w:o.d)/1000,y:(o.y??0)/1000,h:o.h/1000});
let poses=0,fallbacks=0;
for(const [style,w,d] of [['luxury',3500,2500],['luxury',4500,3000],['warm',3500,2500],['warm',2600,2100]])for(const option of planOptions({kind:'entryway',style,w,d,h:2700,budget:10000})){
 const project=option.project,original=JSON.stringify([project,estimate(project),bom(project)]);assert.deepEqual(validate(project),[]);
 for(const size of dims){
  const pose=photographicCameraPose(project,size);assert.deepEqual(photographicCameraPose(project,size),pose);assert.equal(photographicViewInfo(project,size).inside,pose.inside);
  if(style==='luxury'&&w===3500)assert.ok(pose.entrywayFocus,option.id+' '+size.width);
  if(!pose.entrywayFocus){fallbacks++;continue}
  poses++;const [x,y,z]=pose.position,focus=pose.entrywayFocus;assert.ok(pose.inside&&x>=.16-1e-8&&x<=w/1000-.16+1e-8&&z>=.16-1e-8&&z<=d/1000-.16+1e-8);assert.equal(y,1.55);
  assert.ok(focus.principalVisible&&focus.facing>=.43&&focus.foreground<=.30&&focus.benchFit>=0&&focus.benchFit<=1);
  for(const p of project.pieces){const b=ext(p);if(b.y>=.35)continue;assert.ok(x<=b.x-.22+1e-8||x>=b.x+b.w+.22-1e-8||z<=b.z-.22+1e-8||z>=b.z+b.d+.22-1e-8);}
  const cam=new THREE.PerspectiveCamera(pose.fov,size.width/size.height,.035,30);cam.position.fromArray(pose.position);cam.quaternion.fromArray(pose.quaternion);cam.updateMatrixWorld();
  const b=ext(project.pieces.find(p=>p.id===focus.pieceId));for(const x of [b.x,b.x+b.w])for(const y of [b.y,b.y+b.h])for(const z of [b.z,b.z+b.d]){const ndc=new THREE.Vector3(x,y,z).project(cam);assert.ok(Math.abs(ndc.x)<1&&Math.abs(ndc.y)<1&&Math.abs(ndc.z)<1,'Principal furniture complete in frame');}
 }
 assert.equal(JSON.stringify([project,estimate(project),bom(project)]),original);assert.equal(photographicCameraPose(project,{...dims[0],view:'perspective'}).entrywayFocus,null);
}
assert.ok(poses>=18);
function containsXZ(p,vs){for(const ii of [[0,1,2],[0,2,3]]){const [a,b,c]=ii.map(i=>vs[i]),d=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(d)<1e-12)continue;const u=((b[2]-c[2])*(p[0]-c[0])+(c[0]-b[0])*(p[2]-c[2]))/d,v=((c[2]-a[2])*(p[0]-c[0])+(a[0]-c[0])*(p[2]-c[2]))/d;if(u>=-1e-6&&v>=-1e-6&&u+v<=1+1e-6)return true;}return false;}
let geometryCases=0;
for(const type of ['bench','console'])for(const rotation of [0,90,180,270])for(const finish of ['charcoal','walnut','sand'])for(const [w,h,d] of [[200,150,180],[1400,type==='bench'?480:800,type==='bench'?450:350],[2600,1000,800]]){
 const p={id:type,type,x:100,z:120,w,h,d,rotation,finish},q={...newProject('entryway'),room:{w:6000,d:6000,h:3000},pieces:[p]},snapshot=JSON.stringify([q,estimate(q),bom(q)]),g=geometry(q,null,.58,{styledFurniture:false}).filter(f=>f.id===p.id),W=rotation%180?d:w,D=rotation%180?w:d;
 assert.deepEqual(g,geometry(q,null,.58,{styledFurniture:true}).filter(f=>f.id===p.id));
 for(const f of g)for(const [x,y,z] of f.vs)assert.ok(x>=p.x-1e-6&&x<=p.x+W+1e-6&&y>=-1e-6&&y<=h+1e-6&&z>=p.z-1e-6&&z<=p.z+D+1e-6,f.part);
 const parts=new Set(g.map(f=>f.part));assert.ok(parts.has(type+'-top'));if(type==='bench')assert.equal(parts.size,7);else assert.deepEqual(parts,new Set(consoleConceptPlan(p).boxes.map(b=>b.part)));
 const top=g.filter(f=>f.part===type+'-top'),bottom=h-h*(type==='bench'?.24:.075);
 if(type==='bench'){
  assert.ok(top.some(f=>f.vn&&f.vn.some(n=>n[1]>.9)), 'actual crowned upholstery');
  const underside=top.filter(f=>f.vs.every(v=>Math.abs(v[1]-bottom)<1e-6));assert.ok(underside.length>0);
  for(const x of [-1,1])for(const z of [-1,1]){
   const leg=g.filter(f=>f.part==='bench-leg-'+x+'-'+z),end=leg.flatMap(f=>f.vs).filter(v=>Math.abs(v[1]-bottom)<1e-6);assert.ok(end.length);
   const center=end.reduce((a,v)=>a.map((n,i)=>n+v[i]/end.length),[0,0,0]);assert.ok(underside.some(f=>containsXZ(center,f.vs)),'Leg actually intersects seated underside, not just bbox');
  }
 }else for(let i=0;i<2;i++){const front=g.filter(f=>f.part==='console-drawer-'+i);assert.equal(front.length,6);assert.ok(front.some(f=>f.edge));}
 assert.equal(JSON.stringify([q,estimate(q),bom(q)]),snapshot);geometryCases++;
}
console.log('PASS',poses,'actual fully framed interior foyer camera poses +',fallbacks,'safe fallback poses; ',geometryCases,'bounded console and real crowned bench support cases, identical quote/BOM');
