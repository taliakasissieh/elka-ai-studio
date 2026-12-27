import {test} from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,bom,interiorFor,validate} from './model.mjs';
import {planOptions} from './planner.mjs';import {finishCostOptions,proposalContract} from './ai-contract.mjs';
import {projectRevision,approveProposal} from './ai.mjs';
const tool=(edits)=>({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits,explanation:'A lighter cabinet finish preserves the current layout.'}}}]}});
function verify(p,focus){
 const revision=projectRevision(p),baseline=estimate(p),original=JSON.stringify([p,baseline,bom(p)]),comparison=finishCostOptions(p,focus),c=proposalContract(p,{},focus);
 assert.ok(comparison?.options.length&&comparison.options.length<=3);assert.deepEqual(c.context.designContext.finishCostComparison,comparison);
 for(const row of comparison.options){
  assert.ok(row.provisional&&row.components.length>0&&row.components.length<=12);assert.ok(new Set(row.components).size===row.components.length);
  const edits=row.components.map(id=>({op:'update',id,patch:{finish:row.targetFinish}})),r=c.read(tool(edits),p),after=approveProposal(p,r.envelope,r.review).project;
  assert.deepEqual(after.room,p.room);assert.deepEqual(after.pieces.map(({finish,...rest})=>rest),p.pieces.map(({finish,...rest})=>rest));assert.deepEqual(validate(after),[]);
  assert.deepEqual(r.review.estimate,estimate(after));assert.equal(row.pricedSubtotalJOD,r.review.estimate.total);
  assert.equal(row.savingJOD,Math.round((baseline.total-row.pricedSubtotalJOD)*100)/100);
  assert.equal(row.pricedScopeGapJOD,Math.max(0,Math.round((row.pricedSubtotalJOD-focus.budgetJOD)*100)/100));
  assert.equal(row.pricedSubtotalUnderTarget,row.pricedSubtotalJOD<=focus.budgetJOD);
  assert.equal(row.pricedScopeWithinTarget,row.quoteIncomplete?null:row.pricedSubtotalUnderTarget);
  assert.deepEqual(r.review.estimate.excludedItems,baseline.excludedItems);assert.deepEqual(r.review.estimate.unquotedFronts,baseline.unquotedFronts);assert.deepEqual(r.review.estimate.unquotedLighting,baseline.unquotedLighting);
  assert.equal(projectRevision(p),revision);assert.equal(JSON.stringify([p,estimate(p),bom(p)]),original);assert.throws(()=>c.read(tool(edits),after),/changed/);
 }
 return comparison;
}
test('exact canonical selected and target-specific grouped finishes preserve identities and approved quote',()=>{
 const p=planOptions({kind:'kitchen',w:5000,d:4000,h:2700,style:'warm'}).find(o=>o.id==='island').project;p.pieces[0].id='PRIVATE-ID';
 const c=verify(p,{budgetJOD:5232.88});assert.ok(c.options.every(r=>r.quoteIncomplete&&!r.budgetFitKnown));assert.ok(!JSON.stringify(c).includes('PRIVATE-ID'));
 const oak=c.options.find(r=>r.targetFinish==='oak');assert.equal(oak.pricedSubtotalJOD,5132.14);assert.equal(oak.savingJOD,200.74);assert.equal(oak.components.length,3);assert.equal(oak.scope,'all-eligible-cabinetry');
 const white=c.options.find(r=>r.targetFinish==='white');assert.equal(white.scope,'same-finish-cabinet-group');assert.equal(white.sourceFinish,'oak');assert.equal(white.components.length,11);assert.equal(white.pricedSubtotalJOD,5170.99);
 const sand=c.options.find(r=>r.targetFinish==='sand');assert.equal(sand.pricedScopeGapJOD,19.06);
 const sel=p.pieces.findIndex(x=>x.finish==='walnut'&&['base','drawer','tall','sink','island','oven-tower'].includes(x.type));assert.ok(sel>=0);
 const single=verify(p,{budgetJOD:7000,selectedComponentIndex:sel});assert.ok(single.options.every(r=>r.components.length===1&&r.components[0]==='component-'+(sel+1)));
 assert.equal(finishCostOptions(p,{budgetJOD:5000,selectedComponentIndex:p.pieces.findIndex(x=>x.type==='fridge')}),null);
 assert.equal(finishCostOptions(p,{selectedComponentIndex:sel}),null);
 assert.throws(()=>finishCostOptions(p,{budgetJOD:5000,selectedComponentIndex:-1}),/selected/);
 assert.deepEqual(finishCostOptions(p,{budgetJOD:5232.88},{total:1}),c); // third untrusted arg ignored
});
test('unquoted manual LED and sliding-mirror front remain unchanged, subtotal is not full quote',()=>{
 let p=newProject('wardrobe'),id=p.pieces[0].id;p=applyEdit(p,{op:'update',id,patch:{lighting:'vertical-led'}});
 p=applyEdit(p,{op:'update',id,patch:{interior:{...interiorFor(p.pieces[0]),front:'sliding-mirror'}}});
 const c=verify(p,{budgetJOD:10000,selectedComponentIndex:0});assert.ok(c.options.every(r=>r.quoteIncomplete&&!r.budgetFitKnown&&r.provisional));
 assert.equal(c.exclusions.unquotedLighting,true);assert.equal(c.exclusions.unquotedSlidingFronts,true);
});
test('over-limit same-finish group is omitted rather than silently truncated; no-op and empty scope omit hints',()=>{
 const p={...newProject('kitchen'),room:{w:10000,d:10000,h:2700},pieces:Array.from({length:20},(_,i)=>({id:'unique-'+i,type:'base',w:600,d:600,h:900,x:i%10*650,z:Math.floor(i/10)*1500,rotation:0,finish:'walnut'}))};assert.deepEqual(validate(p),[]);
 assert.equal(finishCostOptions(p,{budgetJOD:7000}),null);
 const mixed={...p,pieces:p.pieces.map((x,i)=>({...x,finish:i<11?'walnut':'oak'}))};
 const c=verify(mixed,{budgetJOD:7000});assert.ok(c.options.every(r=>r.components.length===11));assert.equal(c.options[0].scope,'same-finish-cabinet-group');assert.equal(c.options.find(r=>r.targetFinish==='oak').scope,'all-eligible-cabinetry');
 assert.equal(finishCostOptions({...p,pieces:p.pieces.map(x=>({...x,finish:'white'}))},{budgetJOD:7000}),null);
 assert.equal(finishCostOptions({...p,pieces:[]},{budgetJOD:7000}),null);
});
