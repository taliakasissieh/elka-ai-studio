import test from 'node:test';
import assert from 'node:assert/strict';
import {knowledgePreviewData} from './knowledge-preview.mjs';
test('knowledge viewer uses actual bounded bilingual rules, topic filtering and safety classifications',()=>{
 const k=knowledgePreviewData('kitchen','luxury','en'),w=knowledgePreviewData('wardrobe','storage','ar');
 assert.equal(k.kind,'kitchen');assert.ok(k.records.length<=12);assert.ok(k.records.some(x=>x.id==='kitchen-zones'));assert.ok(k.records.some(x=>x.id==='factory-gate'&&x.classification==='management-required'));
 assert.ok(w.records.some(x=>x.id==='wardrobe-organization'&&/[\u0600-\u06ff]/u.test(x.guidance)));
 assert.throws(()=>knowledgePreviewData('customer-project','storage','en'));assert.throws(()=>knowledgePreviewData('kitchen','unknown','en'));
});
