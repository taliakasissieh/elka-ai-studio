// Independent multi-piece renderer witness for the global view-only planner.
// Compare actual shared mesh (native and PBR) instead of a simulated drawing.
import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,validate,estimate,bom,bounds} from './model.mjs';
import {cabinetOperationPlan} from './cabinet-operation.mjs';
import {geometry,detailGeometry,walkOperatedObstacles} from './render.mjs';
import {planBatchCabinetOperations} from './batch-operation.mjs';
const base=(id,type,x,z,w,d,h,rotation=0,extra={})=>({id,type,x,z,w,d,h,rotation,finish:'oak',...extra});
const make=rotation=>({...newProject('custom'),room:{w:12000,d:10000,h:3000},pieces:[
 base('hinge','wardrobe',1000,1000,1600,650,2300,rotation,{interior:{front:'glass',shelves:2,drawers:2,hanging:'short',panelMm:18}}),
 base('mirror','wardrobe',4000,1000,1600,650,2300,(rotation+90)%360,{interior:{front:'sliding-mirror',shelves:2,drawers:0,hanging:'short',panelMm:18}}),
 base('drawer','drawer',7000,1000,900,600,820,(rotation+180)%360),
 base('desk','desk',1000,4500,1800,600,750,rotation),
 base('console','console',4000,4500,1400,350,800,(rotation+90)%360),
 base('vanity','vanity',7000,4500,1200,500,1800,(rotation+270)%360),
 base('static','sofa',4000,7500,2200,950,850)]});
