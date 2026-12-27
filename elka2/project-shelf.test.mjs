import test from 'node:test';import assert from 'node:assert/strict';import {createProjectShelf,LEGACY_PROJECT_KEY} from './project-shelf.mjs';import {newProject,applyEdit} from './model.mjs';
class Storage{map=new Map();get length(){return this.map.size}key(i){return [...this.map.keys()][i]??null}getItem(k){return this.map.get(k)??null}setItem(k,v){this.map.set(k,String(v))}removeItem(k){this.map.delete(k)}}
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

test('capacity can be reclaimed by removing an explicit saved copy without touching a different resume or named checkpoint',()=>{
 const s=new Storage(),shelf=createProjectShelf(s),p=newProject('custom');
 for(let i=0;i<20;i++)shelf.save(projectData({...p,id:'saved-'+i},7000+i));
 const latest=s.getItem(LEGACY_PROJECT_KEY),other=s.getItem('elka2.saved-project.v1.saved-19'),checkpoint='elka2.revision-checkpoints.v1.saved-0';
 s.setItem(checkpoint,'separate checkpoint bytes');
 assert.throws(()=>shelf.save(projectData({...p,id:'new'})),e=>e.code==='SHELF_FULL');
 assert.equal(shelf.remove('saved-0'),true);assert.equal(shelf.list().length,19);
 assert.equal(s.getItem(LEGACY_PROJECT_KEY),latest);assert.equal(s.getItem('elka2.saved-project.v1.saved-19'),other);
 assert.equal(s.getItem(checkpoint),'separate checkpoint bytes');
 assert.throws(()=>shelf.load('saved-0'));assert.throws(()=>shelf.remove('saved-0'));
 shelf.save(projectData({...p,id:'new'},9000));assert.equal(shelf.list().length,20);assert.equal(shelf.load().project.id,'new');
});
test('selected quick resume removed only when matching; legacy-only migration and failure preserve recoverable design',()=>{
 const s=new Storage(),shelf=createProjectShelf(s),a=newProject('wardrobe'),b=newProject('living');
 s.setItem(LEGACY_PROJECT_KEY,JSON.stringify(projectData(a,7000)));assert.equal(shelf.remove(a.id),true);assert.equal(shelf.list().length,0);assert.equal(s.getItem(LEGACY_PROJECT_KEY),null);
 shelf.save(projectData(a,7000));shelf.save(projectData(b,8000));const key='elka2.saved-project.v1.'+b.id,raw=s.getItem(key),aRaw=s.getItem('elka2.saved-project.v1.'+a.id),drop=s.removeItem.bind(s);
 s.removeItem=k=>{if(k===LEGACY_PROJECT_KEY)throw Error('blocked');drop(k);};
 assert.throws(()=>shelf.remove(b.id),/blocked/);assert.equal(s.getItem(key),raw);assert.equal(shelf.load().project.id,b.id);
 s.removeItem=k=>{if(k===key)throw Error('blocked');drop(k);};
 assert.throws(()=>shelf.remove(b.id),/blocked/);assert.equal(s.getItem(LEGACY_PROJECT_KEY),null);assert.equal(s.getItem(key),raw);assert.deepEqual(shelf.load(b.id),projectData(b,8000));assert.equal(s.getItem('elka2.saved-project.v1.'+a.id),aRaw);
 s.removeItem=drop;assert.equal(shelf.remove(b.id),true);assert.deepEqual(shelf.load(),projectData(a,7000));assert.throws(()=>shelf.load(b.id));
});

test('same-millisecond saves and backward clock use persisted logical newest order, not random project IDs',()=>{
 const s=new Storage(),a={...newProject('custom'),id:'z-newer'},b={...newProject('custom'),id:'a-older'},originalNow=Date.now;
 try{
  Date.now=()=>1700000000000;
  let shelf=createProjectShelf(s);shelf.save(projectData(b,1000));shelf.save(projectData(a,2000));
  assert.deepEqual(shelf.list().map(x=>x.id),['z-newer','a-older']);assert.equal(shelf.load().project.id,'z-newer');
  Date.now=()=>1699999999999;
  const before=s.setItem.bind(s);s.setItem=(key,value)=>{if(key===LEGACY_PROJECT_KEY)throw Error('quota');before(key,value)};
  assert.equal(shelf.save(projectData(b,3000)).quickResume,false);
  shelf=createProjectShelf(s);assert.equal(shelf.load().project.id,'a-older');assert.equal(shelf.load().budget,3000);
  assert.equal(shelf.list()[0].savedAt,1699999999999);
 }finally{Date.now=originalNow;}
});

