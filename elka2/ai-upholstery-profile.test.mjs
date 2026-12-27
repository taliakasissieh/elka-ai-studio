import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,bom,bounds} from './model.mjs';
import {planOptions} from './planner.mjs';
import {proposalContract,finishCostOptions} from './ai-contract.mjs';
import {approveProposal,projectRevision,validateUpholsteryProfileQuote,validateManualUpholsteryProfilePreservation} from './ai.mjs';
const tool=(edits,explanation='A coordinated frame finish preserves the upholstery configuration.')=>({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits,explanation}}}]}});
test('all actual non-standard upholstery profiles preserve identity and incomplete quote under AI edits',()=>{
 for(const [type,profile,w,d] of [['sofa','linen-ivory',2100,900],['sectional','boucle-taupe',2800,1600],['lounge-chair','linen-charcoal',900,900]]){
  const original=applyEdit(newProject('custom'),{op:'add',piece:{id:'private-textile-model',type,w,d,h:850,x:400,z:400,rotation:0,finish:'walnut'}}),id=original.pieces[0].id,alias='component-1';
  const p=applyEdit(original,{op:'update',id,patch:{upholsteryProfile:profile}}),rev=projectRevision(p);
  assert.equal(estimate(p).total,estimate(original).total);assert.deepEqual(bounds(p.pieces[0]),bounds(original.pieces[0]));
  const context=proposalContract(p,{allowRemove:true},{budgetJOD:10000,selectedComponentIndex:0});
  assert.equal(context.context.layoutCandidates,undefined);assert.equal(context.context.pieces[0].upholsteryProfile,profile);
  assert.equal(context.context.designContext.quoteIncomplete,true);assert.equal(context.context.designContext.currentPricedScopeWithinTarget,null);
  assert.deepEqual(context.context.currentDesign.unquotedUpholsteryProfiles,[{component:alias,upholsteryProfile:profile,reason:'UPHOLSTERY_PROFILE_CONFIGURATION_UNQUOTED'}]);
  assert.ok(!JSON.stringify(context.context).includes(id));
  assert.equal(context.tool.function.parameters.properties.edits.items.properties.patch.properties.upholsteryProfile,undefined);
  assert.equal(context.tool.function.parameters.properties.edits.items.properties.piece.properties.upholsteryProfile,undefined);
  for(const patch of [{finish:'white'},{w:w-20},{x:420}]){
   const response=context.read(tool([{op:'update',id:alias,patch}]),p),q=approveProposal(p,response.envelope,response.review).project;
   assert.equal(q.pieces[0].id,id);assert.equal(q.pieces[0].upholsteryProfile,profile);
   assert.deepEqual(response.review.estimate,estimate(q));assert.ok(bom(q).pieces[0].upholsteryProfile);
   assert.equal(response.review.estimate.items[0].upholsteryProfilePriceStatus,'unquoted-upholstery-profile');
   assert.deepEqual(response.review.estimate.unquotedUpholsteryProfiles,[{id,type,upholsteryProfile:profile,reason:'UPHOLSTERY_PROFILE_CONFIGURATION_UNQUOTED'}]);
   assert.throws(()=>context.read(tool([{op:'update',id:alias,patch}]),q),/changed/);
   const bad=structuredClone(response.review);delete bad.estimate.unquotedUpholsteryProfiles;
   assert.throws(()=>validateUpholsteryProfileQuote(bad.project,bad.estimate),/upholstery profile quote/);
   assert.throws(()=>approveProposal(p,response.envelope,bad),/changed after review/);
  }
  for(const edits of [[{op:'remove',id:alias}],[{op:'update',id:alias,patch:{upholsteryProfile:'standard'}}],[{op:'add',piece:{type,w,d,h:850,x:0,z:2000,rotation:0,finish:'oak',upholsteryProfile:'linen-ivory'}}]])
   assert.throws(()=>context.read(tool(edits),p),/upholstery profile|unexpected fields/);
  assert.throws(()=>context.read(tool([{op:'update',id:alias,patch:{finish:'white'}}],'This design fits your budget.'),p),/unquoted upholstery profile/);
  const altered=structuredClone(p);delete altered.pieces[0].upholsteryProfile;
  assert.throws(()=>validateManualUpholsteryProfilePreservation(p,altered),/manual upholstery profile/);assert.equal(projectRevision(p),rev);
  const reset=applyEdit(p,{op:'update',id,patch:{upholsteryProfile:'standard'}});
  assert.equal(reset.pieces[0].upholsteryProfile,undefined);assert.equal(estimate(reset).unquotedUpholsteryProfiles,undefined);
  const explicit=structuredClone(original);explicit.pieces[0].upholsteryProfile='standard';
  const c=proposalContract(explicit),r=c.read(tool([{op:'update',id:alias,patch:{finish:'white'}}]),explicit);
  assert.equal(r.review.project.pieces[0].upholsteryProfile,'standard');assert.equal(r.review.estimate.unquotedUpholsteryProfiles,undefined);
 }
});
test('combined right-hand and upholstery locks survive actual luxury layout edits and finish guidance',()=>{
 const start=planOptions({kind:'living',w:5000,d:4200,h:2700,style:'luxury'}).find(o=>o.id==='corner').project,i=start.pieces.findIndex(p=>p.type==='sectional'),id=start.pieces[i].id;
 const p=applyEdit(start,{op:'update',id,patch:{sectionalHand:'right',upholsteryProfile:'boucle-taupe'}}),focus={budgetJOD:10000};
 const comparison=finishCostOptions(p,focus);assert.ok(comparison?.options.length);
 assert.equal(comparison.exclusions.unquotedUpholsteryProfiles,true);assert.equal(comparison.exclusions.unquotedSectionalHands,true);
 for(const row of comparison.options){assert.ok(row.quoteIncomplete&&!row.budgetFitKnown);assert.equal(row.pricedScopeWithinTarget,null);}
 const c=proposalContract(p,{allowRemove:true},focus);assert.equal(c.context.layoutCandidates,undefined);
 const r=c.read(tool([{op:'update',id:'component-'+(i+1),patch:{finish:'white'}}]),p),q=approveProposal(p,r.envelope,r.review).project;
 assert.equal(q.pieces[i].sectionalHand,'right');assert.equal(q.pieces[i].upholsteryProfile,'boucle-taupe');
 assert.deepEqual(r.review.estimate.unquotedSectionalHands,estimate(p).unquotedSectionalHands);
 assert.deepEqual(r.review.estimate.unquotedUpholsteryProfiles,estimate(p).unquotedUpholsteryProfiles);
 assert.equal(finishCostOptions(start,focus).exclusions.unquotedUpholsteryProfiles,undefined);
});
