import test from 'node:test';import assert from 'node:assert/strict';
import {planOptions} from './planner.mjs';import {applyEdit,validate,estimate,bom} from './model.mjs';import {geometry} from './render.mjs';import {photographicCameraPose,photographicViewInfo} from './pbr.mjs';import {walkPoseValid} from './walk-camera.mjs';import {architecturalContext} from './architectural-scene.mjs';
const brief={kind:'living',w:6000,d:4800,h:2700,style:'luxury',budget:9000};
test('actual architectural-media model and measured window/door context frame every real wall element at all UI sizes',()=>{
 const p=planOptions(brief).find(o=>o.id==='architectural-media').project;assert.equal(p.pieces.length,11);
 const measured=applyEdit(p,{op:'room',patch:{features:[{id:'window',type:'window',wall:'north',offsetMm:1800,widthMm:2000,sillMm:1250,heightMm:1000},{id:'door',type:'door',wall:'west',offsetMm:300,widthMm:900,sillMm:0,heightMm:2100}]}});
 for(const q of [p,measured]){const before=JSON.stringify([q,geometry(q,null,.58),estimate(q),bom(q)]);assert.deepEqual(validate(q),[]);assert.equal(architecturalContext(q,.58,true).mediaScreens.length,0);
 for(const [width,height] of [[840,560],[880,560],[960,640],[1400,900]]){
  const opts={width,height,view:'room'},a=photographicCameraPose(q,opts),c=a.architectureMediaContext,old=photographicCameraPose(q,{...opts,architectureMediaContext:false});assert.ok(a.inside&&c.mode==='inside');assert.equal(a.position[1],1.55);assert.ok(a.fov<=84&&a.fov>=40);assert.equal(c.floatingId,q.pieces.find(p=>p.type==='floating-media').id);assert.deepEqual(c.cladding,q.pieces.filter(p=>p.type==='wall-cladding').map(p=>p.id));assert.deepEqual(c.displays,q.pieces.filter(p=>p.type==='display').map(p=>p.id));assert.equal(c.tableId,q.pieces.find(p=>p.type==='coffee-table').id);assert.equal(c.sofaId,q.pieces.find(p=>p.type==='sofa').id);
  assert.ok(c.wallFit.every(a=>a===1)&&c.wallWidth>=.45&&c.sofaFit>=.25&&c.sofaVisible>=1&&c.foreground<=.12);assert.notDeepEqual(a.position,old.position);
  const [x,y,z]=a.position.map(n=>n*1000);assert.ok(walkPoseValid(q,{x,y,z,yaw:0,pitch:0}),JSON.stringify(a));const info=photographicViewInfo(q,opts);assert.equal(info.actualView,'room');assert.deepEqual(info.architectureMediaContext,c);
  const full=photographicCameraPose(q,{...opts,view:'perspective'});assert.deepEqual(full,photographicCameraPose(q,{...opts,view:'perspective',architectureMediaContext:false}));assert.equal(photographicCameraPose(q,{...opts,inspectId:q.pieces[0].id}).architectureMediaContext,null);assert.equal(photographicCameraPose(q,{...opts,operations:{x:{door:1}}}).architectureMediaContext,null);
 }assert.equal(JSON.stringify([q,geometry(q,null,.58),estimate(q),bom(q)]),before);}
});
test('actual measured blocked room gives honest same full-model cutaway',()=>{
 const p=planOptions(brief).find(o=>o.id==='architectural-media').project,q=applyEdit(p,{op:'room',patch:{columns:[{id:'left',x:0,z:0,w:1100,d:1700},{id:'right',x:4900,z:0,w:1100,d:1700}]}}),opts={width:960,height:640,view:'room'},before=JSON.stringify([q,estimate(q),bom(q),geometry(q,null,.58)]);
 const a=photographicCameraPose(q,opts),full=photographicCameraPose(q,{...opts,view:'perspective'});assert.ok(!a.inside&&a.architectureMediaContext.mode==='full-model-cutaway');assert.equal(photographicViewInfo(q,opts).actualView,'room-cutaway');assert.deepEqual(a.position,full.position);assert.deepEqual(a.quaternion,full.quaternion);assert.equal(JSON.stringify([q,estimate(q),bom(q),geometry(q,null,.58)]),before);
});
test('other actual room/camera modes retain identical poses with new composition disabled',()=>{
 for(const b of [brief,{...brief,w:5000,d:4200},...['office','bedroom','kitchen','dressing','wardrobe','dining','entryway','laundry'].map(kind=>({...brief,kind}))])for(const o of planOptions(b)){if(b===brief&&o.id==='architectural-media')continue;for(const [width,height] of [[840,560],[1400,900]])for(const view of ['room','perspective','overhead','front']){const opts={width,height,view};assert.deepEqual(photographicCameraPose(o.project,opts),photographicCameraPose(o.project,{...opts,architectureMediaContext:false}));}}
});
