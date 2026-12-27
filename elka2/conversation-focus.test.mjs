import test from 'node:test';import assert from 'node:assert/strict';
import {planOptions} from './planner.mjs';import {applyEdit,validate,estimate,bom} from './model.mjs';import {geometry} from './render.mjs';import {photographicCameraPose,photographicViewInfo} from './pbr.mjs';import {walkPoseValid} from './walk-camera.mjs';
const brief={kind:'living',w:6000,d:5000,h:2700,style:'warm',budget:9000};
test('roomy opposing actual sofas and real table have a clear eye-level camera at every UI aspect',()=>{
 const p=planOptions(brief).find(o=>o.id==='conversation').project,before=JSON.stringify([p,geometry(p,null,.58),estimate(p),bom(p)]);assert.deepEqual(validate(p),[]);
 for(const [width,height] of [[840,560],[880,560],[960,640],[1400,900]]){
  const opts={width,height,view:'room'},v=photographicCameraPose(p,opts),c=v.conversationFocus,old=photographicCameraPose(p,{...opts,conversationFocus:false});assert.ok(v.inside&&c.mode==='inside');assert.equal(v.position[1],1.55);assert.ok(v.fov<=84&&v.fov>=40);assert.deepEqual(c.seats,p.pieces.filter(p=>p.type==='sofa').map(p=>p.id));assert.equal(c.tableId,p.pieces.find(p=>p.type==='coffee-table').id);assert.ok(c.seatFit.every(n=>n>=.875)&&c.visible.every(n=>n.front>=3&&n.top>=3));assert.ok(c.foreground<.10);assert.notDeepEqual(v.position,old.position);
  const [x,y,z]=v.position.map(n=>n*1000);assert.ok(walkPoseValid(p,{x,y,z,yaw:0,pitch:0}));
  const info=photographicViewInfo(p,opts);assert.equal(info.actualView,'room');assert.deepEqual(info.conversationFocus,c);
  const full=photographicCameraPose(p,{...opts,view:'perspective'});assert.deepEqual(full,photographicCameraPose(p,{...opts,view:'perspective',conversationFocus:false}));
  assert.equal(photographicCameraPose(p,{...opts,inspectId:p.pieces[0].id}).conversationFocus,null);
  assert.equal(photographicCameraPose(p,{...opts,operations:{x:{door:1}}}).conversationFocus,null);
 }
 assert.equal(JSON.stringify([p,geometry(p,null,.58),estimate(p),bom(p)]),before);
});
test('physically blocked opposing group returns honest full-model cutaway without moving furniture',()=>{
 const p=planOptions(brief).find(o=>o.id==='conversation').project,q=applyEdit(p,{op:'room',patch:{columns:[{id:'column-a',x:600,z:1000,w:800,d:3000},{id:'column-b',x:4700,z:1000,w:800,d:3000}]}}),opts={width:960,height:640,view:'room'},before=JSON.stringify([q,estimate(q),bom(q),geometry(q,null,.58)]);
 const v=photographicCameraPose(q,opts),c=v.conversationFocus,full=photographicCameraPose(q,{...opts,view:'perspective'});assert.ok(!v.inside&&c.mode==='full-model-cutaway');assert.equal(photographicViewInfo(q,opts).actualView,'room-cutaway');assert.deepEqual(v.position,full.position);assert.deepEqual(v.quaternion,full.quaternion);assert.equal(JSON.stringify([q,estimate(q),bom(q),geometry(q,null,.58)]),before);
});
test('standard smaller living and media/corner views stay exactly unchanged',()=>{
 for(const b of [brief,{...brief,w:5000,d:4200}])for(const o of planOptions(b)){if(b===brief&&o.id==='conversation')continue;for(const [width,height] of [[840,560],[1400,900]])for(const view of ['room','perspective','overhead','front']){const opts={width,height,view};assert.deepEqual(photographicCameraPose(o.project,opts),photographicCameraPose(o.project,{...opts,conversationFocus:false}));}}
});
