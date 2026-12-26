import {test} from 'node:test';import assert from 'node:assert/strict';
import {critiqueDesign,compareDesigns} from './design-critique.mjs';
import {planOptions} from './planner.mjs';
import {estimate,newProject,applyEdit,validate,bom,drawerOpeningHeightsFor} from './model.mjs';
import {projectRevision} from './ai.mjs';
const plans=(kind,w,d)=>planOptions({kind,w,d,h:2700,style:'luxury'});
test('actual kitchen layout alternatives report full measurable programme and priced scope, without trusting candidate metadata',()=>{
 const options=plans('kitchen',5000,4000);assert.equal(options.length,3);
 const revisions=options.map(o=>projectRevision(o.project)),quotes=options.map(o=>estimate(o.project)),boms=options.map(o=>bom(o.project));
 const r=compareDesigns(options,{budgetJOD:4500,requirements:[{metric:'washingZones',min:1},{metric:'cookingZones',min:1},{metric:'refrigeratorAllowances',min:1},{metric:'prepRunMm',min:600}]});
 assert.equal(r.pairs.length,3);assert.equal(r.allDistinctSpatialPlans,true);
 assert.ok(r.options.some(o=>o.critique.mandatorySatisfied));
 for(const [i,o] of r.options.entries()){
  const c=o.critique;assert.equal(c.hardValid,true);assert.equal(c.pricing.pricedSubtotalJOD,quotes[i].total);assert.equal(c.pricing.fullBudgetFitKnown,false);assert.equal(c.aesthetics.score,null);
  assert.equal(c.pricing.overTargetJOD,Math.max(0,Math.round((quotes[i].total-4500)*100)/100));
  assert.equal(c.access.verifiedConnectedRoute,false);assert.equal(projectRevision(options[i].project),revisions[i]);assert.deepEqual(bom(options[i].project),boms[i]);
 }
});
test('actual formal dining options distinguish function, six seat requirement and rear clearance; reversed valid chair is not a seat',()=>{
 const options=plans('dining',4500,4500),r=compareDesigns(options,{requirements:[{metric:'tableFacingSeats',min:6}]});
 assert.deepEqual(r.options.map(o=>o.critique.programme.metrics.tableFacingSeats),[4,6,6]);assert.deepEqual(r.options.map(o=>o.critique.mandatorySatisfied),[false,true,true]);
 assert.ok(r.options.every(o=>o.critique.access.dining.tables[0].rearBelowTargetCount===0));
 const changed=structuredClone(options[2].project);changed.pieces[1].rotation=180;assert.deepEqual(validate(changed),[]);
 const c=critiqueDesign(changed,{requirements:[{metric:'tableFacingSeats',min:6}]});
 assert.equal(c.hardValid,true);assert.equal(c.mandatorySatisfied,false);assert.equal(c.programme.metrics.tableFacingSeats,5);
});
test('recolour and ID changes are not distinct spatial proposals; invalid or different site alternatives not comparable',()=>{
 const start=plans('living',5000,4200)[0],p=start.project;
 const recolour=structuredClone(p);recolour.id='other-id';recolour.pieces.forEach((c,i)=>{c.id='changed-'+i;c.finish='white'});
 assert.deepEqual(validate(recolour),[]);const duplicate={id:'colour',project:recolour};
 const r=compareDesigns([start,duplicate]);assert.equal(r.allDistinctSpatialPlans,false);assert.equal(r.pairs[0].distinction,'same-spatial-layout');
 const bad=structuredClone(p);bad.pieces[0].x=-10;const invalid=critiqueDesign(bad,{requirements:[{metric:'coffeeTables',min:1}]});
 assert.equal(invalid.hardValid,false);assert.equal(invalid.requirements[0].notEvaluated,true);
 const bigger=structuredClone(p);bigger.room.w+=100;assert.equal(compareDesigns([start,{id:'bigger',project:bigger}]).pairs[0].distinction,'not-comparable');
});
test('wardrobe no-drawers and long hanging constraints are exact; custom position supplier quote remains unknown',()=>{
 const p=applyEdit({...newProject('wardrobe'),pieces:[]},{op:'add',piece:{type:'wardrobe',id:'custom-wardrobe',w:1200,d:600,h:2400,x:0,z:0,rotation:0,finish:'walnut',interior:{front:'open',shelves:2,drawers:0,hanging:'long',panelMm:18},shelfHeightsMm:[1700,2000]}});
 const r=critiqueDesign(p,{budgetJOD:5000,requirements:[{metric:'drawers',max:0},{metric:'longHangingBays',min:1},{metric:'shelves',min:2}]});
 assert.equal(r.hardValid,true);assert.equal(r.mandatorySatisfied,true);assert.equal(r.pricing.pricedSubtotalWithinTarget,true);assert.equal(r.pricing.fullBudgetFitKnown,false);
 assert.ok(r.pricing.unquoted.some(x=>x.code==='unquotedShelfPositions'));assert.equal(r.programme.metrics.shelves,2);assert.throws(()=>critiqueDesign(p,{requirements:[{metric:'fakeBeauty',min:10}]}));
});
test('actual office arrangement counts paired workstations and concept drawers',()=>{
 const options=plans('office',4000,3500),r=compareDesigns(options,{requirements:[{metric:'pairedWorkstations',min:2}]});
 assert.deepEqual(r.options.map(o=>o.critique.programme.metrics.pairedWorkstations),[1,1,2]);
 assert.deepEqual(r.options.map(o=>o.critique.mandatorySatisfied),[false,false,true]);
 assert.ok(r.options.every(o=>o.critique.programme.metrics.drawers>=3));
});
test('same room and outer geometry distinguishes actual shelf, rail and worktop configurations without advertising a different spatial layout',()=>{
 const base=applyEdit({...newProject('wardrobe'),pieces:[]},{op:'add',piece:{type:'wardrobe',id:'w',w:1200,d:600,h:2400,x:0,z:0,rotation:0,finish:'walnut',interior:{front:'open',shelves:2,drawers:0,hanging:'short',panelMm:18}}});
 const compare=(a,b)=>compareDesigns([{id:'base',project:a},{id:'variant',project:b}]).pairs[0];
 const thick=applyEdit(base,{op:'update',id:'w',patch:{shelfThicknessMm:36}});
 assert.equal(compare(base,thick).distinction,'same-layout-different-configuration');assert.equal(compare(base,thick).distinctSpatialPlan,false);
 const explicit={...base,pieces:base.pieces.map(p=>({...p,shelfThicknessMm:18}))};
 assert.deepEqual(validate(explicit),[]);assert.equal(compare(base,explicit).distinction,'same-spatial-layout');
 const rail=applyEdit(base,{op:'update',id:'w',patch:{railHeightMm:940}});
 assert.equal(compare(base,rail).distinction,'same-layout-different-configuration');assert.equal(compare(base,rail).distinctSpatialPlan,false);
 const kitchen=newProject('kitchen'),id=kitchen.pieces.find(p=>p.type==='base').id;
 const slab=applyEdit(kitchen,{op:'update',id,patch:{worktop:{thicknessMm:40}}});
 assert.equal(compare(kitchen,slab).distinction,'same-layout-different-configuration');assert.equal(compare(kitchen,slab).distinctSpatialPlan,false);
 const color=applyEdit(kitchen,{op:'update',id,patch:{finish:'white',worktop:{material:'granite'}}});
 assert.equal(compare(kitchen,color).distinction,'same-spatial-layout');
});
test('references on a measured inner return are part of exact site identity for design comparison',()=>{
 const room={w:5000,d:4000,h:2700,notch:{corner:'north-west',w:1500,d:1200},features:[{id:'ret-window',type:'window',wall:'notch-horizontal',offsetMm:200,widthMm:600,sillMm:950,heightMm:1100}]};
 const base={...newProject('custom'),room,pieces:[]};
 assert.deepEqual(validate(base),[]);
 const same={...structuredClone(base),id:'other-room',room:{...structuredClone(room),features:room.features.map(x=>({...x,id:'different-id'}))}};
 assert.equal(compareDesigns([{id:'base',project:base},{id:'same',project:same}]).pairs[0].distinction,'same-spatial-layout');
 const moved=structuredClone(same);moved.room.features[0].offsetMm=300;
 assert.deepEqual(validate(moved),[]);
 assert.equal(compareDesigns([{id:'base',project:base},{id:'moved',project:moved}]).pairs[0].distinction,'not-comparable');
});

test('a genuine altered drawer opening is an exact same-layout physical configuration, not new spatial plan',()=>{
 let p=newProject('custom');p=applyEdit(p,{op:'add',piece:{id:'test-drawer',type:'drawer',x:0,z:0,finish:'oak'}});
 const original=p.pieces[0],openings=drawerOpeningHeightsFor(original).slice();openings[0]-=20;openings[1]+=20;
 const q=applyEdit(p,{op:'update',id:original.id,patch:{drawerOpeningHeightsMm:openings}});
 const r=compareDesigns([{id:'a',project:p},{id:'b',project:q}]);
 assert.equal(r.pairs[0].distinction,'same-layout-different-configuration');
 assert.equal(r.pairs[0].distinctSpatialPlan,false);
});
