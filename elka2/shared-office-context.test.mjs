import test from 'node:test';import assert from 'node:assert/strict';
import {planOptions} from './planner.mjs';import {applyEdit,validate,estimate,bom} from './model.mjs';import {geometry} from './render.mjs';import {photographicCameraPose,photographicViewInfo} from './pbr.mjs';import {walkPoseValid} from './walk-camera.mjs';
const brief={kind:'office',w:5000,d:4200,h:2700,style:'warm',budget:8000};
test('actual paired opposing workstations are both framed with visible real top/front and chair at every UI aspect',()=>{
 for(const style of ['warm','luxury']){const p=planOptions({...brief,style}).find(o=>o.id==='shared').project,before=JSON.stringify([p,geometry(p,null,.58),estimate(p),bom(p)]);assert.deepEqual(validate(p),[]);
 for(const [width,height] of [[840,560],[880,560],[960,640],[1400,900]]){
  const opts={width,height,view:'room'},a=photographicCameraPose(p,opts),c=a.sharedOfficeContext,old=photographicCameraPose(p,{...opts,sharedOfficeContext:false});assert.ok(a.inside&&c.mode==='inside');assert.equal(a.position[1],1.55);assert.ok(a.fov<=84&&a.fov>=40);assert.deepEqual(c.workstations.map(s=>s.deskId),p.pieces.filter(p=>p.type==='desk').map(p=>p.id));assert.deepEqual(c.workstations.map(s=>s.chairId),p.pieces.filter(p=>p.type==='chair').map(p=>p.id));assert.ok(c.workstations.every(s=>s.top&&s.front&&s.chair)&&c.deskFit.every(s=>s>=.875)&&c.chairFit.every(s=>s===1));assert.ok(c.foreground<=.1);assert.notDeepEqual(a.position,old.position);
  const [x,y,z]=a.position.map(n=>n*1000);assert.ok(walkPoseValid(p,{x,y,z,yaw:0,pitch:0}),JSON.stringify(a));const info=photographicViewInfo(p,opts);assert.equal(info.actualView,'room');assert.deepEqual(info.sharedOfficeContext,c);
  const full=photographicCameraPose(p,{...opts,view:'perspective'});assert.deepEqual(full,photographicCameraPose(p,{...opts,view:'perspective',sharedOfficeContext:false}));
  assert.equal(photographicCameraPose(p,{...opts,inspectId:p.pieces[0].id}).sharedOfficeContext,null);
  assert.equal(photographicCameraPose(p,{...opts,operations:{x:{drawer:1}}}).sharedOfficeContext,null);
 }assert.equal(JSON.stringify([p,geometry(p,null,.58),estimate(p),bom(p)]),before);}
});
test('blocked room with actual column returns honest full-model cutaway',()=>{
 const p=planOptions(brief).find(o=>o.id==='shared').project,q=applyEdit(p,{op:'room',patch:{columns:[{id:'block-column',x:400,z:700,w:1000,d:2800}]}}),opts={width:960,height:640,view:'room'},before=JSON.stringify([q,estimate(q),bom(q),geometry(q,null,.58)]);
 const a=photographicCameraPose(q,opts),full=photographicCameraPose(q,{...opts,view:'perspective'});assert.ok(!a.inside&&a.sharedOfficeContext.mode==='full-model-cutaway');assert.equal(photographicViewInfo(q,opts).actualView,'room-cutaway');assert.deepEqual(a.position,full.position);assert.deepEqual(a.quaternion,full.quaternion);assert.equal(JSON.stringify([q,estimate(q),bom(q),geometry(q,null,.58)]),before);
});
test('standard single and smaller office and other rooms preserve prior views',()=>{
 for(const b of [brief,{...brief,w:3800,d:3200},{...brief,w:4000,d:3500},...['living','bedroom','kitchen','dressing','wardrobe','dining','entryway','laundry'].map(kind=>({...brief,kind}))])for(const o of planOptions(b)){if(b===brief&&o.id==='shared')continue;for(const [width,height] of [[840,560],[1400,900]])for(const view of ['room','perspective','overhead','front']){const opts={width,height,view};assert.deepEqual(photographicCameraPose(o.project,opts),photographicCameraPose(o.project,{...opts,sharedOfficeContext:false}));}}
});
