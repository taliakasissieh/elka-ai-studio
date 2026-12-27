import test from 'node:test';import assert from 'node:assert/strict';
import {platformBedPlan,interiorFor,validate,estimate,worktopFor,upholsteryProfileFor,applyEdit} from './model.mjs';
import {collectionConcept,COLLECTION_CATALOGUE,filterCollectionCatalogue} from './collection-catalogue.mjs';
import {libraryDefaultSpec,validateLibraryDraft} from './library-configure.mjs';
import {catalogPriceReference,catalogMatches} from './catalog-ui.mjs';
test('39th actual headboardless editable platform bed reference; upholstery only base, mattress envelope not supplied, excluded price',()=>{
 const {piece,project,entry}=collectionConcept('platform-bed');assert.equal(COLLECTION_CATALOGUE.length,39);assert.deepEqual([piece.w,piece.d,piece.h],[1900,2100,520]);assert.deepEqual(validate(project),[]);const p=platformBedPlan(piece);
 assert.deepEqual([p.headboard,p.feetCount,p.feetHeightMm,p.baseHeightMm,p.mattressWidthMm,p.mattressDepthMm,p.mattressHeightMm,p.overallHeightMm],[false,4,40,280,1800,2000,200,520]);assert.equal(interiorFor(piece),null);assert.equal(worktopFor(piece),null);assert.equal(upholsteryProfileFor(piece),'standard');
 const q=applyEdit(project,{op:'update',id:piece.id,patch:{upholsteryProfile:'linen-ivory'}});assert.equal(upholsteryProfileFor(q.pieces[0]),'linen-ivory');assert.deepEqual(platformBedPlan(q.pieces[0]),p);assert.equal(estimate(q).excludedItems[0].reason,'PLATFORM_BED_SUPPLY_AND_INSTALLATION_UNQUOTED');
 assert.equal(catalogPriceReference(piece.type).amount,null);assert.match(catalogPriceReference(piece.type).text,/unquoted/);assert.match(catalogPriceReference(piece.type,'ar').text,/غير مسعّرين/);assert.match(entry.scopeNote,/mattress.*bedding|bedding.*mattress/i);assert(catalogMatches(entry,'bedroom'));assert(filterCollectionCatalogue({category:'bedroom',query:'سرير منصة'}).some(e=>e.type===piece.type));
 const spec=libraryDefaultSpec(piece.type);assert.ok(validateLibraryDraft(project.room,{...spec,w:1800,d:2200,h:550,rotation:90,finish:'walnut'}).ok);for(const patch of [{w:999},{w:2401},{d:1899},{d:2401},{h:399},{h:701}])assert.equal(validateLibraryDraft(project.room,{...spec,...patch}).ok,false);
});
