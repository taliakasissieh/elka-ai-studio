import test from 'node:test';
import assert from 'node:assert/strict';
import {planOptions} from './planner.mjs';
import {validate,estimate,bounds,interiorFor} from './model.mjs';
const sample=[
 ['kitchen',5000,4000,2700,['fridge','oven-tower','island']],
 ['bedroom',5000,4000,2700,['bed','dresser','vanity','bench','chair']],
 ['living',5000,4200,2700,['sectional','media-wall','side-table','display','lounge-chair']],
 ['dining',4500,4500,2700,['dining-table','chair','sideboard','display']],
 ['dressing',4000,3300,2800,['wardrobe','shelving','vanity']],
 ['office',3800,3200,2700,['desk','chair','console']],
 ['entryway',3500,2500,2700,['console','bench','dresser','display']]
];
function verify(o,b){
 assert.deepEqual(o.project.room,{w:b.w,d:b.d,h:b.h});
 assert.deepEqual(validate(o.project),[]);
 assert.deepEqual(o.estimate,estimate(o.project));
 assert.equal(o.review.provisional,true);
 assert.equal(o.review.factoryApproved,false);
 assert.ok(o.review.clearances.every(c=>c.gapMm>=c.planningMinimumMm));
 assert.deepEqual(o.review.excludedItems,o.estimate.excludedItems||[]);
 if(o.estimate.excludedItems?.length)assert.equal(o.review.budgetScope,'priced-components-only');
 assert.equal(o.review.aboveBudgetJOD,Math.max(0,Math.round((o.estimate.total-b.budget)*100)/100));
}
test('seven professional full-room collections offer three truly composed editable alternatives',()=>{
 for(const [kind,w,d,h,expected] of sample){
   const b={kind,w,d,h,style:'luxury',budget:7000},opts=planOptions(b);
   assert.equal(opts.length,3,kind);
   assert.equal(new Set(opts.map(o=>o.review.topology)).size,3,kind);
   const actual=new Set(opts.flatMap(o=>o.project.pieces.map(p=>p.type)));
   for(const t of expected)assert.ok(actual.has(t),kind+' missing '+t);
   opts.forEach(o=>verify(o,b));
   if(kind==='kitchen'){
      assert.ok(opts.every(o=>o.project.pieces.some(p=>p.type==='fridge')&&o.project.pieces.some(p=>p.type==='oven-tower')));
      assert.ok(opts.every(o=>o.estimate.excludedItems.some(i=>i.type==='fridge')&&o.estimate.excludedItems.some(i=>i.type==='oven-tower')));
      const i=opts.find(o=>o.id==='island'),island=i.project.pieces.find(p=>p.type==='island'),box=bounds(island);
      const gaps={north:box.z,south:d-box.z-box.d,west:box.x,east:w-box.x-box.w};
      for(const p of i.project.pieces.filter(c=>c.type!=='wall'&&c.id!==island.id)){
        const o=bounds(p);if(o.x<box.x+box.w&&box.x<o.x+o.w){if(o.z+o.d<=box.z)gaps.north=Math.min(gaps.north,box.z-o.z-o.d);if(o.z>=box.z+box.d)gaps.south=Math.min(gaps.south,o.z-box.z-box.d);}
        if(o.z<box.z+box.d&&box.z<o.z+o.d){if(o.x+o.w<=box.x)gaps.west=Math.min(gaps.west,box.x-o.x-o.w);if(o.x>=box.x+box.w)gaps.east=Math.min(gaps.east,o.x-box.x-box.w);}
      }
      for(const c of i.review.clearances)assert.equal(c.gapMm,gaps[c.side]);
      assert.ok(gaps.north>=1100&&gaps.south>=1000&&gaps.west>=1000&&gaps.east>=1000);
   }
 }
});
test('entryway and smaller floor plans never return invalid, colliding or oversized options',()=>{
 for(const [kind] of sample)for(const w of [1000,2000,3200,3800,5000])for(const d of [1000,1800,2300,3600,4500]){
   const b={kind,w,d,h:2300,style:'warm',budget:2000};
   planOptions(b).forEach(o=>verify(o,b));
 }
 assert.equal(planOptions({kind:'entryway',w:1000,d:1000,h:1800,style:'warm'}).length,0);
});
test('wardrobe no-drawer intent remains exact even with richer dressing furniture',()=>{
 const b={kind:'dressing',w:4000,d:3300,h:2800,style:'luxury',budget:4000,storageIntent:'hanging-shelves'};
 for(const o of planOptions(b)){
   assert.equal(o.review.storage.drawers,0);
   assert.ok(o.review.storage.longHanging>0&&o.review.storage.shelves>0);
   assert.ok(!o.project.pieces.some(p=>p.type==='dresser'||p.type==='vanity'));
   assert.ok(o.project.pieces.map(interiorFor).filter(Boolean).every(i=>i.drawers===0));
 }
});
