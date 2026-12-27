// Synthetic model proposals; no provider network or model credentials.
import test from 'node:test';
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {newProject,estimate,validate,interiorFor,applyEdit} from './model.mjs';
import {planOptions} from './planner.mjs';
import {proposalContract} from './ai-contract.mjs';
import {approveProposal,projectRevision} from './ai.mjs';
const proposal=args=>({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{...args,explanation:'Coordinated storage and seating complement the bed.'}}}]}});
const normalize=project=>project.pieces.map(({id,...p})=>({...p,...(interiorFor(p)?{interior:interiorFor(p)}:{})}));
test('canonical premium master bedroom preserves measured geometry and exact planner pricing with scoped follow-up',()=>{
 const p={...newProject('bedroom'),name:'PRIVATE BEDROOM',room:{w:5500,d:4500,h:2700},pieces:[]};
 const target=5500,c=proposalContract(p,{}, {budgetJOD:target});
 const candidates=c.context.layoutCandidates.filter(x=>x.canonicalLuxury);
 assert.equal(candidates.length,1);
 const [selected]=candidates,g=c.context.layoutGeometries.find(x=>x.id===selected.geometry);
 assert.ok(g);assert.equal(selected.style,'luxury');assert.deepEqual(selected.palette,{});
 assert.equal(selected.warmPaletteReferenceSubtotalJOD,undefined);
 assert.ok(c.context.layoutCandidates.filter(x=>!x.canonicalLuxury).every(x=>x.id!==selected.id));
 assert.ok(g.program.typeCounts.bed===1&&g.program.optionalZones.twoOrMoreBedsides);
 assert.ok(g.program.optionalZones.clothingStorage&&g.program.optionalZones.vanityAndChair);
 const initial=c.read(proposal({layoutCandidate:selected.id,edits:[]}),p);
 assert.deepEqual(validate(initial.review.project),[]);
 assert.deepEqual(initial.review.project.room,p.room);
 assert.deepEqual(initial.review.estimate,estimate(initial.review.project));
 assert.equal(initial.review.estimate.total,selected.pricedSubtotalJOD);
 assert.equal(selected.pricedScopeGapJOD,Math.max(0,Math.round((initial.review.estimate.total-target)*100)/100));
 const options=planOptions({kind:'bedroom',...p.room,style:'luxury'});
 assert.ok(options.some(o=>o.estimate.total===selected.pricedSubtotalJOD&&isDeepStrictEqual(normalize(o.project),normalize(initial.review.project))));
 assert.ok(!JSON.stringify(c.context).includes('PRIVATE BEDROOM'));
 const approved=approveProposal(p,initial.envelope,initial.review).project;
 const focus=approved.pieces.findIndex(x=>x.type==='wardrobe'),before=projectRevision(approved);
 assert.ok(focus>=0);const follow=proposalContract(approved,{}, {budgetJOD:target,selectedComponentIndex:focus});
 assert.equal(follow.context.layoutCandidates,undefined);
 const next=follow.read(proposal({edits:[{op:'update',id:'component-'+(focus+1),patch:{finish:'white'}}]}),approved);
 assert.equal(projectRevision(approved),before);
 assert.equal(next.review.project.pieces[focus].finish,'white');
 assert.deepEqual(next.review.project.pieces.map(({finish,...x})=>x),approved.pieces.map(({finish,...x})=>x));
 assert.deepEqual(next.review.project.room,p.room);assert.deepEqual(next.review.estimate,estimate(next.review.project));
 assert.ok(Buffer.byteLength(JSON.stringify({context:c.context,tool:c.tool}))<40000);
});
test('manually lit bedroom wardrobe prevents any full-room macro replacement',()=>{
 const initial=planOptions({kind:'bedroom',w:5500,d:4500,h:2700,style:'warm'}).find(o=>o.project.pieces.some(x=>x.type==='wardrobe')).project;const piece=initial.pieces.find(x=>x.type==='wardrobe');
 assert.ok(piece);
 const p=applyEdit(initial,{op:'update',id:piece.id,patch:{interior:{...interiorFor(piece),drawers:0},lighting:'vertical-led'}});
 const c=proposalContract(p,{allowRemove:true});
 assert.equal(c.context.layoutCandidates,undefined);
 assert.equal(c.context.currentDesign.unquotedLighting[0].component,'component-'+(p.pieces.findIndex(x=>x.id===piece.id)+1));
});
test('design context discloses visual bedding and excluded screens wherever actual components exist',()=>{
 const bedroom=newProject('bedroom'),b=proposalContract(bedroom,{}, {budgetJOD:10000});
 assert.equal(b.context.currentDesign.beddingIllustrativeNotSeparatelyQuoted,true);
 assert.match(b.context.designContext.budgetInstruction,/priced-scope target/);
 assert.match(b.context.designPolicy,/fully furnished-room budget/);
 const i=bedroom.pieces.findIndex(x=>x.type==='bed');
 assert.throws(()=>b.read({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits:[{op:'update',id:'component-'+(i+1),patch:{finish:'white'}}],explanation:'The fully furnished design fits your budget.'}}}]}},bedroom),/require design-only explanation/);
 const living={...newProject('living'),room:{w:5000,d:4200,h:2700},pieces:[]},l=proposalContract(living);
 for(const g of l.context.layoutGeometries){
   const hasScreenFurniture=g.components.some(row=>['tv','media-wall'].includes(row[1]));
   assert.equal(g.program.screenSupplyExcluded===true,hasScreenFurniture);
 }
});
test('measured opening constraints choose a clean real premium bedroom without transmitting original opening IDs',()=>{
 const p={...newProject('bedroom'),room:{w:5000,d:4000,h:2700,features:[
  {id:'private-door',type:'door',wall:'south',offsetMm:3500,widthMm:700,sillMm:0,heightMm:2100},
  {id:'private-window',type:'window',wall:'east',offsetMm:0,widthMm:900,sillMm:1300,heightMm:1000}
 ]},pieces:[]},c=proposalContract(p,{}, {budgetJOD:5500});
 const selected=c.context.layoutCandidates.find(x=>x.canonicalLuxury);
 assert.equal(selected.topology,'centred-bed');assert.equal(selected.pricedSubtotalJOD,5640.19);
 assert.equal(selected.pricedScopeGapJOD,140.19);
 const result=c.read(proposal({layoutCandidate:selected.id,edits:[]}),p);
 assert.deepEqual(result.review.project.room,p.room);assert.deepEqual(validate(result.review.project),[]);
 assert.deepEqual(result.review.estimate,estimate(result.review.project));
 const geometry=c.context.layoutGeometries.find(x=>x.id===selected.geometry);
 assert.ok(geometry.clearances.length>0);
 for(const row of geometry.clearances){
   assert.ok(row[1]>=row[2]);assert.ok(geometry.components.some(x=>x[0]===row[3]));
 }
 assert.ok(!JSON.stringify(c.context).includes('private-door'));
 assert.ok(!JSON.stringify(c.context).includes('private-window'));
});
test('measured simpler alternatives are never mislabeled as a full canonical luxury candidate',()=>{
 const p={...newProject('bedroom'),room:{w:5500,d:4500,h:2700,features:[{id:'door',type:'door',wall:'south',offsetMm:4000,widthMm:900,sillMm:0,heightMm:2100},{id:'window',type:'window',wall:'north',offsetMm:2600,widthMm:1000,sillMm:1000,heightMm:1100}]},pieces:[]};
 const opts=planOptions({kind:'bedroom',...p.room,style:'luxury',budget:5500});
 assert.ok(opts.length&&opts.every(o=>o.review.simplerMeasuredAlternative));
 const c=proposalContract(p,{}, {budgetJOD:5500});
 assert.ok(!c.context.layoutCandidates.some(o=>o.canonicalLuxury));
});
