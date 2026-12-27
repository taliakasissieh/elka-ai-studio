import test from 'node:test';
import assert from 'node:assert/strict';
import {rasterHeader,referenceCalibration} from './reference-underlay.mjs';
test('PNG/JPEG/WebP signatures and bounded decoded dimensions',()=>{
 const b=new Uint8Array(33),v=new DataView(b.buffer);b.set([137,80,78,71,13,10,26,10]);v.setUint32(8,13);b.set([73,72,68,82],12);v.setUint32(16,2000);v.setUint32(20,1500);
 assert.deepEqual(rasterHeader(b),{type:'image/png',w:2000,h:1500});
 v.setUint32(16,9999999);assert.equal(rasterHeader(b),null);v.setUint32(16,4096);v.setUint32(20,4096);assert.equal(rasterHeader(b),null);
 const jpg=new Uint8Array([255,216,255,192,0,17,8,0,64,0,80,3,1,17,0,2,17,0,3,17,0,255,217]);assert.deepEqual(rasterHeader(jpg),{type:'image/jpeg',w:80,h:64});
 const webp=new Uint8Array(30),wv=new DataView(webp.buffer);webp.set(Buffer.from('RIFF'));wv.setUint32(4,22,true);webp.set(Buffer.from('WEBPVP8X'),8);wv.setUint32(16,10,true);webp[24]=127;webp[27]=63;assert.deepEqual(rasterHeader(webp),{type:'image/webp',w:128,h:64});webp[20]=2;assert.equal(rasterHeader(webp),null);
 assert.equal(rasterHeader(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg">')),null);
});
test('explicit signed measured image rectangle never rounds or supplies defaults',()=>{
 assert.deepEqual(referenceCalibration({w:'5000',d:'4000',x:'-100',z:'200'}),{w:5000,d:4000,x:-100,z:200});
 for(const f of [{w:''},{w:0},{x:0.5},{z:40001},{x:Infinity},{d:undefined},{w:40001}])assert.equal(referenceCalibration({w:5000,d:4000,x:0,z:0,...f}),null);
});
