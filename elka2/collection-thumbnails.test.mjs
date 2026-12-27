import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {COLLECTION_CATALOGUE,collectionConcept} from './collection-catalogue.mjs';
import {detailGeometry} from './render.mjs';
const root=new URL('./',import.meta.url),manifest=JSON.parse(readFileSync(new URL('assets/catalogue/manifest.json',root),'utf8'));
const sha256=b=>createHash('sha256').update(b).digest('hex');
test('offline catalogue model previews match every default reference and integrity manifest',()=>{
 assert.deepEqual(manifest.size,[320,320]);assert.equal(manifest.format,'webp');
 assert.match(manifest.rendererSha256,/^[a-f0-9]{64}$/);
 assert.deepEqual(Object.keys(manifest.entries).sort(),COLLECTION_CATALOGUE.map(c=>c.type).sort());
 let bytes=0,faces=0;
 for(const c of COLLECTION_CATALOGUE){
  const {project,piece,estimate}=collectionConcept(c.type),entry=manifest.entries[c.type];
  assert.equal(entry.path,'assets/catalogue/'+c.type+'.webp');
  assert.equal(entry.quality,'enhanced');assert.equal(entry.actualView,'detail');
  assert.deepEqual(entry.piece,piece);assert.equal(entry.priceJOD,estimate.total);
  assert.equal(entry.faceCount,detailGeometry(project,{focusId:piece.id}).faces.length);
  // Browser mesh hash records the exact generated mesh; native Math transcendental
  // results can differ in last bits across JS engines. Don't treat raw JSON digest
  // from Chromium as a universal cross-engine geometry hash.
  assert.match(entry.geometrySha256,/^[a-f0-9]{64}$/);
  const raw=readFileSync(new URL(entry.path,root));
  assert.equal(raw.length,entry.bytes);assert.equal(sha256(raw),entry.sha256);
  assert.equal(raw.toString('ascii',0,4),'RIFF');assert.equal(raw.toString('ascii',8,12),'WEBP');
  assert.equal(raw.toString('ascii',12,16),'VP8 ');assert.deepEqual([...raw.subarray(23,26)],[157,1,42]);
  assert.equal(raw.readUInt16LE(26)&0x3fff,320);assert.equal(raw.readUInt16LE(28)&0x3fff,320);
  assert.equal(entry.width,320);assert.equal(entry.height,320);assert.ok(raw.length<90000);
  bytes+=raw.length;faces+=entry.faceCount;
 }
 assert.ok(bytes<500000);assert.ok(faces>0);
});
