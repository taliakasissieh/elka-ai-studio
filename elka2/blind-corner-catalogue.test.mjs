import test from 'node:test';import assert from 'node:assert/strict';
import {interiorFor,validate,estimate,blindCornerPlan} from './model.mjs';
import {collectionConcept,COLLECTION_CATALOGUE,filterCollectionCatalogue} from './collection-catalogue.mjs';
import {libraryDefaultSpec,validateLibraryDraft} from './library-configure.mjs';
import {catalogPriceReference,catalogMatches} from './catalog-ui.mjs';
test('37th actual blind-corner base has one hinged access and fixed blind face, supplier scope excluded',()=>{
 const {piece,project,entry}=collectionConcept('blind-corner-base');assert.equal(COLLECTION_CATALOGUE.length,38);assert.deepEqual([piece.w,piece.d,piece.h],[1100,600,820]);assert.equal(interiorFor(piece).front,'hinged');assert.equal(interiorFor(piece).shelves,1);assert.deepEqual(validate(project),[]);assert.ok(blindCornerPlan(piece));assert.equal(estimate(project).excludedItems[0].reason,'BLIND_CORNER_BASE_SUPPLY_AND_INSTALLATION_UNQUOTED');assert.equal(catalogPriceReference(piece.type).amount,null);assert.match(catalogPriceReference(piece.type).text,/unquoted/);assert.match(catalogPriceReference(piece.type,'ar').text,/غير مسعّرين/);assert.ok(catalogMatches(entry,'kitchen'));assert.ok(filterCollectionCatalogue({category:'kitchen'}).some(e=>e.type===piece.type));
 const spec=libraryDefaultSpec(piece.type);assert.ok(validateLibraryDraft(project.room,{...spec,w:1200}).ok);assert.equal(validateLibraryDraft(project.room,{...spec,w:899}).ok,false);assert.equal(validateLibraryDraft(project.room,{...spec,d:701}).ok,false);assert.equal(validateLibraryDraft(project.room,{...spec,h:951}).ok,false);
});
