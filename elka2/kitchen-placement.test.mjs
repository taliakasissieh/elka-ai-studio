import {test} from 'node:test';import assert from 'node:assert/strict';
import {validate,estimate,newProject,applyEdit,bounds} from './model.mjs';
import {planOptions} from './planner.mjs';import {kitchenPlacementReview,kitchenPlacementSummary} from './kitchen-placement.mjs';
import {prepareCritiqueComparison,critiqueCopy} from './design-critique-ui.mjs';import {proposalContract} from './ai-contract.mjs';
const room={w:5000,d:4000,h:2700};
const piece=(id,type,x,z,w=600,rotation=0)=>({id,type,x,z,w,d:600,h:820,rotation,finish:'oak',worktop:{material:'quartz',thicknessMm:30}});
const fixtures=[piece('p1','base',0,0),piece('p2','drawer',600,0),piece('private-hob','hob-base',1200,0,800),piece('p3','base',2000,0),piece('private-sink','sink',2600,0,900),piece('dish','dishwasher',3500,0),piece('p4','base',4100,0)];
test('true edge-connected same-slab prep landings, cuts interrupt; every cardinal orientation',()=>{
 let p={id:'private-project',name:'Kitchen',kind:'kitchen',room,pieces:fixtures};assert.deepEqual(validate(p),[]);
 const h=kitchenPlacementReview(p.pieces,p.room);
 assert.deepEqual(h.landings.map(x=>x.adjacentPrepMm),[[1200,600],[600,0]]);
 assert.deepEqual(h.dishwasherGaps,[{dishwasherId:'dish',sinkId:'private-sink',gapMm:0}]);
 for(const angle of [90,180,270]){
  const q=structuredClone(p);if(angle%180)q.room={w:room.d,d:room.w,h:room.h};
  q.pieces=q.pieces.map(x=>{const b=bounds(x);return {...x,rotation:angle,x:angle===90?b.z:angle===180?room.w-b.x-b.w:room.d-b.z-b.d,z:angle===90?room.w-b.x-b.w:angle===180?room.d-b.z-b.d:b.x};});assert.deepEqual(validate(q),[]);
  const r=kitchenPlacementReview(q.pieces,q.room);assert.deepEqual(r.landings.map(x=>[...x.adjacentPrepMm].sort((a,b)=>a-b)),[[600,1200],[0,600]]);
 }
 const q=structuredClone(p);q.pieces.find(c=>c.id==='p3').worktop.material='granite';
 assert.deepEqual(kitchenPlacementReview(q.pieces,q.room).landings.map(x=>x.adjacentPrepMm),[[1200,0],[0,0]]);
 assert.equal(kitchenPlacementSummary(q.pieces,q.room).sink.zonesWithBothTargetEnds,0);
});
test('measured service markers are only geometric, privacy preserved, no quote/model mutation',()=>{
 const p={id:'private-project',name:'Kitchen',kind:'kitchen',room:{...room,utilities:[{id:'private-water',type:'water',wall:'north',offsetMm:3000,heightMm:450},{id:'private-drain',type:'drain',wall:'east',offsetMm:200,heightMm:300},{id:'private-vent',type:'ventilation',wall:'south',offsetMm:1600,heightMm:2200}]},pieces:fixtures};
 assert.deepEqual(validate(p),[]);const snapshot=structuredClone(p),q=estimate(p),r=kitchenPlacementReview(p.pieces,p.room);
 assert.deepEqual(r.utilities.map(x=>[x.pieceType,x.horizontalGapMm]),[['sink',0],['dishwasher',900],['hob-base',3400]]);
 assert.equal(r.serviceConnectionsVerified,false);const c=proposalContract(p,{});assert.ok(!JSON.stringify(c.context).includes('private-water'));assert.ok(!JSON.stringify(c.context).includes('private-hob'));assert.equal(c.context.currentDesign.kitchenPlacement.serviceConnectionsVerified,false);assert.ok(Buffer.byteLength(JSON.stringify({context:c.context,tool:c.tool}))<48000);
 const v=prepareCritiqueComparison([{id:'actual',project:p}],{kind:'kitchen'});assert.ok(critiqueCopy(v,0,'en').lines.some(x=>x.includes('1200')||x.includes('1,200')));assert.ok(critiqueCopy(v,0,'ar').lines.some(x=>x.includes('تحضير متصل')));assert.deepEqual(p,snapshot);assert.deepEqual(estimate(p),q);
});

test('actual guided measured kitchen carries advisory placement and exact model prices',()=>{const b={kind:'kitchen',style:'warm',...room,budget:7000,features:[{id:'door',type:'door',wall:'south',offsetMm:2000,widthMm:900,sillMm:0,heightMm:2100}]};const o=planOptions(b);assert.ok(o.length);const v=prepareCritiqueComparison(o,b);assert.ok(v.options.every(x=>x.critique.hardValid&&x.critique.access.kitchenPlacement));for(const x of o){assert.deepEqual(x.project.room.features,b.features);assert.deepEqual(estimate(x.project),x.estimate);}});
