import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,duplicateComponent,estimate,bom,validate,bounds} from './model.mjs';
import {validateRoomColumns,roomColumnZones} from './room-features.mjs';
import {proposePlanMove,proposeWallAlignment,proposeGroupMove} from './plan-movement.mjs';
import {cabinetOperationClearance} from './cabinet-operation.mjs';
import {reviewProject} from './review.mjs';
const add=(p,piece)=>applyEdit(p,{op:'add',piece});
const columns=(p,columns)=>applyEdit(p,{op:'room',patch:{columns}});
const column=(id,x,z,w=300,d=300)=>({id,x,z,w,d});
test('canonical exact measured columns validate, save, clear, resize and do not become manufactured or priced items',()=>{
 const p=newProject('custom'),a=estimate(p),b=bom(p),c=column('a',137,283,100,3000),q=columns(p,[c,column('b',237,283),column('c',4700,3700)]);assert.deepEqual(validate(q),[]);assert.deepEqual(estimate(q),a);assert.deepEqual(bom(q),b);assert.deepEqual(roomColumnZones(q.room)[0],{...c,y:0,h:q.room.h,physical:true});assert.deepEqual(validate(JSON.parse(JSON.stringify(q))),[]);assert.deepEqual(columns(q,[]),p);assert.deepEqual(validate({...q,room:{...q.room,columns:[]}}),[]);assert.throws(()=>applyEdit(q,{op:'room',patch:{w:4999}}),/column/);
 const resized=applyEdit(q,{op:'room',patch:{h:3000}});assert.equal(roomColumnZones(resized.room)[0].h,3000);
 const note=reviewProject(q);assert.ok(note.checks.some(x=>x.code==='MEASURED_COLUMNS'&&/not quoted furniture/.test(x.detail)));
});
test('strict schema, limits, IDs, touching permitted and reserved measured door/window consistency',()=>{
 const p=newProject('custom');for(const invalid of [null,{},[null],[{...column('a',0,0),h:2700}],[column('bad id',0,0)],[column('a',-1,0)],[column('a',0,0,99)],[column('a',0,0,3001)],[column('a',0,0,100.5)],[column('a',4800,0)],[column('a',0,3900)],[column('a',0,0),column('a',500,500)],[column('a',0,0),column('b',299,0)],Array.from({length:13},(_,i)=>column('c'+i,i*300,0))])assert.throws(()=>columns(p,invalid),/column/i);
 const features=[{id:'door',type:'door',wall:'north',offsetMm:1000,widthMm:1100,sillMm:0,heightMm:2100},{id:'window',type:'window',wall:'west',offsetMm:1800,widthMm:1000,sillMm:1200,heightMm:1000}];const q=applyEdit(p,{op:'room',patch:{features}});
 assert.throws(()=>columns(q,[column('door',3000,2000)]),/duplicate/);
 assert.throws(()=>columns(q,[column('a',1000,899)]),/door reserve/);
 assert.throws(()=>columns(q,[column('a',99,1800)]),/window reserve/);
 assert.deepEqual(validate(columns(q,[column('a',1000,900),column('b',100,1800)])),[]);
 const withPiece=add(q,{id:'chair1',type:'chair',x:3000,z:3000});assert.throws(()=>columns(withPiece,[column('chair1',3000,500)]),/duplicate/);
});
test('full-height physical obstruction at all cardinal rotations and elevations, atomic edits/group/duplicate',()=>{
 for(const rotation of [0,90,180,270]){
  let p=add(newProject('custom'),{id:'moving',type:'wall',x:1000,z:1000,w:600,d:300,h:600,y:1450,rotation});const b=bounds(p.pieces[0]);
  assert.throws(()=>columns(p,[column('col',b.x+b.w-1,b.z)]),/overlaps measured column/);
  p=columns(p,[column('col',b.x+b.w,b.z)]);
  assert.deepEqual(validate(p),[]);assert.throws(()=>applyEdit(p,{op:'update',id:'moving',patch:{x:b.x+1}}),/column/);
  assert.equal(proposePlanMove(p,'moving',b.x+10,b.z,{snapEdges:false}).valid,false);
  let q=add(p,{id:'peer',type:'base',x:3000,z:2000});const r=proposeGroupMove(q,['moving','peer'],10,0);assert.equal(r.valid,false);assert.match(r.reason,/column/);
  assert.throws(()=>add(p,{id:'floor',type:'base',x:b.x+b.w,z:b.z}),/column/);assert.throws(()=>add(p,{id:'col',type:'chair',x:3000,z:3000}),/duplicate/);
  q=duplicateComponent(p,'moving','copy');assert.deepEqual(validate(q),[]);assert.equal(q.pieces[1].id,'copy');assert.throws(()=>duplicateComponent(p,'moving','col'),/unique/);
 }
 const p=columns(newProject('custom'),[column('piece-1',1000,1000)]),q=add(p,{type:'chair',x:0,z:0});assert.equal(q.pieces[0].id,'piece-2');
});
test('review actual column clearances and view-only drawer sweep, no concealed manufacturing approval',()=>{
 let p=add(newProject('custom'),{id:'console',type:'console',x:0,z:0});
 p=columns(p,[column('column',0,450)]);
 const op=cabinetOperationClearance(p,'console',{drawer:1});assert.ok(op.warnings.some(x=>x.targetId==='column'&&x.targetType==='column'&&x.obstructedTravelMm>0));assert.ok(reviewProject(p).checks.some(x=>x.nearestId==='column'&&x.targetType==='column'));
 const q={...newProject('entryway'),pieces:[]};const r=columns(add(q,{id:'bench',type:'bench',x:0,z:0}),[column('column',0,700)]);assert.ok(reviewProject(r).checks.some(x=>x.code==='ENTRY_BENCH_FRONT_ACCESS'&&x.nearestId==='column'&&x.valueMm===250));
 const s=columns(add(newProject('custom'),{id:'island',type:'island',x:1000,z:1000}),[column('col',1000,2100)]);assert.ok(reviewProject(s).checks.some(x=>x.code==='ISLAND_CLEARANCE'&&x.nearestId==='col'&&x.valueMm===200));
});
