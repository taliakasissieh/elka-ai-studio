import test from 'node:test';
import assert from 'node:assert/strict';
import {planOptions} from './planner.mjs';
import {validate,estimate,bounds,interiorFor} from './model.mjs';
const brief={w:5000,d:4000,h:2700,style:'warm'};
const vec={0:[0,1],90:[1,0],180:[0,-1],270:[-1,0]};
const center=p=>{const b=bounds(p);return [b.x+b.w/2,b.z+b.d/2];};
const faces=(a,b)=>{const x=center(a),y=center(b),v=vec[a.rotation];return (y[0]-x[0])*v[0]+(y[1]-x[1])*v[1]>0};
function verify(opts,min){
 assert.equal(opts.length,3);assert.equal(new Set(opts.map(o=>o.review.topology)).size,3);
 for(const o of opts){assert.ok(o.project.pieces.length>=min);assert.deepEqual(validate(o.project),[]);assert.deepEqual(o.estimate,estimate(o.project));assert.ok(o.review.clearances.every(c=>c.meetsPlanningMinimum));assert.equal(o.review.factoryApproved,false);}
}
test('larger living rooms furnish actual seating, paired display, tables and circulation',()=>{
 const opts=planOptions({...brief,kind:'living'});verify(opts,7);
 const media=opts[0].project.pieces,corner=opts.find(o=>o.id==='corner').project.pieces;
 assert.equal(media.length,8);assert.ok(media.some(c=>c.type==='lounge-chair')&&media.some(c=>c.type==='console'));
 assert.equal(corner.filter(c=>c.type==='display').length,2);assert.ok(corner.some(c=>c.type==='sectional')&&corner.some(c=>c.type==='side-table')&&corner.some(c=>c.type==='lounge-chair'));
 assert.equal(opts[0].estimate.total,5727.2);assert.equal(opts[2].estimate.total,6735.52);assert.equal(corner.find(c=>c.type==='coffee-table').d,580);
});
test('bedroom alternatives include seated vanity, twin wardrobes, and correct headboard/workstation orientation',()=>{
 const opts=planOptions({...brief,kind:'bedroom'});verify(opts,6);
 const rest=opts.find(o=>o.id==='rest').project.pieces,storage=opts.find(o=>o.id==='storage').project.pieces,suite=opts.find(o=>o.id==='suite').project.pieces;
 for(const pieces of [rest,storage]){const vanity=pieces.find(c=>c.type==='vanity'),chair=pieces.find(c=>c.type==='chair');assert.ok(faces(vanity,chair)&&faces(chair,vanity));}
 assert.equal(rest.filter(c=>c.type==='wardrobe').length,1);assert.equal(storage.filter(c=>c.type==='wardrobe').length,2);
 const bed=suite.find(c=>c.type==='bed'),desk=suite.find(c=>c.type==='desk'),chair=suite.find(c=>c.type==='chair');assert.equal(bed.rotation,270);assert.equal(bounds(bed).x+bounds(bed).w,5000);assert.ok(faces(desk,chair)&&faces(chair,desk));assert.equal(suite.filter(c=>c.type==='bedside').length,2);
});
test('dressing variants have inward seated vanity and actual bench aisles, preserve no-drawer brief',()=>{
 const opts=planOptions({...brief,kind:'dressing'});verify(opts,7);
 for(const o of opts){const pieces=o.project.pieces,v=pieces.find(x=>x.type==='vanity'),chair=pieces.find(x=>x.type==='chair');assert.ok(faces(v,chair)&&faces(chair,v));assert.ok(pieces.some(x=>x.type==='bench'));assert.ok(pieces.filter(x=>x.type==='wardrobe').length>=3);}
 const dbl=opts.find(o=>o.id==='double');assert.deepEqual(dbl.review.clearances.map(c=>c.gapMm),[1175,1175]);
 const strict=planOptions({...brief,kind:'dressing',storageIntent:'hanging-shelves'});assert.ok(strict.length);
 for(const o of strict){assert.ok(o.project.pieces.map(interiorFor).filter(Boolean).every(i=>i.drawers===0));assert.ok(!o.project.pieces.some(c=>['dresser','vanity','chair','bench'].includes(c.type)));assert.ok(o.review.storage.shelves&&o.review.storage.longHanging);}
});
test('measured openings remain exact and actual richer rooms pass canonical validation',()=>{
 const features=[{id:'door',type:'door',wall:'west',offsetMm:0,widthMm:900,sillMm:0,heightMm:2100},{id:'window',type:'window',wall:'north',offsetMm:2000,widthMm:1500,sillMm:1000,heightMm:1100}];
 for(const kind of ['living','bedroom','dressing']){const opts=planOptions({...brief,kind,features});for(const o of opts){assert.deepEqual(o.project.room.features,features);assert.deepEqual(validate(o.project),[]);assert.deepEqual(o.estimate,estimate(o.project));}}
});
