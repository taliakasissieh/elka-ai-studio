import test from 'node:test';
import assert from 'node:assert/strict';
import {CATALOG, newProject,applyEdit,validate,estimate,bom,bounds,interiorFor} from './model.mjs';
const types=['sectional','dresser','vanity','console','bench','display','media-wall','side-table','fridge','oven-tower'];
test('ten new editable components validate, scale, and preserve honest estimate/BOM limits',()=>{
 for(const type of types){
 const c=CATALOG.find(c=>c.type===type);assert.ok(c?.labelAr);
 for(const rotation of [0,90,180,270]){
 const p=applyEdit(newProject('custom'),{op:'add',piece:{type,x:100,z:100,rotation}}),piece=p.pieces[0],b=bounds(piece);
 assert.deepEqual(validate(p),[]);assert.equal(b.w,rotation===90||rotation===270?c.d:c.w);
 const q=applyEdit(p,{op:'update',id:piece.id,patch:{w:c.w+100,finish:'oak'}});const e=estimate(p),changed=estimate(q),m=bom(p);
 assert.equal(q.pieces[0].w,c.w+100);assert.equal(m.nativeImportVerified,false);assert.equal(m.status,'PRELIMINARY_NOT_FOR_PRODUCTION');
 if(type==='fridge'){assert.equal(e.total,0);assert.equal(changed.total,0);assert.equal(e.items[0].priceStatus,'excluded');assert.equal(e.excludedItems[0].reason,'APPLIANCE_SUPPLY_EXCLUDED');assert.equal(m.pieces[0].applianceSupplyExcluded,true);}
 else {assert.ok(e.total>0);assert.notEqual(changed.total,e.total);}
 if(type==='oven-tower'){assert.equal(e.items[0].priceStatus,'cabinet-only');assert.equal(m.pieces[0].applianceSupplyExcluded,true);}
 if(['dresser','display'].includes(type)){assert.ok(m.panels.length>5);assert.equal(interiorFor(piece).drawers,type==='dresser'?4:0);assert.equal(interiorFor(piece).shelves,type==='display'?4:0);}
 else {assert.equal(m.panels.length,0);assert.ok(m.issues.some(x=>x.code.includes('TEMPLATE_REQUIRED')));}
 assert.throws(()=>applyEdit(p,{op:'add',piece:{type,x:100,z:100,rotation}}),/overlap/);
 }
 }
 assert.deepEqual(validate(newProject('entryway')),[]);assert.equal(newProject('entryway').pieces.length,3);
});
