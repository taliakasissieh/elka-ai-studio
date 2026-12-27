import test from 'node:test';import assert from 'node:assert/strict';
import {planOptions} from './planner.mjs';import {geometry} from './render.mjs';import {estimate,bom,validate,bounds} from './model.mjs';
import {photographicCameraPose,photographicViewInfo} from './pbr.mjs';
import {walkPoseValid} from './walk-camera.mjs';
test('actual roomy-bedroom context frames three distinct programs at all UI dimensions without model or quote mutation',()=>{
 const opts=planOptions({kind:'bedroom',w:5500,d:4500,h:2700,style:'warm',budget:7000}),types={rest:'vanity',storage:'dresser',suite:'desk'};
 for(const o of opts){const p=o.project,before=JSON.stringify([p,geometry(p,null,.58),estimate(p),bom(p)]);assert.deepEqual(validate(p),[]);
 for(const [width,height] of [[840,560],[880,560],[960,640],[1400,900]]){
  const params={width,height,view:'room'},v=photographicCameraPose(p,params),old=photographicCameraPose(p,{...params,bedroomContext:false});assert.ok(v.inside&&old.inside);assert.equal(v.position[1],1.55);assert.ok(v.fov<=83&&v.fov>=40);assert.deepEqual(v.bedroomContext.program.map(s=>s.type),[types[o.id]]);assert.ok(v.bedroomContext.visibleSamples.every(n=>n>=2)&&v.bedroomContext.foreground<=.28&&v.bedroomContext.bedWidth>=.28);assert.notDeepEqual(v.position,old.position);
  assert.equal(photographicViewInfo(p,params).actualView,'room');assert.deepEqual(photographicViewInfo(p,params).bedroomContext,v.bedroomContext);
  const [x,y,z]=v.position.map(n=>n*1000);assert.ok(walkPoseValid(p,{x,y,z,yaw:0,pitch:0}),JSON.stringify(v));
  const full=photographicCameraPose(p,{...params,view:'perspective'}),fullOff=photographicCameraPose(p,{...params,view:'perspective',bedroomContext:false});assert.deepEqual(full,fullOff);
  assert.equal(photographicCameraPose(p,{...params,inspectId:p.pieces[0].id}).bedroomContext,null);
  assert.equal(photographicCameraPose(p,{...params,operations:{[p.pieces[0].id]:{door:1}}}).bedroomContext,null);
 }
 assert.equal(JSON.stringify([p,geometry(p,null,.58),estimate(p),bom(p)]),before);}
});
test('smaller bedrooms and every other room keep exact old camera with context enabled or disabled',()=>{
 for(const kind of ['bedroom','kitchen','living','wardrobe','dressing','dining','office','entryway','laundry'])for(const o of planOptions({kind,w:kind==='bedroom'?5000:5500,d:kind==='bedroom'?4000:4500,h:2700,style:'warm',budget:7000})){
  const p=o.project,params={width:960,height:640,view:'room'};assert.deepEqual(photographicCameraPose(p,params),photographicCameraPose(p,{...params,bedroomContext:false}),kind);
 }
});
