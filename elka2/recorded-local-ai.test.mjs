import test from 'node:test';
import assert from 'node:assert/strict';
import {recordedLocalAIData as data} from './recorded-local-ai-data.mjs';
import {validateRecordedLocalAI} from './recorded-local-ai.mjs';
import {estimate,validate} from './model.mjs';
test('actual offline accepted two-turn recorded model evidence retains exact editable geometry and canonical provisional quote',()=>{
 assert.equal(data.model,'Qwen3-4B Q4_K_M');assert.equal(data.source,'recorded-local-model-not-live');assert.equal(data.fictional,true);
 const [a,b]=validateRecordedLocalAI(data);
 assert.equal(a.elapsedMs,46972);assert.equal(b.elapsedMs,98106);
 assert.equal(a.project.kind,'kitchen');assert.equal(a.project.pieces.length,16);
 assert.equal(b.project.pieces.length,16);assert.deepEqual(a.project.room,b.project.room);
 assert.deepEqual(validate(a.project),[]);assert.deepEqual(validate(b.project),[]);
 const changes=a.project.pieces.map((p,i)=>[p,b.project.pieces[i]]).filter(([p,q])=>JSON.stringify(p)!==JSON.stringify(q));
 assert.equal(changes.length,1);const [p,q]=changes[0];assert.equal(p.type,'island');assert.equal(p.finish,'walnut');assert.equal(q.finish,'oak');assert.deepEqual({...p,finish:'oak'},q);
 assert.equal(a.pricedSubtotalJOD,5332.88);assert.equal(b.pricedSubtotalJOD,5220.94);
 assert.equal(Math.round((a.pricedSubtotalJOD-b.pricedSubtotalJOD)*100),11194);
 assert.equal(estimate(a.project).excludedItems.length,4);assert.equal(estimate(b.project).excludedItems.length,4);assert.equal(estimate(b.project).provisional,true);
 const altered=structuredClone(data);altered.turns[0].pricedSubtotalJOD=0;assert.throws(()=>validateRecordedLocalAI(altered));altered.turns[0].pricedSubtotalJOD=5332.88;altered.source='live';assert.throws(()=>validateRecordedLocalAI(altered));
});
