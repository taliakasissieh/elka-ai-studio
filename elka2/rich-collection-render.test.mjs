import assert from 'node:assert/strict';
import {geometry} from './render.mjs';
import {CATALOG,interiorPlan} from './model.mjs';
const types=['sectional','dresser','vanity','console','bench','display','media-wall','side-table','fridge','oven-tower'];
let cases=0;
for(const type of types){
 const c=CATALOG.find(c=>c.type===type);assert.ok(c,type);
 for(const rotation of [0,90,180,270])for(const scale of [1,.65,1.15]){
  const p={id:'sample',type,x:300,z:400,w:Math.round(c.w*scale),h:Math.round(c.h*scale),d:Math.round(c.d*scale),rotation,finish:'walnut'},q={room:{w:8000,d:8000,h:4200},pieces:[p]},before=JSON.stringify(q),g=geometry(q,null,.58).filter(f=>f.id===p.id),W=rotation%180?p.d:p.w,D=rotation%180?p.w:p.d;
  assert.ok(g.length>12,type);assert.ok(g.some(f=>f.part),type);
  for(const f of g)for(const [x,y,z]of f.vs){assert.ok([x,y,z].every(Number.isFinite),type);assert.ok(x>=p.x-1e-6&&x<=p.x+W+1e-6&&y>=-1e-6&&y<=p.h+1e-6&&z>=p.z-1e-6&&z<=p.z+D+1e-6,type+'/'+f.part+' '+[x,y,z]);}
  const plan=interiorPlan(p);
  if(plan&&!plan.issues.length)for(const b of plan.boxes){const fs=g.filter(f=>f.part===b.part);assert.equal(fs.length,6,type+'/'+b.part);}
  if(type==='vanity')assert.ok(g.some(f=>f.part==='vanity-mirror'&&f.material===10));
  if(type==='fridge')assert.ok(g.some(f=>f.part?.startsWith('fridge-door-')&&f.material===11));
  if(type==='media-wall')assert.ok(g.some(f=>f.part?.startsWith('media-slat-'))&&g.some(f=>f.part?.startsWith('media-shelf-'))&&!g.some(f=>/screen|television/.test(f.part||'')));
  if(type==='oven-tower')assert.ok(g.some(f=>f.part?.startsWith('oven-aperture-'))&&!g.some(f=>/appliance|oven-glass/.test(f.part||'')));
  if(type==='sectional'&&rotation===0){const f=g.filter(f=>f.part==='sectional-base-sofa');assert.ok(f.every(f=>f.vs.every(v=>v[2]<=p.z+p.d*.55+1e-6)), 'sectional boxed off chaise corner');assert.ok(g.some(f=>f.part==='sectional-seat-chaise'));}
  assert.equal(JSON.stringify(q),before);cases++;
 }
}
console.log('PASS rich collection actual part geometry and exact rotated envelopes, 10 types × 4 rotations × 3 scales:',cases);

const chair=CATALOG.find(c=>c.type==='chair'),piece={id:'chair',type:'chair',x:0,z:0,w:chair.w,d:chair.d,h:chair.h,rotation:0,finish:'sand'},parts=geometry({room:{w:3000,d:3000,h:2700},pieces:[piece]},null,.58).filter(f=>f.id==='chair');
const bb=part=>{const v=parts.filter(f=>f.part===part).flatMap(f=>f.vs);assert.ok(v.length,part);return [0,1,2].map(i=>[Math.min(...v.map(p=>p[i])),Math.max(...v.map(p=>p[i]))]);};
const touch=(a,b)=>a.every(([lo,hi],i)=>hi>=b[i][0]-1e-6&&lo<=b[i][1]+1e-6),apron=bb('chair-seat-apron'),back=bb('chair-back');
assert.ok(touch(apron,bb('chair-seat')));
for(const sign of [-1,1]){assert.ok(touch(apron,bb('chair-front-leg-'+sign)));assert.ok(touch(apron,bb('chair-rear-post-'+sign)));assert.ok(touch(back,bb('chair-rear-post-'+sign)));}
console.log('PASS actual connected dining chair: seat touches apron, both front legs and rear posts touch frame, rear posts support back');
