import assert from 'node:assert/strict';
import {geometry} from './render.mjs';
import {CATALOG,worktopPlan} from './model.mjs';
const eq=(a,b,msg)=>assert.ok(Math.abs(a-b)<1e-6,msg+': '+a+' != '+b);
for(const type of ['sink','hob-base','dishwasher'])for(const rotation of [0,90,180,270]){
 const c=CATALOG.find(c=>c.type===type),piece={id:'p',type,x:500,z:500,w:c.w,h:c.h,d:c.d,rotation,finish:'sage'},project={room:{w:5000,d:4000,h:2700},pieces:[piece]},wp=worktopPlan(piece),g=geometry(project,null,.58).filter(f=>f.id==='p'),before=JSON.stringify(project),sw=rotation%180!==0,W=sw?piece.d:piece.w,D=sw?piece.w:piece.d,ca=Math.cos(rotation*Math.PI/180),sa=Math.sin(rotation*Math.PI/180),tx=piece.x+W/2,tz=piece.z+D/2;
 for(const f of g)for(const [x,y,z]of f.vs){assert.ok(x>=500-1e-6&&x<=500+W+1e-6&&z>=500-1e-6&&z<=500+D+1e-6&&y>=-1e-6&&y<=piece.h+1e-6,type+'/'+f.part+' '+[x,y,z]);}
 const local=([x,y,z])=>[(x-tx)*ca-(z-tz)*sa,y,(x-tx)*sa+(z-tz)*ca];
 for(const b of wp.boxes){const f=g.filter(f=>f.part===b.part);assert.equal(f.length,6);const v=f.flatMap(f=>f.vs).map(local);for(const [i,k,d]of [[0,'x','w'],[1,'y','h'],[2,'z','d']]){eq(Math.min(...v.map(x=>x[i])),b[k]-b[d]/2,b.part+' min');eq(Math.max(...v.map(x=>x[i])),b[k]+b[d]/2,b.part+' max');}}
 if(type==='sink'){const bowl=g.filter(f=>f.part?.startsWith('sink-bowl-'));assert.ok(bowl.length>8);const v=bowl.flatMap(f=>f.vs).map(local);assert.ok(Math.min(...v.map(v=>v[1]))<piece.h-100,'not recessed');assert.ok(v.every(v=>Math.abs(v[0])<=wp.cutout.w/2+1e-6&&Math.abs(v[2])<=wp.cutout.d/2+1e-6));}
 if(type==='hob-base'){assert.ok(g.some(f=>f.part==='hob-surface'&&f.material===12));const zone=g.filter(f=>f.part?.startsWith('hob-zone-'));assert.equal(new Set(zone.map(f=>f.part)).size,4);assert.ok(zone.flatMap(f=>f.vs).map(local).every(v=>Math.abs(v[0])<=wp.cutout.w/2+1e-6&&Math.abs(v[2])<=wp.cutout.d/2+1e-6));}
 if(type==='dishwasher'){assert.ok(g.some(f=>f.part==='dishwasher-front'&&f.material===11));assert.ok(g.some(f=>f.part==='dishwasher-fascia'));assert.ok(!wp.cutout);}
 assert.equal(JSON.stringify(project),before);
}
console.log('PASS exact worktop segments, sink recessed bowl within cutout, hob concept surface/zones and dishwasher enclosure, 3 types × 4 rotations, no envelope changes');
