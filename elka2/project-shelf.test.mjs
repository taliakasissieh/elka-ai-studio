import test from 'node:test';import assert from 'node:assert/strict';import {createProjectShelf,LEGACY_PROJECT_KEY} from './project-shelf.mjs';import {newProject,applyEdit} from './model.mjs';
class Storage{map=new Map();get length(){return this.map.size}key(i){return [...this.map.keys()][i]??null}getItem(k){return this.map.get(k)??null}setItem(k,v){this.map.set(k,String(v))}}
const projectData=(p,budget)=>({project:p,history:[],future:[],...(budget?{budget}:{})});
test('legacy project retained, separate rooms independently opened and duplicated without losing exact revisions',()=>{
 const storage=new Storage(),a=newProject('kitchen'),b=newProject('wardrobe'),first=projectData(a,7000);
 storage.setItem(LEGACY_PROJECT_KEY,JSON.stringify(first));const shelf=createProjectShelf(storage);
 assert.equal(shelf.list().length,1);assert.deepEqual(shelf.load(a.id),first);
 const update=applyEdit(b,{op:'update',id:b.pieces[0].id,patch:{finish:'oak'}});
 const second={project:update,history:[b],future:[],budget:2500};shelf.save(second);
 assert.equal(shelf.list().length,2);assert.deepEqual(shelf.load(a.id),first);assert.deepEqual(shelf.load(b.id),second);
 assert.deepEqual(JSON.parse(storage.getItem(LEGACY_PROJECT_KEY)),second);
 const duplicate=shelf.duplicate(b.id,'new-room',' copy');assert.equal(duplicate.project.id,'new-room');assert.deepEqual(duplicate.project.pieces,second.project.pieces);assert.deepEqual(duplicate.history,[]);assert.equal(duplicate.budget,2500);
 assert.equal(shelf.list().length,2);assert.equal(duplicate.project.name,b.name+' copy');
});
test('no silent overwrites on failed save; invalid saved records ignored',()=>{
 const s=new Storage(),a=newProject('custom'),b=newProject('living');s.setItem(LEGACY_PROJECT_KEY,JSON.stringify(projectData(a)));
 const shelf=createProjectShelf(s);const write=s.setItem.bind(s);
 s.setItem=(key,value)=>{if(key.startsWith('elka2.saved-project'))throw Error('quota');write(key,value)};
 assert.throws(()=>shelf.save(projectData(b)),/quota/);assert.deepEqual(shelf.load(a.id),projectData(a));
 s.setItem=write;s.setItem('elka2.saved-project.v1.fake','{"data":{"project":{"id":"fake"}}}');assert.equal(shelf.list().length,1);
});
