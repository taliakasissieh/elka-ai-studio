// Synthetic provider outputs exercise real component/price geometry. No AI call.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newProject,estimate,validate,interiorFor,bounds,FINISHES,WORKTOP_MATERIALS} from './model.mjs';
import {proposalContract} from './ai-contract.mjs';
import {approveProposal,projectRevision} from './ai.mjs';

const blank=(kind,w,d,h)=>({...newProject(kind),room:{w,d,h},pieces:[]});
const result=(args)=>({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{...args,explanation:'Coordinated materials and distinct functional zones support the room.'}}}]}});
const select=(contract,pick)=>{const c=contract.context.layoutCandidates.find(pick);assert.ok(c);return [c,contract.context.layoutGeometries.find(g=>g.id===c.geometry)];};
const alias=(geometry,type)=>{const row=geometry.components.find(r=>r[1]===type);assert.ok(row,type);return row[0];};
const actualMetrics=(project,program)=>{
 const types={};let shelves=0,drawers=0,long=0,short=0,floor=0;
 for(const p of project.pieces){types[p.type]=(types[p.type]??0)+1;const i=interiorFor(p);if(i){shelves+=i.shelves;drawers+=i.drawers;long+=Number(i.hanging==='long');short+=Number(i.hanging==='short');}
  if((p.y??0)===0&&p.type!=='wall'){const b=bounds(p);floor+=b.w*b.d;}
 }
 assert.deepEqual(program.typeCounts,types);
 assert.equal(program.componentCount,project.pieces.length);
 assert.equal(program.storage.shelves,shelves);assert.equal(program.storage.drawers,drawers);
 assert.equal(program.storage.longHangingBays,long);assert.equal(program.storage.shortHangingBays,short);
 assert.equal(program.reservedFloorEnvelopePercent,Math.round(1000*floor/(project.room.w*project.room.d))/10);
};

test('living fixture selects a distinctive actual focal-wall composition and refines upholstery finish',()=>{
 const p=blank('living',5000,4200,2700),contract=proposalContract(p);
 const [media,m]=select(contract,c=>c.style==='warm'&&c.topology==='media-lounge');
 const [conversation,g]=select(contract,c=>c.style==='warm'&&c.topology==='conversation-group');
 const [sectional,s]=select(contract,c=>c.style==='minimal'&&c.topology==='sectional-feature-wall');
 assert.ok(m.program.optionalZones.mediaFocalWall&&m.program.essentialZones.centralTable);
 assert.ok(g.program.optionalZones.conversationSeating);
 assert.ok(g.program.typeCounts['lounge-chair']>=2);
 assert.ok(s.program.optionalZones.mediaFocalWall&&s.program.essentialZones.seating);
 assert.notEqual(media.geometry,conversation.geometry);assert.notEqual(sectional.geometry,conversation.geometry);
 const r=contract.read(result({layoutCandidate:sectional.id,edits:[{op:'update',id:alias(s,'sectional'),patch:{finish:'sand'}}]}),p);
 assert.equal(r.review.project.pieces.find(x=>x.type==='sectional').finish,'sand');
 assert.ok(r.review.project.pieces.some(x=>x.type==='media-wall'));
 assert.equal(r.review.project.pieces.find(x=>x.type==='media-wall').w,2600);
 assert.deepEqual(validate(r.review.project),[]);assert.deepEqual(r.review.estimate,estimate(r.review.project));
 actualMetrics(r.review.project,s.program);
 assert.ok(r.review.requiresApproval);
 assert.equal(sectional.pricedSubtotalJOD,undefined);assert.ok(sectional.warmPaletteReferenceSubtotalJOD>0);
});

