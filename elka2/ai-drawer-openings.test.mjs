import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,validate,interiorFor,drawerOpeningHeightsFor} from './model.mjs';
import {proposalContract,finishCostOptions} from './ai-contract.mjs';
import {approveProposal,projectRevision,validateDrawerOpeningQuote,layoutCandidates} from './ai.mjs';
const tool=(edits,explanation='Preserve the actual drawer bank and coordinated timber finish.')=>({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits,explanation}}}]}});
test('custom drawer openings exact context, quote, protected manual geometry and stale revision',()=>{
 const base=applyEdit({...newProject('wardrobe'),pieces:[]},{op:'add',piece:{id:'private-drawer-bank',type:'wardrobe',x:1000,z:1000,w:1200,d:600,h:2600,rotation:0,finish:'walnut',interior:{front:'open',shelves:3,drawers:3,hanging:'none',panelMm:18}}});
 const id=base.pieces[0].id,mm=[220,260,240],p=applyEdit(base,{op:'update',id,patch:{drawerOpeningHeightsMm:mm}}),rev=projectRevision(p),focus={budgetJOD:7000,selectedComponentIndex:0},c=proposalContract(p,{allowRemove:true},focus);
 assert.deepEqual(validate(p),[]);assert.deepEqual(drawerOpeningHeightsFor(p.pieces[0]),mm);
 assert.equal(estimate(p).total,estimate(base).total);assert.ok(layoutCandidates(base).length);assert.equal(c.context.layoutCandidates,undefined);assert.deepEqual(c.context.pieces[0].drawerOpeningHeightsMm,mm);assert.equal(c.context.designContext.currentPricedScopeWithinTarget,null);
 assert.ok(!JSON.stringify(c.context).includes(id));assert.deepEqual(c.context.currentDesign.unquotedDrawerOpeningHeights,[{component:'component-1',drawerOpeningHeightsMm:mm,reason:'CUSTOM_DRAWER_OPENING_CONFIGURATION_UNQUOTED'}]);
 assert.ok(finishCostOptions(p,focus).options.every(o=>o.quoteIncomplete&&!o.budgetFitKnown));
 const r=c.read(tool([{op:'update',id:'component-1',patch:{finish:'white'}}]),p),q=approveProposal(p,r.envelope,r.review).project;
 assert.deepEqual(q.pieces[0].drawerOpeningHeightsMm,mm);assert.deepEqual(r.review.estimate,estimate(q));const bad=structuredClone(r.review.estimate);delete bad.unquotedDrawerOpeningHeights;assert.throws(()=>validateDrawerOpeningQuote(q,bad));
 for(const edits of [[{op:'remove',id:'component-1'}],[{op:'update',id:'component-1',patch:{drawerOpeningHeightsMm:[]}}],[{op:'update',id:'component-1',patch:{interior:{...interiorFor(p.pieces[0]),drawers:2}}}]])assert.throws(()=>c.read(tool(edits),p));
 assert.throws(()=>c.read(tool([{op:'update',id:'component-1',patch:{finish:'white'}}],'This design fits your budget.'),p),/unquoted drawer openings/);
 assert.throws(()=>approveProposal(applyEdit(p,{op:'update',id,patch:{drawerOpeningHeightsMm:[]}}),r.envelope,r.review));assert.equal(projectRevision(p),rev);assert.ok(Buffer.byteLength(JSON.stringify({context:c.context,tool:c.tool}))<48000);
});
