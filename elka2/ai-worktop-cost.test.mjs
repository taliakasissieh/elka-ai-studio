import {test} from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,worktopFor,worktopPlan,validate} from './model.mjs';
import {planOptions} from './planner.mjs';
import {proposalContract,worktopCostOptions} from './ai-contract.mjs';
import {projectRevision,approveProposal} from './ai.mjs';
const tool=edits=>({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits,explanation:'Use coordinated worktops without changing the layout.'}}}]}});
function verify(p,focus){const rev=projectRevision(p),before=estimate(p),comparison=worktopCostOptions(p,focus),c=proposalContract(p,{},focus);assert.ok(comparison?.options.length&&comparison.options.length<=2);assert.deepEqual(c.context.designContext.worktopCostComparison,comparison);
 for(const row of comparison.options){assert.ok(row.provisional&&row.changes.length>0&&row.changes.length<=12);assert.equal(new Set(row.changes.map(x=>x.component)).size,row.changes.length);
 const r=c.read(tool(row.changes.map(x=>({op:'update',id:x.component,patch:{worktop:x.worktop}}))),p),q=approveProposal(p,r.envelope,r.review).project;
 assert.deepEqual(q.room,p.room);assert.deepEqual(q.pieces.map(({worktop,...v})=>v),p.pieces.map(({worktop,...v})=>v));assert.deepEqual(estimate(q),r.review.estimate);
 assert.equal(row.pricedSubtotalJOD,estimate(q).total);assert.equal(row.savingJOD,Math.round((before.total-row.pricedSubtotalJOD)*100)/100);assert.deepEqual(estimate(q).excludedItems,before.excludedItems);
 for(const [i,x] of p.pieces.entries()){const change=row.changes.find(a=>a.component==='component-'+(i+1));if(change){assert.equal(worktopFor(x).thicknessMm,change.worktop.thicknessMm);assert.deepEqual(worktopPlan(x).cutout,worktopPlan(q.pieces[i]).cutout);}else assert.deepEqual(q.pieces[i],x);}
 assert.equal(projectRevision(p),rev);assert.throws(()=>c.read(tool(row.changes.map(x=>({op:'update',id:x.component,patch:{worktop:x.worktop}}))),q),/changed/);
 }return comparison;}
test('actual 16-piece kitchen material reprices preserve layout, cutouts, exclusions and exact review',()=>{const p=planOptions({kind:'kitchen',w:5000,d:4000,h:2700,style:'warm'}).find(o=>o.id==='island').project;p.pieces[0].id='private-cabinet';const c=verify(p,{budgetJOD:5000});assert.equal(c.options[0].targetMaterial,'laminate');assert.equal(c.options[0].pricedSubtotalJOD,5165.92);assert.equal(c.options[0].savingJOD,166.96);assert.equal(c.options[0].changes.length,8);assert.ok(c.options[0].quoteIncomplete);assert.equal(c.options[0].pricedScopeWithinTarget,null);assert.ok(!JSON.stringify(c).includes('private-cabinet'));
 const i=p.pieces.findIndex(x=>worktopFor(x));const selected=applyEdit(p,{op:'update',id:p.pieces[i].id,patch:{worktop:{material:'granite',thicknessMm:40}}});const rows=verify(selected,{budgetJOD:5000,selectedComponentIndex:i}).options;assert.deepEqual(rows.map(x=>x.targetMaterial),['laminate','quartz']);assert.ok(rows.every(x=>x.changes.length===1&&x.changes[0].worktop.thicknessMm===40));assert.equal(worktopCostOptions(p,{selectedComponentIndex:i}),null);assert.equal(worktopCostOptions(p,{budgetJOD:7000,selectedComponentIndex:p.pieces.findIndex(x=>x.type==='fridge')}),null);});
test('oversized worktop groups never truncate and mixed material scope remains honest',()=>{const base=newProject('custom');base.room={w:20000,d:6000,h:2700};const pieces=Array.from({length:14},(_,i)=>({id:'item-'+i,type:'base',x:i*1000,z:0,w:800,d:600,h:820,rotation:0,finish:'walnut',worktop:{material:'quartz',thicknessMm:30}}));const p={...base,pieces};assert.deepEqual(validate(p),[]);assert.equal(worktopCostOptions(p,{budgetJOD:7000}),null);const mixed={...p,pieces:pieces.map((x,i)=>i<4?{...x,worktop:{material:'granite',thicknessMm:20}}:x)};const c=verify(mixed,{budgetJOD:7000});assert.equal(c.options[0].scope,'same-material-worktop-group');assert.equal(c.options[0].changes.length,10);assert.equal(c.options[1].changes.length,4);});

test('worktop repricing cannot claim budget fit when an unrelated wardrobe has unquoted custom shelf machining',()=>{
 let p={...newProject('custom'),pieces:[]};
 p=applyEdit(p,{op:'add',piece:{type:'wardrobe',id:'ward',w:1200,d:600,h:2400,x:300,z:300,finish:'walnut',interior:{front:'open',shelves:2,drawers:0,hanging:'none',panelMm:18},shelfHeightsMm:[300,1000]}});
 p=applyEdit(p,{op:'add',piece:{type:'base',id:'base',w:900,d:600,h:820,x:2000,z:300,finish:'oak',worktop:{material:'granite',thicknessMm:30}}});
 const comparison=worktopCostOptions(p,{budgetJOD:7000});assert.equal(comparison.exclusions.unquotedShelfPositions,true);assert.ok(comparison.options.length>0&&comparison.options.every(x=>x.quoteIncomplete&&!x.budgetFitKnown&&x.pricedScopeWithinTarget===null));
 const c=proposalContract(p,{}, {budgetJOD:7000});assert.equal(c.context.designContext.currentPricedScopeWithinTarget,null);assert.deepEqual(c.context.designContext.worktopCostComparison,comparison);
});
