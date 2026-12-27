import test from 'node:test';import assert from 'node:assert/strict';import {newProject,applyEdit,estimate} from './model.mjs';import {reviewProject} from './review.mjs';
test('actual concept island clearances and budget',()=>{const p=newProject('kitchen'),initial=JSON.stringify(p),r=reviewProject(p,2000);assert.deepEqual(r.clearances.map(c=>c.mm),[1200,1300,1450,1750]);assert.equal(r.estimate.total,estimate(p).total);assert.equal(r.checks.find(c=>c.code==='BUDGET_OVER').gapJOD,r.estimate.total-2000);const island=p.pieces.find(x=>x.type==='island');const q=applyEdit(p,{op:'update',id:island.id,patch:{z:1400}});assert.ok(reviewProject(q).checks.some(c=>c.code==='ISLAND_CLEARANCE'&&c.valueMm===800&&c.severity==='warning'));assert.equal(JSON.stringify(p),initial);});
test('reserved zone overlap and invalid data safe',()=>{const p=newProject('kitchen'),r=reviewProject(p,null,{obstacles:[{x:1450,z:1800,w:100,d:100,h:100}]});assert.ok(r.checks.some(c=>c.code==='SITE_ZONE_COLLISION'));assert.ok(reviewProject(p,null,{obstacles:[{x:-1}]}).checks.some(x=>x.code==='INVALID_SITE_ZONE'));assert.ok(reviewProject(null).checks.some(x=>x.code==='INVALID_MODEL'));});

test('actual bed access ignores adjacent bedside cabinets at the head and measures the occupied sleeping zone, rotation included',()=>{
 let p=newProject('custom');
 p=applyEdit(p,{op:'add',piece:{id:'bed',type:'bed',x:1550,z:0}});
 p=applyEdit(p,{op:'add',piece:{id:'night',type:'bedside',x:1000,z:0}});
 p=applyEdit(p,{op:'add',piece:{id:'obstruction',type:'side-table',x:1050,z:1000}});
 const a=reviewProject(p);const left=a.clearances.find(c=>c.pieceId==='bed'&&c.direction==='west');
 assert.equal(left.mm,0);assert.equal(left.nearestId,'obstruction');
 assert.ok(a.checks.some(c=>c.code==='BED_SIDE_ACCESS'&&c.nearestId==='obstruction'));
 const q=applyEdit(p,{op:'remove',id:'obstruction'});assert.equal(reviewProject(q).clearances.find(c=>c.pieceId==='bed'&&c.direction==='west').mm,1550);
 let rot=newProject('custom');rot=applyEdit(rot,{op:'add',piece:{id:'bed',type:'bed',x:0,z:1050,rotation:90}});
 rot=applyEdit(rot,{op:'add',piece:{id:'obstruction',type:'side-table',x:1000,z:2950}});
 assert.equal(reviewProject(rot).clearances.find(c=>c.pieceId==='bed'&&c.direction==='south').mm,0);
});
test('wardrobe and seating front directions use rotated actual footprints, not nominal clearance',()=>{
 let p=newProject('custom');
 p=applyEdit(p,{op:'add',piece:{id:'wardrobe',type:'wardrobe',x:0,z:1000,rotation:90}});
 p=applyEdit(p,{op:'add',piece:{id:'bench',type:'bench',x:1100,z:1000,rotation:90}});
 p=applyEdit(p,{op:'add',piece:{id:'sofa',type:'sofa',x:2000,z:2800,rotation:180}});
 p=applyEdit(p,{op:'add',piece:{id:'coffee',type:'coffee-table',x:2400,z:1950}});
 const r=reviewProject(p);
 assert.ok(r.checks.some(c=>c.code==='WARDROBE_FRONT_ACCESS'&&c.direction==='east'&&c.valueMm===500));
 assert.ok(r.checks.some(c=>c.code==='SEATING_FRONT_ACCESS'&&c.direction==='north'&&c.valueMm===230));
 assert.equal(r.estimate.total,estimate(p).total);
});

test('requested cabinet lighting makes budget scope incomplete without inventing prices or factory hardware',()=>{
 const p=newProject('wardrobe'),id=p.pieces.find(p=>p.type==='wardrobe').id,baseline=estimate(p),q=applyEdit(p,{op:'update',id,patch:{lighting:'vertical-led'}}),r=reviewProject(q,baseline.total+100);
 assert.equal(r.estimate.total,baseline.total);assert.equal(r.estimate.unquotedLighting.length,1);
 assert.ok(r.checks.some(c=>c.code==='UNQUOTED_CABINET_LIGHTING'&&/unquoted/i.test(c.detail)));
 assert.ok(r.checks.some(c=>c.code==='BUDGET_INCOMPLETE'&&c.completePrice===false));assert.ok(!r.checks.some(c=>c.code==='BUDGET_WITHIN'));
 const lower=reviewProject(q,baseline.total-100);assert.equal(lower.checks.find(c=>c.code==='BUDGET_OVER').completePrice,false);
 const off=applyEdit(q,{op:'update',id,patch:{lighting:'none'}});assert.deepEqual(estimate(off),baseline);assert.ok(reviewProject(off,baseline.total+100).checks.some(c=>c.code==='BUDGET_WITHIN'));
});

test('bedroom and media review distinguish furniture price from unquoted illustrated furnishings',()=>{
 const bed=newProject('bedroom'),living=newProject('living');
 const br=reviewProject(bed,100000),lr=reviewProject(living,100000);
 assert.deepEqual(br.estimate,estimate(bed));assert.deepEqual(lr.estimate,estimate(living));
 assert.ok(br.checks.some(c=>c.code==='BEDDING_NOT_QUOTED'&&/staging only/i.test(c.detail)));
 assert.ok(!br.checks.some(c=>c.code==='SCREEN_SUPPLY_EXCLUDED'));
 assert.ok(lr.checks.some(c=>c.code==='SCREEN_SUPPLY_EXCLUDED'&&/screen supply is excluded/i.test(c.detail)&&/illustrative, not editable furniture or manufacturing data/i.test(c.detail)));
 assert.ok(br.checks.some(c=>c.code==='BUDGET_WITHIN'&&/priced furniture scope within target; full furnished room is not quoted/.test(c.detail)));
 assert.ok(lr.checks.some(c=>c.code==='BUDGET_WITHIN'&&/محتويات الغرفة غير مسعّرة بالكامل/.test(c.detailAr)));
});

test('living media storage front clearance uses the actual rotated footprint and flags manual shortfalls',()=>{
 let p=newProject('custom');p={...p,kind:'living'};
 p=applyEdit(p,{op:'add',piece:{id:'media',type:'media-wall',x:2000,z:3580,w:2600,d:420,h:2300,rotation:180,finish:'walnut'}});
 p=applyEdit(p,{op:'add',piece:{id:'table',type:'coffee-table',x:2450,z:2350,w:1200,d:620,h:380,rotation:0,finish:'oak'}});
 const a=reviewProject(p),gap=a.clearances.find(c=>c.pieceId==='media');
 assert.equal(gap.code,'STORAGE_FRONT_ACCESS');assert.equal(gap.direction,'north');assert.equal(gap.mm,610);
 assert.ok(a.checks.some(c=>c.code==='STORAGE_FRONT_ACCESS'&&c.thresholdMm===800&&c.valueMm===610));
 const repaired=applyEdit(p,{op:'update',id:'table',patch:{z:2000}});
 assert.equal(reviewProject(repaired).clearances.find(c=>c.pieceId==='media').mm,960);
 assert.ok(!reviewProject(repaired).checks.some(c=>c.code==='STORAGE_FRONT_ACCESS'));
});
