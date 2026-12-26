import test from 'node:test';import assert from 'node:assert/strict';
import * as THREE from './vendor/three.module.min.js';
import {newProject,validate,estimate,bom} from './model.mjs';
import {geometry,conceptLightingColor,validLightingMode} from './render.mjs';
import {roomIrradianceSources,eveningLightingProfile,photographicCameraPose} from './pbr.mjs';
import {initialWalkPose} from './walk-camera.mjs';
import {renderDesignPreview} from './preview.mjs';
const project={...newProject('custom'),room:{w:5000,d:4000,h:2700,features:[{id:'w',wall:'north',type:'window',offsetMm:2000,widthMm:1200,sillMm:950,heightMm:1100}]},pieces:[{id:'wardrobe',type:'wardrobe',x:100,z:0,w:1600,h:2300,d:650,rotation:0,finish:'oak',interior:{front:'glass',shelves:2,drawers:0,hanging:'short',panelMm:18},lighting:'vertical-led'}]};
test('lighting is actual view-only color, geometry and model LED faces unchanged',()=>{
 assert.deepEqual(validate(project),[]);const before=JSON.stringify([project,estimate(project),bom(project)]);
 const faces=geometry(project,null,.58,{fullWalls:true}),evening=geometry(project,null,.58,{fullWalls:true,lightingMode:'evening'});
 assert.deepEqual(faces,evening);assert.ok(faces.some(f=>f.material===16));
 let changed=0;for(const f of faces){const day=conceptLightingColor(f.c,f.n,f.material),explicit=conceptLightingColor(f.c,f.n,f.material,'day'),night=conceptLightingColor(f.c,f.n,f.material,'evening');assert.deepEqual(day,explicit);assert.ok(night.every(v=>v>=0&&v<=1));if(f.material===16)assert.deepEqual(day,night);else if(JSON.stringify(day)!==JSON.stringify(night))changed++;}
 assert.ok(changed>100);assert.equal(JSON.stringify([project,estimate(project),bom(project)]),before);
});
test('actual window light reduced, warm studio bounce without invented window',()=>{
 const room=new THREE.Vector3(5,2.7,4),cam={position:new THREE.Vector3(4,1.55,3)};
 const day=roomIrradianceSources(project,room,cam),night=roomIrradianceSources(project,room,cam,'evening');
 assert.deepEqual(day,roomIrradianceSources(project,room,cam,'day'));
 assert.equal(day.length,night.length);for(let i=0;i<day.length;i++){assert.deepEqual(day[i].position,night[i].position);assert.deepEqual(day[i].normal,night[i].normal);assert.equal(day[i].id,night[i].id);assert.equal(day[i].area,night[i].area);}
 assert.ok(night[0].strength<day[0].strength*.2);assert.equal(night[0].kind,'measured-window');
 assert.ok(!roomIrradianceSources({...project,room:{...project.room,features:[]}},room,cam,'evening').some(s=>s.kind==='measured-window'));
 const e=eveningLightingProfile({measuredWindow:true,roomView:true});assert.ok(e.sun<.3&&e.hemisphere>0.9);
});
test('camera exact unchanged, invalid mode rejected before capture',async()=>{
 const walkPose=initialWalkPose(project);assert.ok(walkPose);
 for(const opts of [{view:'walk',walkPose},{view:'room'},{view:'front'},{view:'overhead'}])assert.deepEqual(photographicCameraPose(project,{...opts,lightingMode:'evening'}),photographicCameraPose(project,{...opts,lightingMode:'day'}));
 assert.equal(validLightingMode('night'),false);await assert.rejects(renderDesignPreview(project,{lightingMode:'night'}),/Invalid concept lighting mode/);
});
