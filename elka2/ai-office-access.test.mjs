// Offline synthetic model choices: actual design model, office review, quote.
import test from 'node:test';
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {newProject,applyEdit,validate,estimate,interiorFor} from './model.mjs';
import {reviewProject,OFFICE_ERGONOMIC_LIMITS} from './review.mjs';
import {planOptions} from './planner.mjs';
import {proposalContract} from './ai-contract.mjs';
import {approveProposal,projectRevision} from './ai.mjs';
const msg=args=>({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{...args,explanation:'A coordinated workspace and storage arrangement support the room.'}}}]}});
const chairPiece={type:'chair',id:'private-office-chair',x:550,z:700,w:500,d:550,h:840,rotation:180,finish:'sand'};
const blocker={type:'console',x:550,z:1500,w:1200,d:350,h:800,rotation:0,finish:'walnut'};
const normalize=project=>project.pieces.map(({id,...p})=>({...p,...(interiorFor(p)?{interior:interiorFor(p)}:{})}));
test('actual office desk pairing, rear access, storage and ergonomic refinements fail closed without blocking existing safe edits',()=>{
 const p=applyEdit(newProject('office'),{op:'add',piece:chairPiece}),original=projectRevision(p);
 assert.deepEqual(reviewProject(p).counts.warnings,0);
 const c=proposalContract(p,{allowRemove:true},{selectedComponentIndex:0,budgetJOD:5000}),access=c.context.currentDesign.officeConceptAccess;
 assert.equal(c.context.currentDesign.pairedWorkstations,1);
 assert.ok(access.some(a=>a.kind==='OFFICE_CHAIR_REAR_ACCESS'&&a.component==='component-3'&&a.desk==='component-1'&&a.gapMm===2750&&a.targetMm===800));
 assert.equal(c.context.officeConceptTargets.workSurfaceMinMm,OFFICE_ERGONOMIC_LIMITS.workSurfaceMinMm);
 assert.ok(!JSON.stringify(c.context).includes(chairPiece.id));
 const unsafe=applyEdit(p,{op:'add',piece:{...blocker,id:'console-manual'}});
 assert.deepEqual(validate(unsafe),[]);
 assert.ok(reviewProject(unsafe).checks.some(x=>x.code==='OFFICE_CHAIR_REAR_ACCESS'&&x.valueMm===250));
 assert.throws(()=>c.read(msg({edits:[{op:'add',piece:blocker}]}),p),/office concept access/);
 const storageBlocker={...blocker,x:1600,z:700,w:900};
 const blockedStorage=applyEdit(p,{op:'add',piece:{...storageBlocker,id:'storage-blocker'}});
 assert.deepEqual(validate(blockedStorage),[]);
 assert.ok(reviewProject(blockedStorage).checks.some(x=>x.code==='OFFICE_STORAGE_FRONT_ACCESS'&&x.valueMm===350));
 assert.throws(()=>c.read(msg({edits:[{op:'add',piece:storageBlocker}]}),p),/office concept access/);
 assert.throws(()=>c.read(msg({edits:[{op:'update',id:'component-3',patch:{rotation:0}}]}),p),/office concept access/);
 assert.throws(()=>c.read(msg({edits:[{op:'update',id:'component-1',patch:{h:670}}]}),p),/office concept access/);
 const manual=applyEdit(p,{op:'update',id:p.pieces[0].id,patch:{h:670}}),legacy=proposalContract(manual);
 assert.ok(legacy.context.currentDesign.officeErgonomicAdvisories.some(a=>a.metric==='work-surface-min'&&a.valueMm===670));
 const finish=legacy.read(msg({edits:[{op:'update',id:'component-1',patch:{finish:'white'}}]}),manual);
 assert.equal(finish.review.project.pieces[0].h,670);assert.equal(finish.review.project.pieces[0].finish,'white');
 const improve=legacy.read(msg({edits:[{op:'update',id:'component-1',patch:{h:675}}]}),manual);
 assert.equal(improve.review.project.pieces[0].h,675);
 assert.throws(()=>legacy.read(msg({edits:[{op:'update',id:'component-1',patch:{h:665}}]}),manual),/office concept access/);
 const removed=c.read(msg({edits:[{op:'remove',id:'component-3'}]}),p);
 assert.equal(removed.review.project.pieces.length,2);assert.equal(reviewProject(removed.review.project).counts.warnings,0);
 assert.equal(projectRevision(p),original);
});
test('premium executive office uses exact canonical programme, preserves desk pairing and 800mm rear access through refinements',()=>{
 const p={...newProject('office'),room:{w:5000,d:4000,h:2700},pieces:[]},budget=3500,c=proposalContract(p,{}, {budgetJOD:budget});
 const selected=c.context.layoutCandidates.find(x=>x.canonicalLuxury);
 assert.ok(selected);assert.equal(c.context.layoutCandidates.filter(x=>x.canonicalLuxury).length,1);
 assert.equal(selected.style,'luxury');assert.equal(selected.topology,'single-workstation');assert.deepEqual(selected.palette,{});
 assert.equal(selected.pricedSubtotalJOD,3797.04);assert.equal(selected.pricedScopeGapJOD,297.04);
 assert.equal(selected.warmPaletteReferenceSubtotalJOD,undefined);
 const g=c.context.layoutGeometries.find(x=>x.id===selected.geometry);
 assert.equal(g.program.componentCount,7);assert.ok(g.program.optionalZones.visitorSeat&&g.program.optionalZones.booksAndFiles);
 const r=c.read(msg({layoutCandidate:selected.id,edits:[]}),p),approved=approveProposal(p,r.envelope,r.review).project;
 assert.deepEqual(validate(approved),[]);assert.equal(reviewProject(approved).counts.warnings,0);
 assert.deepEqual(r.review.estimate,estimate(approved));assert.equal(r.review.estimate.total,selected.pricedSubtotalJOD);
 assert.ok(planOptions({kind:'office',...p.room,style:'luxury'}).some(o=>o.estimate.total===selected.pricedSubtotalJOD&&isDeepStrictEqual(normalize(o.project),normalize(approved))));
 const chair=approved.pieces.find(x=>x.type==='chair'),chairAlias=g.components.find(row=>row[1]==='chair')[0];
 const unpaired=applyEdit(approved,{op:'update',id:chair.id,patch:{z:1500}});
 assert.equal(reviewProject(unpaired).counts.warnings,0);
 assert.equal(reviewProject(unpaired).clearances.filter(x=>x.code==='OFFICE_CHAIR_REAR_ACCESS').length,0);
 assert.throws(()=>c.read(msg({layoutCandidate:selected.id,edits:[{op:'update',id:chairAlias,patch:{z:1500}}]}),p),/preserve paired/);
 const rearBlocker={...blocker,x:2250,z:2100};
 const compact=applyEdit(approved,{op:'add',piece:{...rearBlocker,id:'rear-blocker'}});
 assert.equal(reviewProject(compact).counts.warnings,0);
 assert.ok(reviewProject(compact).clearances.some(x=>x.code==='OFFICE_CHAIR_REAR_ACCESS'&&x.mm===750));
 assert.throws(()=>c.read(msg({layoutCandidate:selected.id,edits:[{op:'add',piece:rearBlocker}]}),p),/office concept access/);
 const i=approved.pieces.findIndex(x=>x.type==='desk'),f=proposalContract(approved,{}, {budgetJOD:budget,selectedComponentIndex:i});
 assert.equal(f.context.layoutCandidates,undefined);
 assert.equal(f.context.currentDesign.pairedWorkstations,1);
 assert.throws(()=>f.read(msg({edits:[{op:'add',piece:rearBlocker}]}),approved),/office concept access/);
 const result=f.read(msg({edits:[{op:'update',id:'component-'+(i+1),patch:{finish:'white'}}]}),approved);
 assert.equal(result.review.project.pieces[i].finish,'white');
 assert.deepEqual(result.review.project.pieces.map(({finish,...x})=>x),approved.pieces.map(({finish,...x})=>x));
 assert.deepEqual(result.review.estimate,estimate(result.review.project));
 assert.deepEqual(result.review.project.room,p.room);
 assert.ok(Buffer.byteLength(JSON.stringify({context:c.context,tool:c.tool}))<40000);
});
test('small, ordinary, premium and measured office options validate exact geometry/quote with honest simpler fallback',()=>{
 let count=0;
 for(const [w,d,offset] of [[2200,1850,null],[3000,2900,null],[3800,3200,null],[5000,4000,null],[3800,3200,100],[3800,3200,200],[5000,4000,100],[2400,2300,100]]){
   const room={w,d,h:2700,...(offset===null?{}:{features:[{id:'private-door',type:'door',wall:'north',offsetMm:offset,widthMm:900,sillMm:0,heightMm:2100}]})};
   const p={...newProject('office'),room,pieces:[]},c=proposalContract(p);
   const candidates=c.context.layoutCandidates??[];assert.ok(candidates.length>0);
   if(w===3800&&d===3200&&offset===200){
     const actualLuxury=planOptions({kind:'office',...room,style:'luxury'});
     assert.ok(actualLuxury.length>0&&actualLuxury.every(x=>x.review.simplerMeasuredAlternative===true));
     assert.ok(candidates.every(x=>!x.canonicalLuxury));
   }
   if(w===3800&&d===3200&&offset===100){
     const premium=candidates.find(x=>x.canonicalLuxury);assert.equal(premium.topology,'opposing-workstations');
     assert.equal(premium.pricedSubtotalJOD,3104.05);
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
