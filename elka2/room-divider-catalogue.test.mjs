import test from 'node:test';import assert from 'node:assert/strict';
import {roomDividerPlan,interiorFor,validate,estimate,backThicknessFor,partitionRangeMm,worktopFor,interiorPlan} from './model.mjs';
import {collectionConcept,COLLECTION_CATALOGUE,filterCollectionCatalogue} from './collection-catalogue.mjs';
import {libraryDefaultSpec,validateLibraryDraft} from './library-configure.mjs';
import {catalogPriceReference,catalogMatches} from './catalog-ui.mjs';
test('38th actual open divider canonical reference, shelf levels within both bays, no back or doors and unquoted fabrication',()=>{
 const {piece,project,entry}=collectionConcept('room-divider');assert.equal(COLLECTION_CATALOGUE.length,39);assert.deepEqual([piece.w,piece.d,piece.h],[1600,400,1800]);assert.deepEqual(validate(project),[]);assert.equal(interiorFor(piece).front,'open');assert.equal(interiorFor(piece).shelves,3);const plan=roomDividerPlan(piece);
 assert.deepEqual([plan.dividerCenterMm,plan.dividerThicknessMm,plan.leftClearMm,plan.rightClearMm,plan.shelfLevels,plan.shelfDepthMm,plan.minClearGapMm],[800,18,773,773,3,400,427]);assert.equal(interiorPlan(piece).boxes.filter(b=>/^shelf-\d+-(left|right)$/.test(b.part)).length,6);assert.equal(interiorPlan(piece).boxes.some(b=>b.part==='back'||b.material==='front'),false);assert.equal(backThicknessFor(piece),null);assert.equal(partitionRangeMm(piece),null);assert.equal(worktopFor(piece),null);
 assert.equal(estimate(project).excludedItems[0].reason,'ROOM_DIVIDER_SUPPLY_AND_INSTALLATION_UNQUOTED');assert.equal(catalogPriceReference(piece.type).amount,null);assert.match(catalogPriceReference(piece.type).text,/unquoted/);assert.match(catalogPriceReference(piece.type,'ar').text,/غير مسعّرين/);
 for(const category of ['living','office','storage']){assert(catalogMatches(entry,category));assert(filterCollectionCatalogue({category,query:'فاصل غرفة'}).some(e=>e.type===piece.type));}
 const spec=libraryDefaultSpec(piece.type);assert.ok(validateLibraryDraft(project.room,{...spec,w:1800,d:450,h:2000,rotation:90,finish:'walnut'}).ok);for(const patch of [{w:899},{w:2201},{d:299},{d:501},{h:1199},{h:2401}])assert.equal(validateLibraryDraft(project.room,{...spec,...patch}).ok,false);
});
