import {test} from 'node:test';import assert from 'node:assert/strict';
import {planOptions} from './planner.mjs';import {planNotchedOptions} from './notch-planner.mjs';import {bounds,validate,estimate,interiorFor} from './model.mjs';import {reviewProject} from './review.mjs';
const b={kind:'bedroom',style:'warm',w:5500,d:4500,h:2700};
const vectors={0:[0,1],90:[1,0],180:[0,-1],270:[-1,0]},centre=p=>{const a=bounds(p);return [a.x+a.w/2,a.z+a.d/2];},faces=(p,q)=>{const a=centre(p),c=centre(q),v=vectors[p.rotation];return (c[0]-a[0])*v[0]+(c[1]-a[1])*v[1]>0;};
const check=(brief,options)=>{for(const o of options){assert.deepEqual(validate(o.project),[]);assert.deepEqual(estimate(o.project),o.estimate);assert.ok(o.review.clearances.every(c=>c.meetsPlanningMinimum));const r=reviewProject(o.project);assert.equal(r.counts.errors,0);assert.equal(r.counts.warnings,0);assert.deepEqual(o.project.room,{w:brief.w,d:brief.d,h:brief.h,...(brief.features?{features:brief.features}:{}),...(brief.columns?{columns:brief.columns}:{}),...(brief.notch?{notch:brief.notch}:{})});}return options;};
test('roomy warm suite actual wardrobe and work plan, two distinct complete bedroom layouts',()=>{
 const o=check(b,planOptions(b));assert.deepEqual(o.map(x=>x.id),['rest','storage','suite']);assert.deepEqual(o.map(x=>x.project.pieces.length),[8,8,8]);assert.deepEqual(o.map(x=>x.estimate.total),[6099.73,6541.17,5742.23]);
 for(const x of o){assert.equal(x.project.pieces.find(c=>c.type==='bed').w,2100);assert.equal(x.project.pieces.filter(c=>c.type==='bedside').length,2);assert.ok(x.project.pieces.some(c=>c.type==='wardrobe'));const seat=x.project.pieces.find(c=>c.type==='chair'),surface=x.project.pieces.find(c=>['vanity','desk'].includes(c.type));assert.ok(faces(seat,surface)&&faces(surface,seat));assert.equal(x.review.fullBudgetFitKnown,false);}
 assert.deepEqual(o[1].project.pieces.filter(c=>c.type==='wardrobe').map(c=>interiorFor(c).hanging),['long','short']);assert.ok(o[2].project.pieces.some(c=>c.type==='desk'));assert.ok(o[2].project.pieces.some(c=>c.type==='bench'));
});
test('room-size and style variants, actual priced alternatives do not certify complete room',()=>{
 for(const style of ['warm','minimal'])for(const [w,d,h] of [[5500,4500,2300],[5500,4500,2700],[6000,5000,2800],[7200,5500,3000]]){const x={...b,style,w,d,h};assert.equal(check(x,planOptions(x)).length,3);}
 const low={...b,budget:4800},o=check(low,planOptions(low));assert.ok(o.some(x=>x.review.simplerPricedAlternative&&x.estimate.total<=4800));assert.ok(o.every(x=>x.review.fullBudgetFitKnown===false));
});
test('measured constrained rectangle and L-notch produce only actual valid room options',()=>{
 const measured={...b,features:[{id:'door',type:'door',wall:'north',offsetMm:2150,widthMm:900,sillMm:0,heightMm:2100}],columns:[{id:'col',x:2400,z:1500,w:400,d:400}]};const o=check(measured,planOptions(measured));assert.ok(o.length>0&&o.length<3);
 const notch={...b,w:7000,d:5500,notch:{corner:'north-west',w:1500,d:1500}};assert.equal(check(notch,planNotchedOptions(notch)).length,3);
});
