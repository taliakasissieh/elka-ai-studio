import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,bom} from './model.mjs';
import {createRevisionCheckpointStore,checkpointName,sameCheckpointProject,MAX_CHECKPOINTS} from './revision-checkpoints.mjs';
const memory=()=>{const m=new Map();return {m,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const fixture=()=>{let p=newProject('custom');p=applyEdit(p,{op:'room',patch:{columns:[{id:'post',x:2200,z:2200,w:300,d:300}]}});return applyEdit(p,{op:'add',piece:{id:'wardrobe',type:'wardrobe',x:0,z:0,w:1400,h:2400,d:600,finish:'oak',interior:{front:'sliding-mirror',shelves:2,drawers:0,hanging:'long',panelMm:18}}});};
test('explicit local checkpoint save, detached canonical snapshot, actual timestamp, separate project identity',()=>{
 const s=memory();let i=0;const store=createRevisionCheckpointStore(s,{now:()=>1700000000000+i,createId:()=>`checkpoint-${++i}`}),p=fixture(),original=JSON.stringify(p);
 assert.deepEqual(store.list(p.id),[]);assert.equal(s.m.size,0);
 const saved=store.save(p,'  First oak concept  ');assert.equal(saved.name,'First oak concept');assert.equal(saved.savedAt,1700000000001);assert.equal(s.m.size,1);
 const next=applyEdit(p,{op:'update',id:'wardrobe',patch:{finish:'white'}});
 const second=store.save(next,'Ivory concept');assert.equal(store.list(p.id)[0].id,second.id);assert.equal(store.list(p.id).length,2);
 const loaded=store.load(p.id,saved.id);assert.deepEqual(loaded.project,p);assert.deepEqual(estimate(loaded.project),estimate(p));assert.deepEqual(bom(loaded.project),bom(p));
 saved.project.pieces[0].w=200;loaded.project.pieces[0].finish='sand';assert.equal(JSON.stringify(store.load(p.id,saved.id).project),original);
 assert.equal(JSON.stringify(p),original);assert.deepEqual(store.list(newProject('custom').id),[]);
});
test('name validation, duplicate case/normalization, hard cap and no write on error',()=>{
 const s=memory();let n=0;const store=createRevisionCheckpointStore(s,{createId:()=>`r-${++n}`}),p=fixture();
 for(const name of ['', '   ','x'.repeat(61),'bad\nline','bad\u202e']){assert.equal(checkpointName(name),null);assert.throws(()=>store.save(p,name),e=>e.code==='INVALID_NAME');}
 assert.equal(s.m.size,0);store.save(p,'Oak');assert.throws(()=>store.save(p,' oak '),e=>e.code==='DUPLICATE_NAME');
 for(let i=1;i<MAX_CHECKPOINTS;i++)store.save(p,'Milestone '+i);
 const before=[...s.m.entries()];assert.throws(()=>store.save(p,'Extra'),e=>e.code==='FULL');assert.deepEqual([...s.m.entries()],before);
});
test('corrupt local record and storage failures remain untouched, invalid model/cross-project fail closed',()=>{
 const s=memory(),p=fixture(),store=createRevisionCheckpointStore(s),r=store.save(p,'Oak'),key=[...s.m.keys()][0];
 const good=s.m.get(key);s.m.set(key,'broken JSON');assert.throws(()=>store.list(p.id),e=>e.code==='INVALID_STORAGE');assert.throws(()=>store.save(p,'New'),e=>e.code==='INVALID_STORAGE');assert.equal(s.m.get(key),'broken JSON');
 s.m.set(key,good);const readonly={getItem:k=>s.m.get(k)??null,setItem(){throw Error('quota')}};assert.throws(()=>createRevisionCheckpointStore(readonly).save(p,'New'),e=>e.code==='STORAGE_WRITE_FAILED');assert.equal(s.m.get(key),good);
 assert.throws(()=>createRevisionCheckpointStore(null).list(p.id),e=>e.code==='STORAGE_UNAVAILABLE');
 assert.throws(()=>store.load(newProject('custom').id,r.id),e=>e.code==='NOT_FOUND');
 assert.throws(()=>store.save({...p,room:{w:0,d:1,h:1}},'Invalid'),e=>e.code==='INVALID_PROJECT');
});
test('same canonical model structural equality recognizes key order but preserves actual differences',()=>{
 const p=fixture(),copy=structuredClone(p);assert.ok(sameCheckpointProject(p,copy));assert.ok(sameCheckpointProject(p,Object.fromEntries(Object.entries(p).reverse())));
 copy.pieces[0].finish='white';assert.equal(sameCheckpointProject(p,copy),false);
 assert.equal(sameCheckpointProject(p,newProject('custom')),false);
});
