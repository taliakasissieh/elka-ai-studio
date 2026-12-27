import {test} from 'node:test';import assert from 'node:assert/strict';
import {planOptions} from './planner.mjs';import {planNotchedOptions} from './notch-planner.mjs';import {validate,estimate,bounds,worktopFor} from './model.mjs';import {reviewProject} from './review.mjs';
const b={kind:'laundry',style:'warm',w:5000,d:4000,h:2700};
function check(brief,options){for(const o of options){const p=o.project;assert.deepEqual(validate(p),[]);assert.deepEqual(estimate(p),o.estimate);assert.ok(o.review.clearances.every(c=>c.meetsPlanningMinimum&&c.gapMm>=900));const r=reviewProject(p);assert.equal(r.counts.errors,0);assert.ok(!r.checks.some(c=>c.severity==='warning'&&!['LAUNDRY_APPLIANCE_SERVICES_UNVERIFIED','EXCLUDED_APPLIANCES'].includes(c.code)));assert.deepEqual(p.room,{w:brief.w,d:brief.d,h:brief.h,...(brief.features?{features:brief.features}:{}),...(brief.columns?{columns:brief.columns}:{}),...(brief.notch?{notch:brief.notch}:{}),...(brief.utilities?{utilities:brief.utilities}:{})});
 assert.equal(p.pieces.filter(c=>c.type==='washer-space'&&(c.y??0)===0).length,1);assert.equal(p.pieces.filter(c=>c.type==='dryer-space'&&(c.y??0)===0).length,1);assert.equal(p.pieces.filter(c=>c.type==='sink').length,1);
 assert.deepEqual(o.estimate.excludedItems.map(x=>x.type).sort(),['dryer-space','washer-space']);assert.notEqual(o.review.withinBudget,true);
 if(o.review.roomyLaundry){let max=0;const groups=new Map();for(const c of p.pieces.filter(c=>['base','drawer'].includes(c.type))){const x=bounds(c),v=c.rotation%180!==0,t=worktopFor(c);const key=JSON.stringify([c.rotation,v?x.x:x.z,v?x.w:x.d,c.h,t]);const a=groups.get(key)??[];a.push([v?x.z:x.x,v?x.z+x.d:x.x+x.w]);groups.set(key,a);}
 for(const a of groups.values()){let span=null;for(const [s,e] of a.sort((x,y)=>x[0]-y[0])){if(!span||s>span[1])span=[s,e];else span[1]=Math.max(span[1],e);max=Math.max(max,span[1]-span[0]);}}assert.equal(max,o.review.foldingRunMm);
 }
 }return options;}
test('actual roomy laundry linear, opposing and L folding programmes with actual continuous worktops',()=>{
 const o=check(b,planOptions(b));assert.deepEqual(o.map(x=>x.id),['laundry-linear','laundry-parallel','laundry-corner']);assert.deepEqual(o.map(x=>x.project.pieces.length),[11,14,11]);assert.deepEqual(o.map(x=>x.estimate.total),[2246.49,3289.1,2293.42]);assert.deepEqual(o.map(x=>x.review.foldingRunMm),[2300,2400,2400]);
});
test('range of sizes/styles, low and partial budgets actual simpler options, full price unknown',()=>{
 for(const style of ['warm','minimal','luxury'])for(const [w,d,h] of [[4700,3300,2300],[5000,4000,2700],[6200,4500,2800]]){const x={...b,style,w,d,h};assert.equal(check(x,planOptions(x)).length,3);}
 for(const budget of [1500,2500]){const x={...b,budget},o=check(x,planOptions(x));assert.ok(o.some(x=>x.review.simplerPricedAlternative&&x.estimate.total<=budget));assert.ok(o.every(x=>x.review.fullBudgetFitKnown===false));assert.equal(o[0].review.pricedSubtotalWithinTarget,true);}
 const old={...b,w:3500,d:2700};assert.deepEqual(planOptions(old).map(o=>o.estimate.total),[1226.7,1386.5,1413.8]);
});
test('measured doorway, column and notched-room openings/utilities stay exact; verified subset only',()=>{
 const x={...b,features:[{id:'door',type:'door',wall:'south',offsetMm:2000,widthMm:900,sillMm:0,heightMm:2100}],columns:[{id:'col',x:2500,z:1500,w:400,d:400}]};assert.equal(check(x,planOptions(x)).length,3);
 const n={...b,w:6000,d:4500,notch:{corner:'north-west',w:1500,d:1500},utilities:[{id:'water',type:'water',wall:'south',offsetMm:2500,heightMm:450}]};assert.ok(check(n,planNotchedOptions(n)).length);
});
