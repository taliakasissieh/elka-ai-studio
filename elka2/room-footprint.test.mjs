import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom} from './model.mjs';
import {roomNotchRect,roomFloorRectangles,roomOutline,roomWallRuns,roomContainsFootprint,roomExteriorInterval,NOTCH_CORNERS} from './room-footprint.mjs';
import {wallSegments} from './room-features.mjs';
const overlap=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.z<b.z+b.d&&b.z<a.z+a.d;
test('all four measured missing corners exact disjoint floor rectangles, six actual concave walls, orientation and area',()=>{
 const base=newProject('custom');
 for(const corner of NOTCH_CORNERS){
  const p=applyEdit(base,{op:'room',patch:{notch:{corner,w:1300,d:1600}}}),r=p.room,n=roomNotchRect(r),parts=roomFloorRectangles(r),pts=roomOutline(r),runs=roomWallRuns(r);
  assert.deepEqual(validate(p),[]);assert.equal(parts.length,2);assert.equal(pts.length,6);assert.equal(runs.length,6);
  assert.equal(parts.reduce((sum,x)=>sum+x.w*x.d,0),r.w*r.d-1300*1600);assert.ok(!overlap(parts[0],parts[1]));assert.ok(parts.every(x=>!overlap(x,n)));
  const area=Math.abs(pts.reduce((sum,a,i)=>{const b=pts[(i+1)%pts.length];return sum+a.x*b.z-a.z*b.x;},0))/2;
  assert.equal(area,r.w*r.d-1300*1600);
  assert.equal(runs.reduce((sum,x)=>sum+x.widthMm,0),2*(r.w+r.d));
  assert.equal(runs.find(x=>x.id==='notch-horizontal').widthMm,1300);assert.equal(runs.find(x=>x.id==='notch-vertical').widthMm,1600);
  for(const run of runs){const cx=run.x+run.dx*run.widthMm/2,cz=run.z+run.dz*run.widthMm/2;assert.ok(roomContainsFootprint(r,{x:cx+run.nx*3-.5,z:cz+run.nz*3-.5,w:1,d:1}));assert.ok(!roomContainsFootprint(r,{x:cx-run.nx*3-.5,z:cz-run.nz*3-.5,w:1,d:1}));}
  for(const wall of ['north','south','west','east']){const i=roomExteriorInterval(r,wall),segments=wallSegments(r,wall);assert.deepEqual(segments,[{offsetMm:i.startMm,widthMm:i.endMm-i.startMm,yMm:0,heightMm:r.h}]);}
  assert.deepEqual(applyEdit(p,{op:'room',patch:{notch:null}}),base);assert.deepEqual(estimate(p),estimate(base));assert.deepEqual(bom(p),bom(base));
 }
});
test('strict canonical notch, rotated/elevated furniture and same footprint touching allowed, column and opening/utility outside reject',()=>{
 let p=newProject('custom'),old=JSON.stringify(p);
 for(const notch of [{},{corner:'center',w:1000,d:1000},{corner:'north-west',w:99,d:1000},{corner:'north-west',w:4001,d:1000},{corner:'north-west',w:1000,d:3001},{corner:'south-east',w:1000.5,d:1000},{corner:'south-east',w:1000,d:1000,extra:true}])assert.throws(()=>applyEdit(p,{op:'room',patch:{notch}}));
 assert.equal(JSON.stringify(p),old);p=applyEdit(p,{op:'room',patch:{notch:{corner:'north-west',w:1000,d:1200}}});
 assert.throws(()=>applyEdit(p,{op:'add',piece:{type:'wall',x:500,z:200,rotation:90,finish:'oak'}}));
 assert.throws(()=>applyEdit(p,{op:'add',piece:{type:'chair',x:600,z:900,rotation:90,finish:'oak'}}));
 const touch=applyEdit(p,{op:'add',piece:{id:'chair',type:'chair',x:1000,z:300,rotation:90,finish:'oak'}});
 assert.deepEqual(validate(touch),[]);assert.throws(()=>applyEdit(touch,{op:'update',id:'chair',patch:{x:999}}));
 assert.throws(()=>applyEdit(p,{op:'room',patch:{columns:[{id:'c',x:900,z:0,w:200,d:200}]}}));
 assert.throws(()=>applyEdit(p,{op:'room',patch:{features:[{id:'win',type:'window',wall:'north',offsetMm:500,widthMm:800,sillMm:900,heightMm:1000}]}}));
 assert.throws(()=>applyEdit(p,{op:'room',patch:{utilities:[{id:'u',type:'water',wall:'west',offsetMm:100,heightMm:400}]}}));
 let good=applyEdit(p,{op:'room',patch:{features:[{id:'win',type:'window',wall:'north',offsetMm:1000,widthMm:1000,sillMm:900,heightMm:1000}],utilities:[{id:'u',type:'water',wall:'west',offsetMm:1200,heightMm:400}]}});
 assert.deepEqual(validate(good),[]);const seg=wallSegments(good.room,'north');assert.ok(seg.every(s=>s.offsetMm>=1000));
 assert.equal(seg.reduce((sum,s)=>sum+s.widthMm*s.heightMm,0),4000*2700-1000*1000);
 assert.throws(()=>applyEdit(good,{op:'room',patch:{notch:{corner:'north-west',w:1100,d:1200}}}));
});
test('existing rectangles unchanged and persisted explicit notch exact',()=>{
 const p=newProject('kitchen'),r=p.room;
 assert.equal(roomNotchRect(r),null);assert.deepEqual(roomFloorRectangles(r),[{x:0,z:0,w:r.w,d:r.d}]);
 assert.equal(roomWallRuns(r).length,4);assert.deepEqual(wallSegments(r,'north'),[{offsetMm:0,widthMm:r.w,yMm:0,heightMm:r.h}]);
 const q=applyEdit(newProject('custom'),{op:'room',patch:{notch:{corner:'south-east',w:1500,d:1200}}});assert.deepEqual(validate(JSON.parse(JSON.stringify(q))),[]);
});

