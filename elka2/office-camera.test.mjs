import assert from 'node:assert/strict';
import * as THREE from './vendor/three.module.min.js';
import {planOptions} from './planner.mjs';
import {photographicCameraPose,photographicViewInfo} from './pbr.mjs';
import {geometry} from './render.mjs';
import {estimate,bom,validate,newProject} from './model.mjs';
const dims=[{width:840,height:560},{width:880,height:560},{width:1400,height:900}],ext=o=>({x:o.x/1000,z:o.z/1000,w:(o.rotation%180?o.d:o.w)/1000,d:(o.rotation%180?o.w:o.d)/1000,y:(o.y??0)/1000,h:o.h/1000});
let poses=0,fallbacks=0;
for(const [style,w,d] of [['luxury',3800,3200],['luxury',4000,3500],['luxury',5000,4000],['warm',4000,3500],['warm',2400,2300]])for(const option of planOptions({kind:'office',style,w,d,h:2700,budget:10000})){
 const project=option.project,original=JSON.stringify([project,estimate(project),bom(project)]);assert.deepEqual(validate(project),[]);
 for(const size of dims){
  const pose=photographicCameraPose(project,size);assert.deepEqual(photographicCameraPose(project,size),pose);assert.equal(photographicViewInfo(project,size).inside,pose.inside);
  if(style==='luxury'&&[3800,4000].includes(w))assert.ok(pose.officeFocus,option.id+' '+size.width);
  if(!pose.officeFocus){fallbacks++;continue}
  poses++;const [x,y,z]=pose.position,focus=pose.officeFocus;assert.ok(pose.inside&&x>=.16-1e-8&&x<=w/1000-.16+1e-8&&z>=.16-1e-8&&z<=d/1000-.16+1e-8);assert.equal(y,1.55);
  assert.ok(focus.deskVisible&&focus.facing>=.48&&focus.foreground<=.28);
  for(const p of project.pieces){const b=ext(p);if(b.y>=.35)continue;assert.ok(x<=b.x-.22+1e-8||x>=b.x+b.w+.22-1e-8||z<=b.z-.22+1e-8||z>=b.z+b.d+.22-1e-8);}
  const cam=new THREE.PerspectiveCamera(pose.fov,size.width/size.height,.035,30);cam.position.fromArray(pose.position);cam.quaternion.fromArray(pose.quaternion);cam.updateMatrixWorld();
  for(const p of project.pieces.filter(p=>p.id===focus.deskId||p.id===focus.chairId)){const b=ext(p);for(const x of [b.x,b.x+b.w])for(const y of [b.y,b.y+b.h])for(const z of [b.z,b.z+b.d]){const ndc=new THREE.Vector3(x,y,z).project(cam);assert.ok(Math.abs(ndc.x)<1&&Math.abs(ndc.y)<1&&Math.abs(ndc.z)<1,p.type+' whole workstation component fits');}}
 }
 assert.equal(JSON.stringify([project,estimate(project),bom(project)]),original);assert.equal(photographicCameraPose(project,{...dims[0],view:'perspective'}).officeFocus,null);
}
assert.ok(poses>=15);
let geometryCases=0;
for(const rotation of [0,90,180,270])for(const finish of ['charcoal','walnut','oak'])for(const [w,h,d] of [[200,150,180],[1600,750,700],[3500,1200,1000]]){
 const p={id:'desk',type:'desk',x:100,z:120,w,h,d,rotation,finish},q={...newProject('office'),room:{w:6000,d:6000,h:3000},pieces:[p]},snapshot=JSON.stringify([q,estimate(q),bom(q)]),g=geometry(q,null,.58,{styledFurniture:false}).filter(f=>f.id===p.id),W=rotation%180?d:w,D=rotation%180?w:d,tx=p.x+W/2,tz=p.z+D/2,a=rotation*Math.PI/180;
 assert.deepEqual(g,geometry(q,null,.58,{styledFurniture:true}).filter(f=>f.id===p.id));
 for(const f of g)for(const [x,y,z] of f.vs)assert.ok(x>=p.x-1e-6&&x<=p.x+W+1e-6&&y>=-1e-6&&y<=h+1e-6&&z>=p.z-1e-6&&z<=p.z+D+1e-6,f.part);
 const local=([x,y,z])=>[(x-tx)*Math.cos(a)-(z-tz)*Math.sin(a),y,(x-tx)*Math.sin(a)+(z-tz)*Math.cos(a)];
 const bb=part=>{const vs=g.filter(f=>f.part===part).flatMap(f=>f.vs.map(local));assert.ok(vs.length,part);return [0,1,2].map(i=>[Math.min(...vs.map(q=>q[i])),Math.max(...vs.map(q=>q[i]))]);};
 const ct=Math.min(32,h*.08),cw=Math.min(w*.29,450),t=Math.min(18,w*.08,d*.08,h*.06),top=bb('desk-top'),support=bb('desk-support'),side=bb('desk-pedestal-side-1');
 assert.ok(Math.abs(top[1][1]-h)<1e-6&&Math.abs(top[1][0]-(h-ct))<1e-6);
 assert.ok(support[1][0]<1e-6&&Math.abs(support[1][1]-(h-ct))<1e-6);
 assert.ok(Math.abs(side[0][1]-(-w/2+cw))<1e-6&&Math.abs(support[0][0]-(w/2-t*2))<1e-6&&side[1][0]<1e-6);
 for(let i=0;i<3;i++){const front=bb('desk-drawer-front-'+i);assert.ok(front[2][1]>side[2][1]&&front[2][0]<side[2][1]&&front[2][1]<d/2);if(i)assert.ok(front[1][0]>bb('desk-drawer-front-'+(i-1))[1][1]);assert.ok(g.some(f=>f.part==='desk-drawer-front-'+i&&f.edge));}
 assert.equal(JSON.stringify([q,estimate(q),bom(q)]),snapshot);geometryCases++;
}
console.log('PASS',poses,'actual workstation camera poses +',fallbacks,'safe fallbacks; ',geometryCases,'bounded desk shell/front separation, unchanged original knee-bay dimensions and actual quote/BOM');