const about=(a,b)=>Math.abs(a-b)<1e-6;
const overlap=(a,b)=>[0,1,2].every(i=>a.min[i]<b.max[i]-1e-5&&b.min[i]<a.max[i]-1e-5);
function faceBox(faces){const a=faces.flatMap(f=>f.vs);assert.ok(a.length);return {min:[0,1,2].map(i=>Math.min(...a.map(v=>v[i]))),max:[0,1,2].map(i=>Math.max(...a.map(v=>v[i])))}}
function sampleAccepted(project,states,closed){
 let checks=0;
 for(const fraction of [.1,.25,.5,.75,1]){
  const ops=Object.fromEntries(Object.entries(states).map(([id,s])=>[id,{...s,door:(s.door||0)*fraction,drawer:(s.drawer||0)*fraction}]));
  const faces=geometry(project,null,.58,{operations:ops}),moving=[];
  // For each canonical accepted logical transform, compare actual geometry
  // against its static mesh plus precise local translation/rotation envelope.
  for(const p of project.pieces){
   const transforms=cabinetOperationPlan(p,ops[p.id]).transforms,theta=p.rotation*Math.PI/180,ca=Math.cos(theta),sa=Math.sin(theta),b=bounds(p),tx=b.x+b.w/2,tz=b.z+b.d/2;
   const world=(x,y,z)=>[tx+x*ca+z*sa,y,tz-x*sa+z*ca],local=([x,y,z])=>[(x-tx)*ca-(z-tz)*sa,y,(x-tx)*sa+(z-tz)*ca];
   const partSet=new Set(closed.filter(f=>f.id===p.id).map(f=>f.part));
   for(const part of partSet){
    const old=closed.filter(f=>f.id===p.id&&f.part===part),now=faces.filter(f=>f.id===p.id&&f.part===part),t=transforms[part];
    if(!t){assert.deepEqual(now,old,'stationary '+p.id+'/'+part);continue;}
    assert.ok(now.length,p.id+'/'+part+' must remain visible');
    const expected=old.flatMap(f=>f.vs).map(v=>{let [x,y,z]=local(v);
     if(t.kind==='translate')z+=t.dz;else if(t.kind==='slide')x+=t.dx;else {const dx=x-t.pivotX,dz=z-t.pivotZ,a=t.angleRadians;x=t.pivotX+dx*Math.cos(a)+dz*Math.sin(a);z=t.pivotZ-dx*Math.sin(a)+dz*Math.cos(a);}return world(x,y,z);
    });
    const actual=faceBox(now),want=faceBox([{vs:expected}]);
    assert.ok(actual.min.every((v,i)=>about(v,want.min[i]))&&actual.max.every((v,i)=>about(v,want.max[i])),p.id+'/'+part+' exact transformed envelope');
    assert.ok(actual.min.every(v=>v>=-1e-6));assert.ok(actual.max.every((v,i)=>v<=[project.room.w,project.room.h,project.room.d][i]+1e-6));
    // Cross-piece moving-part AABB sample must never penetrate a static other
    // component's conservative world bounds; actual elevations are considered.
    for(const other of project.pieces.filter(o=>o.id!==p.id)){const bb=bounds(other),y=other.y??(other.type==='wall'?1450:0);assert.equal(overlap(actual,{min:[bb.x,y,bb.z],max:[bb.x+bb.w,y+other.h,bb.z+bb.d]}),false,p.id+'/'+part+' static '+other.id);}
    moving.push({id:p.id,part,...actual});checks++;
   }
  }
  for(let i=0;i<moving.length;i++)for(let j=i+1;j<moving.length;j++)if(moving[i].id!==moving[j].id)assert.equal(overlap(moving[i],moving[j]),false,'actual moving pair '+moving[i].id+'/'+moving[j].id);
 }
 return checks;
}
test('actual batch doors and drawers across four rotations retain real geometry and immutable canonical identity',()=>{
 let checks=0;
 for(const rotation of [0,90,180,270]){
  const p=make(rotation);assert.deepEqual(validate(p),[]);
  const original=JSON.stringify([p,estimate(p),bom(p)]),closed=geometry(p,null,.58);
  const doors=planBatchCabinetOperations(p,{kind:'doors'}),all=planBatchCabinetOperations(p,{kind:'drawers',operations:doors.operations}),states=all.operations;
  assert.ok(states&&typeof states==='object');
  // Explicit one bypass leaf, both true operation kinds represented and
  // concept drawers keep complete body/front pairs.
  assert.equal(Object.keys(cabinetOperationPlan(p.pieces[1],states.mirror).transforms).length,1);
  assert.ok(states.hinge.door>0);assert.ok(states.drawer.drawer>0);assert.ok(states.desk.drawer>0);assert.ok(states.console.drawer>0);assert.ok(states.vanity.drawer>0);
  const combined=geometry(p,null,.58,{operations:states});
  for(const piece of p.pieces){const one=geometry(p,null,.58,{operations:{[piece.id]:states[piece.id]}}).filter(f=>f.id===piece.id);
   assert.deepEqual(combined.filter(f=>f.id===piece.id),one,'combined exact independent mesh '+piece.id);
   const detail=detailGeometry(p,{focusId:piece.id,operations:states});assert.deepEqual(detail.faces,geometry(p,null,detail.az,{operations:states,styledFurniture:false}).filter(f=>f.id===piece.id));
  }
  checks+=sampleAccepted(p,states,closed);
  const operated=walkOperatedObstacles(p,states);assert.ok(operated.length>=5);
  assert.deepEqual(geometry(p,null,.58,{operations:planBatchCabinetOperations(p,{kind:'close',operations:states}).operations}),closed);
  assert.equal(JSON.stringify([p,estimate(p),bom(p)]),original);
 }
 assert.ok(checks>100);console.log('Actual accepted moving-part pose checks:',checks);
});
test('opposing drawer sweeps never open through each other even though individual fixed-room travel fits',()=>{
 const a=base('a','console',1200,1000,1200,350,800,0),b=base('b','console',1200,1650,1200,350,800,180);
 const p={...newProject('custom'),room:{w:5000,d:4000,h:2700},pieces:[a,b]};assert.deepEqual(validate(p),[]);
 const before=JSON.stringify([p,estimate(p),bom(p)]),closed=geometry(p,null,.58),batch=planBatchCabinetOperations(p,{kind:'drawers'});
 // Both opposing consoles cannot simultaneously reach their full extensions.
 const plans=p.pieces.map(piece=>cabinetOperationPlan(piece,batch.operations[piece.id]));
 assert.ok(plans.some(plan=>Object.keys(plan.transforms).length));
 assert.ok(plans.some(plan=>Object.keys(plan.transforms).length===0)||plans.reduce((sum,plan)=>sum+Object.keys(plan.transforms).length,0)<8);
 assert.ok(sampleAccepted(p,batch.operations,closed)>0);
 assert.equal(JSON.stringify([p,estimate(p),bom(p)]),before);
});
