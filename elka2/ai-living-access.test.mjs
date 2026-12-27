// Actual canonical geometry and quote, with synthetic structured model choices.
import test from 'node:test';
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {newProject,applyEdit,validate,estimate,interiorFor} from './model.mjs';
import {reviewProject} from './review.mjs';
import {planOptions} from './planner.mjs';
import {proposalContract} from './ai-contract.mjs';
import {approveProposal,projectRevision} from './ai.mjs';
const msg=args=>({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{...args,explanation:'The coordinated lounge arrangement supports conversation.'}}}]}});
const setup=(w=5000,d=4200,features)=>({...newProject('living'),room:{w,d,h:2700,...(features?{features}:{})},pieces:[]});
const normalize=project=>project.pieces.map(({id,...p})=>({...p,...(interiorFor(p)?{interior:interiorFor(p)}:{})}));
test('living macro rejects collision-free obstruction and ordinary follow-ups preserve or improve measured seat access',()=>{
 const p=setup(),c=proposalContract(p),selected=c.context.layoutCandidates.find(x=>x.style==='warm'&&x.topology==='media-lounge');
 const geom=c.context.layoutGeometries.find(x=>x.id===selected.geometry),table=geom.components.find(row=>row[1]==='coffee-table');
 const initial=c.read(msg({layoutCandidate:selected.id,edits:[]}),p),approved=approveProposal(p,initial.envelope,initial.review).project;
 const i=approved.pieces.findIndex(x=>x.type==='coffee-table'),id=approved.pieces[i].id,alias='component-'+(i+1);
 const unsafe=applyEdit(approved,{op:'update',id,patch:{z:1100}});
 assert.deepEqual(validate(unsafe),[]);assert.ok(reviewProject(unsafe).checks.some(x=>x.code==='SEATING_FRONT_ACCESS'&&x.valueMm===150));
 assert.throws(()=>c.read(msg({layoutCandidate:selected.id,edits:[{op:'update',id:table[0],patch:{z:1100}}]}),p),/living room concept access/);
 const media=approved.pieces.find(x=>x.type==='media-wall'),mediaRow=geom.components.find(row=>row[1]==='media-wall');
 const blockedMedia=applyEdit(approved,{op:'update',id:media.id,patch:{z:2800}});
 assert.deepEqual(validate(blockedMedia),[]);
 assert.ok(reviewProject(blockedMedia).checks.some(x=>x.code==='STORAGE_FRONT_ACCESS'&&x.valueMm===780));
 assert.throws(()=>c.read(msg({layoutCandidate:selected.id,edits:[{op:'update',id:mediaRow[0],patch:{z:2800}}]}),p),/living room concept access/);
 const clean=proposalContract(approved);
 const access=clean.context.currentDesign.livingConceptAccess;
 assert.ok(access.some(x=>x.kind==='STORAGE_FRONT_ACCESS'&&x.targetMm===800));
 assert.ok(access.some(x=>x.kind==='SEATING_FRONT_ACCESS'&&x.targetMm===500));
 assert.ok(access.every(x=>/^component-\d+$/.test(x.component)));
 assert.throws(()=>clean.read(msg({edits:[{op:'update',id:alias,patch:{z:1100}}]}),approved),/living room concept access/);
 const before=projectRevision(unsafe),follow=proposalContract(unsafe);
 const finish=follow.read(msg({edits:[{op:'update',id:alias,patch:{finish:'white'}}]}),unsafe);
 assert.equal(finish.review.project.pieces[i].z,1100);assert.equal(finish.review.project.pieces[i].finish,'white');
 assert.deepEqual(finish.review.estimate,estimate(finish.review.project));
 const better=follow.read(msg({edits:[{op:'update',id:alias,patch:{z:1200}}]}),unsafe);
 assert.equal(better.review.project.pieces[i].z,1200);
 assert.throws(()=>follow.read(msg({edits:[{op:'update',id:alias,patch:{z:1050}}]}),unsafe),/living room concept access/);
 assert.equal(projectRevision(unsafe),before);
});
test('actual canonical luxury lounge selects exact planner geometry, quote and scoped finish edit',()=>{
 const p=setup(5500,4500),budget=5500,c=proposalContract(p,{}, {budgetJOD:budget});
 const selected=c.context.layoutCandidates.find(x=>x.canonicalLuxury);
 assert.ok(selected);assert.equal(c.context.layoutCandidates.filter(x=>x.canonicalLuxury).length,1);
 assert.equal(selected.style,'luxury');assert.deepEqual(selected.palette,{});
 assert.equal(selected.warmPaletteReferenceSubtotalJOD,undefined);
 const r=c.read(msg({layoutCandidate:selected.id,edits:[]}),p);
 assert.deepEqual(validate(r.review.project),[]);assert.deepEqual(r.review.project.room,p.room);
 assert.equal(reviewProject(r.review.project).counts.warnings,0);
 assert.deepEqual(r.review.estimate,estimate(r.review.project));assert.equal(selected.pricedSubtotalJOD,r.review.estimate.total);
 assert.equal(selected.pricedScopeGapJOD,Math.max(0,Math.round((r.review.estimate.total-budget)*100)/100));
 const options=planOptions({kind:'living',...p.room,style:'luxury'});
 assert.ok(options.some(o=>o.estimate.total===selected.pricedSubtotalJOD&&isDeepStrictEqual(normalize(o.project),normalize(r.review.project))));
 const g=c.context.layoutGeometries.find(x=>x.id===selected.geometry);
 assert.ok(g.program.essentialZones.seating&&g.program.essentialZones.centralTable&&g.program.optionalZones.mediaFocalWall);
 assert.equal(g.program.screenSupplyExcluded,true);
 assert.equal(g.program.typeCounts.display,2);assert.equal(g.program.componentCount,9);
 const seatGap=g.clearances.find(row=>row[2]===500&&row[1]===500);
 assert.ok(seatGap);const table=g.components.find(row=>row[1]==='coffee-table');
 assert.throws(()=>c.read(msg({layoutCandidate:selected.id,edits:[{op:'update',id:table[0],patch:{z:table[3]-50}}]}),p),/living room concept access/);
 const approved=approveProposal(p,r.envelope,r.review).project;
 const i=approved.pieces.findIndex(x=>x.type==='media-wall'),before=projectRevision(approved),f=proposalContract(approved,{}, {selectedComponentIndex:i,budgetJOD:budget});
 assert.equal(f.context.layoutCandidates,undefined);
 const tableIndex=approved.pieces.findIndex(x=>x.type==='coffee-table');
 assert.throws(()=>f.read(msg({edits:[{op:'update',id:'component-'+(tableIndex+1),patch:{z:table[3]-50}}]}),approved),/living room concept access/);
 const next=f.read(msg({edits:[{op:'update',id:'component-'+(i+1),patch:{finish:'white'}}]}),approved);
 assert.equal(projectRevision(approved),before);assert.equal(next.review.project.pieces[i].finish,'white');
 assert.deepEqual(next.review.project.pieces.map(({finish,...x})=>x),approved.pieces.map(({finish,...x})=>x));
 assert.deepEqual(next.review.estimate,estimate(next.review.project));assert.deepEqual(next.review.project.room,p.room);
 assert.ok(Buffer.byteLength(JSON.stringify({context:c.context,tool:c.tool}))<40000);
});
test('measured opening constraints preserve a real premium conversation salon with exact quote and private IDs',()=>{
 const p=setup(5500,4500,[
  {id:'private-door',type:'door',wall:'north',offsetMm:400,widthMm:900,sillMm:0,heightMm:2100},
  {id:'private-window',type:'window',wall:'east',offsetMm:1600,widthMm:1000,sillMm:1100,heightMm:1000}
 ]),c=proposalContract(p,{}, {budgetJOD:6000});
 const selected=c.context.layoutCandidates.find(x=>x.canonicalLuxury);
 assert.equal(selected.topology,'conversation-group');assert.equal(selected.pricedSubtotalJOD,5150.06);
 assert.equal(selected.pricedScopeGapJOD,0);
 const result=c.read(msg({layoutCandidate:selected.id,edits:[]}),p);
 assert.deepEqual(result.review.project.room,p.room);assert.deepEqual(validate(result.review.project),[]);
 assert.equal(reviewProject(result.review.project).counts.warnings,0);assert.deepEqual(result.review.estimate,estimate(result.review.project));
 const g=c.context.layoutGeometries.find(x=>x.id===selected.geometry);
 assert.equal(g.program.typeCounts['lounge-chair'],2);
 assert.equal(g.program.optionalZones.mediaFocalWall,false);
 assert.equal(g.program.screenSupplyExcluded,undefined);
 assert.ok(g.clearances.some(row=>row[2]===500&&row[3]));
 assert.ok(!JSON.stringify(c.context).includes('private-door'));
 assert.ok(!JSON.stringify(c.context).includes('private-window'));
});
test('ordinary and measured living options remain truly selectable after real access checks',()=>{
 let count=0;
 for(const [w,d,measured] of [[3400,3300,false],[4000,3500,false],[4400,4200,false],[5000,4200,false],[6000,5000,false],[5500,4500,true],[3400,3300,true],[4400,4200,true],[5000,4200,true]]){
   const p=setup(w,d,measured?[{id:'door-private',type:'door',wall:'north',offsetMm:100,widthMm:900,sillMm:0,heightMm:2100}]:undefined),c=proposalContract(p);
   const variants=c.context.layoutCandidates??[];
   if(w===5000&&d===4200&&measured){
     const actualLuxury=planOptions({kind:'living',...p.room,style:'luxury'});
     assert.ok(actualLuxury.length>0&&actualLuxury.every(x=>x.review.simplerMeasuredAlternative===true));
     assert.ok(variants.length>0);assert.ok(variants.every(x=>!x.canonicalLuxury));
   }
   for(const selected of variants){
     const result=c.read(msg({layoutCandidate:selected.id,edits:[]}),p);
     assert.deepEqual(result.review.project.room,p.room);
     assert.deepEqual(validate(result.review.project),[]);
     assert.equal(reviewProject(result.review.project).counts.warnings,0);
     assert.deepEqual(result.review.estimate,estimate(result.review.project));
     count++;
   }
 }
 assert.ok(count>=70);
});
