import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newProject,estimate,validate} from './model.mjs';
import {AI_STATUS,projectRevision,validateProposal,approveProposal} from './ai.mjs';
const proposal=(p,edits,extra={})=>({version:1,projectId:p.id,baseRevision:projectRevision(p),edits,
  explanation:'A lighter timber finish gives the room a warmer character.',...extra});
const sample=()=>{const p=newProject('kitchen');assert.deepEqual(validate(p),[]);assert.ok(p.pieces.length);return p;};
const finishEdit=p=>({op:'update',id:p.pieces[0].id,patch:{finish:p.pieces[0].finish==='oak'?'walnut':'oak'}});
test('preview is genuinely offline; no credential or provider status claim',()=>{
  assert.equal(AI_STATUS.online,false);assert.equal(AI_STATUS.mode,'manual');
  assert.match(AI_STATUS.en,/not connected/i);assert.match(AI_STATUS.ar,/غير متصل/);
});
test('one valid real structured edit, detached draft, provisional estimate and approval',()=>{
  const p=sample(),before=projectRevision(p),edit=finishEdit(p),v=proposal(p,[edit]);
  const result=validateProposal(p,v);
  assert.equal(projectRevision(p),before);assert.notEqual(result.project,p);assert.equal(result.requiresApproval,true);
  assert.equal(result.project.pieces[0].finish,edit.patch.finish);
  assert.equal(result.project.pieces.length,p.pieces.length);
  assert.deepEqual(result.estimate,estimate(result.project));
  assert.equal(result.estimate.provisional,true);
  assert.deepEqual(approveProposal(p,v,result).project,result.project);
});
test('strict protocol, identity, dimensions, approved finish and untrusted prices',()=>{
  const p=sample(),e=finishEdit(p);
  const cases=[
    proposal(p,[e],{version:2}),
    proposal(p,[e],{projectId:'other'}),
    proposal(p,[e],{baseRevision:'unrelated'}),
    proposal(p,[e],{priceJOD:9}),
    proposal(p,[e],{explanation:'Approved for production.'}),
    proposal(p,[e],{explanation:'It costs 4000 JOD.'}),
    proposal(p,[e],{explanation:'يكلف سبعة دنانير فقط.'}),
    proposal(p,[{...e,patch:{finish:'not-a-catalogue-finish'}}]),
    proposal(p,[{...e,patch:{w:100.2}}]),
    proposal(p,[{...e,patch:{x:99999}}]),
    proposal(p,[{...e,patch:{price:10}}]),
    proposal(p,[{...e,patch:{id:'newid'}}]),
    proposal(p,[{op:'script',code:'alert(1)'}]),
    proposal(p,[]),proposal(p,Array(13).fill(e)),
    proposal(p,[{op:'update',id:e.id,patch:{}}]),
    proposal(p,[{op:'room',patch:{name:'untrusted'}}]),
  ];
  const before=projectRevision(p);
  for(const v of cases){assert.throws(()=>validateProposal(p,v));assert.equal(projectRevision(p),before);}
});
test('later invalid edit rolls back all earlier valid edits',()=>{
  const p=sample(),before=projectRevision(p),e=finishEdit(p);
  const invalid={op:'update',id:p.pieces.at(-1).id,patch:{x:p.room.w+10000}};
  assert.throws(()=>validateProposal(p,proposal(p,[e,invalid])));
  assert.equal(projectRevision(p),before);
});
test('manual edit or changed proposal invalidates review before commit',()=>{
  const p=sample(),v=proposal(p,[finishEdit(p)]),reviewed=validateProposal(p,v);
  assert.throws(()=>approveProposal({...p,name:p.name+' revised'},v,reviewed),/stale/);
  const changed={...v,explanation:'A revised design statement suggests warmer tones.'};
  assert.throws(()=>approveProposal(p,changed,reviewed),/changed/);
});
