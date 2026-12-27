import test from 'node:test';import assert from 'node:assert/strict';import {newProject,applyEdit,estimate,validate} from './model.mjs';import {proposeGroupCopy} from './group-copy.mjs';
test('exact measured group clone preserves every source/custom field, fresh IDs, priced delta and unquoted scope',()=>{
 let p=newProject('custom');p=applyEdit(p,{op:'add',piece:{id:'island',type:'dressing-island',x:0,z:0,rotation:90,finish:'oak'}});p=applyEdit(p,{op:'add',piece:{id:'chair',type:'chair',x:1400,z:0,finish:'walnut'}});p=applyEdit(p,{op:'add',piece:{id:'unselected',type:'chair',x:3500,z:3000,finish:'white'}});
 const before=JSON.stringify(p),r=proposeGroupCopy(p,['island','chair'],['copy-1','copy-2'],0,1800);assert.ok(r.valid&&r.quoteIncomplete);assert.deepEqual(r.nextProject.pieces.slice(0,3),p.pieces);assert.deepEqual(r.nextProject.pieces.slice(3),p.pieces.slice(0,2).map((x,i)=>({...x,id:'copy-'+(i+1),z:x.z+1800})));assert.equal(r.beforeJOD,estimate(p).total);assert.equal(r.afterJOD,estimate(r.nextProject).total);assert.deepEqual(validate(r.nextProject),[]);assert.equal(JSON.stringify(p),before);
 assert.equal(proposeGroupCopy(r.nextProject,['island','chair'],['copy-1','copy-2'],0,1800).reason,'DUPLICATE_ID');
 assert.equal(proposeGroupCopy(p,['island','chair'],['new-a','new-b'],0,0).valid,false);assert.equal(proposeGroupCopy(p,['island','chair'],['same','same'],0,1800).valid,false);
 assert.equal(proposeGroupCopy(p,['island','chair'],['new-a','new-b'],0,100).reason,'PLACEMENT_BLOCKED');
});
