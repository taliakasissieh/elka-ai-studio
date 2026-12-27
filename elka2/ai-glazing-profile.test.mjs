import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,bom,bounds,interiorFor} from './model.mjs';
import {planOptions} from './planner.mjs';
import {proposalContract,finishCostOptions} from './ai-contract.mjs';
import {approveProposal,projectRevision,validateGlazingProfileQuote,validateManualGlazingProfilePreservation} from './ai.mjs';
const tool=(edits,explanation='A coordinated timber finish preserves the selected glazed furniture.')=>({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits,explanation}}}]}});
test('manual tinted and frosted glazing remains effective glass and unquoted through AI edits',()=>{
 for(const [type,profile,w,d,h] of [['display','bronze-smoked',900,420,2100],['wardrobe','soft-frosted',1200,600,2400]]){
  let original=applyEdit(newProject('custom'),{op:'add',piece:{id:'private-glazing',type,w,d,h,x:400,z:400,rotation:0,finish:'walnut'}}),id=original.pieces[0].id,alias='component-1';
  if(interiorFor(original.pieces[0]).front!=='glass')original=applyEdit(original,{op:'update',id,patch:{interior:{...interiorFor(original.pieces[0]),front:'glass'}}});
  const p=applyEdit(original,{op:'update',id,patch:{glazingProfile:profile}}),rev=projectRevision(p);
  assert.equal(estimate(p).total,estimate(original).total);assert.deepEqual(bounds(p.pieces[0]),bounds(original.pieces[0]));
  const c=proposalContract(p,{allowRemove:true},{budgetJOD:10000,selectedComponentIndex:0});
  assert.equal(c.context.layoutCandidates,undefined);assert.equal(c.context.pieces[0].glazingProfile,profile);
  assert.equal(c.context.pieces[0].interior.front,'glass');
  assert.equal(c.context.designContext.quoteIncomplete,true);assert.equal(c.context.designContext.currentPricedScopeWithinTarget,null);
  assert.deepEqual(c.context.currentDesign.unquotedGlazingProfiles,[{component:alias,glazingProfile:profile,reason:'GLAZING_PROFILE_CONFIGURATION_UNQUOTED'}]);
  assert.ok(!JSON.stringify(c.context).includes(id));
  assert.equal(c.tool.function.parameters.properties.edits.items.properties.patch.properties.glazingProfile,undefined);
  assert.equal(c.tool.function.parameters.properties.edits.items.properties.piece.properties.glazingProfile,undefined);
  for(const patch of [{finish:'white'},{w:w-20},{x:420}]){
   const r=c.read(tool([{op:'update',id:alias,patch}]),p),q=approveProposal(p,r.envelope,r.review).project;
   assert.equal(q.pieces[0].id,id);assert.equal(q.pieces[0].glazingProfile,profile);assert.equal(interiorFor(q.pieces[0]).front,'glass');
   assert.deepEqual(r.review.estimate,estimate(q));assert.ok(bom(q).pieces[0].glazingProfile);
   assert.equal(r.review.estimate.items[0].glazingProfilePriceStatus,'unquoted-glazing-profile');
   assert.deepEqual(r.review.estimate.unquotedGlazingProfiles,[{id,type,glazingProfile:profile,reason:'GLAZING_PROFILE_CONFIGURATION_UNQUOTED'}]);
   assert.throws(()=>c.read(tool([{op:'update',id:alias,patch}]),q),/changed/);
   const bad=structuredClone(r.review);delete bad.estimate.unquotedGlazingProfiles;
   assert.throws(()=>validateGlazingProfileQuote(bad.project,bad.estimate),/glazing profile quote/);
   assert.throws(()=>approveProposal(p,r.envelope,bad),/changed after review/);
  }
  for(const edits of [[{op:'remove',id:alias}],[{op:'update',id:alias,patch:{glazingProfile:'standard'}}],
   [{op:'update',id:alias,patch:{interior:{...interiorFor(p.pieces[0]),front:'hinged'}}}],
   [{op:'add',piece:{type,w,d,h,x:0,z:2000,rotation:0,finish:'oak',glazingProfile:'bronze-smoked'}}]])
    assert.throws(()=>c.read(tool(edits),p),/glazing profile|unexpected fields/);
  assert.throws(()=>c.read(tool([{op:'update',id:alias,patch:{finish:'white'}}],'This design fits your budget.'),p),/unquoted glazing profile/);
  const altered=structuredClone(p);delete altered.pieces[0].glazingProfile;assert.throws(()=>validateManualGlazingProfilePreservation(p,altered),/manual glazing profile/);
  const opaque=structuredClone(p);opaque.pieces[0].interior={...interiorFor(p.pieces[0]),front:'hinged'};
  assert.throws(()=>validateManualGlazingProfilePreservation(p,opaque),/manual glazing profile/);
  assert.equal(projectRevision(p),rev);
  const reset=applyEdit(p,{op:'update',id,patch:{glazingProfile:'standard'}});assert.equal(reset.pieces[0].glazingProfile,undefined);assert.equal(estimate(reset).unquotedGlazingProfiles,undefined);
  const explicit=structuredClone(original);explicit.pieces[0].glazingProfile='standard';
  const ec=proposalContract(explicit),r=ec.read(tool([{op:'update',id:alias,patch:{finish:'white'}}]),explicit);
  assert.equal(r.review.project.pieces[0].glazingProfile,'standard');assert.equal(r.review.estimate.unquotedGlazingProfiles,undefined);
  assert.throws(()=>ec.read(tool([{op:'update',id:alias,patch:{interior:{...interiorFor(explicit.pieces[0]),front:'hinged'}}}]),explicit),/manual glazing profile/);
 }
});
test('actual luxury display with manual glazing and LED locks replacement and preserves both excluded quote scopes',()=>{
 const start=planOptions({kind:'living',w:5000,d:4200,h:2700,style:'luxury'}).find(o=>o.id==='media').project,i=start.pieces.findIndex(p=>p.type==='display'),id=start.pieces[i].id;
 const p=applyEdit(start,{op:'update',id,patch:{lighting:'vertical-led',glazingProfile:'bronze-smoked'}}),focus={budgetJOD:10000};
 const comparison=finishCostOptions(p,focus);assert.ok(comparison?.options.length);
 assert.equal(comparison.exclusions.unquotedGlazingProfiles,true);assert.equal(comparison.exclusions.unquotedLighting,true);
 for(const row of comparison.options){assert.ok(row.quoteIncomplete&&!row.budgetFitKnown);assert.equal(row.pricedScopeWithinTarget,null);}
 const c=proposalContract(p,{allowRemove:true},focus);assert.equal(c.context.layoutCandidates,undefined);
 const r=c.read(tool([{op:'update',id:'component-'+(i+1),patch:{finish:'white'}}]),p),q=approveProposal(p,r.envelope,r.review).project;
 assert.equal(q.pieces[i].lighting,'vertical-led');assert.equal(q.pieces[i].glazingProfile,'bronze-smoked');
 assert.deepEqual(r.review.estimate.unquotedLighting,estimate(p).unquotedLighting);assert.deepEqual(r.review.estimate.unquotedGlazingProfiles,estimate(p).unquotedGlazingProfiles);
 assert.equal(finishCostOptions(start,focus).exclusions.unquotedGlazingProfiles,undefined);
 const onlyGlazing=applyEdit(start,{op:'update',id,patch:{glazingProfile:'soft-frosted'}});
 assert.equal(proposalContract(onlyGlazing,{allowRemove:true}).context.layoutCandidates,undefined);
});
