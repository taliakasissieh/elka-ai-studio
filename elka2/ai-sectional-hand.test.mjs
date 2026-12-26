import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyEdit,estimate,bom,bounds} from './model.mjs';
import {planOptions} from './planner.mjs';
import {proposalContract,finishCostOptions} from './ai-contract.mjs';
import {approveProposal,projectRevision,validateSectionalHandQuote,validateManualSectionalHandPreservation} from './ai.mjs';
const tool=(edits,explanation='A coordinated finish preserves the seating arrangement.')=>({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits,explanation}}}]}});
const starter=()=>planOptions({kind:'living',w:5000,d:4200,h:2700,style:'luxury'}).find(o=>o.id==='corner').project;
test('manual right-hand sectional preserves exact orientation, identity and incomplete quote in AI edits',()=>{
 const original=starter(),i=original.pieces.findIndex(p=>p.type==='sectional'),id=original.pieces[i].id,alias='component-'+(i+1);
 const p=applyEdit(original,{op:'update',id,patch:{sectionalHand:'right'}}),revision=projectRevision(p),baseline=estimate(original);
 assert.equal(estimate(p).total,baseline.total);assert.deepEqual(bounds(p.pieces[i]),bounds(original.pieces[i]));
 const context=proposalContract(p,{allowRemove:true},{budgetJOD:10000,selectedComponentIndex:i});
 assert.equal(context.context.layoutCandidates,undefined);assert.equal(context.context.pieces[i].sectionalHand,'right');
 assert.equal(context.context.designContext.quoteIncomplete,true);assert.equal(context.context.designContext.currentPricedScopeWithinTarget,null);
 assert.deepEqual(context.context.currentDesign.unquotedSectionalHands,[{component:alias,sectionalHand:'right',reason:'SECTIONAL_HAND_CONFIGURATION_UNQUOTED'}]);
 assert.ok(!JSON.stringify(context.context).includes(id));
 assert.equal(context.tool.function.parameters.properties.edits.items.properties.patch.properties.sectionalHand,undefined);
 assert.equal(context.tool.function.parameters.properties.edits.items.properties.piece.properties.sectionalHand,undefined);
 for(const patch of [{finish:'white'},{w:p.pieces[i].w-20}]){
   const response=context.read(tool([{op:'update',id:alias,patch}]),p),q=approveProposal(p,response.envelope,response.review).project;
   assert.equal(q.pieces[i].id,id);assert.equal(q.pieces[i].sectionalHand,'right');
   assert.deepEqual(q.pieces.filter((_,j)=>j!==i),p.pieces.filter((_,j)=>j!==i));
   assert.deepEqual(response.review.estimate,estimate(q));
   assert.equal(response.review.estimate.items[i].sectionalHandPriceStatus,'unquoted-sectional-hand');
   assert.deepEqual(response.review.estimate.unquotedSectionalHands,[{id,type:'sectional',sectionalHand:'right',reason:'SECTIONAL_HAND_CONFIGURATION_UNQUOTED'}]);
   assert.ok(bom(q).pieces.find(x=>x.id===id).sectionalHand);
   assert.throws(()=>context.read(tool([{op:'update',id:alias,patch}]),q),/changed/);
   const bad=structuredClone(response.review);delete bad.estimate.unquotedSectionalHands;
   assert.throws(()=>validateSectionalHandQuote(bad.project,bad.estimate),/sectional hand quote/);
   assert.throws(()=>approveProposal(p,response.envelope,bad),/changed after review/);
 }
 for(const edits of [[{op:'remove',id:alias}],[{op:'update',id:alias,patch:{sectionalHand:'left'}}],[{op:'add',piece:{type:'sectional',w:1000,d:1000,h:900,x:0,z:2000,rotation:0,finish:'oak',sectionalHand:'right'}}]])
  assert.throws(()=>context.read(tool(edits),p),/sectional hand|unexpected fields/);
 assert.throws(()=>context.read(tool([{op:'update',id:alias,patch:{finish:'white'}}],'This design fits your budget.'),p),/unquoted sectional hand/);
 const altered=structuredClone(p);delete altered.pieces[i].sectionalHand;
 assert.throws(()=>validateManualSectionalHandPreservation(p,altered),/manual sectional hand/);
 assert.equal(projectRevision(p),revision);
 const reset=applyEdit(p,{op:'update',id,patch:{sectionalHand:'left'}});
 assert.equal(reset.pieces[i].sectionalHand,undefined);assert.equal(estimate(reset).unquotedSectionalHands,undefined);
 assert.ok(proposalContract(reset,{allowRemove:true}).context.layoutCandidates?.length);
});
test('finish-cost guidance discloses unquoted right-hand setup and explicit persisted left stays exact',()=>{
 const start=starter(),i=start.pieces.findIndex(p=>p.type==='sectional'),id=start.pieces[i].id;
 const p=applyEdit(start,{op:'update',id,patch:{sectionalHand:'right'}}),focus={budgetJOD:10000},comparison=finishCostOptions(p,focus);
 assert.ok(comparison?.options.length);assert.equal(comparison.exclusions.unquotedSectionalHands,true);
 for(const row of comparison.options){assert.ok(row.quoteIncomplete&&!row.budgetFitKnown);assert.equal(row.pricedScopeWithinTarget,null);assert.ok(row.pricedSubtotalUnderTarget);}
 assert.equal(finishCostOptions(start,focus).exclusions.unquotedSectionalHands,undefined);
 const explicit=structuredClone(start);explicit.pieces[i].sectionalHand='left';
 const c=proposalContract(explicit),r=c.read(tool([{op:'update',id:'component-'+(i+1),patch:{finish:'white'}}]),explicit);
 assert.equal(r.review.project.pieces[i].sectionalHand,'left');assert.equal(r.review.estimate.unquotedSectionalHands,undefined);
 const bad=structuredClone(r.review.project);delete bad.pieces[i].sectionalHand;
 assert.throws(()=>validateManualSectionalHandPreservation(explicit,bad),/manual sectional hand/);
});
