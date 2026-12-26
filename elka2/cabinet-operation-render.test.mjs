import assert from 'node:assert/strict';
import {geometry} from './render.mjs';
import {cabinetOperationPlan} from './cabinet-operation.mjs';
import {newProject,interiorPlan,estimate,bom,validate} from './model.mjs';
const eq=(a,b,msg)=>assert.ok(Math.abs(a-b)<1e-6,msg+': '+a+' != '+b);
let checked=0;
for(const rotation of [0,90,180,270]){
 const q=newProject('wardrobe'),p={...q.pieces[0],x:800,z:800,rotation,interior:{front:'glass',shelves:2,drawers:2,hanging:'short',panelMm:18}},other={...q.pieces[1],x:2800,z:0};
 const project={...q,room:{w:6000,d:5000,h:2800},pieces:[p,other]};assert.deepEqual(validate(project),[]);
 const before=JSON.stringify([project,estimate(project),bom(project)]),closed=geometry(project,null,.58),ip=interiorPlan(p),theta=rotation*Math.PI/180,ca=Math.cos(theta),sa=Math.sin(theta),W=rotation%180?p.d:p.w,D=rotation%180?p.w:p.d,tx=p.x+W/2,tz=p.z+D/2;
 const world=(x,y,z)=>[tx+x*ca+z*sa,y,tz-x*sa+z*ca],local=([x,y,z])=>[(x-tx)*ca-(z-tz)*sa,y,(x-tx)*sa+(z-tz)*ca];
 for(const fraction of [0,.37,1]){
  const state={door:fraction,drawer:fraction,doorParts:['door-1'],drawerParts:['drawer-1']},plan=cabinetOperationPlan(p,state),open=geometry(project,null,.58,{inspectId:p.id,operations:{[p.id]:state}});
  assert.deepEqual(open.filter(f=>f.id!==p.id),closed.filter(f=>f.id!==p.id));
  for(const b of ip.boxes){
   const beforeFaces=closed.filter(f=>f.id===p.id&&f.part===b.part),now=open.filter(f=>f.id===p.id&&f.part===b.part),t=plan.transforms[b.part];
   assert.ok(now.length>0,b.part+' hidden instead of moving');
   if(!t){assert.deepEqual(now,beforeFaces,b.part+' stationary');continue;}
   if(t.kind==='rotate'){
    assert.equal(now.length,beforeFaces.length);
    for(let i=0;i<now.length;i++)for(let j=0;j<4;j++){const [x,y,z]=local(beforeFaces[i].vs[j]),dx=x-t.pivotX,dz=z-t.pivotZ,a=t.angleRadians,expected=world(t.pivotX+dx*Math.cos(a)+dz*Math.sin(a),y,t.pivotZ-dx*Math.sin(a)+dz*Math.cos(a));now[i].vs[j].forEach((v,k)=>eq(v,expected[k],b.part+' rotated vertex'));}
   }else{
    const points=now.flatMap(f=>f.vs).map(local),bb=[0,1,2].map(i=>[Math.min(...points.map(v=>v[i])),Math.max(...points.map(v=>v[i]))]);
    for(const [i,k,d] of [[0,'x','w'],[1,'y','h'],[2,'z','d']]){const center=b[k]+(i===2?t.dz:0);eq(bb[i][0],center-b[d]/2,b.part+' min');eq(bb[i][1],center+b[d]/2,b.part+' max');}
    if(b.material==='drawer')assert.equal(now.length,30,'opened hollow visual drawer envelope');
   }
  }
  assert.equal(JSON.stringify([project,estimate(project),bom(project)]),before);
  checked++;
 }
 assert.deepEqual(geometry(project,null,.58,{operations:{[p.id]:{door:0,drawer:0}}}),closed);
}
console.log('PASS model-derived moving door vertices, hollow drawer exact translated envelope, closed/stationary geometry, four rotations × three fractions:',checked);
