import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,interiorFor,interiorPlan,estimate,validate,SLIDING_FRONTS} from './model.mjs';
import {proposalContract} from './ai-contract.mjs';
import {approveProposal,projectRevision,validateSlidingQuote} from './ai.mjs';
const tool=(edits,explanation='Sliding leaves preserve the existing shelf and hanging layout.')=>({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits,explanation}}}]}});
const update=(p,front,extra={})=>({op:'update',id:'component-1',patch:{interior:{...interiorFor(p.pieces[0]),front,...extra}}});
test('actual wardrobe sliding and mirrored fronts survive AI, review and exact canonical quote',()=>{
 for(const front of SLIDING_FRONTS){
  const p=newProject('wardrobe'),snapshot=projectRevision(p),initial=interiorFor(p.pieces[0]),c=proposalContract(p,{}, {budgetJOD:10000,selectedComponentIndex:0});
  assert.ok(c.tool.function.parameters.properties.edits.items.properties.patch.properties.interior.properties.front.enum.includes(front));
  const r=c.read(tool([update(p,front)]),p);
  assert.equal(projectRevision(p),snapshot);assert.ok(r.review.requiresApproval);
  assert.deepEqual(r.review.project.room,p.room);
  assert.deepEqual(r.review.project.pieces.slice(1),p.pieces.slice(1));
  assert.deepEqual(interiorFor(r.review.project.pieces[0]),{...initial,front});
  const leaves=interiorPlan(r.review.project.pieces[0]).boxes.filter(box=>box.track);
  assert.deepEqual(leaves.map(x=>x.track),[1,2]);
  assert.notEqual(leaves[0].z,leaves[1].z);
  assert.ok(leaves.every(x=>x.material===(front==='sliding-mirror'?'mirror':'front')));
  assert.equal(r.review.project.pieces[0].id,p.pieces[0].id);
  assert.deepEqual(validate(r.review.project),[]);assert.deepEqual(r.review.estimate,estimate(r.review.project));
  assert.equal(r.review.estimate.total,estimate(p).total);
  assert.deepEqual(r.review.estimate.unquotedFronts,[{id:p.pieces[0].id,type:'wardrobe',front,reason:'SLIDING_FRONT_HARDWARE_AND_FINISH_UNQUOTED'}]);
  assert.equal(r.review.estimate.items[0].frontPriceStatus,'unquoted-sliding-front');
  const approved=approveProposal(p,r.envelope,r.review).project;
  const follow=proposalContract(approved,{}, {budgetJOD:10000,selectedComponentIndex:0});
  assert.equal(follow.context.designContext.currentPricedScopeWithinTarget,null);
  assert.equal(follow.context.designContext.quoteIncomplete,true);
  assert.equal(follow.context.designContext.pricedSubtotalUnderTarget,true);
  assert.equal(follow.context.currentDesign.unquotedSlidingFronts[0].component,'component-1');
  assert.equal(follow.context.currentDesign.unquotedSlidingFronts[0].front,front);
  assert.equal(follow.context.currentDesign.storage.slidingMirrorFrontUnits,Number(front==='sliding-mirror'));
  assert.equal(follow.context.currentDesign.storage.slidingFrontUnits,Number(front==='sliding'));
  const stripped=structuredClone(r.review.estimate);delete stripped.unquotedFronts;
  assert.throws(()=>validateSlidingQuote(approved,stripped),/sliding-front quote/);
  assert.throws(()=>approveProposal(p,r.envelope,{...r.review,estimate:stripped}),/changed after review/);
 }
});
test('invalid cabinet, dimensions, drawer config and silent drawer removal reject atomically',()=>{
 const p=newProject('wardrobe'),snapshot=projectRevision(p),c=proposalContract(p);
 for(const patch of [
   {interior:{...interiorFor(p.pieces[0]),front:'sliding',drawers:1}},
   {w:1199,interior:{...interiorFor(p.pieces[0]),front:'sliding'}},
   {d:599,interior:{...interiorFor(p.pieces[0]),front:'sliding-mirror'}}
 ]){assert.throws(()=>c.read(tool([{op:'update',id:'component-1',patch}]),p));assert.equal(projectRevision(p),snapshot);}
 const kitchen=newProject('kitchen'),k=proposalContract(kitchen);
 assert.throws(()=>k.read(tool([{op:'update',id:'component-1',patch:{interior:{front:'sliding',shelves:1,drawers:0,hanging:'none',panelMm:18}}}]),kitchen),/supported/);
 const drawerProject=applyEdit(p,{op:'update',id:p.pieces[0].id,patch:{interior:{...interiorFor(p.pieces[0]),drawers:1,shelves:1}}});
 const d=proposalContract(drawerProject),before=projectRevision(drawerProject);
 const clear={...interiorFor(drawerProject.pieces[0]),drawers:0};
 assert.throws(()=>d.read(tool([update(drawerProject,'sliding-mirror',{drawers:0})]),drawerProject),/cannot discard existing drawers/);
 assert.throws(()=>d.read(tool([{op:'update',id:'component-1',patch:{interior:clear}},update(drawerProject,'sliding',{drawers:0})]),drawerProject),/cannot discard existing drawers/);
 assert.equal(projectRevision(drawerProject),before);
 // Separately reviewed, explicitly approved storage change then conversion
 // is valid. This is not an automatic deletion or a hidden fallback.
 const removal=d.read(tool([{op:'update',id:'component-1',patch:{interior:clear}}],'Remove this drawer to leave additional folded storage space.'),drawerProject);
 const approved=approveProposal(drawerProject,removal.envelope,removal.review).project;
 const s=proposalContract(approved).read(tool([update(approved,'sliding')]),approved);
 assert.equal(interiorFor(s.review.project.pieces[0]).front,'sliding');
});
test('sliding-front design explanation may not imply price, affordability or budget fit',()=>{
 const p=newProject('wardrobe'),c=proposalContract(p),before=projectRevision(p);
 for(const explanation of ['Mirrored doors fit the budget perfectly.','An affordable sliding wardrobe design.','This is the total price for the design.','التصميم ضمن الميزانية وبتكلفة أقل.','The complete composition fits your target.','All included in the design.','The composition is fully quoted.','All finishes carry no additional charge.','التصميم دون رسوم إضافية.']){
  assert.throws(()=>c.read(tool([update(p,'sliding-mirror')],explanation),p),/unquoted sliding fronts require design-only/);
  assert.equal(projectRevision(p),before);
 }
 for(const explanation of ['Total is 2,000 JOD.','The complete design fits your 7,000 JOD target.'])assert.throws(()=>c.read(tool([update(p,'sliding-mirror')],explanation),p),/explanation must describe design intent/);
 const standard=c.read(tool([update(p,'glass')],'Glass creates a lighter visual rhythm.'),p);
 assert.equal(standard.review.estimate.unquotedFronts,undefined);
});
test('new actual mirrored sliding wardrobe uses canonical geometry and unquoted front line',()=>{
 const p={...newProject('wardrobe'),pieces:[]},c=proposalContract(p);
 const piece={type:'wardrobe',x:0,z:0,w:1800,d:600,h:2400,rotation:0,finish:'oak',interior:{front:'sliding-mirror',shelves:2,drawers:0,hanging:'long',panelMm:18}};
 const r=c.read(tool([{op:'add',piece}]),p),built=r.review.project.pieces[0];
 assert.deepEqual(interiorFor(built),piece.interior);
 assert.equal(built.w,1800);assert.equal(built.d,600);
 assert.deepEqual(interiorPlan(built).issues,[]);
 assert.equal(r.review.estimate.unquotedFronts[0].front,'sliding-mirror');
 assert.deepEqual(validate(r.review.project),[]);
});

