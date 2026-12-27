import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,bom} from './model.mjs';
import {createProjectShelf} from './project-shelf.mjs';
import {projectRevision,approveProposal} from './ai.mjs';
import {proposalContract} from './ai-contract.mjs';
import {buildProjectsQuote} from './projects-quote.mjs';

class Storage{map=new Map();get length(){return this.map.size;}key(i){return [...this.map.keys()][i];}getItem(k){return this.map.get(k)??null;}setItem(k,v){this.map.set(k,String(v));}}
const tool={message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits:[{op:'update',id:'component-1',patch:{finish:'white'}}],explanation:'A lighter surface finish.'}}}]}};
test('local project and quote lifecycle preserves exact canonical draft; duplicate/other identity invalidates it',()=>{
 const shelf=createProjectShelf(new Storage()),base=applyEdit(newProject('kitchen'),{op:'room',patch:{columns:[{id:'private-site-column',x:3800,z:1900,w:400,d:400}]}}),changed=applyEdit(base,{op:'update',id:base.pieces[0].id,patch:{finish:'oak'}});
 const rev=projectRevision(changed),budget=7000,focus={budgetJOD:budget,selectedComponentIndex:0},contract=proposalContract(changed,{},focus),pending=contract.read(tool,changed);
 const quote=buildProjectsQuote(changed,budget),originalEstimate=estimate(changed),originalBOM=bom(changed);
 assert.equal(quote.total,originalEstimate.total);assert.equal(quote.revision,rev);assert.equal(quote.projectId,changed.id);assert.deepEqual(quote.room.columns,changed.room.columns);
 assert.equal(quote.status,'PROVISIONAL_NOT_AN_OFFER');assert.equal(quote.manufacturingStatus,'PRELIMINARY_NOT_FOR_PRODUCTION');
 assert.equal(projectRevision(changed),rev);assert.deepEqual(estimate(changed),originalEstimate);assert.deepEqual(bom(changed),originalBOM);
 const saved=shelf.save({project:changed,history:[base],future:[],budget});
 assert.equal(projectRevision(changed),rev);assert.deepEqual(buildProjectsQuote(changed,budget),quote);
 const loaded=shelf.load(changed.id);assert.deepEqual(loaded,saved.data);assert.equal(projectRevision(loaded.project),rev);assert.deepEqual(approveProposal(loaded.project,pending.envelope,pending.review).project,pending.review.project);
 const detachedQuote=buildProjectsQuote(loaded.project,budget);detachedQuote.room.columns[0].x+=10;detachedQuote.lines[0].finish='charcoal';
 assert.deepEqual(shelf.load(changed.id),loaded);assert.equal(projectRevision(changed),rev);assert.deepEqual(buildProjectsQuote(changed,budget),quote);
 const dup=shelf.duplicate(changed.id,'local-copy',' copy');assert.notEqual(projectRevision(dup.project),rev);assert.deepEqual(dup.project.room,changed.room);assert.deepEqual(dup.project.pieces,changed.pieces);assert.deepEqual(dup.history,[]);assert.deepEqual(dup.future,[]);assert.equal(dup.budget,budget);
 assert.deepEqual(estimate(dup.project),originalEstimate);assert.throws(()=>approveProposal(dup.project,pending.envelope,pending.review),/stale/);
 const dupQuote=buildProjectsQuote(dup.project,dup.budget);assert.notEqual(dupQuote.revision,quote.revision);assert.equal(dupQuote.total,quote.total);assert.equal(dupQuote.projectId,'local-copy');
 assert.throws(()=>contract.read(tool,dup.project),/changed/);
 const other=newProject('wardrobe');shelf.save({project:other,history:[],future:[]});assert.throws(()=>approveProposal(shelf.load(other.id).project,pending.envelope,pending.review),/stale/);
 assert.deepEqual(shelf.load(changed.id),loaded);assert.ok(!JSON.stringify(contract.context).includes('private-site-column'));
});
test('saved local quote retains optional manual unquoted configurations and different room snapshot',()=>{
 let p=applyEdit(newProject('custom'),{op:'add',piece:{type:'sectional',id:'manual-right-sofa',x:500,z:500,w:2800,d:1600,h:850,rotation:0,finish:'walnut',sectionalHand:'right',upholsteryProfile:'boucle-taupe'}});
 const shelf=createProjectShelf(new Storage()),budget=10000;const original=projectRevision(p);shelf.save({project:p,history:[],future:[],budget});
 const saved=shelf.load(p.id),quote=buildProjectsQuote(saved.project,saved.budget);
 assert.equal(quote.revision,original);assert.equal(quote.total,estimate(p).total);assert.equal(quote.scopeIncomplete,true);
 assert.equal(quote.budget.pricedScopeStatus,'within');assert.equal(quote.budget.fullStatus,'unknown');
 assert.deepEqual(quote.unquotedOptions.map(x=>x.reason),['SECTIONAL_HAND_CONFIGURATION_UNQUOTED','UPHOLSTERY_PROFILE_CONFIGURATION_UNQUOTED']);
 const before=proposalContract(saved.project,{allowRemove:true},{budgetJOD:budget,selectedComponentIndex:0});
 assert.equal(before.context.layoutCandidates,undefined);assert.equal(before.context.designContext.currentPricedScopeWithinTarget,null);
 const prepared=before.read(tool,saved.project),after=approveProposal(saved.project,prepared.envelope,prepared.review).project;
 assert.equal(after.pieces[0].sectionalHand,'right');assert.equal(after.pieces[0].upholsteryProfile,'boucle-taupe');
 assert.deepEqual(buildProjectsQuote(after,budget).unquotedOptions,quote.unquotedOptions);
 assert.equal(projectRevision(shelf.load(p.id).project),original);assert.equal(projectRevision(p),original);
});
