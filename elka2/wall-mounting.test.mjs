import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,bom,estimate,bounds} from './model.mjs';
import {wallMountingDimensions} from './wall-mounting.mjs';
import {reviewProject} from './review.mjs';
import {buildDrawingPackage} from './drawing-package.mjs';
import {cabinetOperationClearance} from './cabinet-operation.mjs';
const add=(p,piece)=>applyEdit(p,{op:'add',piece});
test('all cardinal rear edges, exact mounted envelope and under-worktop height; model/price/panels unchanged except placement',()=>{
 for(const rotation of [0,90,180,270]){
  const xz=rotation===0?[1000,0]:rotation===90?[0,1000]:rotation===180?[1000,3650]:[4650,1000],base=rotation===0?[1000,0]:rotation===90?[0,1000]:rotation===180?[1000,3400]:[4400,1000];
  let p=add(newProject('custom'),{id:'base',type:'base',x:base[0],z:base[1],rotation});
  p=add(p,{id:'upper',type:'wall',x:xz[0],z:xz[1],rotation});
  const before=JSON.stringify(p),q=estimate(p),b=bom(p),piece=p.pieces[1],m=wallMountingDimensions(p.room,piece,p.pieces);
  assert.equal(m.contactMm,piece.w);assert.equal(m.status,'rear-edge-aligned');assert.deepEqual(m.contactRuns,[['north','west','south','east'][rotation/90]]);
  assert.equal(m.lowerMm,1450);assert.equal(m.upperMm,2170);assert.equal(m.ceilingGapMm,530);assert.equal(m.nearestBelow.gapMm,630);assert.equal(m.nearestWorktop.gapMm,630);
  const updated=applyEdit(p,{op:'update',id:'upper',patch:{y:1600}}),u=wallMountingDimensions(updated.room,updated.pieces[1],updated.pieces);
  assert.equal(u.lowerMm,1600);assert.equal(u.upperMm,2320);assert.equal(u.nearestWorktop.gapMm,780);assert.equal(u.ceilingGapMm,380);assert.equal(u.installationQuoted,false);assert.equal(u.structuralApproval,false);
  assert.deepEqual(estimate(updated),q);assert.deepEqual(bom(updated).panels,b.panels);assert.deepEqual(bounds(updated.pieces[1]),bounds(piece));assert.equal(bom(updated).pieces[1].position.y,1600);
  assert.deepEqual(validate(updated),[]);assert.ok(reviewProject(updated).checks.some(x=>x.code==='WALL_MOUNTING_SITE_REVIEW'));
  assert.throws(()=>applyEdit(updated,{op:'update',id:'upper',patch:{y:1981}}));assert.throws(()=>applyEdit(updated,{op:'update',id:'base',patch:{y:100}}));
  assert.throws(()=>applyEdit(updated,{op:'update',id:'upper',patch:{y:500}}));assert.equal(JSON.stringify(p),before);
  assert.deepEqual(applyEdit(updated,{op:'update',id:'upper',patch:{y:1450}}),p);
 }
});
test('actual notch returns, detached and partial walls, measured opening/column and door sweep validation',()=>{
 let p=applyEdit(newProject('custom'),{op:'room',patch:{notch:{corner:'north-west',w:1200,d:1400}}});
 p=add(p,{id:'upper',type:'wall',x:0,z:1400,rotation:0});
 assert.deepEqual(wallMountingDimensions(p.room,p.pieces[0],p.pieces).contactRuns,['notch-horizontal']);
 p=applyEdit(p,{op:'update',id:'upper',patch:{x:900,w:600}});
 const partial=wallMountingDimensions(p.room,p.pieces[0],p.pieces);assert.equal(partial.status,'partial-rear-edge');assert.equal(partial.contactMm,300);
 assert.ok(reviewProject(p).checks.some(x=>x.code==='WALL_REAR_ALIGNMENT'&&x.valueMm===300&&x.thresholdMm===600));
 p=applyEdit(p,{op:'update',id:'upper',patch:{x:1500,z:1000}});
 const detached=wallMountingDimensions(p.room,p.pieces[0],p.pieces);assert.equal(detached.contactMm,0);assert.equal(detached.nearestRearRun.gapMm,1000);
 assert.ok(reviewProject(p).checks.some(x=>x.code==='WALL_REAR_ALIGNMENT'));
 let q=applyEdit(newProject('custom'),{op:'room',patch:{features:[{id:'win',type:'window',wall:'north',offsetMm:1000,widthMm:600,sillMm:500,heightMm:800}],columns:[{id:'col',x:1600,z:400,w:300,d:300}]}});
 q=add(q,{id:'upper',type:'wall',x:1000,z:0,rotation:0});
 assert.throws(()=>applyEdit(q,{op:'update',id:'upper',patch:{y:1000}}));
 assert.throws(()=>applyEdit(q,{op:'update',id:'upper',patch:{x:1600,z:400}}));
 assert.doesNotThrow(()=>cabinetOperationClearance(q,'upper',{door:1}));
 const data=buildDrawingPackage(q).manifest.wallMounting;assert.equal(data[0].lowerMm,1450);assert.equal(data[0].installationQuoted,false);
});
