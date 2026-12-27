import test from 'node:test';import assert from 'node:assert/strict';
import {normalizePieceSearch,placedPieceRecords,matchingPlacedPieces} from './piece-finder.mjs';
test('stable actual piece sequence, EN/AR, exact dimensions/finish and query without mutation',()=>{
 const pieces=[{id:'a',type:'chair',w:500,h:840,d:550,finish:'oak'},{id:'b',type:'chair',w:480,h:840,d:550,finish:'walnut'},{id:'c',type:'box',w:300,h:500,d:440,finish:'white'}],before=JSON.stringify(pieces);
 const rows=placedPieceRecords(pieces,{names:p=>p.type==='chair'?['Chair','كرسي']:['Box','صندوق'],finishNames:p=>p.finish==='oak'?['Natural oak','سنديان طبيعي']:[p.finish]});
 assert.deepEqual(rows.map(r=>[r.piece.id,r.index,r.duplicate]),[['a',1,true],['b',2,true],['c',1,false]]);
 const find=q=>matchingPlacedPieces(rows,q).map(r=>r.piece.id);
 assert.deepEqual(find('كرسي ٢'),['b']);assert.deepEqual(find('chair 1'),['a']);assert.deepEqual(find('chair 500x840x550'),['a']);assert.deepEqual(find('سنديان ٥٠٠'),['a']);assert.deepEqual(find('Box'),['c']);assert.deepEqual(find('none'),[]);assert.deepEqual(find(''),['a','b','c']);assert.equal(JSON.stringify(pieces),before);assert.equal(normalizePieceSearch('أَثَاث ۱۲۳'),'اثاث 123');
});