test('bedroom fixture chooses full sleep/storage/dressing composition, then preserves geometry on a price-directed finish edit',()=>{
 const p=blank('bedroom',5000,4000,2700),c=proposalContract(p);
 const [candidate,g]=select(c,x=>x.style==='warm'&&x.topology==='bed-and-opposing-storage');
 assert.ok(g.program.essentialZones.bed&&g.program.essentialZones.bedsideSupport);
 assert.ok(g.program.typeCounts.bedside>=2);assert.ok(g.program.optionalZones.clothingStorage&&g.program.optionalZones.dressingStation);
 const initial=c.read(result({layoutCandidate:candidate.id,edits:[]}),p);
 actualMetrics(initial.review.project,g.program);
 let approved=approveProposal(p,initial.envelope,initial.review).project;
 const q=proposalContract(approved),wardrobeIndex=approved.pieces.findIndex(x=>x.type==='wardrobe');
 assert.ok(wardrobeIndex>=0);
 const c0=q.context.currentDesign,actual=estimate(approved);
 assert.equal(c0.pricedSubtotalJOD,actual.total);
 assert.deepEqual(c0.componentAmountsJOD,actual.items.map((x,i)=>['component-'+(i+1),x.amount]));
 const old=projectRevision(approved);
 const next=q.read(result({edits:[{op:'update',id:'component-'+(wardrobeIndex+1),patch:{finish:'white'}}]}),approved);
 assert.equal(projectRevision(approved),old);
 assert.deepEqual(next.review.project.room,approved.room);
 assert.deepEqual(next.review.project.pieces.map(({finish,...x})=>x),approved.pieces.map(({finish,...x})=>x));
 assert.equal(next.review.project.pieces[wardrobeIndex].finish,'white');
 assert.ok(next.review.estimate.total<actual.total);
 assert.deepEqual(next.review.estimate,estimate(next.review.project));
 assert.equal(q.context.layoutCandidates,undefined);
 assert.ok(q.context.designPolicy.includes('never silently remove required functionality'));
});

test('dressing and wardrobe offer real fitting-specific no-drawer and drawer-rich alternatives',()=>{
 for(const kind of ['dressing','wardrobe']){
  const p=blank(kind,4000,3300,2800),c=proposalContract(p);
  const [noDrawers,g]=select(c,a=>a.style==='warm'&&a.storageIntent==='hanging-shelves');
  const [drawerRich,h]=select(c,a=>a.style==='warm'&&a.storageIntent==='drawer-rich');
  assert.ok(g.program.storage.shelves>0&&g.program.storage.longHangingBays>0);
  assert.equal(g.program.storage.drawers,0);assert.equal(g.program.optionalZones.drawerStorage,false);
  assert.ok(h.program.storage.drawers>0&&h.program.optionalZones.drawerStorage);
  const r=c.read(result({layoutCandidate:noDrawers.id,edits:[]}),p);
  const t=c.read(result({layoutCandidate:drawerRich.id,edits:[]}),p);
  actualMetrics(r.review.project,g.program);actualMetrics(t.review.project,h.program);
  assert.ok(r.review.project.pieces.every(x=>(interiorFor(x)?.drawers??0)===0));
  assert.ok(r.review.project.pieces.some(x=>interiorFor(x)?.hanging==='long'));
  assert.ok(r.review.project.pieces.some(x=>interiorFor(x)?.shelves>0));
  assert.ok(t.review.project.pieces.some(x=>interiorFor(x)?.drawers>0));
  // A nominal no-drawer selection cannot be invalidated by a geometrically
  // valid refinement that introduces a drawer; the actual fitting programme
  // remains locked through approval.
  const shelf=g.components.find(row=>row[1]==='shelving');
  assert.ok(shelf);
  {
   const config=interiorFor(r.review.project.pieces[g.components.indexOf(shelf)]);
   assert.throws(()=>c.read(result({layoutCandidate:noDrawers.id,edits:[{op:'update',id:shelf[0],patch:{interior:{...config,drawers:1,shelves:2}}}]}),p),/selected hanging-shelves programme/);
  }
  const removeAllDrawers=h.components.flatMap((row,i)=>{
   const config=interiorFor(t.review.project.pieces[i]);return config?.drawers?[{op:'update',id:row[0],patch:{interior:{...config,drawers:0}}}]:[];
  });
  assert.ok(removeAllDrawers.length);
  assert.throws(()=>c.read(result({layoutCandidate:drawerRich.id,edits:removeAllDrawers}),p),/selected drawer-rich programme/);
  assert.deepEqual(validate(r.review.project),[]);assert.deepEqual(validate(t.review.project),[]);
  assert.deepEqual(r.review.estimate,estimate(r.review.project));
  assert.deepEqual(t.review.estimate,estimate(t.review.project));
  assert.equal(p.pieces.length,0);
  assert.ok(Buffer.byteLength(JSON.stringify({context:c.context,tool:c.tool}))<40000);
 }
});

test('price and programme context contains actual aliases and no project names or original IDs',()=>{
 const p=newProject('living');p.name='PRIVATE NAME';p.pieces[0].id='private-component';
 const c=proposalContract(p),serialized=JSON.stringify(c.context);
 assert.ok(!serialized.includes(p.id)&&!serialized.includes('PRIVATE NAME')&&!serialized.includes('private-component'));
 assert.ok(c.context.catalogue.some(x=>x.type==='sectional'&&x.baselineDemoRateJOD>0));
 assert.equal(c.context.currentDesign.pricedSubtotalJOD,estimate(p).total);
 assert.ok(c.context.designPolicy.includes('not a verified circulation route'));
 assert.ok(c.context.roomProgramme.includes('seating'));
});

