import test from 'node:test';
import assert from 'node:assert/strict';
import {planOptions} from './planner.mjs';
import {estimate,bom,validate,interiorFor} from './model.mjs';
const brief={w:5000,d:4000,h:2700,style:'luxury'};
test('legacy-inspired luxury kitchen is a real complete composition of coordinated taller cabinetry and priced materials',()=>{
 const opts=planOptions({...brief,kind:'kitchen'});assert.equal(opts.length,3);
 const o=opts[0],p=o.project;assert.equal(o.id,'island');assert.equal(o.estimate.total,5760.34);assert.equal(p.pieces.length,17);
 const upper=p.pieces.filter(c=>c.type==='wall'),tall=p.pieces.filter(c=>['tall','oven-tower'].includes(c.type));assert.ok(upper.length>=5&&tall.length>=2);
 assert.ok(upper.every(c=>c.y+c.h===2500));
 const dishwasher=p.pieces.find(c=>c.type==='dishwasher'),dwUpper=upper.find(c=>c.x===dishwasher.x&&c.z===dishwasher.z&&c.w===dishwasher.w);assert.ok(dwUpper);assert.equal(dwUpper.h,1050);const hob=p.pieces.find(c=>c.type==='hob-base');assert.ok(!upper.some(c=>c.x===hob.x&&c.z===hob.z));assert.ok(tall.every(c=>c.h===2500&&c.finish==='walnut'));
 assert.ok(upper.some(c=>c.finish==='white'&&interiorFor(c).front==='hinged'));assert.ok(upper.some(c=>c.finish==='walnut'&&interiorFor(c).front==='glass'));
 const i=p.pieces.find(c=>c.type==='island');assert.equal(i.finish,'charcoal');assert.equal(i.worktop.material,'granite');assert.ok(p.pieces.filter(c=>c.worktop&&c.type!=='island').every(c=>c.worktop.material==='quartz'));
 assert.ok(['hob-base','sink','fridge','dishwasher','oven-tower'].every(t=>p.pieces.some(c=>c.type===t)));assert.ok(o.review.clearances.every(c=>c.meetsPlanningMinimum));
 for(const q of opts){assert.deepEqual(validate(q.project),[]);assert.deepEqual(q.estimate,estimate(q.project));const m=bom(q.project);assert.equal(m.status,'PRELIMINARY_NOT_FOR_PRODUCTION');assert.equal(m.nativeImportVerified,false);}
 const m=bom(p),side=m.panels.find(x=>x.pieceId===upper[0].id&&x.part==='side-left');assert.equal(side.h,1050);
});
test('luxury living model frames media wall with real display furniture and warm upholstery',()=>{
 const o=planOptions({...brief,kind:'living',d:4200})[0],p=o.project;assert.equal(p.pieces.length,9);assert.equal(o.estimate.total,6653.32);
 const display=p.pieces.filter(c=>c.type==='display'),media=p.pieces.find(c=>c.type==='media-wall');assert.equal(display.length,2);assert.ok(display.every(c=>c.h===media.h&&c.finish==='walnut'));assert.equal(media.finish,'charcoal');assert.deepEqual([media.w,media.h,media.d],[2800,2500,420]);assert.ok(display.every(c=>c.w===900&&c.interior?.front==='glass'&&c.interior.shelves===4));assert.equal(p.pieces.find(c=>c.type==='sofa').w,2400);assert.ok(p.pieces.filter(c=>['sofa','lounge-chair'].includes(c.type)).every(c=>c.finish==='sand'));assert.deepEqual(validate(p),[]);assert.deepEqual(o.estimate,estimate(p));assert.equal(bom(p).nativeImportVerified,false);
});