test('actual missing-corner room boundary stops cabinet sweep and batch/picked additions, true 100 mm front gap all corners',async()=>{
 const {cabinetOperationClearance}=await import('./cabinet-operation.mjs');
 const {planBatchCabinetOperations}=await import('./batch-operation.mjs');
 const {planPickedCabinetOperation}=await import('./part-operation.mjs');
 const {reviewProject}=await import('./review.mjs');
 for(const corner of NOTCH_CORNERS){
  const room=applyEdit(newProject('custom'),{op:'room',patch:{notch:{corner,w:1300,d:1600}}});
  const n=roomNotchRect(room.room),north=corner.startsWith('north'),rotation=north?180:0;
  for(const [type,depth,kind,parts] of [['wardrobe',600,'doors','door-1'],['console',350,'drawers','console-drawer-0']]){
   const x=n.x,z=north?n.z+n.d+100:n.z-depth-100;
   const p=applyEdit(room,{op:'add',piece:{type,id:'unit',x,z,rotation,finish:'oak'}}),price=estimate(p),b=bom(p),before=JSON.stringify(p);
   assert.deepEqual(validate(p),[]);
   const op=cabinetOperationClearance(p,'unit',{door:1,drawer:1});
   assert.ok(op.warnings.length>=2);assert.ok(op.warnings.every(w=>w.code==='POSSIBLE_ROOM_SWEEP'&&w.targetId==='@missing-corner'&&w.targetType==='outside-room'));
   if(type==='console')assert.ok(op.warnings.every(w=>Math.abs(w.obstructedTravelMm-102.34375)<1e-6));
   if(type==='wardrobe'){const r=reviewProject(p);assert.ok(r.clearances.some(c=>c.code==='WARDROBE_FRONT_ACCESS'&&c.mm===100&&c.nearestId==='@missing-corner'));}
   const batch=planBatchCabinetOperations(p,{kind});assert.equal(batch.summary.openedParts,0);assert.ok(batch.skipped.every(s=>s.reason==='STATIC_CLEARANCE'));
   const picked=planPickedCabinetOperation(p,{pieceId:'unit',partId:parts,action:'open'});assert.equal(picked.ok,false);assert.equal(picked.targetId,'@missing-corner');
   assert.equal(JSON.stringify(p),before);assert.deepEqual(estimate(p),price);assert.deepEqual(bom(p),b);
  }
 }
});
