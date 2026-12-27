import assert from 'node:assert/strict';
import {geometry} from './render.mjs';
import {CATALOG} from './model.mjs';
for(const type of ['bed','sofa','sectional','lounge-chair'])for(const rotation of [0,90,180,270])for(const scale of [.70,1,1.15]){
 const c=CATALOG.find(c=>c.type===type),p={id:'piece',type,x:400,z:600,w:Math.round(c.w*scale),h:Math.round(c.h*scale),d:Math.round(c.d*scale),rotation,finish:'sage'},project={room:{w:6000,d:5000,h:3000},pieces:[p]},before=JSON.stringify(project),g=geometry(project,null,.58).filter(f=>f.id===p.id),W=rotation%180?p.d:p.w,D=rotation%180?p.w:p.d;
 for(const f of g){for(const [x,y,z]of f.vs){assert.ok([x,y,z].every(Number.isFinite));assert.ok(x>=p.x-1e-6&&x<=p.x+W+1e-6&&z>=p.z-1e-6&&z<=p.z+D+1e-6&&y>=-1e-6&&y<=p.h+1e-6,type+'/'+f.part+' '+[x,y,z]);}if(f.vn)for(const n of f.vn)assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6,type+'/'+f.part+' normal');}
 if(type==='bed'){
  const names=new Set(g.map(f=>f.part));assert.ok(names.has('bed-mattress')&&names.has('bed-upholstered-base')&&names.has('bed-bedding-duvet')&&names.has('bed-bedding-throw'));assert.ok(g.some(f=>f.part?.startsWith('bed-headboard-channel-')));
  const pure=geometry(project,null,.58,{styledFurniture:false}).filter(f=>f.id===p.id);assert.deepEqual(pure,g.filter(f=>!f.part?.startsWith('bed-bedding-')));assert.ok(pure.length<g.length);
 }else{
  if(type==='sofa'){const enhanced=geometry(project,null,.58,{styledFurniture:true}).filter(f=>f.id===p.id),decor=enhanced.filter(f=>f.part?.startsWith('sofa-styling-pillow-'));assert.equal(new Set(decor.map(f=>f.part)).size,2);assert.deepEqual(enhanced.filter(f=>!f.part?.startsWith('sofa-styling-pillow-')),g);for(const f of decor)for(const [x,y,z]of f.vs)assert.ok(x>=p.x-1e-6&&x<=p.x+W+1e-6&&z>=p.z-1e-6&&z<=p.z+D+1e-6&&y>=-1e-6&&y<=p.h+1e-6);}
  const seats=g.filter(f=>f.part?.startsWith(type+'-seat'));assert.ok(seats.length>16&&seats.some(f=>f.vn&&f.vn.some(n=>Math.abs(n[1])>.6)));
 }
 assert.equal(JSON.stringify(project),before);
}
console.log('PASS actual bounded upholstered furniture mesh (48 dimension/rotation cases), normalized smooth normals, pure model excludes optional bed linens and enhanced sofa pillows');
