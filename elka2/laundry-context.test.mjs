import test from 'node:test';import assert from 'node:assert/strict';
import {planOptions} from './planner.mjs';import {applyEdit,validate,estimate,bom} from './model.mjs';import {geometry} from './render.mjs';import {photographicCameraPose,photographicViewInfo} from './pbr.mjs';import {walkPoseValid} from './walk-camera.mjs';
const brief={kind:'laundry',w:5000,d:4000,h:2700,style:'warm',budget:4000};
test('actual roomy laundry linear, corner and parallel at every UI aspect include actual appliance bank, sink and folding surfaces from clear floor',()=>{
 const options=planOptions(brief);
 for(const o of options){const p=o.project,before=JSON.stringify([p,geometry(p,null,.58),estimate(p),bom(p)]);assert.deepEqual(validate(p),[]);
 for(const [width,height] of [[840,560],[880,560],[960,640],[1400,900]]){
  const opts={width,height,view:'room'},a=photographicCameraPose(p,opts),c=a.laundryContext,old=photographicCameraPose(p,{...opts,laundryContext:false});assert.ok(a.inside&&c.mode==='inside');assert.equal(a.position[1],1.55);assert.ok(a.fov<=84&&a.fov>=40);assert.deepEqual(c.appliances,p.pieces.filter(p=>['washer-space','dryer-space'].includes(p.type)).map(p=>p.id));assert.ok(c.folding.length>=2&&c.sinkVisible>=1&&c.foreground<=.10);assert.notDeepEqual(a.position,old.position);
  const folding=c.folding.map(id=>p.pieces.find(p=>p.id===id));assert.ok(folding.every(p=>['base','drawer'].includes(p.type)));if(o.id==='laundry-corner')assert.ok(folding.some(p=>p.rotation===270));if(o.id==='laundry-parallel')assert.ok(folding.some(p=>p.rotation===180));
  const [x,y,z]=a.position.map(n=>n*1000);assert.ok(walkPoseValid(p,{x,y,z,yaw:0,pitch:0}),JSON.stringify(a));const info=photographicViewInfo(p,opts);assert.equal(info.actualView,'room');assert.deepEqual(info.laundryContext,c);
  const full=photographicCameraPose(p,{...opts,view:'perspective'});assert.deepEqual(full,photographicCameraPose(p,{...opts,view:'perspective',laundryContext:false}));
  assert.equal(photographicCameraPose(p,{...opts,inspectId:p.pieces[0].id}).laundryContext,null);
  assert.equal(photographicCameraPose(p,{...opts,operations:{x:{door:1}}}).laundryContext,null);
 }
 assert.equal(JSON.stringify([p,geometry(p,null,.58),estimate(p),bom(p)]),before);}
});
test('blocked canonical laundry returns actual full-model cutaway rather than false room claim',()=>{
 const p=planOptions(brief).find(o=>o.id==='laundry-parallel').project,q=applyEdit(p,{op:'room',patch:{columns:[{id:'column-a',x:3400,z:650,w:1300,d:2800},{id:'column-b',x:1500,z:900,w:1300,d:2200}]}}),opts={width:960,height:640,view:'room'},before=JSON.stringify([q,estimate(q),bom(q),geometry(q,null,.58)]);
 const a=photographicCameraPose(q,opts),full=photographicCameraPose(q,{...opts,view:'perspective'});assert.ok(!a.inside&&a.laundryContext.mode==='full-model-cutaway');assert.equal(photographicViewInfo(q,opts).actualView,'room-cutaway');assert.deepEqual(a.position,full.position);assert.deepEqual(a.quaternion,full.quaternion);assert.equal(JSON.stringify([q,estimate(q),bom(q),geometry(q,null,.58)]),before);
});
test('smaller laundry and other room cameras exact with context gate disabled',()=>{
 for(const kind of ['laundry','bedroom','living','kitchen','office','dining','wardrobe','dressing','entryway'])for(const o of planOptions({...brief,kind,w:kind==='laundry'?4300:5500,d:kind==='laundry'?3000:4500,budget:7000}))for(const view of ['room','perspective','overhead','front']){const opts={width:960,height:640,view};assert.deepEqual(photographicCameraPose(o.project,opts),photographicCameraPose(o.project,{...opts,laundryContext:false}));}
});
