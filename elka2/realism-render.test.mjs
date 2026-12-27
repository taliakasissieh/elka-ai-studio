import assert from 'node:assert/strict';
import {geometry} from './render.mjs';
import {newProject,worktopPlan,WORKTOP_TYPES} from './model.mjs';
import {wallSegments} from './room-features.mjs';
const eq=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' != '+y);
for(const piece of newProject('kitchen').pieces.filter(p=>WORKTOP_TYPES.includes(p.type)))for(const rotation of [0,90,180,270])for(const material of ['quartz','granite','laminate']){
 const p={...piece,rotation,x:100,z:100,worktop:{material,thicknessMm:40}},project={room:{w:6000,d:5000,h:2800},pieces:[p]},wp=worktopPlan(p),before=JSON.stringify(project);
 const g=geometry(project,null,.58).filter(f=>f.id===p.id),ca=Math.cos(rotation*Math.PI/180),sa=Math.sin(rotation*Math.PI/180),tx=p.x+(rotation%180?p.d:p.w)/2,tz=p.z+(rotation%180?p.w:p.d)/2;
 for(const b of wp.boxes){const f=g.filter(f=>f.part===b.part);assert.equal(f.length,6);assert.ok(f.every(f=>f.material===({quartz:2,granite:8,laminate:9}[material])));const local=f.flatMap(f=>f.vs).map(([x,y,z])=>[(x-tx)*ca-(z-tz)*sa,y,(x-tx)*sa+(z-tz)*ca]);for(const [i,k,dim] of [[0,'x','w'],[1,'y','h'],[2,'z','d']]){eq(Math.min(...local.map(v=>v[i])),b[k]-b[dim]/2);eq(Math.max(...local.map(v=>v[i])),b[k]+b[dim]/2);}}
 assert.equal(JSON.stringify(project),before);
}
const room={w:4300,d:3400,h:2700,features:[{id:'win',type:'window',wall:'north',offsetMm:1100,widthMm:1300,sillMm:1050,heightMm:900},{id:'door',type:'door',wall:'east',offsetMm:1200,widthMm:900,sillMm:0,heightMm:2100}]};
const g=geometry({room,pieces:[]},null,.58,{fullWalls:true});
for(const side of ['north','south','west','east']){
 const seg=wallSegments(room,side),f=g.filter(f=>f.part==='room-wall-'+side);assert.equal(f.length,seg.length*6);
 const inner=f.filter(f=>side==='north'?f.n[2]===1:side==='south'?f.n[2]===-1:side==='west'?f.n[0]===1:f.n[0]===-1);
 const area=inner.reduce((a,f)=>{const y=f.vs.map(v=>v[1]),u=f.vs.map(v=>v[side==='north'||side==='south'?0:2]);return a+(Math.max(...y)-Math.min(...y))*(Math.max(...u)-Math.min(...u));},0);
 eq(area,seg.reduce((a,s)=>a+s.widthMm*s.heightMm,0));
}
for(const kind of ['bedroom','living','dining','office']){
 const project=newProject(kind),before=JSON.stringify(project),shapes=geometry(project,null,.58).filter(f=>f.id&&f.vn);
 for(const f of shapes){assert.equal(f.vn.length,4);for(const n of f.vn)eq(Math.hypot(...n),1);const p=project.pieces.find(p=>p.id===f.id),w=p.rotation%180?p.d:p.w,d=p.rotation%180?p.w:p.d;for(const [x,y,z]of f.vs){assert.ok(x>=p.x-1e-6&&x<=p.x+w+1e-6&&y>=-1e-6&&y<=p.h+1e-6&&z>=p.z-1e-6&&z<=p.z+d+1e-6);}}
 assert.equal(JSON.stringify(project),before);
}
console.log('PASS exact worktop boxes and material codes (four rotations), actual architectural wall apertures, bounded smooth upholstery normals');
