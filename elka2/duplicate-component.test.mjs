import test from 'node:test';import assert from 'node:assert/strict';import {newProject,applyEdit,duplicateComponent,validate,estimate,bom} from './model.mjs';
test('duplicate full rotated component preserves state/price/BOM with fresh ID and actual geometry',()=>{
 let p=newProject('custom');p=applyEdit(p,{op:'add',piece:{id:'a',type:'wardrobe',x:1200,z:1000,rotation:90,finish:'oak',interior:{front:'glass',shelves:3,drawers:0,hanging:'long',panelMm:18}}});
 const q=duplicateComponent(p,'a','copy');const a=p.pieces[0],b=q.pieces[1];const {id,x,z,...reference}=a,{id:_i,x:_x,z:_z,...clone}=b;
 assert.deepEqual(clone,reference);assert.ok(x!==_x||z!==_z);assert.deepEqual(validate(q),[]);assert.equal(p.pieces.length,1);assert.equal(estimate(q).total,estimate(p).total*2);
 const panels=bom(q).panels;assert.equal(new Set(panels.map(p=>p.id)).size,panels.length);assert.equal(panels.filter(p=>p.pieceId==='copy').length,panels.filter(p=>p.pieceId==='a').length);
});
test('duplicate fails atomically when room full or ID already used; legacy optional worktop preserved',()=>{
 let p=newProject('custom');p=applyEdit(p,{op:'room',patch:{w:1200,d:1000}});
 p=applyEdit(p,{op:'add',piece:{id:'a',type:'base',x:0,z:0,w:600,d:1000}});delete p.pieces[0].worktop;assert.deepEqual(validate(p),[]);
 const q=duplicateComponent(p,'a','b');assert.ok(!Object.hasOwn(q.pieces[1],'worktop'));assert.deepEqual(validate(q),[]);
 const before=JSON.stringify(q);assert.throws(()=>duplicateComponent(q,'a','c'),/No clear nearby/);assert.throws(()=>duplicateComponent(q,'a','b'),/unique ID/);assert.equal(JSON.stringify(q),before);
});
test('duplicate will not fill a measured doorway reserve',()=>{
 let p=newProject('custom');p=applyEdit(p,{op:'room',patch:{w:3000,d:2000,features:[{id:'door',type:'door',wall:'north',offsetMm:600,widthMm:900,heightMm:2000,sillMm:0}]}});
 p=applyEdit(p,{op:'add',piece:{id:'a',type:'base',x:0,z:0}});const q=duplicateComponent(p,'a','b');assert.deepEqual(validate(q),[]);assert.ok(!(q.pieces[1].z===0&&q.pieces[1].x===600));
});
test('measured opening-edge fallback exact off-grid pocket, preserves prior nearest success and source fields',()=>{
 const mk=(secondStart=1000)=>applyEdit(newProject('custom'),{op:'room',patch:{w:2600,d:1000,features:[{id:'d1',type:'door',wall:'north',offsetMm:0,widthMm:500,heightMm:2100,sillMm:0},{id:'d2',type:'door',wall:'north',offsetMm:secondStart,widthMm:1600-secondStart,heightMm:2100,sillMm:0},{id:'d3',type:'door',wall:'north',offsetMm:2100,widthMm:500,heightMm:2100,sillMm:0}]}});
 const p=applyEdit(mk(),{op:'add',piece:{id:'a',type:'chair',x:1600,z:0,finish:'sage'}}),old=JSON.stringify(p),q=duplicateComponent(p,'a','b');
 assert.deepEqual(q.pieces[1],{...p.pieces[0],id:'b',x:500,z:0});assert.deepEqual(validate(q),[]);assert.equal(JSON.stringify(p),old);
 const no=applyEdit(mk(990),{op:'add',piece:{id:'a',type:'chair',x:1600,z:0}});assert.throws(()=>duplicateComponent(no,'a','b'),/No clear nearby/);
 const legacy=applyEdit(newProject('custom'),{op:'add',piece:{id:'a',type:'chair',x:0,z:0}});assert.deepEqual([duplicateComponent(legacy,'a','b').pieces[1].x,duplicateComponent(legacy,'a','b').pieces[1].z],[500,0]);
});
test('notched measured pocket fallback and full canonical column/opening avoidance',()=>{
 const base=applyEdit(newProject('custom'),{op:'room',patch:{w:2600,d:1600,notch:{corner:'north-west',w:430,d:600},features:[{id:'d1',type:'door',wall:'north',offsetMm:930,widthMm:670,heightMm:2100,sillMm:0},{id:'d2',type:'door',wall:'north',offsetMm:2100,widthMm:500,heightMm:2100,sillMm:0}],columns:[{id:'post',x:0,z:670,w:2600,d:930}]}});
 const p=applyEdit(base,{op:'add',piece:{id:'a',type:'chair',x:1600,z:0}}),q=duplicateComponent(p,'a','b');
 assert.deepEqual([q.pieces[1].x,q.pieces[1].z],[430,0]);assert.deepEqual(validate(q),[]);
});
