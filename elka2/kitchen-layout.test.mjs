import test from 'node:test';
import assert from 'node:assert/strict';
import {planOptions} from './planner.mjs';
import {validate,estimate,bounds,worktopPlan} from './model.mjs';
const brief={kind:'kitchen',w:5000,d:4000,h:2700,style:'warm'};
const floor=p=>p.pieces.filter(c=>c.type!=='wall');
const overlap=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.z<b.z+b.d&&b.z<a.z+a.d;
test('screenshot room recommends full L/island composition and two complete genuine alternatives',()=>{
 const options=planOptions(brief);
 assert.deepEqual(options.map(o=>o.id),['island','u-shape','galley']);
 assert.equal(options[0].review.recommended,true);
 assert.equal(options.filter(o=>o.review.recommended).length,1);
 for(const o of options){
  const p=o.project,fs=floor(p);
  assert.deepEqual(p.room,{w:5000,d:4000,h:2700});
  assert.deepEqual(validate(p),[]);
  assert.deepEqual(o.estimate,estimate(p));
  assert.ok(p.pieces.length>=16&&fs.length>=10&&p.pieces.filter(c=>c.type==='wall').length>=4);
  for(const t of ['fridge','oven-tower','hob-base','dishwasher','sink','tall'])assert.equal(p.pieces.filter(c=>c.type===t).length>=1,true,o.id+' '+t);
  for(const t of ['fridge','oven-tower','hob-base','dishwasher'])assert.ok(o.estimate.excludedItems.some(c=>c.type===t));
  assert.equal(o.review.budgetScope,'priced-components-only');
  const hob=fs.find(c=>c.type==='hob-base'),hb=bounds(hob);
  assert.ok(worktopPlan(hob).cutout);
  assert.ok(!p.pieces.some(c=>c.type==='wall'&&overlap(hb,bounds(c))));
  // Actual 600 mm landing units on both sides of cooktop (orientation aware).
  const sides=fs.filter(c=>c.type==='base'&&c.rotation===hob.rotation&&c.w>=600).map(bounds);
  if(hob.rotation===90||hob.rotation===270){assert.ok(sides.some(c=>c.x===hb.x&&c.z+c.d===hb.z));assert.ok(sides.some(c=>c.x===hb.x&&hb.z+hb.d===c.z));}
  else{assert.ok(sides.some(c=>c.z===hb.z&&c.x+c.w===hb.x));assert.ok(sides.some(c=>c.z===hb.z&&hb.x+hb.w===c.x));}
  const dish=fs.find(c=>c.type==='dishwasher'),sink=fs.find(c=>c.type==='sink');
  assert.equal(dish.x,sink.x+sink.w);
  assert.equal(dish.z,sink.z);
  assert.ok(fs.filter(c=>c.z===0).reduce((n,c)=>n+bounds(c).w,0)>=3500);
  assert.ok(o.review.clearances.every(c=>c.gapMm>=c.planningMinimumMm));
 }
 const i=options[0].project.pieces.find(c=>c.type==='island');assert.ok(i.w>=1800);
 assert.ok(options[0].project.pieces.some(c=>c.rotation===90));
 assert.ok(options[1].project.pieces.some(c=>c.rotation===90)&&options[1].project.pieces.some(c=>c.rotation===270));
 assert.ok(options[2].project.pieces.some(c=>c.rotation===180));
});
test('tight budget shows actual gap and lower priced alternative without pretending full appliance budget',()=>{
 const options=planOptions({...brief,budget:2000});
 assert.ok(options.some(o=>o.id==='wall')); 
 for(const o of options)assert.equal(o.review.aboveBudgetJOD,Math.max(0,Math.round((o.estimate.total-2000)*100)/100));
 assert.ok(options.find(o=>o.id==='wall').estimate.total<options[0].estimate.total);
 const normal=planOptions({...brief,budget:7000});assert.equal(normal[0].id,'island');
});
