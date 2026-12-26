import {test} from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom} from './model.mjs';import {proposalContract,diningLayoutReview} from './ai-contract.mjs';import {approveProposal,projectRevision,layoutCandidates} from './ai.mjs';import {compareDesigns,critiqueDesign} from './design-critique.mjs';import {planOptions} from './planner.mjs';
const tool=(edits,explanation='Respect the measured remaining room footprint and preserve the design.')=>({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits,explanation}}}]}});
const notch={corner:'north-west',w:1000,d:1000};
function fixture(){return applyEdit({...newProject('custom'),pieces:[],room:{w:5000,d:4000,h:2700,notch}},{op:'add',piece:{id:'desk-safe',type:'base',x:1200,z:0,w:800,d:600,h:820,rotation:0,finish:'walnut'}});}
test('notch remains immutable, excludes removed floor, disables layout macro and exposes true usable area',()=>{
 const p=fixture(),rev=projectRevision(p),plain={...p,room:{w:5000,d:4000,h:2700}},c=proposalContract(p,{allowRoomChange:true,allowRemove:true},{budgetJOD:7000});
 assert.deepEqual(validate(p),[]);assert.deepEqual(c.context.room.notch,notch);assert.match(c.context.measuredNotchInstruction,/missing corner/);
 assert.deepEqual(layoutCandidates(p),[]);assert.equal(c.context.layoutCandidates,undefined);assert.equal(c.tool.function.parameters.properties.edits.items.properties.patch.properties.notch,undefined);
 assert.equal(c.context.currentDesign.reservedFloorEnvelopePercent,2.5);assert.deepEqual(estimate(p),estimate(plain));assert.deepEqual(bom(p),bom(plain));
 const r=c.read(tool([{op:'update',id:'component-1',patch:{finish:'white'}}]),p),q=approveProposal(p,r.envelope,r.review).project;
 assert.deepEqual(q.room.notch,notch);assert.deepEqual(r.review.estimate,estimate(q));
 assert.throws(()=>c.read(tool([{op:'update',id:'component-1',patch:{x:100}}]),p),/missing corner/);
 assert.throws(()=>c.read(tool([{op:'room',patch:{notch:null}}]),p),/unexpected fields/);
 assert.throws(()=>c.read(tool([{op:'room',patch:{notch:{corner:'south-west',w:1000,d:1000}}}]),p),/unexpected fields/);
 const wide=c.read(tool([{op:'room',patch:{w:5100}}]),p);assert.deepEqual(wide.review.project.room.notch,notch);
 assert.throws(()=>c.read(tool([{op:'update',id:'component-1',patch:{finish:'white'}}],'A verified route is fully accessible.'),p),/certified path/);
 const forged=structuredClone(r.review);delete forged.project.room.notch;assert.throws(()=>approveProposal(p,r.envelope,forged),/changed after review/);
 const changed=applyEdit(p,{op:'room',patch:{notch:{...notch,corner:'south-west'}}});assert.throws(()=>c.read(tool([{op:'update',id:'component-1',patch:{finish:'white'}}]),changed),/changed/);
 assert.equal(compareDesigns([{id:'a',project:p},{id:'b',project:changed}]).pairs[0].distinction,'not-comparable');
 assert.equal(critiqueDesign(p).footprint.usableFloorAreaMm2,19000000);
 assert.equal(projectRevision(p),rev);assert.ok(Buffer.byteLength(JSON.stringify({context:c.context,tool:c.tool}))<48000);
});
test('valid measured l-shaped kitchen cannot use rectangular macro or planner ignoring its geometry',()=>{
 const p={...newProject('kitchen'),pieces:[],room:{w:5000,d:4000,h:2700,notch}};
 const c=proposalContract(p,{allowRemove:true});assert.equal(c.context.layoutCandidates,undefined);
 assert.throws(()=>planOptions({kind:'kitchen',w:5000,d:4000,h:2700,style:'warm',notch}));
 const plain=proposalContract({...p,room:{w:5000,d:4000,h:2700}});assert.equal(plain.context.room.notch,undefined);assert.ok(plain.context.layoutCandidates.length);
});
test('dining rear straight envelope measurement recognises removed corner, not outer rectangular wall',()=>{
 const room={w:4500,d:4500,h:2700,notch:{corner:'north-west',w:1700,d:1000}},table={id:'t',type:'dining-table',x:1000,z:1950,w:2000,d:1000,h:750,rotation:0,finish:'oak'},seat={id:'c',type:'chair',x:1200,z:1400,w:500,d:550,h:840,rotation:0,finish:'oak'};
 const r=diningLayoutReview([table,seat],room);assert.equal(r.tables[0].facingSeats,1);assert.equal(r.tables[0].rearGapMinimumMm,400);assert.equal(r.tables[0].rearBelowTargetCount,1);
});
test('actual console drawer sweep at notch is reported and a same-obstruction worsening is rejected',()=>{
 const p=applyEdit({...newProject('custom'),pieces:[],room:{w:5000,d:4000,h:2700,notch:{corner:'north-west',w:1300,d:1600}}},{op:'add',piece:{type:'console',id:'console-a',x:0,z:1700,rotation:180,finish:'oak'}});
 assert.deepEqual(validate(p),[]);const c=proposalContract(p),warnings=c.context.currentDesign.consoleDrawerConcepts[0].warnings;
 assert.ok(warnings.length&&warnings.every(w=>w.target==='missing-corner'&&w.code==='POSSIBLE_ROOM_SWEEP'&&w.obstructedTravelMm>0));
 assert.throws(()=>c.read(tool([{op:'update',id:'component-1',patch:{z:1650}}]),p),/console drawer concept travel/);
 const safer=c.read(tool([{op:'update',id:'component-1',patch:{z:1750}}]),p);
 assert.equal(safer.review.project.pieces[0].z,1750);assert.deepEqual(safer.review.project.room.notch,p.room.notch);
});
