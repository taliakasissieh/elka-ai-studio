import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,bom,estimate} from './model.mjs';
import {roomWallRuns} from './room-footprint.mjs';
import {buildMountedFeatureSchedule} from './mounted-feature-schedule.mjs';
import {buildTechnicalPackage} from './technical-package.mjs';
function onRun(run,start,depth){const rotation={north:0,west:90,south:180,east:270}[run.wall];return {rotation,x:run.x+run.dx*start+Math.min(0,run.nx*depth),z:run.z+run.dz*start+Math.min(0,run.nz*depth)};}
test('four L corners, every actual cardinal and inner return run, exact stacked measured rear intervals and BOM count/area',()=>{
 for(const corner of ['north-west','north-east','south-west','south-east']){
  const room=applyEdit(newProject('custom'),{op:'room',patch:{w:5000,d:4000,h:2700,notch:{corner,w:1500,d:1200}}});
  for(const run of roomWallRuns(room.room)){
   let p=applyEdit(room,{op:'add',piece:{id:'-clad',type:'wall-cladding',w:600,h:600,d:40,...onRun(run,250,40),finish:'walnut'}});
   p=applyEdit(p,{op:'add',piece:{id:'floating',type:'floating-media',w:600,h:400,d:450,y:800,...onRun(run,250,450),finish:'oak'}});
   const snapshot=JSON.stringify(p),q=estimate(p),b=bom(p),schedule=buildMountedFeatureSchedule(p),g=schedule.data.runs[0];
   assert.deepEqual(validate(p),[]);assert.equal(schedule.data.runs.length,1);assert.deepEqual(g.wallRun,run);
   assert.equal(g.members.length,2);assert.equal(g.panelCount,b.panels.reduce((n,r)=>n+r.qty,0));assert.equal(g.panelEnvelopeFaceAreaMm2,b.panels.reduce((n,r)=>n+r.w*r.h*r.qty,0));
   assert.deepEqual(g.relationships,[{aId:'-clad',bId:'floating',horizontalOverlapMm:600,verticalOverlapMm:0,horizontalGapMm:0,verticalGapMm:200}]);
   for(const m of g.members){assert.deepEqual(m.rearStart,{x:run.x+run.dx*250,z:run.z+run.dz*250});assert.deepEqual(m.rearEnd,{x:run.x+run.dx*850,z:run.z+run.dz*850});assert.equal(m.startFromRunMm,250);assert.equal(m.endToRunMm,run.widthMm-850);assert.equal(m.rearContactMm,600);assert.equal(m.priceStatus,'excluded');assert.ok(m.priceReason.endsWith('SUPPLY_AND_INSTALLATION_UNQUOTED'));assert.equal(m.panelCount,b.panels.filter(r=>r.pieceId===m.id).reduce((n,r)=>n+r.qty,0));}
   assert.equal(schedule.data.structuralApproval,false);assert.equal(schedule.data.heatProtectionApproval,false);assert.equal(schedule.data.tvSupplyIncluded,false);assert.match(schedule.csv,/"'-clad"/);
   const normal=buildTechnicalPackage(p,7000),extra=buildTechnicalPackage(p,7000,{includeMountedSchedule:true});
   assert.deepEqual(JSON.parse(extra.files.find(f=>f.name==='mounted-feature-schedule.json').text),schedule.data);assert.equal(extra.files.find(f=>f.name==='mounted-feature-schedule.csv').text,schedule.csv);
   for(const f of normal.files.filter(f=>f.name!=='README.txt'))assert.deepEqual(extra.files.find(x=>x.name===f.name),f);
   assert.deepEqual(normal.bytes,buildTechnicalPackage(p,7000,{includeMountedSchedule:false}).bytes);assert.deepEqual(estimate(p),q);assert.deepEqual(bom(p),b);assert.equal(JSON.stringify(p),snapshot);
  }
 }
});
test('side-by-side actual media composition and independent wall runs, no inferred heat or TV',()=>{
 let p=applyEdit(newProject('custom'),{op:'add',piece:{id:'clad',type:'wall-cladding',x:0,z:0,rotation:0,finish:'walnut'}});
 p=applyEdit(p,{op:'add',piece:{id:'floating',type:'floating-media',x:1300,z:0,y:250,rotation:0,finish:'oak'}});
 p=applyEdit(p,{op:'add',piece:{id:'west-clad',type:'wall-cladding',x:0,z:200,rotation:90,finish:'oak'}});
 const schedule=buildMountedFeatureSchedule(p),g=schedule.data.runs.find(r=>r.wallRun.id==='north');
 assert.equal(schedule.data.componentCount,3);assert.equal(schedule.data.runs.length,2);assert.deepEqual(g.relationships,[{aId:'clad',bId:'floating',horizontalOverlapMm:0,verticalOverlapMm:400,horizontalGapMm:100,verticalGapMm:0}]);
 assert.equal(g.members[0].panelCount,16);assert.equal(g.members[1].panelCount,9);assert.equal(g.panelCount,25);assert.match(schedule.data.scope,/no anchor.*TV, heat protection/);
 const empty=buildMountedFeatureSchedule(newProject('custom'));assert.deepEqual(empty.data.runs,[]);assert.equal(empty.data.panelCount,0);
});
