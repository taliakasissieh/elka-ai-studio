import test from 'node:test';import assert from 'node:assert/strict';import {newProject,applyEdit,validate,claddingWallContact,estimate} from './model.mjs';import {libraryDefaultSpec,validateLibraryDraft} from './library-configure.mjs';import {COLLECTION_CATALOGUE,collectionConcept,filterCollectionCatalogue} from './collection-catalogue.mjs';import {proposeCladdingTap,proposeQuickCladding} from './cladding-placement.mjs';
test('wall-only catalogue reference, measured turns and explicit full contact on four outer walls',()=>{
 const p=newProject('custom'),s=libraryDefaultSpec('wall-cladding');assert.equal(COLLECTION_CATALOGUE.length,38);assert.equal(collectionConcept('wall-cladding').piece.z,0);assert.deepEqual(filterCollectionCatalogue({category:'wall-finishes'}).map(x=>x.type),['wall-cladding']);
 for(const [x,z,rot]of [[2500,100,0],[100,1500,90],[2500,3900,180],[4900,1500,270]]){const r=proposeCladdingTap(p,s,'new',x,z);assert.ok(r);assert.equal(r.piece.rotation,rot);assert.ok(claddingWallContact(p.room,r.piece));assert.deepEqual(validate(r.nextProject),[]);assert.equal(estimate(r.nextProject).items[0].priceStatus,'excluded');assert.ok(validateLibraryDraft(p.room,{...s,rotation:rot}).ok);assert.equal(proposeQuickCladding(p,{...s,rotation:rot},'quick',{fixedRotation:true}).piece.rotation,rot);}
 assert.equal(proposeCladdingTap(p,s,'new',2500,2000),null);assert.equal(proposeCladdingTap(p,s,'new',100,100),null);assert.equal(proposeCladdingTap(p,{...s,rotation:90},'new',2500,100,{fixedRotation:true}),null);
 const n=applyEdit(p,{op:'room',patch:{notch:{corner:'north-west',w:1600,d:1400}}});
 const r=proposeCladdingTap(n,s,'inside',800,1400);assert.ok(r);assert.equal(claddingWallContact(n.room,r.piece).id,'notch-horizontal');
});

test('near-end wall tap clamps only to chosen measured run; no hidden rotation, obstacle or corner fallback',()=>{
 const p=newProject('custom'),s=libraryDefaultSpec('wall-cladding');
 for(const [x,z,rot,ex,ez] of [[250,50,0,0,0],[4750,50,0,3800,0],[50,250,90,0,0],[50,3750,90,0,2800],[250,3950,180,0,3960],[4750,3950,180,3800,3960],[4950,250,270,4960,0],[4950,3750,270,4960,2800]]){
  const result=proposeCladdingTap(p,s,'flush',x,z);assert.ok(result);assert.deepEqual([result.piece.rotation,result.piece.x,result.piece.z],[rot,ex,ez]);assert.ok(claddingWallContact(p.room,result.piece));assert.deepEqual(validate(result.nextProject),[]);
 }
 assert.equal(proposeCladdingTap(p,s,'ambiguous',100,100),null);assert.equal(proposeCladdingTap(p,s,'near-ambiguous',97,91),null);
 assert.equal(proposeCladdingTap(p,{...s,rotation:0},'wrong-nearest',50,100,{fixedRotation:true}),null);
 const n=applyEdit(p,{op:'room',patch:{notch:{corner:'north-west',w:1600,d:1400}}});
 const inner=proposeCladdingTap(n,s,'inner',250,1450);assert.ok(inner);assert.equal(claddingWallContact(n.room,inner.piece).id,'notch-horizontal');assert.deepEqual([inner.piece.x,inner.piece.z],[0,1400]);
 const blocked=applyEdit(p,{op:'room',patch:{features:[{id:'low-window',type:'window',wall:'north',offsetMm:0,widthMm:1000,sillMm:0,heightMm:1000}]}});
 assert.equal(proposeCladdingTap(blocked,s,'blocked',250,50),null);
 const floating={...libraryDefaultSpec('floating-media'),rotation:0};const f=proposeCladdingTap(p,floating,'floating',250,50,{fixedRotation:true});assert.ok(f);assert.deepEqual([f.piece.x,f.piece.z,f.piece.rotation,f.piece.y],[0,0,0,250]);
});
