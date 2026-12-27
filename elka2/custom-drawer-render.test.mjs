import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,drawerOpeningHeightsFor,interiorPlan,estimate,bom,validate,bounds} from './model.mjs';
import {geometry,detailGeometry} from './render.mjs';
import {cabinetOperationPlan} from './cabinet-operation.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
test('actual custom drawer bank front/body meshes follow exact individual openings and actual translated hollow drawer bounds',()=>{
 let checked=0;
 for(const rotation of [0,90,180,270])for(const kind of ['drawer','wardrobe']){
  const q=applyEdit(newProject('custom'),{op:'add',piece:{id:'cab',type:kind,x:1200,z:1200,rotation,finish:'oak',...(kind==='wardrobe'?{interior:{front:'hinged',shelves:2,drawers:2,hanging:'none',panelMm:18}}:{})}});
  const p=q.pieces[0],standard=drawerOpeningHeightsFor(p),custom=standard.slice();custom[0]-=20;custom[1]+=20;
  const r=applyEdit(q,{op:'update',id:'cab',patch:{drawerOpeningHeightsMm:custom}});assert.deepEqual(validate(r),[]);const item=r.pieces[0],snapshot=JSON.stringify([r,estimate(r),bom(r)]);assert.deepEqual(drawerOpeningHeightsFor(item),custom);assert.equal(estimate(r).total,estimate(q).total);
  const drawer=f=>f.id==='cab'&&/^drawer-(front-)?\d+$/.test(f.part||''),ip=interiorPlan(item),closed=geometry(r,null,.58),old=geometry(q,null,.58);assert.deepEqual(closed.filter(f=>!drawer(f)),old.filter(f=>!drawer(f)));assert.notDeepEqual(closed.filter(drawer),old.filter(drawer));
  const box=bounds(item),theta=rotation*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta),tx=box.x+box.w/2,tz=box.z+box.d/2,local=([x,y,z])=>[(x-tx)*c-(z-tz)*s,y,(x-tx)*s+(z-tz)*c];
  for(const fraction of [0,.37,1]){
   const state={drawer:fraction},operations={cab:state},plan=cabinetOperationPlan(item,state),mesh=geometry(r,null,.58,{operations});assert.deepEqual(mesh.filter(f=>!drawer(f)),closed.filter(f=>!drawer(f)));assert.deepEqual(detailGeometry(r,{focusId:'cab',operations}).faces,mesh.filter(f=>f.id==='cab'));
   for(const b of ip.boxes.filter(b=>/^drawer-(front-)?\d+$/.test(b.part))){
    const f=mesh.filter(f=>f.id==='cab'&&f.part===b.part),vs=f.flatMap(f=>f.vs).map(local),transform=plan.transforms[b.part],dz=transform?.dz??0;assert.equal(f.length,b.material==='drawer'&&fraction>0?30:6);
    for(const [i,key,dim] of [[0,'x','w'],[1,'y','h'],[2,'z','d']]){const center=b[key]+(i===2?dz:0);near(Math.min(...vs.map(v=>v[i])),center-b[dim]/2);near(Math.max(...vs.map(v=>v[i])),center+b[dim]/2);}
    checked++;
   }
  }
  assert.deepEqual(applyEdit(r,{op:'update',id:'cab',patch:{drawerOpeningHeightsMm:[]}}),q);assert.equal(JSON.stringify([r,estimate(r),bom(r)]),snapshot);
 }
 assert.equal(checked,120);console.log('Actual custom drawer envelopes checked',checked);
});