test('measured no-drawer dressing layout can genuinely refine one selected wardrobe to mirrored sliding fronts',()=>{
 const p={...newProject('dressing'),pieces:[]},c=proposalContract(p,{}, {budgetJOD:6000});
 const selected=c.context.layoutCandidates.find(x=>x.storageIntent==='hanging-shelves'&&x.style==='warm');
 assert.ok(selected);
 const geometry=c.context.layoutGeometries.find(x=>x.id===selected.geometry);
 const row=geometry.components.find(x=>x[1]==='wardrobe'&&x[4]>=1200&&x[5]>=600&&x[10][2]===0);
 assert.ok(row);
 const [front,shelves,drawers,hanging,panelMm]=row[10];
 const response=tool([{op:'update',id:row[0],patch:{interior:{front:'sliding-mirror',shelves,drawers,hanging,panelMm}}}],'Mirrored sliding leaves complement the measured hanging and shelving composition.');
 response.message.tool_calls[0].function.arguments.layoutCandidate=selected.id;
 const r=c.read(response,p);
 assert.ok(r.envelope.layout);
 assert.deepEqual(r.review.project.room,p.room);
 assert.ok(r.review.project.pieces.some(x=>interiorFor(x)?.front==='sliding-mirror'));
 assert.ok(r.review.project.pieces.every(x=>(interiorFor(x)?.drawers??0)===0));
 assert.ok(r.review.project.pieces.some(x=>interiorFor(x)?.hanging==='long'));
 assert.ok(r.review.project.pieces.some(x=>interiorFor(x)?.shelves>0));
 assert.equal(r.review.estimate.unquotedFronts.length,1);
 assert.deepEqual(r.review.estimate,estimate(r.review.project));
 assert.deepEqual(validate(r.review.project),[]);
});

