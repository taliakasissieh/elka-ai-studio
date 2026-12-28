import test from 'node:test';
import assert from 'node:assert/strict';
import {planOptions} from './planner.mjs';
import {estimate,validate,interiorFor,applyEdit} from './model.mjs';
import {proposalContract} from './ai-contract.mjs';
import {approveProposal,projectRevision} from './ai.mjs';
import {revisionDifference,revisionTimeline} from './revision-history.mjs';
export const profile={style:'natural-japandi',palette:'oak-sand',fronts:'solid',storage:'balanced',priority:'function'};
const tool=(edits,explanation)=>({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits,explanation}}}]}});
function review(p,edits,explanation,selectedComponentIndex){
 const c=proposalContract(p,{}, {budgetJOD:9000,styleProfile:profile,...(selectedComponentIndex!==undefined?{selectedComponentIndex}:{})});
 assert.equal(c.context.designContext.stylePreferences.frontDirection.includes('not glazing'),true);
 assert.equal(c.context.designContext.stylePreferences.paletteSuggestion.anchor,'oak');
 const r=c.read(tool(edits,explanation),p);
 assert.deepEqual(r.review.project.room,p.room);
 assert.deepEqual(r.review.estimate,estimate(r.review.project));
 assert.equal(r.review.requiresApproval,true);
 return approveProposal(p,r.envelope,r.review).project;
}
export function dressingExample(){
 const p=planOptions({kind:'dressing',w:5000,d:4000,h:2700,style:'luxury',budget:9000}).find(o=>o.id==='linear').project;
 const before=projectRevision(p);
 // Injected test response, not actual model inference. Reference cues are chosen explicitly.
 const edits=p.pieces.flatMap((v,i)=>['wardrobe','dresser','shelving'].includes(v.type)?[{op:'update',id:'component-'+(i+1),patch:{finish:'oak',...(v.type==='wardrobe'?{interior:{...interiorFor(v),front:'hinged'}}:{})}}]:[]);
 // Use actual light-oak open right section so the second change is visibly editable.
 const right=p.pieces.findIndex(v=>v.type==='wardrobe'&&v.x===2300);
 edits.find(v=>v.id==='component-'+(right+1)).patch.interior={...interiorFor(p.pieces[right]),front:'open'};
 const a=review(p,edits,'Light oak and restrained solid fronts, with a purposeful open right storage section.');
 assert.equal(projectRevision(p),before);
 const r=interiorFor(a.pieces[right]);
 const b=review(a,[{op:'update',id:'component-'+(right+1),patch:{interior:{...r,drawers:2}}}],'إضافة درجين إلى القسم الأيمن فقط مع الحفاظ على باقي التصميم.',right);
 assert.deepEqual(validate(a),[]);assert.deepEqual(validate(b),[]);
 return {base:p,before:a,after:b,right};
}
test('chosen inspiration cues and Arabic follow-up preserve measured room, exact non-target furniture and price history',()=>{
 const {base,before,after,right}=dressingExample();
 assert.equal(before.pieces.length,8);
 assert.equal(before.pieces[right].finish,'oak');
 assert.equal(interiorFor(after.pieces[right]).drawers,2);
 for(let i=0;i<before.pieces.length;i++)if(i!==right)assert.deepEqual(after.pieces[i],before.pieces[i]);
 assert.deepEqual(after.pieces[right],{...before.pieces[right],interior:{...before.pieces[right].interior,drawers:2}});
 assert.deepEqual(before.room,after.room);assert.deepEqual(base.room,after.room);
 assert.ok(before.pieces.filter(p=>p.type==='wardrobe').every(p=>p.interior.front!=='glass'));
 const d=revisionDifference(before,after);assert.equal(d.pieces.modified.length,1);assert.equal(d.delta,65.8);
 const serialized=JSON.parse(JSON.stringify({project:after,history:[base,before],future:[]}));
 assert.deepEqual(serialized.project,after);
 assert.deepEqual(revisionTimeline(serialized.project,serialized.history,serialized.future)[0].before,before);
 assert.deepEqual(revisionTimeline(before,[base],[after])[2].project,after);
});