test('earlier ELKA warm luxury choice is a real supported palette and functional zone metrics match measured geometry',()=>{
 const p=blank('kitchen',5000,4000,2700),c=proposalContract(p,{}, {budgetJOD:7000});
 const playbook=c.context.stylePlaybook;
 assert.equal(playbook.contemporaryLuxury.candidateStyle,'warm-luxury');
 for(const recipe of Object.values(playbook)){
   assert.ok(recipe.dominant.every(f=>Object.hasOwn(FINISHES,f)));
   assert.ok(recipe.accent.every(f=>Object.hasOwn(FINISHES,f)));
   assert.ok(Object.hasOwn(WORKTOP_MATERIALS,recipe.worktop));
 }
 const [warm,g]=select(c,a=>a.style==='warm'&&a.topology==='island');
 const [luxury,h]=select(c,a=>a.style==='warm-luxury'&&a.topology==='island');
 assert.equal(warm.geometry,luxury.geometry);
 assert.deepEqual(luxury.palette,{oak:'walnut',walnut:'sand'});
 assert.ok(g.program.componentCount>=16);
 assert.equal(g.program.nearestZoneEnvelopeGapsMm.sinkToDishwasher,0);
 assert.equal(g.program.nearestZoneEnvelopeGapsMm.hobToPrep,0);
 const base=c.read(result({layoutCandidate:warm.id,edits:[]}),p);
 const styled=c.read(result({layoutCandidate:luxury.id,edits:[]}),p);
 assert.deepEqual(styled.review.project.pieces.map(({finish,...piece})=>piece),base.review.project.pieces.map(({finish,...piece})=>piece));
 assert.deepEqual(styled.review.project.room,p.room);
 assert.ok(styled.review.project.pieces.some(x=>x.finish==='walnut'));
 assert.ok(styled.review.project.pieces.some(x=>x.finish==='sand'));
 assert.deepEqual(styled.review.estimate,estimate(styled.review.project));
 assert.equal(luxury.pricedSubtotalJOD,undefined);
 assert.equal(luxury.warmPaletteReferenceSubtotalJOD,base.review.estimate.total);
 assert.ok(c.context.stylePlaybookInstruction.includes('not assumed'));
 assert.ok(c.context.designPolicy.includes('not an editable model'));
 const counts=base.review.project.pieces.reduce((out,x)=>(out[x.finish]=(out[x.finish]??0)+1,out),{});
 assert.deepEqual(g.program.finishCounts,counts);
});

test('directional planner gap rows identify the exact component without leaking its raw identity',()=>{
 const p=blank('kitchen',5000,4000,2700),c=proposalContract(p);
 const [candidate,g]=select(c,x=>x.style==='warm'&&x.topology==='island');
 assert.deepEqual(c.context.layoutClearanceColumns,['side','gapMm','planningMinimumMm','componentAliasOrNullForGeneralCheck']);
 assert.ok(g.clearances.length>=4);
 const island=alias(g,'island');
 const reviewed=c.read(result({layoutCandidate:candidate.id,edits:[]}),p).review.project;
 const target=reviewed.pieces.find(x=>x.type==='island'),b=bounds(target),
   others=reviewed.pieces.filter(x=>x.id!==target.id&&(x.y??0)===0&&x.type!=='wall').map(bounds);
 const exact={north:b.z,south:reviewed.room.d-b.z-b.d,west:b.x,east:reviewed.room.w-b.x-b.w};
 for(const o of others){
   if(o.x<b.x+b.w&&b.x<o.x+o.w){
     if(o.z+o.d<=b.z)exact.north=Math.min(exact.north,b.z-o.z-o.d);
     if(o.z>=b.z+b.d)exact.south=Math.min(exact.south,o.z-b.z-b.d);
   }
   if(o.z<b.z+b.d&&b.z<o.z+o.d){
     if(o.x+o.w<=b.x)exact.west=Math.min(exact.west,b.x-o.x-o.w);
     if(o.x>=b.x+b.w)exact.east=Math.min(exact.east,o.x-b.x-b.w);
   }
 }
 const actual=g.clearances.filter(r=>r[3]===island);
 assert.equal(actual.length,4);
 for(const [side,gap,min,id] of actual){
   assert.equal(id,island);assert.equal(gap,exact[side]);assert.ok(gap>=min);
 }
 assert.ok(!JSON.stringify(c.context).includes('proposal-piece-'));
 assert.ok(c.context.layoutInstruction.includes('do not infer verified routes'));
});

