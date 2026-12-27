import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom,bounds,roomDividerPlan} from './model.mjs';
import {reviewProject} from './review.mjs';
import {prepareCritiqueComparison,critiqueCopy} from './design-critique-ui.mjs';
const opposite={north:'south',south:'north',west:'east',east:'west'},forward={0:'south',90:'east',180:'north',270:'west'};
test('open divider independently measures both real access faces in every cardinal orientation; actual code excludes supply not appliance',()=>{
 for(const rotation of [0,90,180,270]){
  const empty={...newProject('custom'),room:{w:5000,d:5000,h:2700},pieces:[]};
  const p={id:'divider',type:'room-divider',x:1500,z:1500,w:1600,d:400,h:1800,rotation,finish:'oak'};
  const base=applyEdit(empty,{op:'add',piece:p}),b=bounds(base.pieces[0]),front=forward[rotation],rear=opposite[front];
  function obstruction(dir,gap,id){switch(dir){case 'south':return {id,x:b.x+100,z:b.z+b.d+gap,w:200,d:200};case 'north':return {id,x:b.x+100,z:b.z-gap-200,w:200,d:200};case 'east':return {id,x:b.x+b.w+gap,z:b.z+100,w:200,d:200};case 'west':return {id,x:b.x-gap-200,z:b.z+100,w:200,d:200}}}
  const withCols=applyEdit(base,{op:'room',patch:{columns:[obstruction(front,700,'a'),obstruction(rear,950,'b')]}});
  assert.deepEqual(validate(withCols),[]);const report=reviewProject(withCols,8000),q=estimate(withCols);
  const rows=report.clearances.filter(r=>r.pieceId==='divider');
  assert.deepEqual(rows.map(r=>[r.code,r.direction,r.mm,r.nearestId]),[['ROOM_DIVIDER_FRONT_ACCESS',front,700,'a'],['ROOM_DIVIDER_REAR_ACCESS',rear,950,'b']]);
  assert.ok(report.checks.some(r=>r.code==='ROOM_DIVIDER_FRONT_ACCESS'&&r.valueMm===700));
  assert.ok(!report.checks.some(r=>r.code==='ROOM_DIVIDER_REAR_ACCESS'));
  assert.ok(report.checks.some(r=>r.code==='UNQUOTED_ROOM_DIVIDER'));assert.ok(report.checks.some(r=>r.code==='BUDGET_INCOMPLETE'));assert.ok(!report.checks.some(r=>r.code==='EXCLUDED_APPLIANCES'));
  assert.equal(q.excludedItems[0].reason,'ROOM_DIVIDER_SUPPLY_AND_INSTALLATION_UNQUOTED');assert.equal(bom(withCols).panels.filter(x=>x.pieceId==='divider').length,11);
  const c=prepareCritiqueComparison([{id:'d',project:withCols,estimate:q}],{kind:'custom',budget:8000});assert.equal(c.options[0].critique.pricing.fullBudgetFitKnown,false);
  const en=critiqueCopy(c,0,'en').lines.join(' '),ar=critiqueCopy(c,0,'ar').lines.join(' ');assert.match(en,/Smallest open divider front gap: 700 mm/);assert.match(en,/Smallest open divider rear gap: 950 mm/);assert.match(en,/Open divider supply.*not quoted/);assert.match(ar,/أصغر خلوص أمام فاصل الغرفة المفتوح/);assert.match(ar,/أصغر خلوص خلف فاصل الغرفة المفتوح/);
 }
});
