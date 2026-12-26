import {test} from 'node:test';import assert from 'node:assert/strict';
import {prepareCritiqueComparison,critiqueCopy} from './design-critique-ui.mjs';
import {planOptions} from './planner.mjs';import {projectRevision} from './ai.mjs';
test('actual three dining concepts provide bilingual neutral functional summaries and detailed scope',()=>{
 const brief={kind:'dining',w:4500,d:4500,h:2700,style:'luxury',budget:3000},options=planOptions(brief),before=options.map(o=>projectRevision(o.project));
 const c=prepareCritiqueComparison(options,brief);assert.equal(c.options.length,3);assert.ok(c.allDistinctSpatialPlans);
 for(const [i,n] of [4,6,6].entries()){
  const en=critiqueCopy(c,i,'en'),ar=critiqueCopy(c,i,'ar');
  assert.match(en.summary,new RegExp(n+' table-facing chairs'));assert.match(ar.summary,/كراسٍ تواجه الطاولة/);
  assert.match(en.lines.join(' '),/full quote and total budget fit are unconfirmed/);assert.match(ar.lines.join(' '),/عرض السعر الكامل/);
  assert.match(en.lines.join(' '),/differs in furniture programme/);assert.match(en.lines.join(' '),/human judgments/);
 }
 assert.deepEqual(options.map(o=>projectRevision(o.project)),before);
 const dup={...options[0],id:'same-plan',project:structuredClone(options[0].project)};
 dup.project.pieces.forEach(p=>p.finish='white');
 const d=prepareCritiqueComparison([options[0],dup],brief);assert.match(critiqueCopy(d,1).lines.join(' '),/not established as a different spatial layout/);
});
test('unavailable and invalid critique fail honestly; exact guided hanging and shelf requirements check real wardrobe fittings',()=>{
 assert.equal(prepareCritiqueComparison([],{}),null);assert.match(critiqueCopy(null,0,'en').summary,/unavailable/);assert.match(critiqueCopy(null,0,'ar').summary,/غير متاحة/);
 const brief={kind:'wardrobe',w:4000,d:3300,h:2800,style:'luxury',storageIntent:'hanging-shelves'},options=planOptions(brief);assert.ok(options.length);
 const c=prepareCritiqueComparison(options,brief);assert.ok(c.options.every(o=>o.critique.mandatorySatisfied));
 assert.match(critiqueCopy(c,0,'en').lines.join(' '),/Specified storage requirements met/);
 const invalid=structuredClone(options[0]);invalid.project.pieces[0].x=-1;
 assert.match(critiqueCopy(prepareCritiqueComparison([invalid],brief),0).summary,/Geometry issue/);
});