test('canonical luxury dressing uses real premium geometry, measured access and exact subtotal, then preserves IDs on follow-up',()=>{
 const p=blank('dressing',4000,3300,2800);
 p.room.features=[{id:'private-opening-door',type:'door',wall:'south',offsetMm:2000,widthMm:900,sillMm:0,heightMm:2100},{id:'private-opening-window',type:'window',wall:'north',offsetMm:2600,widthMm:1000,sillMm:1000,heightMm:1200}];
 const budget=4000,c=proposalContract(p,{}, {budgetJOD:budget});
 const [candidate,g]=select(c,x=>x.canonicalLuxury===true);
 assert.equal(candidate.style,'luxury');assert.deepEqual(candidate.palette,{});
 assert.equal(candidate.warmPaletteReferenceSubtotalJOD,undefined);
 assert.equal(c.context.layoutCandidates.filter(x=>x.canonicalLuxury).length,1);
 assert.ok(!c.context.layoutCandidates.some(x=>x.style==='warm'&&x.geometry===candidate.geometry));
 const r=c.read(result({layoutCandidate:candidate.id,edits:[]}),p);
 assert.deepEqual(validate(r.review.project),[]);assert.deepEqual(r.review.project.room,p.room);
 assert.deepEqual(r.review.estimate,estimate(r.review.project));assert.equal(candidate.pricedSubtotalJOD,r.review.estimate.total);
 assert.equal(candidate.pricedScopeGapJOD,Math.max(0,Math.round((r.review.estimate.total-budget)*100)/100));
 actualMetrics(r.review.project,g.program);
 assert.ok(g.clearances.some(([side,gap,min,id])=>id!==null&&gap>=min&&g.components.some(row=>row[0]===id&&row[1]==='wardrobe')));
 assert.ok(!JSON.stringify(c.context).includes('private-opening'));
 assert.ok(Buffer.byteLength(JSON.stringify({context:c.context,tool:c.tool}))<42000);
 const approved=approveProposal(p,r.envelope,r.review).project,old=projectRevision(approved);
 const i=approved.pieces.findIndex(x=>x.type==='wardrobe');
 const follow=proposalContract(approved,{}, {budgetJOD:budget,selectedComponentIndex:i});
 const change=follow.read(result({edits:[{op:'update',id:'component-'+(i+1),patch:{finish:'white'}}]}),approved);
 assert.equal(projectRevision(approved),old);assert.equal(change.review.project.pieces[i].finish,'white');
 assert.deepEqual(change.review.project.pieces.map(({finish,...x})=>x),approved.pieces.map(({finish,...x})=>x));
 assert.deepEqual(change.review.project.room,p.room);assert.deepEqual(change.review.estimate,estimate(change.review.project));
 assert.equal(follow.context.layoutCandidates,undefined);
});

test('canonical formal luxury dining offers its actual service/display composition and exact budget gap',()=>{
 const p=blank('dining',4500,4500,2700),budget=4000,c=proposalContract(p,{}, {budgetJOD:budget});
 const [candidate,g]=select(c,x=>x.canonicalLuxury===true);
 assert.equal(candidate.topology,'table-and-sideboard');assert.equal(candidate.style,'luxury');
 assert.equal(candidate.pricedSubtotalJOD,4816.96);assert.equal(candidate.pricedScopeGapJOD,816.96);
 assert.equal(candidate.warmPaletteReferenceSubtotalJOD,undefined);assert.deepEqual(candidate.palette,{});
 assert.equal(g.program.componentCount,10);assert.equal(g.program.typeCounts.chair,6);assert.equal(g.program.typeCounts.display,2);
 assert.ok(g.program.optionalZones.serviceStorage);
 const r=c.read(result({layoutCandidate:candidate.id,edits:[]}),p);
 assert.deepEqual(validate(r.review.project),[]);assert.deepEqual(r.review.project.room,p.room);
 assert.deepEqual(r.review.estimate,estimate(r.review.project));assert.equal(candidate.pricedSubtotalJOD,r.review.estimate.total);
 actualMetrics(r.review.project,g.program);
 const table=r.review.project.pieces.find(x=>x.type==='dining-table');
 assert.equal(table.w,2200);assert.equal(table.d,1100);
 assert.ok(r.review.project.pieces.some(x=>x.type==='display'&&x.finish==='charcoal'));
 const historical=c.context.layoutCandidates.filter(x=>x.style==='warm');
 assert.ok(historical.length);assert.ok(historical.every(x=>Number.isFinite(x.pricedSubtotalJOD)));
 assert.ok(Buffer.byteLength(JSON.stringify({context:c.context,tool:c.tool}))<42000);
});
