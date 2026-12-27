import test from 'node:test';
import assert from 'node:assert/strict';
import {createCatalogueFavorites,CATALOGUE_FAVORITES_KEY,catalogueScopeMatches} from './catalogue-favorites.mjs';
test('legacy favorites schema is validated, shared, persistent, and never captures project data',()=>{
 const map=new Map([[CATALOGUE_FAVORITES_KEY,JSON.stringify(['chair','invalid','chair'])]]),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)},ids=['chair','blind-corner-base','sofa'];
 const f=createCatalogueFavorites(ids,{storage});assert.equal(f.size,1);assert(f.has('chair'));assert(!f.has('invalid'));assert.deepEqual(f.toggle('blind-corner-base'),{ok:true,persisted:true,selected:true});assert.deepEqual(JSON.parse(map.get(CATALOGUE_FAVORITES_KEY)),['chair','blind-corner-base']);assert.equal(createCatalogueFavorites(ids,{storage}).size,2);
 assert.equal(f.toggle('invalid').ok,false);assert.equal(f.size,2);
 const p={pieces:[{id:'one',type:'sofa'}]};assert(catalogueScopeMatches('chair','favorites',f,p));assert(!catalogueScopeMatches('chair','used',f,p));assert(catalogueScopeMatches('sofa','used',f,p));assert(!catalogueScopeMatches('sofa','favorites',f,p));assert(catalogueScopeMatches('sofa','all',f,p));
});
test('blocked/corrupt storage safely retains explicit favorites only for current session',()=>{
 const storage={getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}},f=createCatalogueFavorites(['chair'],{storage});
 assert.deepEqual(f.toggle('chair'),{ok:true,persisted:false,selected:true});assert(f.has('chair'));assert.deepEqual(f.toggle('chair'),{ok:true,persisted:false,selected:false});
 const unavailable=createCatalogueFavorites(['chair'],{storage:null});assert.equal(unavailable.toggle('chair').persisted,false);assert.equal(createCatalogueFavorites(['chair'],{storage:null}).size,0);
});
