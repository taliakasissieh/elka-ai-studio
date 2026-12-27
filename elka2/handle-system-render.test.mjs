import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,handleSystemFor,interiorPlan,estimate,bom,validate} from './model.mjs';
import {geometry,detailGeometry,resolveOperationFace} from './render.mjs';
import {cabinetOperationPlan} from './cabinet-operation.mjs';
const noGrip=faces=>faces.map(({grip,...f})=>f);
const cue=f=>/^door-\d+$|^drawer-front-\d+$/.test(f.part||'')&&f.id==='cab';
test('push-to-open appearance only removes existing grip shading on actual moved faces, across rotations/heights and door/drawer layouts',()=>{
 let poses=0,removed=0;
 for(const fixture of [
  {type:'base',w:600,front:'hinged',drawers:0,right:true},
  {type:'wall',w:600,front:'hinged',drawers:0,right:true},
  {type:'wardrobe',w:1200,front:'hinged',drawers:2},
  {type:'dresser',w:1200,front:'open',drawers:2},
  {type:'drawer',w:800,front:'hinged',drawers:2}
 ])for(const rotation of [0,90,180,270])for(const finish of ['walnut','white']){
  const {type,w,front,drawers,right}=fixture;
  const standard=applyEdit(newProject('custom'),{op:'add',piece:{id:'cab',type,w,x:1200,z:1200,rotation,finish,interior:{front,drawers,shelves:1,hanging:'none',panelMm:18},...(right?{doorHinge:'right'}:{})}});
  const push=applyEdit(standard,{op:'update',id:'cab',patch:{handleSystem:'push-to-open'}});
  const reset=applyEdit(push,{op:'update',id:'cab',patch:{handleSystem:'standard'}});
  assert.deepEqual(reset,standard);assert.deepEqual(validate(push),[]);
  const a=standard.pieces[0],b=push.pieces[0],quote=estimate(push),schedule=bom(push),snapshot=JSON.stringify(push);
  assert.equal(handleSystemFor(a),'standard');assert.equal(handleSystemFor(b),'push-to-open');
  assert.equal(quote.total,estimate(standard).total);assert.equal(schedule.panels.length,bom(standard).panels.length);
  assert.deepEqual(interiorPlan(b),interiorPlan(a));
  for(const amount of [0,.4,1]){
   const operations={cab:{door:amount,drawer:amount}},first=geometry(standard,null,.58,{operations}),second=geometry(push,null,.58,{operations});
   assert.deepEqual(cabinetOperationPlan(b,operations.cab),cabinetOperationPlan(a,operations.cab));
   assert.deepEqual(noGrip(first),noGrip(second));assert.deepEqual(first.filter(f=>!cue(f)),second.filter(f=>!cue(f)));
   const cues=first.filter(f=>cue(f)&&f.grip);assert.ok(cues.length>0);removed+=cues.length;
   assert.ok(second.every(f=>!cue(f)||!f.grip));
   assert.deepEqual(noGrip(detailGeometry(standard,{focusId:'cab',operations}).faces),noGrip(detailGeometry(push,{focusId:'cab',operations}).faces));
   for(const f of second.filter(cue)){assert.ok(resolveOperationFace(push,f).part);assert.ok(f.vs.every(v=>v.every(Number.isFinite)));}
   poses++;
  }
  assert.equal(JSON.stringify(push),snapshot);assert.deepEqual(estimate(push),quote);assert.deepEqual(bom(push),schedule);
 }
 assert.equal(poses,120);assert.ok(removed>=120);
 console.log('Actual handle-system poses:',poses,'suppressed shader surface cues:',removed);
});
