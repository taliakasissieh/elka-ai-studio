// Synthetic model choices exercise the canonical measured foyer, actual quote,
// and directional concept review. No provider call or certification.
import test from 'node:test';
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {newProject,applyEdit,validate,estimate,interiorFor} from './model.mjs';
import {reviewProject} from './review.mjs';
import {planOptions} from './planner.mjs';
import {proposalContract} from './ai-contract.mjs';
import {approveProposal,projectRevision} from './ai.mjs';
const msg=args=>({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{...args,explanation:'A coordinated arrival area leaves useful space around the furniture.'}}}]}});
const normalize=project=>project.pieces.map(({id,...p})=>({...p,...(interiorFor(p)?{interior:interiorFor(p)}:{})}));
test('entryway actual storage/console/bench gaps preserve existing finish edits and reject worse access',()=>{
 const p=newProject('entryway'),before=projectRevision(p),c=proposalContract(p,{allowRemove:true},{budgetJOD:3500,selectedComponentIndex:0});
 const access=c.context.currentDesign.entrywayConceptAccess;
 assert.ok(access.some(x=>x.kind==='ENTRY_CONSOLE_FRONT_ACCESS'&&x.component==='component-1'&&x.gapMm===750&&x.targetMm===800));
 assert.ok(access.some(x=>x.kind==='ENTRY_STORAGE_FRONT_ACCESS'&&x.targetMm===800));
 assert.ok(access.some(x=>x.kind==='ENTRY_BENCH_FRONT_ACCESS'&&x.targetMm===600));
 const finish=c.read(msg({edits:[{op:'update',id:'component-1',patch:{finish:'white'}}]}),p);
 assert.deepEqual(finish.review.estimate,estimate(finish.review.project));
 assert.deepEqual(finish.review.project.pieces.slice(1),p.pieces.slice(1));
 const slight=applyEdit(p,{op:'update',id:p.pieces[2].id,patch:{z:1050}});
 assert.equal(reviewProject(slight).counts.warnings,0);
 assert.throws(()=>c.read(msg({edits:[{op:'update',id:'component-3',patch:{z:1050}}]}),p),/entryway concept access/);
 const improve=c.read(msg({edits:[{op:'update',id:'component-3',patch:{z:1150}}]}),p);
 assert.equal(improve.review.project.pieces[2].z,1150);
 const blocker={type:'side-table',x:1200,z:1000,w:500,d:500,h:550,rotation:0,finish:'oak'};
 const blocked=applyEdit(p,{op:'add',piece:{id:'manual-block',...blocker}});
 assert.deepEqual(validate(blocked),[]);
 assert.ok(reviewProject(blocked).checks.some(x=>x.code==='ENTRY_STORAGE_FRONT_ACCESS'&&x.valueMm===580));
 assert.throws(()=>c.read(msg({edits:[{op:'add',piece:blocker}]}),p),/entryway concept access/);
 const prior=proposalContract(blocked,{allowRemove:true});
 const removed=prior.read(msg({edits:[{op:'remove',id:'component-4'}]}),blocked);
 assert.equal(removed.review.project.pieces.length,3);
 assert.equal(reviewProject(removed.review.project).counts.warnings,0);
 assert.equal(projectRevision(p),before);
});
test('canonical luxury entryway uses exact coat-storage programme and preserves premium arrival access in later turns',()=>{
 const p={...newProject('entryway'),room:{w:3500,d:2500,h:2700},pieces:[]},budget=2000,c=proposalContract(p,{}, {budgetJOD:budget});
 const selected=c.context.layoutCandidates.find(x=>x.canonicalLuxury);
 assert.ok(selected);assert.equal(c.context.layoutCandidates.filter(x=>x.canonicalLuxury).length,1);
 assert.equal(selected.style,'luxury');assert.equal(selected.topology,'storage-wall-and-bench');
 assert.deepEqual(selected.palette,{});assert.equal(selected.warmPaletteReferenceSubtotalJOD,undefined);
 assert.equal(selected.pricedSubtotalJOD,2323.93);assert.equal(selected.pricedScopeGapJOD,323.93);
 const g=c.context.layoutGeometries.find(x=>x.id===selected.geometry);
 assert.equal(g.program.componentCount,4);assert.equal(g.program.storage.shortHangingBays,1);
 assert.ok(g.program.optionalZones.seating&&g.program.optionalZones.closedStorage);
 const r=c.read(msg({layoutCandidate:selected.id,edits:[]}),p),approved=approveProposal(p,r.envelope,r.review).project;
 assert.deepEqual(validate(approved),[]);assert.equal(reviewProject(approved).counts.warnings,0);
 assert.deepEqual(r.review.estimate,estimate(approved));assert.equal(r.review.estimate.total,selected.pricedSubtotalJOD);
 assert.ok(planOptions({kind:'entryway',...p.room,style:'luxury'}).some(o=>o.estimate.total===selected.pricedSubtotalJOD&&isDeepStrictEqual(normalize(o.project),normalize(approved))));
 const benchIndex=approved.pieces.findIndex(x=>x.type==='bench'),bench=approved.pieces[benchIndex],alias=g.components.find(row=>row[1]==='bench')[0];
 const patch={x:2450,z:1100,w:1000},obstructed=applyEdit(approved,{op:'update',id:bench.id,patch});
 assert.deepEqual(validate(obstructed),[]);assert.equal(reviewProject(obstructed).counts.warnings,0);
 assert.ok(reviewProject(obstructed).clearances.some(x=>x.code==='ENTRY_CONSOLE_FRONT_ACCESS'&&x.mm===750));
 assert.throws(()=>c.read(msg({layoutCandidate:selected.id,edits:[{op:'update',id:alias,patch}]}),p),/entryway concept access/);
 const i=approved.pieces.findIndex(x=>x.type==='console'),f=proposalContract(approved,{}, {budgetJOD:budget,selectedComponentIndex:i});
 assert.equal(f.context.layoutCandidates,undefined);
 assert.throws(()=>f.read(msg({edits:[{op:'update',id:'component-'+(benchIndex+1),patch}]}),approved),/entryway concept access/);
 const next=f.read(msg({edits:[{op:'update',id:'component-'+(i+1),patch:{finish:'white'}}]}),approved);
 assert.equal(next.review.project.pieces[i].finish,'white');
 assert.deepEqual(next.review.project.pieces.map(({finish,...x})=>x),approved.pieces.map(({finish,...x})=>x));
 assert.deepEqual(next.review.estimate,estimate(next.review.project));assert.deepEqual(next.review.project.room,p.room);
});
test('narrow, ordinary and measured foyer options remain valid; simpler fallback not mislabelled luxury',()=>{
 let count=0;
 for(const [w,d,offset] of [[1800,1500,null],[2600,2000,null],[3000,2300,null],[3500,2500,null],[3500,2500,100],[3500,2500,400],[3500,2500,1000],[4000,3000,100],[1800,1500,100]]){
   const room={w,d,h:2700,...(offset===null?{}:{features:[{id:'private-door',type:'door',wall:'north',offsetMm:offset,widthMm:900,sillMm:0,heightMm:2100}]})};
   const p={...newProject('entryway'),room,pieces:[]},c=proposalContract(p);
   const candidates=c.context.layoutCandidates??[];
   if(w===1800&&offset===100)assert.equal(candidates.length,0);
   else assert.ok(candidates.length>0);
   if(w===3500&&(offset===400||offset===1000)){
     const actual=planOptions({kind:'entryway',...room,style:'luxury'});
     assert.ok(actual.length>0&&actual.every(x=>x.review.simplerMeasuredAlternative===true));
     assert.ok(candidates.every(x=>!x.canonicalLuxury));
   }
   for(const selected of candidates){
     const r=c.read(msg({layoutCandidate:selected.id,edits:[]}),p);
     assert.deepEqual(r.review.project.room,room);assert.deepEqual(validate(r.review.project),[]);
     assert.equal(reviewProject(r.review.project).counts.warnings,0);
     assert.deepEqual(r.review.estimate,estimate(r.review.project));count++;
   }
   assert.ok(!JSON.stringify(c.context).includes('private-door'));
 }
 assert.ok(count>=60);
});
