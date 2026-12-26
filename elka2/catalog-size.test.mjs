import test from 'node:test';import assert from 'node:assert/strict';
import {CATALOG,newProject,estimate} from './model.mjs';
import {COLLECTION_CATALOGUE} from './collection-catalogue.mjs';
import {catalogMatches,catalogSizeMatches,parseCatalogSizeLimits} from './catalog-ui.mjs';
test('exact default catalogue references and optional integer limits, no model mutation',()=>{
 const p=newProject('custom'),before=JSON.stringify(p),q=estimate(p);
 assert.deepEqual(parseCatalogSizeLimits({w:'',d:null,h:'  '}),{limits:{},invalid:[]});
 assert.deepEqual(parseCatalogSizeLimits({w:'600',d:'700',h:'2400'}),{limits:{w:600,d:700,h:2400},invalid:[]});
 for(const raw of ['0','-1','20001','1.5','NaN','Infinity'])assert.deepEqual(parseCatalogSizeLimits({w:raw}),{limits:{},invalid:['w']});
 assert.equal(CATALOG.filter(c=>catalogSizeMatches(c,{})).length,CATALOG.length);
 for(const e of COLLECTION_CATALOGUE){const c=CATALOG.find(c=>c.type===e.type);assert.ok(c);assert.ok(catalogSizeMatches(c,{w:e.w,d:e.d,h:e.h}));assert.ok(!catalogSizeMatches(c,{w:e.w-1}));assert.ok(!catalogSizeMatches(c,{d:e.d-1}));assert.ok(!catalogSizeMatches(c,{h:e.h-1}));}
 const limits={w:700,d:700,h:1000},actual=CATALOG.filter(c=>catalogMatches(c,'laundry')&&catalogSizeMatches(c,limits)).map(c=>c.type);
 assert.deepEqual(actual,COLLECTION_CATALOGUE.filter(e=>['washer-space','dryer-space','base','drawer','sink','tall','wall','shelving'].includes(e.type)&&e.w<=700&&e.d<=700&&e.h<=1000).map(e=>e.type));
 assert.equal(JSON.stringify(p),before);assert.deepEqual(estimate(p),q);
});
