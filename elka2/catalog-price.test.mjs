import test from 'node:test';import assert from 'node:assert/strict';
import {CATALOG,newProject,applyEdit,estimate} from './model.mjs';
import {COLLECTION_CATALOGUE} from './collection-catalogue.mjs';
import {catalogPriceReference,catalogMatches} from './catalog-ui.mjs';
import {libraryDefaultSpec,configuredPlacementPiece} from './library-configure.mjs';
test('all actual studio card references exactly match default oak canonical placement and collection data',()=>{
 const entries=new Map(COLLECTION_CATALOGUE.map(c=>[c.type,c]));let difference=0;
 for(const c of CATALOG){
  const p=applyEdit(newProject('custom'),{op:'add',piece:configuredPlacementPiece(libraryDefaultSpec(c.type),'actual',0,0)}),line=estimate(p).items[0],e=entries.get(c.type);
  for(const lang of ['en','ar']){
   const r=catalogPriceReference(c.type,lang);
   assert.equal(r.priceStatus,line.priceStatus??'provisional');assert.equal(r.defaultFinish,'oak');
   assert.equal(r.amount,line.priceStatus==='excluded'?null:line.amount);assert.equal(e.amount,line.amount);
   if(r.amount!==null){assert.ok(r.text.includes(new Intl.NumberFormat(lang==='ar'?'ar-JO':'en-JO',{minimumFractionDigits:2,maximumFractionDigits:2}).format(line.amount)));assert.match(r.scope,lang==='en'?/Default oak · provisional estimate/:/سنديان طبيعي افتراضي · تقدير مبدئي/);}
   else{assert.match(r.text,['wall-cladding','floating-media','dressing-island','shoe-storage','blind-corner-base','room-divider','platform-bed'].includes(c.type)?(lang==='en'?/Supply and installation unquoted/:/غير مسعّرين/):(lang==='en'?/Supply excluded/:/مستثنى/));assert.doesNotMatch(r.text,/\d/);}
  }
  if(c.rate!==line.amount)difference++;
 }
 assert.ok(difference>0,'raw baseline rates differ from actual default placement');
});
test('excluded and unquoted scopes remain explicit in both languages, no unknown raw-rate fallback',()=>{
 for(const [type,en,ar]of [['fridge',/allowance only/,/الحيز فقط/],['oven-tower',/oven supply excluded/,/توريد الفرن غير مشمول/],['hob-base',/cooktop supply excluded/,/توريد سطح الطبخ غير مشمول/],['dishwasher',/Worktop reference only/,/مرجع سطح العمل فقط/],['bed',/bedding is not separately quoted/,/أغطية السرير التوضيحية غير مسعّرة/],['media-wall',/screen supply excluded/,/توريد الشاشة غير مشمول/]]){
  assert.match(catalogPriceReference(type).scope,en);assert.match(catalogPriceReference(type,'ar').scope,ar);
 }
 assert.equal(catalogPriceReference('not-a-component').amount,null);
 assert.equal(catalogPriceReference('not-a-component').priceStatus,'unavailable');
 assert.equal(catalogMatches(CATALOG.find(c=>c.type==='wardrobe'),'storage'),true);
});
