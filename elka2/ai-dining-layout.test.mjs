import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planOptions} from './planner.mjs';
import {validate,estimate} from './model.mjs';
import {projectRevision} from './ai.mjs';
import {diningLayoutReview,proposalContract} from './ai-contract.mjs';
const options=()=>planOptions({kind:'dining',w:4500,d:4500,h:2700,style:'luxury'});
test('actual four/six/formal templates expose seated capacity and rear straight clearance',()=>{
 const all=options();assert.deepEqual(all.map(o=>o.id),['four','six','service']);
 for(const [option,count,min] of all.map((o,i)=>[o,i?6:4,i?600:720])){
  const p=option.project;assert.deepEqual(validate(p),[]);
  const before=projectRevision(p),q=estimate(p);const r=diningLayoutReview(p.pieces,p.room);
  assert.equal(r.tables[0].facingSeats,count);assert.equal(r.tables[0].rearGapMinimumMm,min);
  assert.equal(r.tables[0].rearBelowTargetCount,0);assert.equal(r.unpairedSeats,0);
  const c=proposalContract(p,{}, {budgetJOD:7000});
  assert.equal(c.context.currentDesign.diningSeatAliases.length,count);
  assert.ok(c.context.currentDesign.diningSeatAliases.every(s=>s.table==='component-1'&&s.frontGapMm===0));
  assert.equal(projectRevision(p),before);assert.deepEqual(estimate(p),q);
 }
});
test('reversed or distant chairs do not imply table seats; real measured column reduces accessible rear gap',()=>{
 const p=structuredClone(options()[2].project),chair=p.pieces[1],table=p.pieces[0];
 chair.rotation=180;assert.deepEqual(validate(p),[]);
 let r=diningLayoutReview(p.pieces,p.room);assert.equal(r.tables[0].facingSeats,5);assert.equal(r.unpairedSeats,1);
 chair.rotation=0;chair.z-=310;assert.deepEqual(validate(p),[]);
 r=diningLayoutReview(p.pieces,p.room);assert.equal(r.tables[0].facingSeats,5);
 chair.z+=310;p.room.columns=[{id:'private-column-id',x:chair.x,z:600,w:chair.w,d:250}];
 assert.deepEqual(validate(p),[]);r=diningLayoutReview(p.pieces,p.room);
 assert.equal(r.tables[0].facingSeats,6);assert.equal(r.tables[0].rearGapMinimumMm,300);
 assert.equal(r.tables[0].rearBelowTargetCount,1);
 const c=proposalContract(p);assert.equal(c.context.currentDesign.diningSeatAliases[0].rearGapMm,300);
 assert.ok(!JSON.stringify(c.context).includes('private-column-id'));
 assert.equal(c.context.room.columns[0].id,'column-1');
 assert.equal(r.chairs[0].tableId,table.id);
});
test('blank room candidate summaries report actual capacity without changing price or allowing arbitrary tool fields',()=>{
 const p=options()[2].project,blank={...p,pieces:[]};
 const c=proposalContract(blank,{allowRemove:true},{budgetJOD:7000});
 assert.ok(c.context.layoutGeometries.some(g=>g.program.diningSeatProgramme.tableSeats.some(t=>t.facingSeats===6)));
 assert.ok(c.context.layoutGeometries.every(g=>g.program.diningSeatProgramme.tableSeats.length>0));
 assert.ok(Buffer.byteLength(JSON.stringify({context:c.context,tool:c.tool}))<48000);
});
