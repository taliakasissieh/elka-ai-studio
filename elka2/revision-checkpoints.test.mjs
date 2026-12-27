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

test('detached checkpoint inventory reads only its exact namespace, preserves corrupt record and excludes active/saved projects',()=>{
 const m=new Map(),reads=[],storage={get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>{reads.push(k);return m.get(k)??null},setItem:(k,v)=>m.set(k,v)};
 let n=0;const store=createRevisionCheckpointStore(storage,{now:()=>1700000000000+n,createId:()=>`detached-${++n}`}),a=fixture(),b=newProject('bedroom'),c=newProject('custom');
 const oa=store.save(a,'Retained oak'),ob=store.save(b,'Still saved'),oc=store.save(c,'Still active');
 m.set('elka2.revision-checkpoints.v1.corrupt','invalid JSON');m.set('unrelated-site-key','do not read');m.set('elka2.saved-project.v1.other','not checkpoint');const before=[...m];reads.length=0;
 const found=store.listDetached([b.id,c.id]);assert.deepEqual(found.records,[oa]);assert.equal(found.unreadable,1);
 assert.ok(reads.every(k=>k.startsWith('elka2.revision-checkpoints.v1.')));assert.ok(!reads.some(k=>k.endsWith(b.id)||k.endsWith(c.id)));assert.deepEqual([...m],before);
 found.records[0].project.pieces[0].finish='white';assert.deepEqual(store.load(a.id,oa.id),oa);
 assert.deepEqual(store.listDetached([a.id,b.id,c.id]).records,[]);assert.equal(store.listDetached().records.length,3);
 assert.throws(()=>store.listDetached(['wrong id']),e=>e.code==='INVALID_PROJECT');assert.throws(()=>createRevisionCheckpointStore(null).listDetached([]),e=>e.code==='STORAGE_UNAVAILABLE');
});

test('remove exact observed checkpoint frees one slot and never touches current model or unrelated records',()=>{
 const s=memory(),p=fixture();let i=0;const store=createRevisionCheckpointStore(s,{createId:()=>`r-${++i}`});
 const a=store.save(p,'Remove me');for(let j=1;j<MAX_CHECKPOINTS;j++)store.save(p,'Keep '+j);
 const before=store.list(p.id),key=[...s.m.keys()][0],raw=s.m.get(key),changed=structuredClone(a);changed.name='Changed';
 assert.throws(()=>store.remove(p.id,changed),e=>e.code==='CHECKPOINT_CHANGED');assert.equal(s.m.get(key),raw);
 const readonly={getItem:k=>s.m.get(k)??null,setItem(){throw Error('quota')}};
 assert.throws(()=>createRevisionCheckpointStore(readonly).remove(p.id,a),e=>e.code==='STORAGE_WRITE_FAILED');assert.equal(s.m.get(key),raw);
 assert.equal(store.remove(p.id,a),true);assert.deepEqual(store.list(p.id),before.filter(r=>r.id!==a.id));
 const after=s.m.get(key);assert.throws(()=>store.remove(p.id,a),e=>e.code==='CHECKPOINT_CHANGED');assert.equal(s.m.get(key),after);
 const newRecord=store.save(p,'New milestone');assert.equal(store.list(p.id).length,MAX_CHECKPOINTS);assert.deepEqual(newRecord.project,p);
});
