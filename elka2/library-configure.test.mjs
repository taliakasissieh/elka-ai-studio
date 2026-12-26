import test from 'node:test';import assert from 'node:assert/strict';
import {CATALOG,newProject,applyEdit,estimate,bom,bounds} from './model.mjs';
import {libraryDefaultSpec,validateLibraryDraft,configuredPlacementPiece,libraryDraftPrice} from './library-configure.mjs';
test('all actual catalogue defaults reprice through canonical model, same exact placed dimensions and scope',()=>{
 const room=newProject('custom'),before=JSON.stringify(room);
 for(const entry of CATALOG){
  const spec=libraryDefaultSpec(entry.type),draft=validateLibraryDraft(room.room,spec);
  assert.ok(draft.ok,entry.type+' '+draft.reason);
  const p=applyEdit(room,{op:'add',piece:configuredPlacementPiece(draft.spec,'configured',0,0)}),line=estimate(p).items[0];
  assert.equal(draft.amount,line.amount);assert.equal(draft.priceStatus,line.priceStatus??'provisional');assert.equal(p.pieces[0].finish,'oak');assert.equal(p.pieces[0].w,entry.w);
 }
 assert.equal(JSON.stringify(room),before);
});
test('custom rotated dimensions and finish use exact price; draft geometry excludes actual position until apply',()=>{
 let room=newProject('custom');room=applyEdit(room,{op:'room',patch:{columns:[{id:'fixed',x:900,z:900,w:300,d:300}]}});
 const spec={...libraryDefaultSpec('wardrobe'),w:1600,d:700,h:2450,rotation:90,finish:'white'};
 const draft=validateLibraryDraft(room.room,spec);assert.equal(draft.ok,true);assert.deepEqual(draft.footprint,{w:700,d:1600});
 assert.deepEqual(draft.spec,spec);assert.throws(()=>applyEdit(room,{op:'add',piece:configuredPlacementPiece(draft.spec,'blocked',800,800)}),/column/i);
 const p=applyEdit(room,{op:'add',piece:configuredPlacementPiece(draft.spec,'valid',2400,0)});
 assert.equal(estimate(p).items[0].amount,draft.amount);assert.deepEqual(bounds(p.pieces[0]),{x:2400,z:0,w:700,d:1600});assert.equal(bom(p).pieces[0].dimensions.w,1600);
 assert.equal(room.pieces.length,0);
});
test('invalid measurements/range/elevation/room/appliance constraints fail closed, excluded price explicit',()=>{
 const room={w:1000,d:3000,h:2600};
 const wardrobe={...libraryDefaultSpec('wardrobe'),w:1200,d:600,h:2400,rotation:0};
 assert.equal(validateLibraryDraft(room,wardrobe).reason,'ROOM_ENVELOPE');assert.equal(validateLibraryDraft(room,{...wardrobe,rotation:90}).ok,true);
 assert.equal(validateLibraryDraft(room,{...wardrobe,w:1000.5}).reason,'INVALID_FIELDS');
 assert.equal(validateLibraryDraft(room,{...libraryDefaultSpec('wall'),h:1200,y:1500}).reason,'ROOM_ENVELOPE');
 assert.equal(validateLibraryDraft({w:5000,d:4000,h:2700},{...libraryDefaultSpec('dishwasher'),w:800}).reason,'COMPONENT_MODEL');
 const fridge=validateLibraryDraft({w:5000,d:4000,h:2700},libraryDefaultSpec('fridge'));assert.ok(fridge.ok);assert.equal(fridge.priceStatus,'excluded');assert.equal(libraryDraftPrice(fridge,'en'),'Supply excluded');assert.match(libraryDraftPrice(fridge,'ar'),/مستثنى/);
});
