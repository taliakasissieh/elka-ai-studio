import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom,bounds,platformBedPlan} from './model.mjs';
import {reviewProject} from './review.mjs';
import {prepareCritiqueComparison,critiqueCopy} from './design-critique-ui.mjs';
const dirs={0:['west','east','south'],90:['south','north','east'],180:['east','west','north'],270:['north','south','west']};
test('actual platform bed independently reviews both sleeping-side and foot clearances in every cardinal orientation, explicit excluded supply',()=>{
 for(const rotation of [0,90,180,270]){
  const empty={...newProject('custom'),room:{w:5500,d:5500,h:2700},pieces:[]},base=applyEdit(empty,{op:'add',piece:{id:'platform',type:'platform-bed',x:1600,z:1600,w:1900,d:2100,h:520,rotation,finish:'oak'}}),b=bounds(base.pieces[0]),[left,right,foot]=dirs[rotation];
  function block(dir,gap,id){switch(dir){case 'south':return {id,x:b.x+Math.floor(b.w/2)-100,z:b.z+b.d+gap,w:200,d:200};case 'north':return {id,x:b.x+Math.floor(b.w/2)-100,z:b.z-gap-200,w:200,d:200};case 'east':return {id,x:b.x+b.w+gap,z:b.z+Math.floor(b.d/2)-100,w:200,d:200};case 'west':return {id,x:b.x-gap-200,z:b.z+Math.floor(b.d/2)-100,w:200,d:200}}}
  const p=applyEdit(base,{op:'room',patch:{columns:[block(left,550,'left'),block(right,900,'right'),block(foot,700,'foot')]}});
  assert.deepEqual(validate(p),[]);const q=estimate(p),r=reviewProject(p,9000),plan=platformBedPlan(p.pieces[0]);
  assert.equal(plan.headboard,false);assert.equal(plan.mattressWidthMm,1800);assert.equal(plan.mattressDepthMm,2000);assert.equal(plan.overallHeightMm,520);
  assert.deepEqual(r.clearances.filter(x=>x.pieceId==='platform').map(x=>[x.code,x.direction,x.mm,x.nearestId]),[['BED_SIDE_ACCESS',left,550,'left'],['BED_SIDE_ACCESS',right,900,'right'],['BED_FOOT_ACCESS',foot,700,'foot']]);
  assert.ok(r.checks.some(x=>x.code==='BED_SIDE_ACCESS'&&x.valueMm===550));assert.ok(!r.checks.some(x=>x.code==='BED_FOOT_ACCESS'));
  assert.ok(r.checks.some(x=>x.code==='UNQUOTED_PLATFORM_BED'));assert.ok(r.checks.some(x=>x.code==='BUDGET_INCOMPLETE'));assert.ok(!r.checks.some(x=>x.code==='EXCLUDED_APPLIANCES'));
  assert.equal(q.excludedItems[0].reason,'PLATFORM_BED_SUPPLY_AND_INSTALLATION_UNQUOTED');assert.equal(bom(p).panels.length,0);
  const c=prepareCritiqueComparison([{id:'actual',project:p,estimate:q}],{kind:'custom',budget:9000});assert.equal(c.options[0].critique.pricing.fullBudgetFitKnown,false);
  const en=critiqueCopy(c,0,'en').lines.join(' '),ar=critiqueCopy(c,0,'ar').lines.join(' ');assert.match(en,/Smallest bed-side passage: 550 mm/);assert.match(en,/Smallest bed-foot passage: 700 mm/);assert.match(en,/Headboardless platform bed.*not quoted/);assert.match(ar,/أصغر ممر بجانب السرير/);assert.match(ar,/سرير المنصة دون رأسية/);
 }
});

test('platform-only upholstery stays wholly unquoted, no standard priced upholstery baseline',()=>{const p=applyEdit(newProject('custom'),{op:'add',piece:{type:'platform-bed',x:1000,z:1000,upholsteryProfile:'linen-ivory'}}),q=estimate(p);assert.equal(q.total,0);assert.equal(q.items[0].priceStatus,'excluded');assert.equal(q.unquotedUpholsteryProfiles[0].type,'platform-bed');assert.doesNotMatch(q.note,/Selected upholstery palettes retain the demonstration baseline/);});
