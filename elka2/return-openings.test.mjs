import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom,bounds} from './model.mjs';
import {OPENING_WALLS,WALLS,openingWallRun,featureWorldSpan,featureZone,wallSegments,validateRoomFeatures} from './room-features.mjs';
import {roomContainsFootprint,roomWallRuns,NOTCH_CORNERS} from './room-footprint.mjs';
import {cabinetOperationClearance} from './cabinet-operation.mjs';
import {planBatchCabinetOperations} from './batch-operation.mjs';
import {buildRoomElevation} from './room-elevation.mjs';
import {buildDrawingPackage} from './drawing-package.mjs';
import {buildTechnicalPackage} from './technical-package.mjs';
import {reviewProject} from './review.mjs';
const window={id:'return-window',type:'window',wall:'notch-horizontal',offsetMm:200,widthMm:600,sillMm:950,heightMm:1100},door={id:'return-door',type:'door',wall:'notch-vertical',offsetMm:200,widthMm:800,sillMm:0,heightMm:2100};
const fixture=corner=>applyEdit(newProject('custom'),{op:'room',patch:{notch:{corner,w:1500,d:1200},features:[window,door]}});
const overlap=(a,b,c,d)=>a<b+d&&b<a+c;
const expected={
 'north-west':[{x:200,z:1200,w:600,d:100},{x:1500,z:200,w:800,d:800}],
 'north-east':[{x:3700,z:1200,w:600,d:100},{x:2700,z:200,w:800,d:800}],
 'south-west':[{x:200,z:2700,w:600,d:100},{x:1500,z:3000,w:800,d:800}],
 'south-east':[{x:3700,z:2700,w:600,d:100},{x:2700,z:3000,w:800,d:800}]
};
test('all four measured L corners exact local offsets, inward reserves and solid wall areas; cardinal semantics unchanged',()=>{
 assert.equal(WALLS.length,4);assert.equal(OPENING_WALLS.length,6);
 for(const corner of NOTCH_CORNERS){const p=fixture(corner),r=p.room;assert.deepEqual(validate(p),[]);
  for(const [i,f] of r.features.entries()){
   const run=openingWallRun(r,f.wall),span=featureWorldSpan(r,f),zone=featureZone(r,f,f.type==='door'?800:100);
   assert.deepEqual(run,roomWallRuns(r).find(x=>x.id===f.wall));assert.equal(run.offsetMm,0);
   assert.deepEqual(zone,expected[corner][i]);assert.ok(roomContainsFootprint(r,zone));
   assert.equal(Math.abs(span.end.x-span.start.x)+Math.abs(span.end.z-span.start.z),f.widthMm);
   assert.equal(span.center.y,f.sillMm+f.heightMm/2);assert.equal(span.start.x,run.x+run.dx*200);assert.equal(span.start.z,run.z+run.dz*200);
   const segments=wallSegments(r,f.wall);assert.equal(segments.reduce((a,b)=>a+b.widthMm*b.heightMm,0),i===0?3390000:1560000);
   for(const s of segments)assert.ok(!overlap(s.offsetMm,f.offsetMm,s.widthMm,f.widthMm)||!overlap(s.yMm,f.sillMm,s.heightMm,f.heightMm));
  }
 }
 const rect=newProject('custom').room;assert.equal(openingWallRun(rect,'notch-horizontal'),null);assert.deepEqual(wallSegments(rect,'notch-horizontal'),[]);
 const f={...window,wall:'north'};assert.deepEqual(featureZone(rect,f,100),{x:200,z:0,w:600,d:100});assert.deepEqual(featureWorldSpan(rect,f).start,{x:200,z:0});
});
test('strict missing return, invalid local spans and overlaps; measured notch edit requires explicit re-measurement, utilities exterior only',()=>{
 const p=fixture('north-west'),snap=JSON.stringify(p);
 assert.throws(()=>applyEdit(newProject('custom'),{op:'room',patch:{features:[window]}}),/notch|return/);
 for(const patch of [{offsetMm:-1},{offsetMm:1000},{widthMm:200},{sillMm:1800,heightMm:1000},{wall:'notch-invalid'}])assert.throws(()=>applyEdit(p,{op:'room',patch:{features:[{...window,...patch},door]}}));
 assert.throws(()=>applyEdit(p,{op:'room',patch:{features:[window,{...window,id:'other',offsetMm:300},door]}}),/overlaps/);
 assert.throws(()=>applyEdit(p,{op:'room',patch:{notch:{corner:'north-east',w:1500,d:1200}}}),/re-measurement/);
 assert.throws(()=>applyEdit(p,{op:'room',patch:{notch:{corner:'north-west',w:1600,d:1200}}}),/re-measurement/);
 assert.throws(()=>applyEdit(p,{op:'room',patch:{notch:null}}),/re-measurement/);
 assert.doesNotThrow(()=>applyEdit(p,{op:'room',patch:{notch:{corner:'north-east',w:1500,d:1200},features:[window,door]}}));
 assert.doesNotThrow(()=>applyEdit(p,{op:'room',patch:{notch:null,features:[]}}));
 assert.throws(()=>applyEdit(p,{op:'room',patch:{utilities:[{id:'u',type:'electrical',wall:'notch-horizontal',offsetMm:100,heightMm:300}]}}));
 const withFeature=applyEdit(p,{op:'room',patch:{features:[{...window,id:'piece-1'},door]}}),added=applyEdit(withFeature,{op:'add',piece:{type:'chair',x:3000,z:1500}});assert.notEqual(added.pieces[0].id,'piece-1');
 assert.throws(()=>applyEdit(withFeature,{op:'add',piece:{id:'piece-1',type:'chair',x:3000,z:1500}}));assert.equal(JSON.stringify(p),snap);
});
test('actual closed furniture/column reserves, height overlap and moving console drawers checked at every corner',()=>{
 for(const corner of NOTCH_CORNERS){
  const p=fixture(corner),r=p.room,w=expected[corner][0],v=expected[corner][1],snap=JSON.stringify(p),run=openingWallRun(r,door.wall);
  assert.throws(()=>applyEdit(p,{op:'room',patch:{columns:[{id:'c',x:v.x+100,z:v.z+100,w:100,d:100}]}}),/door reserve/);
  assert.throws(()=>applyEdit(p,{op:'add',piece:{type:'chair',x:v.x+100,z:v.z+100,w:200,d:180,h:500}}),/blocks measured door/);
  // Window reserve is height-specific. A low floor chair can sit directly
  // beneath sill, while an elevated cabinet intersecting the opening fails.
  const nx=w.w>=200?w.x+100:w.x,nz=corner.startsWith('north')?w.z:w.z+w.d-180;
  assert.doesNotThrow(()=>applyEdit(p,{op:'add',piece:{type:'chair',x:nx,z:nz,w:200,d:180,h:500}}));
  assert.throws(()=>applyEdit(p,{op:'add',piece:{type:'wall',x:nx,z:nz,w:200,d:180,h:300,y:1000}}),/blocks measured window/);
  const rotation=run.nx>0?270:90,x=run.nx>0?v.x+v.w+100:v.x-100-350,z=Math.min(v.z,r.d-1200);
  const q=applyEdit(p,{op:'add',piece:{id:'console',type:'console',x,z,w:1200,d:350,rotation}});
  assert.deepEqual(validate(q),[]);const warnings=cabinetOperationClearance(q,'console',{drawer:1}).warnings;
  assert.ok(warnings.some(a=>a.targetId===door.id&&a.code==='POSSIBLE_OPENING_SWEEP'&&a.obstructedTravelMm>0),JSON.stringify({corner,warnings,x,z}));
  const batch=planBatchCabinetOperations(q,{kind:'drawers'});assert.ok(batch.skipped.some(x=>x.targetId===door.id));assert.equal(JSON.stringify(p),snap);
 }
});
test('exact measured return CSV/JSON and all four elevation directions, drawing plan marks, price/BOM immutable',()=>{
 for(const corner of NOTCH_CORNERS){const p=fixture(corner),r=p.room,snap=JSON.stringify(p),prior=applyEdit(p,{op:'room',patch:{features:[]}});assert.deepEqual(estimate(p),estimate(prior));assert.deepEqual(bom(p),bom(prior));
  const pkg=buildTechnicalPackage(p),files=new Map(pkg.files.map(f=>[f.name,f.text])),data=JSON.parse(files.get('project.json'));assert.equal(data.roomFootprint.innerWallOpeningsSupported,true);assert.equal(data.roomFootprint.structuralApproval,false);assert.equal(data.nativeImportVerified,false);
  assert.deepEqual(data.roomFootprint.returnOpenings.map(f=>({start:f.start,end:f.end,center:f.center,run:f.run})),r.features.map(f=>featureWorldSpan(r,f)));
  const csv=files.get('room-measurements.csv');assert.match(csv,/opening_offset_basis/);assert.match(csv,/return-local-min-axis/);assert.match(files.get('README.txt'),/no structural approval or exterior route/);
  const drawn=buildDrawingPackage(p,{lang:'ar'});assert.equal(drawn.manifest.measurements.openings.length,2);assert.ok(drawn.files.find(f=>f.name==='plan.svg').text.includes('data-opening="return-window"'));
  const seen=[];for(const wall of WALLS){const el=buildRoomElevation(p,{wall});for(const f of el.openings){seen.push(f.id);const run=openingWallRun(r,f.wall);assert.equal(run.wall,wall);assert.equal(f.runId,run.id);assert.equal(f.offsetBasis,'return-local-min-axis');assert.ok(el.svg.includes('data-measured-opening="'+f.id+'"'));const row=el.wallRuns.find(x=>x.id===run.id);assert.equal(row.segments.reduce((a,b)=>a+b.widthMm*b.heightMm,0),run.widthMm*r.h-f.widthMm*f.heightMm);}}
  assert.deepEqual(seen.sort(),[door.id,window.id].sort());assert.ok(reviewProject(p).checks.some(x=>x.code==='MEASURED_CORNER_NOTCH'&&x.detail.includes('outside the measured footprint')));assert.equal(JSON.stringify(p),snap);
 }
});
