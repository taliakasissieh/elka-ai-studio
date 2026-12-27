import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,bom} from './model.mjs';
import {buildSiteSurvey} from './site-survey.mjs';
import {buildTechnicalPackage} from './technical-package.mjs';
import {buildDrawingPackage} from './drawing-package.mjs';
import {roomWallRuns} from './room-footprint.mjs';
test('exact four notch orientations, exterior global offset vs local return, area balance and utility/column coordinates',()=>{
 for(const corner of ['north-west','north-east','south-west','south-east']){
  let p=applyEdit(newProject('custom'),{op:'room',patch:{w:5000,d:4000,h:2700,notch:{corner,w:1500,d:1200},columns:[{id:'col',x:2200,z:2600,w:300,d:400}]}});
  const run=roomWallRuns(p.room).find(r=>r.id==='north');
  p=applyEdit(p,{op:'room',patch:{features:[{id:'win',type:'window',wall:'notch-horizontal',offsetMm:200,widthMm:600,sillMm:950,heightMm:1100},{id:'door',type:'door',wall:'notch-vertical',offsetMm:200,widthMm:800,sillMm:0,heightMm:2100},{id:'outer',type:'window',wall:'north',offsetMm:run.offsetMm+200,widthMm:600,sillMm:900,heightMm:1000}],utilities:[{id:'-electrical',type:'electrical',wall:'north',offsetMm:run.offsetMm+100,heightMm:500}]}});
  const snapshot=JSON.stringify(p),q=estimate(p),b=bom(p),oldTech=buildTechnicalPackage(p,7000),oldDraw=buildDrawingPackage(p);
  const survey=buildSiteSurvey(p),ar=buildSiteSurvey(p,{lang:'ar'}),r=survey.data.wallRuns.find(r=>r.id==='notch-horizontal'),v=survey.data.wallRuns.find(r=>r.id==='notch-vertical'),n=survey.data.wallRuns.find(r=>r.id==='north');
  assert.deepEqual([r.grossAreaMm2,r.apertureAreaMm2,r.solidAreaMm2],[4050000,660000,3390000]);
  assert.deepEqual([v.grossAreaMm2,v.apertureAreaMm2,v.solidAreaMm2],[3240000,1680000,1560000]);
  assert.deepEqual([r.openings[0].startFromRunMm,r.openings[0].endToRunMm,r.openings[0].headMm,r.openings[0].aboveHeadMm],[200,700,2050,650]);
  assert.equal(n.openings[0].startFromRunMm,200);assert.equal(n.utilities[0].startFromRunMm,100);assert.equal(n.utilities[0].position.x,run.offsetMm+100);
  assert.deepEqual([survey.data.netFloorAreaMm2,survey.data.columnFootprintAreaMm2,survey.data.floorAreaExcludingColumnsMm2],[18200000,120000,18080000]);
  assert.equal(survey.data.wallRuns.length,6);assert.match(survey.csv,/"'-electrical"/);assert.match(ar.svg,/جدول قياسات الموقع/);assert.deepEqual(ar.data,survey.data);
  const tech=buildTechnicalPackage(p,7000,{includeSiteSurvey:true}),draw=buildDrawingPackage(p,{lang:'ar',includeSiteSurvey:true});
  assert.equal(tech.files.find(f=>f.name==='site-survey.csv').text,survey.csv);
  assert.deepEqual(JSON.parse(draw.files.find(f=>f.name==='site-survey.json').text),survey.data);
  assert.equal(draw.files.find(f=>f.name==='site-survey.svg').text,ar.svg);
  assert.deepEqual(oldTech.bytes,buildTechnicalPackage(p,7000).bytes);assert.deepEqual(oldDraw.bytes,buildDrawingPackage(p).bytes);
  for(const f of oldTech.files.filter(f=>f.name!=='README.txt'))assert.deepEqual(tech.files.find(x=>x.name===f.name),f);
  for(const f of oldDraw.files.filter(f=>f.name!=='measurements.json'))assert.deepEqual(draw.files.find(x=>x.name===f.name)?.name,f.name);
  assert.equal(JSON.stringify(p),snapshot);assert.deepEqual(estimate(p),q);assert.deepEqual(bom(p),b);
 }
});
test('legacy rectangle default exports remain unchanged when explicitly omitting survey; no site verification',()=>{
 for(const kind of ['kitchen','wardrobe','living','bedroom','dining','office','dressing','entryway','laundry','custom','full']){
  const p=newProject(kind),q=buildSiteSurvey(p);
  assert.deepEqual(buildTechnicalPackage(p).bytes,buildTechnicalPackage(p,null,{includeSiteSurvey:false}).bytes);assert.deepEqual(buildDrawingPackage(p).bytes,buildDrawingPackage(p,{includeSiteSurvey:false}).bytes);
  assert.equal(q.data.wallRuns.length,4);assert.equal(q.data.structuralApproval,false);assert.match(q.svg,/Verify on site/);
 }
});
