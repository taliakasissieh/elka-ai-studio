import assert from 'node:assert/strict';
import {bounds,validate,estimate,bom,applyEdit} from './model.mjs';
import {proposePieceAlignment} from './plan-movement.mjs';
const piece=(id,x,z,patch={})=>({id,type:'base',x,z,w:800,d:350,h:820,rotation:0,finish:'walnut',...patch});
const project=(pieces,features)=>({id:'piece-align',name:'Exact component alignment',kind:'kitchen',room:{w:6000,d:5500,h:2700,...(features?{features}:{})},pieces});
let checked=0;
function check(p,moving,ref,relation,gap,expected){
 assert.deepEqual(validate(p),[]);
 const snapshot=JSON.stringify([p,estimate(p),bom(p)]),r=proposePieceAlignment(p,moving,ref,relation,gap);
 assert.equal(JSON.stringify([p,estimate(p),bom(p)]),snapshot);assert.deepEqual([r.movingId,r.referenceId,r.relation,r.gapMm],[moving,ref,relation,gap]);
 if(expected){
  assert.ok(r.valid,r.reason);assert.deepEqual([r.x,r.z],expected);assert.deepEqual([r.rawX,r.rawZ],expected);assert.equal(r.snapLabel,null);assert.equal(r.reason,null);
  assert.deepEqual(r.nextProject,applyEdit(p,{op:'update',id:moving,patch:{x:r.x,z:r.z}}));
  const old=p.pieces.find(o=>o.id===moving),next=r.nextProject.pieces.find(o=>o.id===moving);assert.deepEqual({...next,x:old.x,z:old.z},old);assert.deepEqual(p.pieces.filter(o=>o.id!==moving),r.nextProject.pieces.filter(o=>o.id!==moving));
  assert.equal(r.changed,old.x!==r.x||old.z!==r.z);assert.deepEqual(estimate(r.nextProject),estimate(p));
  const prevBom=bom(p);assert.deepEqual(bom(r.nextProject),{...prevBom,pieces:prevBom.pieces.map(row=>row.id===moving?{...row,position:{...row.position,x:r.x,z:r.z}}:row)});assert.deepEqual(validate(r.nextProject),[]);
 }else{assert.equal(r.valid,false);assert.equal(r.changed,false);assert.equal(r.nextProject,null);assert.ok(r.reason);}
 checked++;return r;
}
// Different elevation isolates geometric edge semantics from collision checks,
// even if the intended target footprint shares an X/Z position.
for(const rot of [0,90,180,270])for(const refRot of [0,90,180,270]){
 const p=project([piece('moving',913,1271,{type:'wall',h:720,y:1450,rotation:rot}),piece('reference',2709,2317,{w:1120,d:540,rotation:refRot})]),m=bounds(p.pieces[0]),r=bounds(p.pieces[1]);
 for(const [relation,expected] of Object.entries({'align-west':[r.x,m.z],'align-east':[r.x+r.w-m.w,m.z],'align-north':[m.x,r.z],'align-south':[m.x,r.z+r.d-m.d]}))check(p,'moving','reference',relation,0,expected);
 for(const gap of [0,1,137,1000])for(const [relation,expected] of Object.entries({west:[r.x-m.w-gap,m.z],east:[r.x+r.w+gap,m.z],north:[m.x,r.z-m.d-gap],south:[m.x,r.z+r.d+gap]}))check(p,'moving','reference',relation,gap,expected);
}
const touch=project([piece('moving',0,1000),piece('ref',1800,1000)]);
check(touch,'moving','ref','west',0,[1000,1000]);check(touch,'moving','ref','east',0,[2600,1000]);
assert.match(check(touch,'moving','ref','align-west',0,null).reason,/overlaps/);
assert.match(check(touch,'moving','ref','align-east',0,null).reason,/overlaps/);
const blocked=project([piece('moving',0,1000),piece('ref',1800,1000),piece('blocker',1000,1000,{w:600,d:350})]);assert.match(check(blocked,'moving','ref','west',0,null).reason,/overlaps/);
const edge=project([piece('moving',2000,1000),piece('ref',300,1000)]);
const outside=check(edge,'moving','ref','west',0,null);assert.equal(outside.x,-500);assert.match(outside.reason,/room boundaries/);
const door={id:'door-n',type:'door',wall:'north',offsetMm:1000,widthMm:900,sillMm:0,heightMm:2100};
const measured=project([piece('moving',1200,1600),piece('ref',4000,350)], [door]);assert.match(check(measured,'moving','ref','align-north',0,null).reason,/blocks measured door/);check(measured,'moving','ref','south',200,[1200,900]);
const window={id:'window-e',type:'window',wall:'east',offsetMm:700,widthMm:1000,sillMm:1000,heightMm:1000},through=project([piece('moving',1500,800,{type:'wall',h:720,y:1450}),piece('ref',5200,2800)],[window]);assert.match(check(through,'moving','ref','align-east',0,null).reason,/blocks measured window/);
const noOp=project([piece('moving',1000,1000),piece('ref',1800,1000)]);assert.equal(check(noOp,'moving','ref','west',0,[1000,1000]).changed,false);
assert.equal(proposePieceAlignment(noOp,'moving','ref','west').changed,false);
for(const gap of [-1,1001,1.5,NaN,Infinity,'100',null])check(touch,'moving','ref','west',gap,null);
check(touch,'moving','ref','align-west',1,null);
for(const relation of ['left','above','align-left',null,undefined])check(touch,'moving','ref',relation,0,null);
check(touch,'moving','moving','west',0,null);check(touch,'missing','ref','west',0,null);check(touch,'moving','missing','west',0,null);
assert.equal(proposePieceAlignment(null,'a','b','west').valid,false);
console.log('PASS',checked,'exact component align/adjacent previews across both rotations, elevations, gaps, collision/openings, no-op and invalid input; price/BOM invariants');
