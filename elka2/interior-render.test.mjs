import assert from 'node:assert/strict';
import {geometry} from './render.mjs';
import {newProject,interiorFor,interiorPlan,INTERIOR_TYPES,estimate,bom,worktopPlan} from './model.mjs';
const eq=(a,b,msg)=>assert.ok(Math.abs(a-b)<1e-6,msg+': '+a+' != '+b);
let tested=0;
for(const kind of ['kitchen','wardrobe','bedroom','living','dining','office']){
 const base=newProject(kind);
 for(const src of base.pieces.filter(p=>INTERIOR_TYPES.includes(p.type))){
  for(const rotation of [0,90,180,270]){
   const p={...src,x:100,z:100,rotation},project={...base,pieces:[p]},plan=interiorPlan(p),raw=JSON.stringify(project);
   assert.ok(plan?.boxes.length,p.type);
   const geom=geometry(project,p.id,.58).filter(f=>f.id===p.id),inspect=geometry(project,p.id,.58,{inspectId:p.id}).filter(f=>f.id===p.id);
   const config=interiorFor(p),sw=rotation%180!==0,tx=p.x+(sw?p.d:p.w)/2,tz=p.z+(sw?p.w:p.d)/2,Y=p.y??(p.type==='wall'?1450:0),ca=Math.cos(rotation*Math.PI/180),sa=Math.sin(rotation*Math.PI/180);
   const bounds=faces=>{const local=faces.flatMap(f=>f.vs).map(([x,y,z])=>[(x-tx)*ca-(z-tz)*sa,y-Y,(x-tx)*sa+(z-tz)*ca]);return [0,1,2].map(i=>[Math.min(...local.map(v=>v[i])),Math.max(...local.map(v=>v[i]))]);};
   for(const b of plan.boxes){const fs=geom.filter(f=>f.part===b.part);assert.equal(fs.length,6,p.type+'/'+b.part);const bs=bounds(fs);for(const [axis,key,dim] of [[0,'x','w'],[1,'y','h'],[2,'z','d']]){eq(bs[axis][0],b[key]-b[dim]/2,b.part+' min');eq(bs[axis][1],b[key]+b[dim]/2,b.part+' max');}
    const openFaces=inspect.filter(f=>f.part===b.part);assert.equal(openFaces.length,/^(door-|drawer-front-)/.test(b.part)?0:6,b.part);
    if(b.material==='glass')assert.ok(fs.every(f=>f.material===5));
   }
   for(const r of plan.rails){const fs=geom.filter(f=>f.part===r.part);assert.ok(fs.length>0);const bs=bounds(fs);for(const [axis,key,dim] of [[0,'x','w'],[1,'y','diameter'],[2,'z','diameter']]){eq(bs[axis][0],r[key]-r[dim]/2,r.part+' min');eq(bs[axis][1],r[key]+r[dim]/2,r.part+' max');}assert.equal(inspect.filter(f=>f.part===r.part).length,fs.length);}
   const boxParts=geom.filter(f=>f.part).map(f=>f.part);assert.ok(boxParts.every(k=>plan.boxes.some(b=>b.part===k)||plan.rails.some(r=>r.part===k)||worktopPlan(p)?.boxes.some(b=>b.part===k)));
   assert.equal(JSON.stringify(project),raw);tested++;
  }
 }
}
console.log('PASS exact model-derived panel and rail mesh bounds, all four rotations, selected-only view removal, no model mutation:',tested);

const project=newProject('wardrobe'),piece=project.pieces[0];
const original=JSON.stringify(project);
for(const f of ['hinged','open','glass']){
 const p={...piece,interior:{front:f,shelves:1,drawers:1,hanging:'short',panelMm:18}},q={...project,pieces:[p]},plan=interiorPlan(p);
 assert.equal(plan.config.front,f);assert.ok(plan.rails.length>0);assert.ok(plan.boxes.some(b=>b.part==='shelf-1'));
 const g=geometry(q,null,.58).filter(v=>v.id===p.id),o=geometry(q,null,.58,{inspectId:p.id}).filter(v=>v.id===p.id);
 const front=g.filter(v=>v.part?.startsWith('door-'));
 assert.equal(front.length>0,f!=='open');assert.equal(g.filter(v=>v.material===5).length>0,f==='glass');assert.ok(!o.some(v=>v.part?.startsWith('door-')||v.part?.startsWith('drawer-front-')));
}
assert.equal(JSON.stringify(project),original);
console.log('PASS explicit hinged/open/glass, storage shelf/rail, front inspection without modifying source');