test('observed saved snapshot guard refuses stale two-tab edits and stale deletion without overwriting geometry/history/budget',()=>{
 const s=new Storage(),a=createProjectShelf(s),b=createProjectShelf(s),p=newProject('wardrobe'),id=p.pieces[0].id;
 const original=projectData(p,7000),saved=a.save(original,{expectedToken:null}),tabA=a.loadWithToken(p.id),tabB=b.loadWithToken(p.id);
 assert.equal(tabA.token,saved.token);assert.equal(tabA.token,tabB.token);
 const white=applyEdit(p,{op:'update',id,patch:{finish:'white'}}),sage=applyEdit(p,{op:'update',id,patch:{finish:'sage'}});
 const wa=a.save({project:white,history:[p],future:[],budget:7100},{expectedToken:tabA.token}),prior=[...s.map];
 assert.throws(()=>b.save({project:sage,history:[p],future:[],budget:7200},{expectedToken:tabB.token}),e=>e.code==='SAVED_COPY_CHANGED');assert.deepEqual([...s.map],prior);
 assert.throws(()=>b.remove(p.id,{expectedToken:tabB.token}),e=>e.code==='SAVED_COPY_CHANGED');assert.deepEqual([...s.map],prior);
 const newest=b.loadWithToken(p.id);assert.equal(newest.token,wa.token);assert.deepEqual(newest.data.project,white);assert.equal(newest.data.budget,7100);
 // Deletion by a different tab cannot silently resurrect an old saved record.
 a.remove(p.id,{expectedToken:newest.token});assert.throws(()=>b.save(newest.data,{expectedToken:newest.token}),e=>e.code==='SAVED_COPY_CHANGED');assert.equal(a.list().length,0);
 assert.equal(b.save(newest.data,{expectedToken:null}).data.project.id,p.id); // Explicit new save after own confirmed removal can re-save working copy.
});
test('unrelated save, same snapshot save and legacy-only migration do not cause false stale conflicts',()=>{
 const s=new Storage(),a=createProjectShelf(s),b=createProjectShelf(s),p=newProject('custom'),q=newProject('living'),data=projectData(p,7000);
 s.setItem(LEGACY_PROJECT_KEY,JSON.stringify(data));const tab=a.loadWithToken(p.id);
 b.save(projectData(q,8000),{expectedToken:null});assert.equal(a.loadWithToken(p.id).token,tab.token);
 const r=a.save(tab.data,{expectedToken:tab.token});assert.equal(r.token,tab.token);
 assert.equal(b.save(tab.data,{expectedToken:tab.token}).token,tab.token);
 const raw=[...s.map];assert.throws(()=>a.save(tab.data,{expectedToken:null}),e=>e.code==='SAVED_COPY_CHANGED');assert.deepEqual([...s.map],raw);
 // A corrupted record with a matching ID fails closed rather than being overwritten.
 s.setItem('elka2.saved-project.v1.'+p.id,'bad json');const corrupt=[...s.map];
 assert.throws(()=>a.save(data,{expectedToken:tab.token}),e=>e.code==='SAVED_COPY_CHANGED');assert.deepEqual([...s.map],corrupt);
});

test('exact identity occupancy includes legacy-only and rejects corrupt matching records',()=>{
 const data={project:newProject('custom'),history:[],future:[]},raw=new Map(),storage={get length(){return raw.size},key:i=>[...raw.keys()][i]??null,getItem:k=>raw.get(k)??null,setItem:(k,v)=>raw.set(k,v)},shelf=createProjectShelf(storage);
 assert.equal(shelf.hasIdentity(data.project.id),false);
 storage.setItem('elka2.project.v1',JSON.stringify(data));assert.equal(shelf.hasIdentity(data.project.id),true);
 storage.setItem('elka2.saved-project.v1.'+data.project.id,'broken');assert.throws(()=>shelf.hasIdentity(data.project.id),e=>e.code==='SAVED_COPY_CHANGED');
 assert.equal(raw.get('elka2.saved-project.v1.'+data.project.id),'broken');
});
