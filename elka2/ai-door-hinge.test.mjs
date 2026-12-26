import {test} from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,bom,validate,interiorFor,doorHingeFor,bounds} from './model.mjs';import {cabinetOperationPlan,cabinetOperationClearance} from './cabinet-operation.mjs';
import {proposalContract,finishCostOptions,worktopCostOptions} from './ai-contract.mjs';import {approveProposal,projectRevision,validateDoorHingeQuote,validateManualDoorHingePreservation,layoutCandidates} from './ai.mjs';
import {compareDesigns} from './design-critique.mjs';
const tool=(edits,explanation='Coordinated timber finish preserves the existing single door.')=>({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits,explanation}}}]}});
const add=(kind='kitchen',front='hinged')=>applyEdit({...newProject(kind),pieces:[]},{op:'add',piece:{id:'private-hinge',type:'base',x:1500,z:1400,w:600,d:600,h:820,rotation:0,finish:'walnut',interior:{front,shelves:1,drawers:0,hanging:'none',panelMm:18}}});
test('actual hinge pivot and hardware scope remain exactly preserved across approved AI finish/size edits',()=>{
 for(const front of ['hinged','glass']){
  const base=add('kitchen',front),id=base.pieces[0].id,p=applyEdit(base,{op:'update',id,patch:{doorHinge:'right'}}),rev=projectRevision(p),context={budgetJOD:7000,selectedComponentIndex:0},c=proposalContract(p,{allowRemove:true},context);
  assert.deepEqual(validate(p),[]);assert.equal(doorHingeFor(p.pieces[0]),'right');
  const left=cabinetOperationPlan(base.pieces[0],{door:1}),right=cabinetOperationPlan(p.pieces[0],{door:1});
  assert.equal(left.doors[0].pivotX,-right.doors[0].pivotX);assert.equal(right.transforms['door-1'].angleRadians,Math.PI/2);
  assert.equal(estimate(p).total,estimate(base).total);
  const comparison=compareDesigns([{id:'default',project:base},{id:'right',project:p}]);assert.equal(comparison.pairs[0].distinction,'same-layout-different-configuration');assert.equal(comparison.allDistinctSpatialPlans,false);assert.deepEqual(bounds(p.pieces[0]),bounds(base.pieces[0]));
  assert.equal(c.context.pieces[0].doorHinge,'right');assert.equal(c.context.layoutCandidates,undefined);assert.deepEqual(layoutCandidates(p),[]);
  assert.ok(!JSON.stringify(c.context).includes(id));assert.equal(c.context.designContext.currentPricedScopeWithinTarget,null);
  assert.deepEqual(c.context.currentDesign.unquotedDoorHinges,[{component:'component-1',doorHinge:'right',reason:'CUSTOM_DOOR_HARDWARE_CONFIGURATION_UNQUOTED'}]);
  assert.equal(c.tool.function.parameters.properties.edits.items.properties.patch.properties.doorHinge,undefined);
  for(const comparison of [finishCostOptions(p,context),worktopCostOptions(p,context)]){
   assert.equal(comparison.exclusions.unquotedDoorHinges,true);assert.ok(comparison.options.every(x=>x.quoteIncomplete&&!x.budgetFitKnown&&x.pricedScopeWithinTarget===null));
  }
  for(const patch of [{finish:'white'},{w:580},{rotation:90,x:1700}]){
   const r=c.read(tool([{op:'update',id:'component-1',patch}]),p),q=approveProposal(p,r.envelope,r.review).project;
   assert.equal(q.pieces[0].id,id);assert.equal(q.pieces[0].doorHinge,'right');assert.equal(doorHingeFor(q.pieces[0]),'right');assert.equal(cabinetOperationPlan(q.pieces[0]).doors[0].hinge,'right');
   assert.deepEqual(r.review.estimate,estimate(q));assert.deepEqual(bom(q).pieces[0].doorHinge,{side:'right',part:'door-1',visualOnly:true});
   const tampered=structuredClone(r.review.estimate);delete tampered.unquotedDoorHinges;assert.throws(()=>validateDoorHingeQuote(q,tampered),/door hinge quote/);
  }
  for(const edits of [[{op:'update',id:'component-1',patch:{doorHinge:'left'}}],[{op:'remove',id:'component-1'}],[{op:'update',id:'component-1',patch:{w:1200}}],[{op:'update',id:'component-1',patch:{interior:{...interiorFor(p.pieces[0]),front:'open'}}}]])assert.throws(()=>c.read(tool(edits),p));
  assert.throws(()=>c.read(tool([{op:'update',id:'component-1',patch:{finish:'white'}}],'The selected design fits your budget.'),p),/unquoted door hinge/);
  const forged=structuredClone(p);delete forged.pieces[0].doorHinge;assert.throws(()=>validateManualDoorHingePreservation(p,forged),/manual door hinge side/);
  assert.throws(()=>c.read(tool([{op:'update',id:'component-1',patch:{finish:'white'}}]),forged),/changed/);
  assert.equal(projectRevision(p),rev);assert.ok(Buffer.byteLength(JSON.stringify({context:c.context,tool:c.tool}))<48000);
 }
});
test('explicit persisted default left remains protected, and no stored hinge defaults unchanged',()=>{
 const base=add(),p=structuredClone(base);p.pieces[0].doorHinge='left';assert.deepEqual(validate(p),[]);
 const c=proposalContract(p,{allowRemove:true}),u=proposalContract(base,{allowRemove:true});
 assert.equal(c.context.pieces[0].doorHinge,'left');assert.equal(c.context.layoutCandidates,undefined);assert.ok(u.context.layoutCandidates.length);assert.equal(u.context.pieces[0].doorHinge,undefined);
 assert.throws(()=>c.read(tool([{op:'remove',id:'component-1'}]),p),/manual door hinge/);assert.equal(estimate(p).unquotedDoorHinges,undefined);
 const r=c.read(tool([{op:'update',id:'component-1',patch:{finish:'white'}}]),p);assert.equal(r.review.project.pieces[0].doorHinge,'left');
});
test('changed geometry cannot introduce a new obstruction in the actual right-hand door sweep',()=>{
 const base=add('custom'),id=base.pieces[0].id,right=applyEdit(base,{op:'update',id,patch:{doorHinge:'right'}});
 const p=applyEdit(right,{op:'room',patch:{columns:[{id:'private-site',x:1980,z:2070,w:100,d:100}]}});
 const op=cabinetOperationClearance(p,id,{door:1});assert.ok(op.warnings.some(x=>x.targetId==='private-site'));
 const context=proposalContract(p).context;assert.equal(context.currentDesign.manualHingeOperations[0].side,'right');assert.ok(context.currentDesign.manualHingeOperations[0].warnings.some(x=>x.target==='column-1'));assert.ok(!JSON.stringify(context).includes('private-site'));
 const safe=applyEdit(p,{op:'update',id,patch:{x:2300}});assert.deepEqual(cabinetOperationClearance(safe,id,{door:1}).warnings,[]);
 const c=proposalContract(safe);assert.throws(()=>c.read(tool([{op:'update',id:'component-1',patch:{x:1500}}]),safe),/new measured obstruction/);
 const fixed=proposalContract(p).read(tool([{op:'update',id:'component-1',patch:{x:2300}}]),p);assert.deepEqual(cabinetOperationClearance(fixed.review.project,id,{door:1}).warnings,[]);
});
