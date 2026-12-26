import assert from 'node:assert/strict';
import {geometry,detailGeometry} from './render.mjs';
import {vanityConceptPlan,newProject,estimate,bom,validate} from './model.mjs';
import {cabinetOperationPlan,cabinetOperationClearance} from './cabinet-operation.mjs';
const eq=(a,b,msg)=>assert.ok(Math.abs(a-b)<1e-6,msg+': '+a+' != '+b);
let cases=0;
for(const rotation of [0,90,180,270])for(const [w,h,d] of [[600,900,250],[1200,1800,500],[3500,2800,1000]]){
 const p={id:'vanity',type:'vanity',x:800,z:800,w,h,d,rotation,finish:'walnut'},other={id:'other',type:'chair',x:5000,z:5000,w:500,h:840,d:550,rotation:0,finish:'sand'},q={...newProject('dressing'),room:{w:6500,d:6500,h:3000},pieces:[p,other]};
 assert.deepEqual(validate(q),[]);
 const before=JSON.stringify([q,estimate(q),bom(q)]),plan=vanityConceptPlan(p),closed=geometry(q,null,.58),W=rotation%180?d:w,D=rotation%180?w:d,tx=p.x+W/2,tz=p.z+D/2,a=rotation*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),local=([x,y,z])=>[(x-tx)*ca-(z-tz)*sa,y,(x-tx)*sa+(z-tz)*ca];
 assert.equal(plan.drawers.length,3);assert.equal(plan.visualOnly,true);
 assert.ok(plan.boxes.some(b=>b.part==='vanity-mirror'));
 for(const member of plan.boxes){
  const faces=closed.filter(f=>f.id===p.id&&f.part===member.part);assert.ok(faces.length,member.part);
  if(member.part==='vanity-mirror')assert.ok(faces.every(f=>f.material===10));
  if(member.material==='drawer'){assert.equal(faces.length,30);const points=faces.flatMap(f=>f.vs).map(local);for(const [i,k,len] of [[0,'x','w'],[1,'y','h'],[2,'z','d']]){eq(Math.min(...points.map(v=>v[i])),member[k]-member[len]/2,member.part+' minimum envelope');eq(Math.max(...points.map(v=>v[i])),member[k]+member[len]/2,member.part+' maximum envelope');}
   // No top closure across the interior; five walls and open top are real.
   const x0=member.x-member.w/2+member.wallMm*.95,x1=member.x+member.w/2-member.wallMm*.95,z0=member.z-member.d/2+member.wallMm*.95,z1=member.z+member.d/2-member.wallMm*.95;
   const topInterior=faces.filter(f=>f.n[1]>.9).some(f=>{const vs=f.vs.map(local),xc=vs.reduce((r,v)=>r+v[0],0)/vs.length,zc=vs.reduce((r,v)=>r+v[2],0)/vs.length;return vs.every(v=>Math.abs(v[1]-(member.y+member.h/2))<1e-6)&&xc>x0&&xc<x1&&zc>z0&&zc<z1;});assert.equal(topInterior,false);
  }
 }
 for(const selected of plan.drawers)for(const fraction of [0,.37,1]){
  const state={drawer:fraction,drawerParts:[selected.part]},op=cabinetOperationPlan(p,state),opts={operations:{[p.id]:state},inspectId:p.id},opened=geometry(q,null,.58,opts),detail=detailGeometry(q,{focusId:p.id,...opts});
  assert.ok(op.supported);assert.equal(op.doors.length,0);assert.equal(op.drawers.length,3);
  const moving=new Set(fraction?[selected.part,selected.frontPart]:[]),dz=selected.maxExtensionMm*fraction;
  assert.deepEqual(Object.keys(op.transforms).sort(),[...moving].sort());
  assert.deepEqual(opened.filter(f=>f.id!==p.id),closed.filter(f=>f.id!==p.id));
  for(const member of plan.boxes){const prior=closed.filter(f=>f.id===p.id&&f.part===member.part),now=opened.filter(f=>f.id===p.id&&f.part===member.part);assert.equal(now.length,prior.length,member.part);
   if(!moving.has(member.part)){assert.deepEqual(now,prior,member.part+' stationary');continue;}
   for(let i=0;i<prior.length;i++)for(let j=0;j<prior[i].vs.length;j++){
    const q1=local(prior[i].vs[j]),q2=local(now[i].vs[j]);eq(q2[0],q1[0],member.part+' x');eq(q2[1],q1[1],member.part+' y');eq(q2[2],q1[2]+dz,member.part+' travel');
   }
  }
  for(const f of detail.faces){assert.equal(f.id,p.id);for(const v of f.vs)for(let k=0;k<3;k++)assert.ok(v[k]>=detail.min[k]-1e-6&&v[k]<=detail.max[k]+1e-6);}
  assert.equal(JSON.stringify([q,estimate(q),bom(q)]),before);cases++;
 }
 assert.deepEqual(geometry(q,null,.58,{operations:{[p.id]:{drawer:0}}}),closed);
 assert.deepEqual(geometry(q,null,.58,{inspectId:p.id}),closed,'Vanity legacy inspect must not hide fronts');
}
for(const rotation of [0,90,180,270]){
 const p={id:'tiny-vanity',type:'vanity',x:800,z:800,w:200,h:150,d:180,rotation,finish:'walnut'},q={...newProject('dressing'),room:{w:6500,d:6500,h:3000},pieces:[p]},closed=geometry(q,null,.58),before=JSON.stringify([q,estimate(q),bom(q)]);
 assert.equal(vanityConceptPlan(p).drawers.length,0);assert.ok(vanityConceptPlan(p).issues.length);const op=cabinetOperationPlan(p,{drawer:1});assert.equal(op.supported,false);
 assert.deepEqual(geometry(q,null,.58,{inspectId:p.id,operations:{[p.id]:{drawer:1}}}),closed,'Small valid vanity must remain exactly closed');
 assert.equal(JSON.stringify([q,estimate(q),bom(q)]),before);
}
console.log('PASS',cases,'actual selected vanity drawer translated five-wall/body + front poses, min/max dimensions and rotations; fixed shell/other pieces and exact closed restore/BOM/quote');
