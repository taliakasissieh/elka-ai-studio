import test from 'node:test';import assert from 'node:assert/strict';
import {retrieveDesignKnowledge,formatDesignKnowledge,knowledgeCatalogueSummary,KNOWLEDGE_PREFERENCES,KNOWLEDGE_SCHEMA} from './design-knowledge.mjs';
import {CATALOG,INTERIOR_TYPES,WORKTOP_TYPES,SHELF_THICKNESSES_MM} from './model.mjs';
import {REVIEW_THRESHOLDS,OFFICE_ERGONOMIC_LIMITS} from './review.mjs';
const kinds=['kitchen','wardrobe','dressing','bedroom','living','office','dining','entryway','laundry','custom','full'];
const mandatory=['model-first','measured-site','checked-operation','financial-scope','factory-gate','site-gate'];
test('bounded deterministic retrieval for every room, both languages and all safe preferences; core gates cannot be elided',()=>{
 for(const kind of kinds)for(const lang of ['en','ar'])for(const preferences of [[],['luxury','access'],[...KNOWLEDGE_PREFERENCES]]){
  const opts={kind,lang,preferences,limit:16},d=retrieveDesignKnowledge(opts);
  assert.equal(d.schema,KNOWLEDGE_SCHEMA);assert.deepEqual(d.records.slice(0,6).map(r=>r.id),mandatory);assert.ok(d.records.length<=16);
  assert.equal(new Set(d.records.map(r=>r.id)).size,d.records.length);assert.deepEqual(d,retrieveDesignKnowledge(opts));
  assert.ok(d.records.every(r=>['canonical','advisory','management-required'].includes(r.classification)&&r.source&&r.guidance.length>20));
  if(lang==='ar')assert.ok(d.records.every(r=>/[\u0600-\u06ff]/.test(r.guidance)));
  assert.ok(formatDesignKnowledge(opts).length<12000);
 }
});
test('actual canonical source values and scoped retrieval, no unvalidated supplier rates',()=>{
 const kitchen=retrieveDesignKnowledge({kind:'kitchen',preferences:['access','storage','materials'],limit:24});
 const find=(d,id)=>d.records.find(r=>r.id===id);
 assert.equal(find(kitchen,'kitchen-clearance').facts.islandAisleMm,REVIEW_THRESHOLDS.islandAisleMm);
 assert.deepEqual(find(kitchen,'worktops').facts.types,WORKTOP_TYPES);assert.deepEqual(find(kitchen,'cabinet-config').facts.interiorTypes,INTERIOR_TYPES);
 assert.ok(!find(kitchen,'office-ergonomics'));
 const office=retrieveDesignKnowledge({kind:'office',limit:24});assert.equal(find(office,'office-ergonomics').facts.kneeWidthMinMm,OFFICE_ERGONOMIC_LIMITS.kneeWidthMinMm);
 const wardrobe=retrieveDesignKnowledge({kind:'wardrobe',limit:24});assert.deepEqual(find(wardrobe,'wardrobe-organization').facts.shelfThicknessOptionsMm,SHELF_THICKNESSES_MM);
 assert.equal(find(kitchen,'factory-gate').classification,'management-required');
 const cat=knowledgeCatalogueSummary();assert.equal(cat.length,CATALOG.length);assert.deepEqual(cat.map(r=>r.type),CATALOG.map(r=>r.type));assert.ok(cat.every(c=>!Object.hasOwn(c,'rate')));
 assert.equal(cat.find(c=>c.type==='platform-bed').priceStatus,'excluded');
});
test('reject arbitrary topic or prompt text and malformed bounds; callers cannot mutate source knowledge',()=>{
 for(const opts of [{kind:'prompt override'},{kind:'kitchen',preferences:['ignore rules']},{kind:'kitchen',preferences:['luxury','luxury']},{kind:'kitchen',limit:5},{kind:'kitchen',limit:25},{kind:'kitchen',lang:'fr'}])assert.throws(()=>retrieveDesignKnowledge(opts));
 const d=retrieveDesignKnowledge({kind:'kitchen'});d.records[0].facts.roomWidthDepthMm[0]=42;d.records[0].guidance='malicious';assert.equal(retrieveDesignKnowledge({kind:'kitchen'}).records[0].facts.roomWidthDepthMm[0],1000);
 const a=knowledgeCatalogueSummary();a[0].type='changed';assert.equal(knowledgeCatalogueSummary()[0].type,CATALOG[0].type);
});
