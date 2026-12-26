import assert from 'node:assert/strict';
import {geometry,detailGeometry} from './render.mjs';
import {cabinetOperationPlan} from './cabinet-operation.mjs';
import {newProject,interiorPlan,estimate,bom,validate} from './model.mjs';
const eq=(a,b,msg)=>assert.ok(Math.abs(a-b)<1e-6,msg+': '+a+' != '+b);
let checked=0;
for(const front of ['sliding','sliding-mirror'])for(const rotation of [0,90,180,270]){
 const q=newProject('wardrobe'),p={...q.pieces[0],x:800,z:800,w:1600,d:650,h:2300,finish:'walnut',rotation,interior:{front,shelves:2,drawers:0,hanging:'short',panelMm:18}},other={...q.pieces[1],x:3500,z:0};
 const project={...q,room:{w:6000,d:5000,h:2800},pieces:[p,other]};assert.deepEqual(validate(project),[]);
 const before=JSON.stringify([project,estimate(project),bom(project)]),closed=geometry(project,null,.58),ip=interiorPlan(p),theta=rotation*Math.PI/180,ca=Math.cos(theta),sa=Math.sin(theta),W=rotation%180?p.d:p.w,D=rotation%180?p.w:p.d,tx=p.x+W/2,tz=p.z+D/2;
 const leaves=ip.boxes.filter(b=>/^door-/.test(b.part));assert.equal(leaves.length,2);assert.notEqual(leaves[0].z,leaves[1].z);
 const material=front==='sliding-mirror'?15:1;
 const local=([x,y,z])=>[(x-tx)*ca-(z-tz)*sa,y,(x-tx)*sa+(z-tz)*ca];
 for(const part of ['door-1','door-2'])for(const fraction of [0,.43,1]){
  const state={door:fraction,drawer:0,doorParts:[part]},operations={[p.id]:state},op=cabinetOperationPlan(p,state),now=geometry(project,null,.58,{operations});
  assert.deepEqual(now.filter(f=>f.id!==p.id),closed.filter(f=>f.id!==p.id));
  for(const b of leaves){
   const beforeLeaf=closed.filter(f=>f.id===p.id&&f.part===b.part),afterLeaf=now.filter(f=>f.id===p.id&&f.part===b.part),t=op.transforms[b.part];
   assert.equal(beforeLeaf.length,6);assert.equal(afterLeaf.length,6);
   assert.ok(afterLeaf.every(f=>f.material===material&&f.grip===0));
   if(!t){assert.deepEqual(afterLeaf,beforeLeaf);continue;}
   assert.equal(t.kind,'slide');assert.equal(b.part,part);assert.equal(Object.keys(op.transforms).length,1);
   for(let j=0;j<6;j++)for(let k=0;k<4;k++){
    const a=local(beforeLeaf[j].vs[k]),n=local(afterLeaf[j].vs[k]);
    eq(n[0],a[0]+t.dx,'local x');eq(n[1],a[1],'local y');eq(n[2],a[2],'unchanged track z');
    assert.ok(Math.abs(n[0])<=p.w/2+1e-6&&Math.abs(n[2])<=p.d/2+1e-6);
   }
  }
  const detail=detailGeometry(project,{focusId:p.id,operations});assert.deepEqual(detail.faces,geometry(project,null,detail.az,{operations,styledFurniture:false}).filter(f=>f.id===p.id));
  assert.equal(JSON.stringify([project,estimate(project),bom(project)]),before);checked++;
 }
 assert.deepEqual(geometry(project,null,.58,{operations:{[p.id]:{door:0,drawer:0}}}),closed);
}
console.log('PASS sliding selected leaf exact local X, stationary second track, mirror material, 48 poses all rotations; exact model/estimate/BOM');
