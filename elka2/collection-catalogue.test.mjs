import test from 'node:test';
import assert from 'node:assert/strict';
import {CATALOG,newProject,applyEdit,validate,estimate,bom,bounds} from './model.mjs';
import {COLLECTION_CATALOGUE,collectionConcept,filterCollectionCatalogue} from './collection-catalogue.mjs';

test('all 36 actual canonical catalogue types have exact editable detached default concept, price and preliminary BOM',()=>{
 assert.equal(COLLECTION_CATALOGUE.length,CATALOG.length);
 assert.equal(CATALOG.length,36);
 assert.deepEqual(COLLECTION_CATALOGUE.map(e=>e.id),CATALOG.map(c=>c.type));
 const projectIds=new Set();
 for(const c of CATALOG){
  const {entry,project,piece,estimate:q,bom:b}=collectionConcept(c.type);
  assert.equal(project.kind,'custom');assert.equal(project.pieces.length,1);
  assert.deepEqual(validate(project),[]);
  assert.ok(!projectIds.has(project.id));projectIds.add(project.id);
  assert.equal(piece.type,c.type);assert.equal(piece.finish,'oak');
  const {w,d,h}=c;
  assert.deepEqual([entry.w,entry.d,entry.h],[w,d,h]);
  assert.deepEqual([piece.w,piece.d,piece.h],[w,d,h]);
  assert.equal(piece.x,Math.floor((project.room.w-w)/2));assert.equal(piece.z,['wall-cladding','floating-media'].includes(c.type)?0:Math.floor((project.room.d-d)/2));
  assert.equal(piece.y??0,c.type==='wall'?1450:c.type==='floating-media'?250:0);
  assert.deepEqual(bounds(piece),{x:piece.x,z:piece.z,w,d});
  const independent=applyEdit(newProject('custom'),{op:'add',piece:{id:piece.id,type:c.type,x:piece.x,z:piece.z,w,d,h,rotation:0,finish:'oak'}});
  assert.deepEqual(independent.pieces,[piece]);
  assert.deepEqual(q,estimate(independent));
  assert.equal(b.projectId,project.id);assert.deepEqual(b,{...bom(independent),projectId:project.id});
  assert.equal(q.items.length,1);assert.equal(q.items[0].amount,entry.amount);assert.equal(q.total,entry.amount);
  assert.equal(entry.priceStatus,q.items[0].priceStatus??'provisional');
  assert.deepEqual(entry.excludedItems,q.excludedItems);
  assert.equal(entry.provisional,true);assert.equal(entry.unquoted,false);
  assert.equal(b.nativeImportVerified,false);assert.deepEqual(b.pieces[0].dimensions,{w,d,h});
  assert.equal(b.pieces.length,1);
  assert.equal(b.pieces[0].finish,'oak');
 }
});
test('references disclose actual scope; excluded fridge is not a 0 JOD sale and appliance prices reflect only furniture/worktop',()=>{
 const e=t=>collectionConcept(t).entry;
 assert.equal(e('shoe-storage').amount,0);assert.equal(e('shoe-storage').priceStatus,'excluded');assert.equal(e('shoe-storage').incomplete,true);assert.equal(e('shoe-storage').excludedItems[0].reason,'SHOE_STORAGE_SUPPLY_AND_INSTALLATION_UNQUOTED');assert.match(e('shoe-storage').scopeNote,/shoe|shelf/i);
 assert.equal(e('dressing-island').amount,0);assert.equal(e('dressing-island').priceStatus,'excluded');assert.equal(e('dressing-island').incomplete,true);assert.equal(e('dressing-island').excludedItems[0].reason,'DRESSING_ISLAND_SUPPLY_AND_INSTALLATION_UNQUOTED');assert.match(e('dressing-island').scopeNote,/dressing|island/i);
 assert.equal(e('floating-media').amount,0);assert.equal(e('floating-media').priceStatus,'excluded');assert.equal(e('floating-media').incomplete,true);assert.equal(e('floating-media').excludedItems[0].reason,'FLOATING_MEDIA_SUPPLY_AND_INSTALLATION_UNQUOTED');assert.match(e('floating-media').scopeNote,/floating|mounting|anchor/i);
 assert.equal(e('wall-cladding').amount,0);assert.equal(e('wall-cladding').priceStatus,'excluded');assert.equal(e('wall-cladding').incomplete,true);assert.equal(e('wall-cladding').excludedItems[0].reason,'FLUTED_CLADDING_SUPPLY_AND_INSTALLATION_UNQUOTED');assert.match(e('wall-cladding').scopeNote,/cladding|wall.*supply|fabrication/i);
 assert.equal(e('fridge').amount,0);assert.equal(e('fridge').priceStatus,'excluded');
 assert.match(e('fridge').scopeNote,/supply excluded/);
 assert.equal(e('dishwasher').amount,85);assert.equal(e('dishwasher').priceStatus,'worktop-only');
 assert.equal(e('oven-tower').amount,742.6);assert.equal(e('oven-tower').priceStatus,'cabinet-only');
 assert.equal(e('hob-base').amount,310.2);assert.equal(e('hob-base').priceStatus,'cabinet-only');
 for(const t of ['fridge','dishwasher','oven-tower','hob-base']){assert.equal(e(t).excludedItems.length,1);assert.equal(e(t).incomplete,true);}
 for(const t of ['tv','media-wall','bed']){assert.equal(e(t).incomplete,true);assert.equal(e(t).excludedItems.length,0);}
 assert.match(e('bed').scopeNote,/bedding/);assert.match(e('tv').scopeNote,/screen supply excluded/);
 assert.equal(e('wardrobe').amount,987);assert.equal(e('sofa').amount,1363);
});
test('bilingual category and search, exact type IDs, shared storage category and immutable records',()=>{
 assert.equal(filterCollectionCatalogue().length,36);
 assert.deepEqual(filterCollectionCatalogue({query:'  DISHWASHER  '}).map(e=>e.id),['dishwasher']);
 assert.deepEqual(filterCollectionCatalogue({query:'كُونسول'}).map(e=>e.id),['console']);
 assert.deepEqual(filterCollectionCatalogue({query:'كونسول'}).map(e=>e.id),['console']);
 assert.ok(filterCollectionCatalogue({query:'خزانة',category:'kitchen'}).length>=4);
 assert.ok(filterCollectionCatalogue({category:'storage'}).some(e=>e.id==='wardrobe'));
 assert.ok(filterCollectionCatalogue({category:'living',query:'sofa'}).some(e=>e.id==='sectional'));
 assert.deepEqual(filterCollectionCatalogue({category:'nonsense'}),[]);
 assert.deepEqual(filterCollectionCatalogue({query:'not a real category'}),[]);
 assert.throws(()=>collectionConcept('constructor'));
 assert.throws(()=>collectionConcept(''));
 assert.throws(()=>{COLLECTION_CATALOGUE[0].amount=0});
 assert.throws(()=>{collectionConcept('fridge').entry.excludedItems[0].reason='FREE'});
});
test('editing a preview never mutates a second preview, default record or unrelated project',()=>{
 for(const c of CATALOG){
  const first=collectionConcept(c.type),other=collectionConcept(c.type);
  assert.notEqual(first.project.id,other.project.id);
  const original=JSON.stringify(other.project);
  const edited=applyEdit(first.project,{op:'update',id:first.piece.id,patch:{finish:'walnut',x:first.piece.x+10}});
  assert.deepEqual(validate(edited),[]);assert.equal(edited.pieces[0].finish,'walnut');
  assert.equal(first.piece.finish,'oak');assert.equal(JSON.stringify(other.project),original);
  assert.deepEqual(collectionConcept(c.type).estimate,other.estimate);
  const fresh=collectionConcept(c.type);assert.equal(fresh.bom.projectId,fresh.project.id);assert.deepEqual(fresh.bom,{...other.bom,projectId:fresh.project.id});
 }
});
