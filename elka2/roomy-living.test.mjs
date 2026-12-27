import {test} from 'node:test';import assert from 'node:assert/strict';
import {planOptions} from './planner.mjs';import {planNotchedOptions} from './notch-planner.mjs';import {validate,estimate,bounds,interiorFor} from './model.mjs';import {reviewProject} from './review.mjs';
const b={kind:'living',style:'warm',w:6000,d:5000,h:2700};
function check(brief,options){for(const o of options){assert.deepEqual(validate(o.project),[]);assert.deepEqual(estimate(o.project),o.estimate);assert.ok(o.review.clearances.every(c=>c.meetsPlanningMinimum));const r=reviewProject(o.project);assert.equal(r.counts.errors,0);assert.equal(r.counts.warnings,0);assert.deepEqual(o.project.room,{w:brief.w,d:brief.d,h:brief.h,...(brief.features?{features:brief.features}:{}),...(brief.columns?{columns:brief.columns}:{}),...(brief.notch?{notch:brief.notch}:{})});}return options;}
test('three distinct full-room warm living programmes with real seating/storage and actual geometry',()=>{
 const o=check(b,planOptions(b));assert.deepEqual(o.map(x=>x.id),['media','conversation','corner']);assert.deepEqual(o.map(x=>x.project.pieces.length),[9,9,8]);assert.deepEqual(o.map(x=>x.estimate.total),[8079.92,7263.69,8128.17]);
 const [media,talk,corner]=o.map(x=>x.project.pieces);assert.equal(media.filter(c=>c.type==='lounge-chair').length,2);assert.equal(media.find(c=>c.type==='sofa').w,3000);assert.equal(media.filter(c=>c.type==='display'&&interiorFor(c).front==='glass').length,2);
 assert.equal(talk.filter(c=>c.type==='sofa').length,2);assert.ok(!talk.some(c=>['tv','media-wall'].includes(c.type)));assert.ok(talk.some(c=>c.type==='sideboard')&&talk.some(c=>c.type==='display'));const sofas=talk.filter(c=>c.type==='sofa');assert.deepEqual(sofas.map(x=>x.rotation),[0,180]);assert.ok(bounds(sofas[0]).z<bounds(sofas[1]).z);
 assert.equal(corner.find(c=>c.type==='sectional').w,3500);assert.ok(corner.some(c=>c.type==='lounge-chair')&&corner.some(c=>c.type==='side-table'));assert.ok(o.every(x=>x.review.fullBudgetFitKnown===false));
});
test('room-size and style variants, actual priced alternatives and unknown full budget',()=>{
 for(const style of ['warm','minimal'])for(const [w,d,h] of [[5600,4800,2400],[6000,5000,2700],[7000,6000,3000]]){const x={...b,style,w,d,h};assert.equal(check(x,planOptions(x)).length,3);}
 const low={...b,budget:6500},o=check(low,planOptions(low));assert.ok(o.some(x=>x.review.simplerPricedAlternative&&x.estimate.total<=6500));assert.ok(o.every(x=>x.review.fullBudgetFitKnown===false));
});
test('measured room and actual notch preserve obstacles and only clean geometry',()=>{
 const x={...b,features:[{id:'door',type:'door',wall:'north',offsetMm:2500,widthMm:900,sillMm:0,heightMm:2100}],columns:[{id:'col',x:2500,z:1500,w:400,d:400}]};const o=check(x,planOptions(x));assert.ok(o.length);
 const n={...b,w:7200,d:6000,notch:{corner:'north-west',w:1500,d:1500}};assert.ok(check(n,planNotchedOptions(n)).length);
});
