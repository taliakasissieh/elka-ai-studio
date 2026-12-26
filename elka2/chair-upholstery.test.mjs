import assert from 'node:assert/strict';
import {geometry} from './render.mjs';
import {estimate,bom,validate} from './model.mjs';
const close=(a,b,e=1e-6)=>Math.abs(a-b)<e;
const ext=faces=>Array.from({length:3},(_,i)=>[Math.min(...faces.flatMap(f=>f.vs.map(v=>v[i]))),Math.max(...faces.flatMap(f=>f.vs.map(v=>v[i])))]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// Intersect the actual back mesh with an X,Y ray in local coordinates.
// The rear upright center must be within the upholstered shell, not merely
// overlap its axis-aligned bounding box.
function intersections(faces,x,y){
 const zs=[];
 for(const f of faces)for(const [i,j,k] of [[0,1,2],[0,2,3]]){
  const a=f.vs[i],b=f.vs[j],c=f.vs[k],u=sub(b,a),v=sub(c,a),det=u[0]*v[1]-u[1]*v[0];if(Math.abs(det)<1e-8)continue;
  const s=((x-a[0])*v[1]-(y-a[1])*v[0])/det,t=(u[0]*(y-a[1])-u[1]*(x-a[0]))/det;
  if(s>=-1e-7&&t>=-1e-7&&s+t<=1+1e-7)zs.push(a[2]+s*u[2]+t*v[2]);
 }
 return zs.sort((a,b)=>a-b);
}
let cases=0;
const names=['chair-seat-apron','chair-seat','chair-front-leg--1','chair-front-leg-1','chair-rear-post--1','chair-rear-post-1','chair-side-stretcher--1','chair-side-stretcher-1','chair-back'].sort();
for(const [w,h,d] of [[200,150,180],[350,600,360],[500,840,550],[720,1100,680],[3500,3000,2500],[3500,150,180],[200,3000,180],[200,150,2500]])for(const rotation of [0,90,180,270])for(const finish of ['sand','walnut','charcoal']){
 const p={id:'chair',type:'chair',x:100,z:200,w,h,d,rotation,finish},project={id:'chair-test',name:'Chair test',kind:'dining',room:{w:6000,d:6000,h:3500},pieces:[p]},snapshot=JSON.stringify([project,estimate(project),bom(project)]),g=geometry(project,null,.58,{styledFurniture:false}).filter(f=>f.id===p.id),W=rotation%180?d:w,D=rotation%180?w:d;
 assert.deepEqual([...new Set(g.map(f=>f.part))].sort(),names);
 assert.deepEqual(geometry(project,null,.58,{styledFurniture:true}).filter(f=>f.id===p.id),g);
 const angle=rotation*Math.PI/180,co=Math.cos(angle),si=Math.sin(angle),local=([x,y,z])=>{const X=x-p.x-W/2,Z=z-p.z-D/2;return[X*co-Z*si,y,X*si+Z*co]};
 const by=part=>g.filter(f=>f.part===part).map(f=>({...f,vs:f.vs.map(local)}));
 for(const f of g){assert.ok(close(Math.hypot(...f.n),1));for(const n of f.vn||[])assert.ok(close(Math.hypot(...n),1));assert.ok(Math.hypot(...cross(sub(f.vs[1],f.vs[0]),sub(f.vs[2],f.vs[0])))>1e-9);
  for(const [x,y,z] of f.vs)assert.ok(x>=p.x-1e-6&&x<=p.x+W+1e-6&&z>=p.z-1e-6&&z<=p.z+D+1e-6&&y>=-1e-6&&y<=h+1e-6);
 }
 const seat=by('chair-seat'),back=by('chair-back'),apron=ext(by('chair-seat-apron')),seatBounds=ext(seat),backBounds=ext(back);
 assert.ok(seat.length>100&&back.length>300);assert.ok(seat.every(f=>f.material===4)&&back.every(f=>f.material===4));assert.ok(close(seatBounds[1][0],apron[1][1]));assert.ok(close(seatBounds[1][1],h*.52));
 assert.ok(seatBounds[1][1]>backBounds[1][0]);assert.ok(backBounds[1][1]>h*.98&&backBounds[1][1]<=h);
 // Crown and actual curved return differ in Z for equal mid-height Y.
 const center=intersections(back,0,h*.74),wing=intersections(back,w*.35,h*.74);assert.ok(center.length>=2&&wing.length>=2);assert.ok(wing.at(-1)>center.at(-1)+d*.015);
 for(const sign of [-1,1]){
  const rear=ext(by('chair-rear-post-'+sign)),postX=(rear[0][0]+rear[0][1])/2,postZ=(rear[2][0]+rear[2][1])/2,zs=intersections(back,postX,h*.88);
  assert.ok(zs.length>=2&&postZ>zs[0]-1e-6&&postZ<zs.at(-1)+1e-6,'rear upright inside actual padded back');
  const front=ext(by('chair-front-leg-'+sign));assert.ok(close(front[1][0],0)&&front[1][1]>apron[1][0]);assert.ok(close(rear[1][0],0)&&rear[1][1]>seatBounds[1][1]);
 }
 assert.equal(JSON.stringify([project,estimate(project),bom(project)]),snapshot);cases++;
}
console.log('PASS',cases,'actual crowned seat and wrapped back poses; full same part IDs, envelope, normalized normals, no degenerate faces, actual rear-post intersections, floor/seat support, style and canonical quote/BOM unchanged');