test('explicit front-preference macro offers bounded actual mirrored and timber geometries with incomplete quote',()=>{
 for(const kind of ['wardrobe','dressing']){
  const p={...newProject(kind),pieces:[]},before=projectRevision(p),c=proposalContract(p,{}, {budgetJOD:6000});
  const variants=c.context.layoutCandidates.filter(x=>x.style==='warm'&&x.frontPreference);
  assert.deepEqual(variants.map(x=>x.frontPreference),SLIDING_FRONTS);
  assert.equal(new Set(variants.map(x=>x.geometry)).size,2);
  for(const v of variants){
   assert.equal(v.quoteIncomplete,true);assert.equal(v.budgetFitKnown,false);assert.equal(v.warmPaletteReferenceGapIsLowerBound,true);
   assert.ok(v.unquotedSlidingFronts.length>0);
   assert.ok(v.unquotedSlidingFronts.every(x=>x.front===v.frontPreference&&x.component.startsWith('selected-piece-')));
   const response=tool([],'Coordinated sliding leaves preserve the measured hanging and shelving composition.');
   response.message.tool_calls[0].function.arguments.layoutCandidate=v.id;
   const r=c.read(response,p);
   assert.equal(projectRevision(p),before);assert.deepEqual(r.review.project.room,p.room);
   assert.ok(r.review.project.pieces.filter(x=>x.type==='wardrobe').every(x=>interiorFor(x).front===v.frontPreference));
   assert.ok(r.review.project.pieces.every(x=>(interiorFor(x)?.drawers??0)===0));
   assert.deepEqual(r.review.estimate,estimate(r.review.project));
   assert.equal(r.review.estimate.unquotedFronts.length,r.review.project.pieces.filter(x=>x.type==='wardrobe').length);
   const geometry=c.context.layoutGeometries.find(x=>x.id===v.geometry);
   const row=geometry.components.find(x=>x[1]==='wardrobe'),[front,shelves,drawers,hanging,panelMm]=row[10];
   const tampered=tool([{op:'update',id:row[0],patch:{interior:{front:'hinged',shelves,drawers,hanging,panelMm}}}],'A different front would change the visual character.');
   tampered.message.tool_calls[0].function.arguments.layoutCandidate=v.id;
   assert.throws(()=>c.read(tampered,p),/selected sliding-front programme/);
   // Separately requested and approved ordinary future front edit is still
   // possible; macro preference is not silently or permanently locked.
   const approved=approveProposal(p,r.envelope,r.review).project;
   const follow=proposalContract(approved);
   const index=approved.pieces.findIndex(x=>x.type==='wardrobe');
   const future=follow.read(tool([{op:'update',id:'component-'+(index+1),patch:{interior:{...interiorFor(approved.pieces[index]),front:'hinged'}}}],'Hinged leaves offer a different visual rhythm.'),approved);
   assert.equal(interiorFor(future.review.project.pieces[index]).front,'hinged');
   assert.equal(future.review.estimate.unquotedFronts?.length,r.review.estimate.unquotedFronts.length-1);
  }
  // Two new editable laundry catalogue types are visible across room kinds.
  // Representative dressing payload is 36,359 bytes; retain a 37k regression
  // ceiling and the independent 48k actual server cap.
  assert.ok(Buffer.byteLength(JSON.stringify({context:c.context,tool:c.tool}))<37000);
 }
});
