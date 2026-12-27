import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,bom,validate} from './model.mjs';
import {proposeBatchFinish} from './batch-finish.mjs';
test('batch finish exact atomic canonical priced subtotal, preserve all other properties and unselected furniture',()=>{
 let p=newProject('custom');
 p=applyEdit(p,{op:'add',piece:{type:'base',id:'base',x:0,z:0,finish:'walnut'}});
 p=applyEdit(p,{op:'add',piece:{type:'sofa',id:'sofa',x:1300,z:0,finish:'oak',upholsteryProfile:'linen-ivory'}});
 p=applyEdit(p,{op:'add',piece:{type:'chair',id:'chair',x:3500,z:2500,finish:'walnut'}});
 const before=JSON.stringify(p),r=proposeBatchFinish(p,['base','sofa'],'white');
 assert.ok(r.valid&&r.changed&&r.quoteIncomplete);assert.deepEqual(r.changes,[{id:'base',before:'walnut',after:'white'},{id:'sofa',before:'oak',after:'white'}]);
 assert.deepEqual(validate(r.nextProject),[]);assert.equal(r.beforeJOD,estimate(p).total);assert.equal(r.afterJOD,estimate(r.nextProject).total);assert.equal(r.deltaJOD,Math.round((r.afterJOD-r.beforeJOD)*100)/100);
 assert.deepEqual(r.nextProject,{...p,pieces:p.pieces.map(x=>['base','sofa'].includes(x.id)?{...x,finish:'white'}:x)});assert.equal(JSON.stringify(p),before);
 const noop=proposeBatchFinish(r.nextProject,['base','sofa'],'white');assert.ok(noop.valid&&!noop.changed);assert.equal(noop.deltaJOD,0);assert.deepEqual(noop.nextProject,r.nextProject);assert.notEqual(noop.nextProject,r.nextProject);
 for(const ids of [[],['base'],['base','base'],['base','missing']])assert.equal(proposeBatchFinish(p,ids,'white').valid,false);
 assert.equal(proposeBatchFinish(p,['base','sofa'],'unknown').valid,false);
});

test('pictured bedroom furnishings remain explicitly excluded even when changing a fully priced base finish group',()=>{
 const p=newProject('bedroom'),ids=p.pieces.slice(0,2).map(x=>x.id),r=proposeBatchFinish(p,ids,'white');
 assert.equal(r.valid,true);assert.equal(r.quoteIncomplete,true);
 assert.equal(r.beforeJOD,estimate(p).total);
});

test('batch finish preserves measured divider and unquoted supplier scope on selected cabinet',()=>{
 let p=newProject('custom');p=applyEdit(p,{op:'add',piece:{id:'shelf',type:'shelving',x:0,z:0,w:1200,h:2400,d:600,finish:'oak',interior:{front:'open',shelves:3,drawers:0,hanging:'none',panelMm:18}}});
 p=applyEdit(p,{op:'update',id:'shelf',patch:{partitionCenterMm:500}});
 p=applyEdit(p,{op:'add',piece:{id:'chair',type:'chair',x:3000,z:2000,finish:'oak'}});
 const r=proposeBatchFinish(p,['shelf','chair'],'white');assert.ok(r.valid&&r.changed&&r.quoteIncomplete);
 assert.equal(r.nextProject.pieces[0].partitionCenterMm,500);assert.deepEqual(estimate(r.nextProject).unquotedPartitions,estimate(p).unquotedPartitions);
});
