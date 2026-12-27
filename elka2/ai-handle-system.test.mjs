import {test} from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,bom,validate,interiorFor,handleSystemFor,doorHingeFor} from './model.mjs';import {cabinetOperationPlan,cabinetOperationClearance} from './cabinet-operation.mjs';import {proposalContract,finishCostOptions,worktopCostOptions} from './ai-contract.mjs';
import {approveProposal,projectRevision,validateHandleSystemQuote,validateManualHandleSystemPreservation,layoutCandidates} from './ai.mjs';import {compareDesigns} from './design-critique.mjs';
const tool=(edits,explanation='A coordinated timber finish preserves the selected board front.')=>({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits,explanation}}}]}});
const add=()=>applyEdit({...newProject('kitchen'),pieces:[]},{op:'add',piece:{id:'private-handle',type:'base',x:1500,z:1400,w:600,d:600,h:820,rotation:0,finish:'walnut',doorHinge:'right'}});
test('combined right hinge and push-to-open appearance preserve true front configuration, quote and operation through ordinary AI edits',()=>{
 const base=add(),id=base.pieces[0].id,p=applyEdit(base,{op:'update',id,patch:{handleSystem:'push-to-open'}}),rev=projectRevision(p),context={budgetJOD:7000,selectedComponentIndex:0},c=proposalContract(p,{allowRemove:true},context);
 assert.deepEqual(validate(p),[]);assert.equal(handleSystemFor(p.pieces[0]),'push-to-open');assert.equal(doorHingeFor(p.pieces[0]),'right');
 assert.deepEqual(cabinetOperationPlan(base.pieces[0],{door:1}),cabinetOperationPlan(p.pieces[0],{door:1}));assert.deepEqual(cabinetOperationClearance(base,id,{door:1}),cabinetOperationClearance(p,id,{door:1}));
 assert.equal(estimate(p).total,estimate(base).total);
 assert.equal(c.context.pieces[0].handleSystem,'push-to-open');assert.equal(c.context.pieces[0].doorHinge,'right');assert.equal(c.context.layoutCandidates,undefined);assert.deepEqual(layoutCandidates(p),[]);
 assert.ok(!JSON.stringify(c.context).includes(id));assert.equal(c.context.designContext.currentPricedScopeWithinTarget,null);
 assert.deepEqual(c.context.currentDesign.unquotedHandleSystems,[{component:'component-1',handleSystem:'push-to-open',reason:'PUSH_TO_OPEN_HARDWARE_CONFIGURATION_UNQUOTED'}]);
 assert.equal(c.tool.function.parameters.properties.edits.items.properties.patch.properties.handleSystem,undefined);
 for(const comparison of [finishCostOptions(p,context),worktopCostOptions(p,context)]){
  assert.equal(comparison.exclusions.unquotedHandleSystems,true);assert.equal(comparison.exclusions.unquotedDoorHinges,true);assert.ok(comparison.options.every(x=>x.quoteIncomplete&&!x.budgetFitKnown&&x.pricedScopeWithinTarget===null));
 }
 for(const patch of [{finish:'white'},{w:580},{rotation:90,x:1700}]){
  const r=c.read(tool([{op:'update',id:'component-1',patch}]),p),q=approveProposal(p,r.envelope,r.review).project;
  assert.equal(q.pieces[0].id,id);assert.equal(q.pieces[0].handleSystem,'push-to-open');assert.equal(q.pieces[0].doorHinge,'right');assert.equal(cabinetOperationPlan(q.pieces[0]).doors[0].hinge,'right');
  assert.deepEqual(r.review.estimate,estimate(q));assert.deepEqual(r.review.estimate.unquotedDoorHinges,estimate(p).unquotedDoorHinges);assert.deepEqual(bom(q).pieces[0].handleSystem,{system:'push-to-open',visualOnly:true,parts:['door-1']});
  const tampered=structuredClone(r.review.estimate);delete tampered.unquotedHandleSystems;assert.throws(()=>validateHandleSystemQuote(q,tampered),/handle system quote/);
 }
 for(const edits of [[{op:'update',id:'component-1',patch:{handleSystem:'standard'}}],[{op:'remove',id:'component-1'}],[{op:'update',id:'component-1',patch:{interior:{...interiorFor(p.pieces[0]),front:'glass'}}}],[{op:'add',piece:{type:'base',w:600,d:600,h:820,x:0,z:0,rotation:0,finish:'white',handleSystem:'push-to-open'}}]])assert.throws(()=>c.read(tool(edits),p));
 assert.throws(()=>c.read(tool([{op:'update',id:'component-1',patch:{finish:'white'}}],'The selected design fits your budget.'),p),/unquoted push-to-open/);
 assert.throws(()=>c.read(tool([{op:'update',id:'component-1',patch:{finish:'white'}}],'A functional push-to-open mechanism.'),p),/mechanical hardware claim/);
 const forged=structuredClone(p);delete forged.pieces[0].handleSystem;assert.throws(()=>validateManualHandleSystemPreservation(p,forged),/manual handle system/);
 assert.throws(()=>c.read(tool([{op:'update',id:'component-1',patch:{finish:'white'}}]),forged),/changed/);
 assert.equal(projectRevision(p),rev);assert.ok(Buffer.byteLength(JSON.stringify({context:c.context,tool:c.tool}))<48000);
 assert.equal(compareDesigns([{id:'default',project:base},{id:'handleless',project:p}]).pairs[0].distinction,'same-layout-different-configuration');
});
test('handle-only no-drawer incompatibility, persisted default and no stored system distinguish actual manual intent',()=>{
 const base=applyEdit(add(),{op:'update',id:'private-handle',patch:{doorHinge:'left'}}),p=applyEdit(base,{op:'update',id:'private-handle',patch:{handleSystem:'push-to-open'}});
 const c=proposalContract(p,{allowRemove:true});assert.equal(c.context.layoutCandidates,undefined);
 assert.throws(()=>c.read(tool([{op:'remove',id:'component-1'}]),p),/manual handle system/);
 assert.throws(()=>c.read(tool([{op:'update',id:'component-1',patch:{interior:{...interiorFor(p.pieces[0]),front:'open',drawers:0}}}]),p));
 const explicit=structuredClone(base);explicit.pieces[0].handleSystem='standard';assert.deepEqual(validate(explicit),[]);
 const sc=proposalContract(explicit,{allowRemove:true});assert.equal(sc.context.pieces[0].handleSystem,'standard');assert.equal(sc.context.layoutCandidates,undefined);assert.equal(estimate(explicit).unquotedHandleSystems,undefined);assert.throws(()=>sc.read(tool([{op:'remove',id:'component-1'}]),explicit),/manual handle system/);
 const unconfigured=proposalContract(base,{allowRemove:true});assert.equal(unconfigured.context.pieces[0].handleSystem,undefined);assert.ok(unconfigured.context.layoutCandidates.length);
});
