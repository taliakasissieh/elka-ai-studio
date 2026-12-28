import assert from 'node:assert/strict';
import {mountDesignerPanel,authorizedDesignerStatus,localHistoryIntent,localCommandIntent,localFinishIntent,prepareLocalFinish,approveLocalFinish,localDimensionIntent,prepareLocalDimension,approveLocalDimension,localRotationIntent,prepareLocalRotation,approveLocalRotation,localMoveIntent,prepareLocalMove,approveLocalMove,localRoomDimensionIntent,prepareLocalRoomDimension,approveLocalRoomDimension,localWorktopIntent,prepareLocalWorktop,approveLocalWorktop,localStorageIntent,prepareLocalStorage,approveLocalStorage,snapshotDesignContext} from './designer-panel.mjs';
import {newProject,applyEdit,estimate,interiorFor} from './model.mjs';
import {proposalContract} from './ai-contract.mjs';
import {planOptions} from './planner.mjs';
import {projectRevision,validateProposal,approveProposal} from './ai.mjs';
class Node {
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.handlers={};this.value='';this.checked=false;this.hidden=false;this.disabled=false;}
 append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}}
 replaceChildren(...nodes){this.children=[];this.append(...nodes);}
 setAttribute(k,v){this.attrs[k]=String(v);}
 removeAttribute(k){delete this.attrs[k];delete this[k];}
 addEventListener(k,fn){this.handlers[k]=fn;}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);}
 async click(){return this.handlers.click?.({preventDefault(){}});}
 async submit(){return this.handlers.submit?.({preventDefault(){}});}
 decode(){return Promise.resolve();}
}
const doc={createElement:tag=>new Node(tag)};
const all=node=>[node,...node.children.flatMap(all)];
const byClass=(node,cls)=>all(node).find(n=>String(n.className||'').split(' ').includes(cls));
const status=(source='fixture',remaining=3)=>({enabled:true,adultAuthenticated:true,consented:true,model:'test-model',source,remaining,resetAt:'2026-12-26T00:00:00Z'});
assert.equal(authorizedDesignerStatus(status()),false);
assert.equal(authorizedDesignerStatus(status(),{testOnly:true}),true);
assert.equal(authorizedDesignerStatus(status('workers-ai'),{testOnly:true}),false);
assert.equal(authorizedDesignerStatus({...status('workers-ai'),adultAuthenticated:false}),false);
assert.equal(authorizedDesignerStatus({...status('workers-ai'),consented:false}),false);
let project=newProject('kitchen'),lang='en',plans=0,applies=0,previewed=0;
const original=projectRevision(project);
const makeProposal=p=>({version:1,projectId:p.id,baseRevision:projectRevision(p),edits:[{op:'update',id:p.pieces[0].id,patch:{finish:p.pieces[0].finish==='walnut'?'oak':'walnut'}}],explanation:'A warmer timber finish for visual balance.'});
const response=(p,remaining=2)=>{const proposal=makeProposal(p);return {source:'fixture',model:'test-model',proposal,review:validateProposal(p,proposal),remaining};};
const off=mountDesignerPanel({root:doc,getProject:()=>project,getLanguage:()=>lang});
assert.equal(byClass(off,'designer-request').disabled,true);assert.match(byClass(off,'designer-availability').textContent,/Not connected/);
await byClass(off,'designer-form').submit();assert.equal(projectRevision(project),original);
const panel=mountDesignerPanel({root:doc,getProject:()=>project,getLanguage:()=>lang,testOnly:true,
 service:{status:async()=>status(),proposal:async request=>{plans++;assert.equal(request.demoOnly,true);assert.equal(request.scope.allowRemove,false);assert.equal(request.baseRevision,projectRevision(project));return response(project,3-plans);}},
 onPrepare:proposal=>validateProposal(project,proposal),
 onPreview:async (candidate,title,details)=>{previewed++;assert.equal(details.aiDraft,true);assert.match(title,/Test proposal/);assert.notEqual(projectRevision(candidate),original);return true;},
 onApply:(proposal,reviewed)=>{applies++;project=approveProposal(project,proposal,reviewed).project;panel.refresh();return true;}
});
assert.match(byClass(panel,'designer-eyebrow').textContent,/TEST FIXTURE/);
assert.equal(byClass(panel,'designer-request').disabled,true);
await panel.refreshStatus();assert.equal(byClass(panel,'designer-request').disabled,false);
const prompt=byClass(panel,'designer-prompt');prompt.value='Change cabinet finish to oak';
await byClass(panel,'designer-form').submit();
assert.equal(plans,1);assert.equal(applies,0);assert.equal(projectRevision(project),original);
assert.equal(byClass(panel,'designer-apply').disabled,true);
assert.match(byClass(panel,'designer-quota').textContent,/2/);
assert.match(byClass(panel,'designer-message-role').textContent,/You/);
await byClass(panel,'designer-preview').click();assert.equal(previewed,1);assert.equal(byClass(panel,'designer-apply').disabled,false);
lang='ar';panel.setLanguage();assert.match(byClass(panel,'designer-apply').textContent,/طبّق/);
await byClass(panel,'designer-apply').click();assert.equal(applies,1);assert.notEqual(projectRevision(project),original);
assert.equal(byClass(panel,'designer-review').hidden,true);
assert.match(byClass(panel,'designer-status').textContent,/تم تطبيق/);
// A fixture request that arrives after manual revision must not produce an apply-able review.
lang='en';panel.setLanguage();prompt.value='Change again';await byClass(panel,'designer-form').submit();
assert.equal(byClass(panel,'designer-review').hidden,false);
project=applyEdit(project,{op:'update',id:project.pieces[1].id,patch:{finish:project.pieces[1].finish==='oak'?'walnut':'oak'}});
panel.refresh();assert.equal(byClass(panel,'designer-review').hidden,true);assert.match(byClass(panel,'designer-status').textContent,/changed/);
assert.equal(applies,1);
// Unauthorized status and wrong source can't request.
let unauthorizedPlans=0;
const unauthorized=mountDesignerPanel({root:doc,getProject:()=>project,service:{status:async()=>({...status('workers-ai'),consented:false}),proposal:async()=>{unauthorizedPlans++;}}});
assert.equal(await unauthorized.refreshStatus(),false);assert.equal(byClass(unauthorized,'designer-request').disabled,true);await byClass(unauthorized,'designer-form').submit();assert.equal(unauthorizedPlans,0);
const mismatch=mountDesignerPanel({root:doc,getProject:()=>project,service:{status:async()=>status(),proposal:async()=>{throw Error('should not be called');}}});
assert.equal(await mismatch.refreshStatus(),false);
console.log('PASS: default-off, consent/auth/source gating, fixture-only label, local validation, preview required, exact explicit apply, Arabic controls, stale revision rejection.');
let complete,requestSignal;
const cancelled=mountDesignerPanel({root:doc,getProject:()=>project,testOnly:true,service:{status:async()=>status(),proposal:(payload,{signal})=>{requestSignal=signal;return new Promise(resolve=>complete=resolve);}}});
await cancelled.refreshStatus();byClass(cancelled,'designer-prompt').value='Change cabinet finish';
const inFlight=byClass(cancelled,'designer-form').submit();await Promise.resolve();
await byClass(cancelled,'designer-stop').click();assert.equal(requestSignal.aborted,true);
complete(response(project));await inFlight;assert.equal(byClass(cancelled,'designer-review').hidden,true);assert.match(byClass(cancelled,'designer-status').textContent,/may still count/);assert.equal(byClass(cancelled,'designer-request').disabled,true);
let unsafePlans=0;
const unsafe=mountDesignerPanel({root:doc,getProject:()=>project,testOnly:true,service:{status:async()=>status(),proposal:async()=>{unsafePlans++;return {source:'fixture',model:'test-model',remaining:2,proposal:{version:1,projectId:project.id,baseRevision:projectRevision(project),edits:[{op:'remove',id:project.pieces[0].id}],explanation:'Remove this component to open the layout.'}};}}});
await unsafe.refreshStatus();byClass(unsafe,'designer-prompt').value='Change finish';await byClass(unsafe,'designer-form').submit();
assert.equal(unsafePlans,1);assert.equal(byClass(unsafe,'designer-review').hidden,true);assert.match(byClass(unsafe,'designer-status').textContent,/did not return a valid/);
console.log('PASS: cancellation invalidates late result and unknown quota, unauthorized removal refused independently of server.');
const idleNotice=byClass(off,'designer-status').textContent;
assert.equal(off.cancel(),false);assert.equal(byClass(off,'designer-status').textContent,idleNotice);
let finishHome,homeSignal;
const home=mountDesignerPanel({root:doc,getProject:()=>project,testOnly:true,service:{status:async()=>status(),proposal:(payload,{signal})=>{homeSignal=signal;return new Promise(resolve=>finishHome=resolve);}}});
await home.refreshStatus();byClass(home,'designer-prompt').value='New cabinet finish';const homeWait=byClass(home,'designer-form').submit();await Promise.resolve();
assert.equal(home.cancelPendingRequest(),true);assert.equal(homeSignal.aborted,true);finishHome(response(project));await homeWait;
assert.equal(byClass(home,'designer-review').hidden,true);assert.equal(home.cancel(),false);
console.log('PASS: root Home cancellation aborts wait without applying, idle cancellation is a no-op.');

// Complete layout replacement is an explicit removal scope, not a silent AI default.
const scopeLabel=all(off).find(n=>n.name==='allowRemove')?.parent.children[1];
assert.match(scopeLabel.textContent,/including replacement of the existing layout/);
assert.match(byClass(off,'designer-scope-hint').textContent,/only if you enable/);
let blank={...newProject('kitchen'),pieces:[]},layoutLang='en';
const blankPanel=mountDesignerPanel({root:doc,getProject:()=>blank,getLanguage:()=>layoutLang});
assert.match(byClass(blankPanel,'designer-scope-hint').textContent,/empty project may receive a complete measured layout/);
layoutLang='ar';blankPanel.setLanguage();assert.match(byClass(blankPanel,'designer-scope-hint').textContent,/المشروع الفارغ/);
let rejectedLayoutCalls=0;
const guardedLayout=mountDesignerPanel({root:doc,getProject:()=>project,testOnly:true,service:{status:async()=>status(),proposal:async request=>{
  rejectedLayoutCalls++;assert.equal(request.scope.allowRemove,false);
  return {source:'fixture',model:'test-model',remaining:2,proposal:{...makeProposal(project),layout:{candidate:'layout-1',prefixCount:1}}};
}}});
await guardedLayout.refreshStatus();byClass(guardedLayout,'designer-prompt').value='Build a complete new layout';
await byClass(guardedLayout,'designer-form').submit();
assert.equal(rejectedLayoutCalls,1);
assert.equal(byClass(guardedLayout,'designer-review').hidden,true);
assert.match(byClass(guardedLayout,'designer-status').textContent,/did not return a valid/);
console.log('PASS: explicit replacement scope label, empty room guidance, Arabic guidance and rejection of a nonempty layout macro without permission.');

let observedScopes=[];
const onceScope=mountDesignerPanel({root:doc,getProject:()=>project,testOnly:true,service:{
  status:async()=>status(),
  proposal:async request=>{observedScopes.push(request.scope);return response(project,3-observedScopes.length);}
}});
await onceScope.refreshStatus();
const allowRemoval=all(onceScope).find(n=>n.name==='allowRemove');
allowRemoval.checked=true;
byClass(onceScope,'designer-prompt').value='Redesign this room';
await byClass(onceScope,'designer-form').submit();
assert.equal(observedScopes[0].allowRemove,true);
assert.equal(allowRemoval.checked,false);
await byClass(onceScope,'designer-discard').click();
byClass(onceScope,'designer-prompt').value='Change finish';
await byClass(onceScope,'designer-form').submit();
assert.equal(observedScopes[1].allowRemove,false);
console.log('PASS: layout replacement scope is per request and does not silently persist.');


// A test-only simulated structured model choice selects a real measured planner
// candidate. The fixture is never represented as a live provider call.
for(const replace of [false,true]){
 let layoutProject=newProject('kitchen');
 if(!replace)layoutProject={...layoutProject,pieces:[]};
 const before=projectRevision(layoutProject);
 let candidateRevision,accepted=0,rendered=0;
 const layoutPanel=mountDesignerPanel({root:doc,getProject:()=>layoutProject,testOnly:true,service:{
   status:async()=>status(),
   proposal:async request=>{
     assert.equal(request.scope.allowRemove,replace);
     const contract=proposalContract(request.project,request.scope);
     const selected=contract.context.layoutCandidates[0];
     assert.ok(selected);
     const result=contract.read({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{layoutCandidate:selected.id,edits:[],explanation:'A measured layout supports a functional kitchen.'}}}]}},request.project);
     candidateRevision=projectRevision(result.review.project);
     assert.deepEqual(result.review.estimate,estimate(result.review.project));
     return {source:'fixture',model:'test-model',remaining:2,proposal:result.envelope,review:result.review};
   }
 },onPreview:async(candidate,title,details)=>{
   rendered++;assert.match(title,/Test-selected layout/);assert.equal(details.source,'fixture');
   assert.equal(projectRevision(candidate),candidateRevision);return true;
 },onApply:(proposal,review)=>{accepted++;layoutProject=approveProposal(layoutProject,proposal,review).project;return true;}});
 await layoutPanel.refreshStatus();
 if(replace)all(layoutPanel).find(n=>n.name==='allowRemove').checked=true;
 byClass(layoutPanel,'designer-prompt').value='Propose a complete measured kitchen layout';
 await byClass(layoutPanel,'designer-form').submit();
 assert.equal(byClass(layoutPanel,'designer-review').hidden,false);
 assert.match(byClass(layoutPanel,'designer-layout-note').textContent,/Test-selected measured layout — not live AI/);
 assert.equal(projectRevision(layoutProject),before);
 assert.equal(byClass(layoutPanel,'designer-apply').disabled,true);
 await byClass(layoutPanel,'designer-preview').click();
 assert.equal(rendered,1);assert.equal(accepted,0);
 assert.equal(byClass(layoutPanel,'designer-apply').disabled,false);
 await byClass(layoutPanel,'designer-apply').click();
 assert.equal(accepted,1);assert.equal(projectRevision(layoutProject),candidateRevision);
 assert.ok(layoutProject.pieces.length>1);
}
console.log('PASS: explicit full layout selection and real candidate/quote for blank and authorized replacement; preview then apply only, test fixture labeled.');


for(const value of ['undo',' Undo last edit! ','تَرَاجَع عن آخر تعديل؟','الغاء التعديل الاخير'])assert.equal(localHistoryIntent(value),'undo',value);
for(const value of ['Redo','redo the last change','إعادة آخر تعديل','أعد آخر تغيير'])assert.equal(localHistoryIntent(value),'redo',value);
for(const value of ['redo kitchen in green','do not undo','undo and change the finish','إعادة تصميم المطبخ','تراجع ثم غيّر اللون','إعادة','undo? redo'])assert.equal(localHistoryIntent(value),null,value);
let localProject=newProject('kitchen'),nextLocal=applyEdit(localProject,{op:'update',id:localProject.pieces[0].id,patch:{finish:'sage'}}),oldLocal=localProject,localCalls=0,historyCommands=[];
const localPanel=mountDesignerPanel({root:doc,getProject:()=>localProject,testOnly:true,service:{status:async()=>status('fixture',0),proposal:async()=>{localCalls++;throw Error('No quota');}},
 onHistory:command=>{historyCommands.push(command);if(command==='undo'&&localProject===nextLocal){localProject=oldLocal;return true;}if(command==='redo'&&localProject===oldLocal){localProject=nextLocal;return true;}return false;}});
localProject=nextLocal;await localPanel.refreshStatus();
assert.equal(byClass(localPanel,'designer-prompt').disabled,false);
const localText=byClass(localPanel,'designer-prompt');
localText.value='تراجع عن آخر تعديل';localText.handlers.input();
assert.match(byClass(localPanel,'designer-request').textContent,/Undo locally/);
assert.equal(await byClass(localPanel,'designer-form').submit(),true);
localText.value='undo';assert.equal(await byClass(localPanel,'designer-form').submit(),false);
assert.match(byClass(localPanel,'designer-status').textContent,/No matching design revision/);
localText.value='redo';assert.equal(await byClass(localPanel,'designer-form').submit(),true);
assert.equal(projectRevision(localProject),projectRevision(nextLocal));
assert.deepEqual(historyCommands,['undo','undo','redo']);assert.equal(localCalls,0);
localText.value='Redo kitchen in green';localText.handlers.input();
assert.equal(byClass(localPanel,'designer-request').disabled,true);
assert.equal(await byClass(localPanel,'designer-form').submit(),false);assert.equal(localCalls,0);
console.log('PASS: exact bilingual local history, no false empty-history success, quota-zero local command, no redesign/compound interception.');

let contextProject=newProject('kitchen'),contexts=[],contextPanel;
contextPanel=mountDesignerPanel({root:doc,getProject:()=>contextProject,testOnly:true,service:{
 status:async()=>status('fixture',10),proposal:async request=>{contexts.push(request.priorRequests);return response(contextProject,10-contexts.length);}
},onPreview:async()=>true,onApply:(proposal,review)=>{contextProject=approveProposal(contextProject,proposal,review).project;contextPanel.refresh();return true;}});
await contextPanel.refreshStatus();
const contextSubmit=async text=>{byClass(contextPanel,'designer-prompt').value=text;await byClass(contextPanel,'designer-form').submit();};
await contextSubmit('Rejected finish');await byClass(contextPanel,'designer-discard').click();
await contextSubmit('Accepted finish');await byClass(contextPanel,'designer-preview').click();await byClass(contextPanel,'designer-apply').click();
await contextSubmit('Next finish');await byClass(contextPanel,'designer-discard').click();
assert.deepEqual(contexts,[[],[],['Accepted finish']]);
contextProject=applyEdit(contextProject,{op:'update',id:contextProject.pieces[0].id,patch:{finish:'sage'}});contextPanel.refresh();
await contextSubmit('After manual edit');assert.deepEqual(contexts.at(-1),[]);
console.log('PASS: follow-up context includes only actually applied requests and resets after manual revision.');

let switchProject=newProject('kitchen'),switchResolve,switchSignal;
const switchPanel=mountDesignerPanel({root:doc,getProject:()=>switchProject,testOnly:true,service:{status:async()=>status(),proposal:(request,{signal})=>{switchSignal=signal;return new Promise(resolve=>switchResolve=resolve);}}});
await switchPanel.refreshStatus();byClass(switchPanel,'designer-prompt').value='A different layout';
const switchWait=byClass(switchPanel,'designer-form').submit();await Promise.resolve();
const oldSwitch=switchProject;switchProject=newProject('bedroom');switchPanel.refresh();
assert.equal(switchSignal.aborted,true);
switchResolve(response(oldSwitch));await switchWait;
assert.equal(byClass(switchPanel,'designer-review').hidden,true);
assert.equal(byClass(switchPanel,'designer-request').disabled,true);
assert.equal(byClass(switchPanel,'designer-quota').textContent,'');
console.log('PASS: project switch aborts late request and marks allowance unknown, no cross-project context.');

const unavailable=mountDesignerPanel({root:doc,getProject:()=>project,testOnly:true,service:{status:async()=>status(),proposal:async()=>{throw Object.assign(Error(),{code:'planner_unavailable'});}}});
await unavailable.refreshStatus();byClass(unavailable,'designer-prompt').value='Change finish';await byClass(unavailable,'designer-form').submit();
assert.match(byClass(unavailable,'designer-status').textContent,/design validation service is temporarily unavailable/);
assert.equal(byClass(unavailable,'designer-request').disabled,true);
console.log('PASS: planner outage reports no mutation, forces allowance refresh.');


let quoteProject=newProject('kitchen'),selectedId=quoteProject.pieces[0].id,budgetJOD=1,quoteLang='en',observedContext,quoteApplies=0;
const getDesignContext=()=>({budgetJOD,selectedId});
assert.deepEqual(snapshotDesignContext(quoteProject,getDesignContext),{budgetJOD:1,selectedComponentIndex:0});
assert.deepEqual(snapshotDesignContext(quoteProject,()=>({budgetJOD:Infinity,selectedId:'unknown'})),{});
assert.deepEqual(snapshotDesignContext(quoteProject,()=>({budgetJOD:'100',selectedId:'unknown'})),{});
assert.deepEqual(snapshotDesignContext(quoteProject,()=>({budgetJOD:1000001,selectedId:quoteProject.pieces[1].id})),{selectedComponentIndex:1});
const quotePanel=mountDesignerPanel({root:doc,getProject:()=>quoteProject,getLanguage:()=>quoteLang,getDesignContext,testOnly:true,service:{
 status:async()=>status('fixture',5),proposal:async payload=>{observedContext=payload.designContext;return response(quoteProject,4);}
},onPreview:async()=>true,onApply:()=>{quoteApplies++;return true;}});
assert.match(byClass(quotePanel,'designer-context').textContent,/Selected furniture: Base cabinet/);
assert.match(byClass(quotePanel,'designer-context').textContent,/Target budget/);
assert.doesNotMatch(byClass(quotePanel,'designer-context').textContent,new RegExp(quoteProject.pieces[0].id));
await quotePanel.refreshStatus();byClass(quotePanel,'designer-prompt').value='Make this oak';await byClass(quotePanel,'designer-form').submit();
assert.deepEqual(observedContext,{budgetJOD:1,selectedComponentIndex:0});
assert.match(byClass(quotePanel,'designer-budget-note').textContent,/Priced scope over target/);
await byClass(quotePanel,'designer-preview').click();assert.equal(byClass(quotePanel,'designer-apply').disabled,false);
selectedId=quoteProject.pieces[1].id;quotePanel.refresh();assert.equal(byClass(quotePanel,'designer-review').hidden,true);
assert.match(byClass(quotePanel,'designer-status').textContent,/selected furniture or target budget changed/);
assert.equal(quoteApplies,0);
quoteLang='ar';quotePanel.setLanguage();
assert.match(byClass(quotePanel,'designer-context').textContent,/القطعة المحددة/);
assert.match(byClass(quotePanel,'designer-context').textContent,/الميزانية المستهدفة/);
let budgetResolve,budgetSignal;
const budgetPanel=mountDesignerPanel({root:doc,getProject:()=>quoteProject,getDesignContext,testOnly:true,service:{
 status:async()=>status(),proposal:(payload,{signal})=>{budgetSignal=signal;return new Promise(resolve=>budgetResolve=resolve);}
}});
await budgetPanel.refreshStatus();byClass(budgetPanel,'designer-prompt').value='Revise estimate';const budgetWait=byClass(budgetPanel,'designer-form').submit();await Promise.resolve();
budgetJOD=500;budgetPanel.refresh();assert.equal(budgetSignal.aborted,true);
budgetResolve(response(quoteProject));await budgetWait;
assert.equal(byClass(budgetPanel,'designer-review').hidden,true);
assert.equal(byClass(budgetPanel,'designer-request').disabled,true);
assert.equal(byClass(budgetPanel,'designer-quota').textContent,'');
console.log('PASS: bounded active budget and alias index, localized labels and actual quoted gap, selection invalidates draft and budget change aborts pending request.');


let questionProject=newProject('wardrobe'),questionBudget=900,questionSelection=questionProject.pieces[0].id,questionLang='en',questionCalls=[],questionApplies=0,questionMode='question';
const questionInitial=projectRevision(questionProject);
const questionPanel=mountDesignerPanel({root:doc,getProject:()=>questionProject,getLanguage:()=>questionLang,getDesignContext:()=>({budgetJOD:questionBudget,selectedId:questionSelection}),testOnly:true,service:{
 status:async()=>status('fixture',9),proposal:async request=>{
   questionCalls.push(request);
   if(questionMode==='advisory')return {source:'fixture',model:'test-model',remaining:9-questionCalls.length,advisory:{answer:'Warm timber gives a softer visual contrast.'}};
   if(questionMode==='question')return {source:'fixture',model:'test-model',remaining:9-questionCalls.length,clarification:{question:'Do you prefer hanging space or drawers?'}};
   if(questionMode==='mixed')return {...response(questionProject,9-questionCalls.length),clarification:{question:'Do you prefer hanging space or drawers?'}};
   return response(questionProject,9-questionCalls.length);
 }
},onApply:()=>{questionApplies++;return true;}});
await questionPanel.refreshStatus();
const ask=async text=>{byClass(questionPanel,'designer-prompt').value=text;return byClass(questionPanel,'designer-form').submit();};
assert.equal(await ask('Design more storage'),true);
assert.equal(byClass(questionPanel,'designer-review').hidden,true);
assert.equal(byClass(questionPanel,'designer-request').textContent,'Send answer');
assert.match(byClass(questionPanel,'designer-status').textContent,/No design changed/);
assert.ok(all(questionPanel).some(n=>n.textContent==='Test question — not live AI'));
assert.ok(all(questionPanel).some(n=>n.textContent==='Do you prefer hanging space or drawers?'));
assert.equal(projectRevision(questionProject),questionInitial);assert.equal(questionApplies,0);
questionLang='ar';questionPanel.setLanguage();assert.equal(byClass(questionPanel,'designer-request').textContent,'أرسل الإجابة');
questionMode='proposal';await ask('Hanging space');
assert.deepEqual(questionCalls[1].clarificationContext,{request:'Design more storage',question:'Do you prefer hanging space or drawers?'});
assert.deepEqual(questionCalls[1].priorRequests,[]);
assert.equal(byClass(questionPanel,'designer-review').hidden,false);
await byClass(questionPanel,'designer-discard').click();
questionMode='question';await ask('New request');assert.equal(questionCalls[2].clarificationContext,undefined);
questionPanel.cancel();assert.equal(byClass(questionPanel,'designer-stop').hidden,true);
await ask('Another request');assert.equal(questionCalls[3].clarificationContext,undefined);
questionSelection=questionProject.pieces[1].id;questionPanel.refresh();
await ask('After selection change');assert.equal(questionCalls[4].clarificationContext,undefined);
questionMode='mixed';await ask('Mixed response');
assert.equal(byClass(questionPanel,'designer-review').hidden,true);
assert.equal(questionApplies,0);assert.equal(projectRevision(questionProject),questionInitial);
console.log('PASS: structured test clarification, no edits or approval, one bounded follow-up context separate from applied-only history, cancel and selection clear it, mixed proposal refused.');

// Existing sliding/mirror front proposals must not disguise the missing quote.
let slideProject=newProject('wardrobe');
slideProject=applyEdit(slideProject,{op:'update',id:slideProject.pieces[0].id,patch:{interior:{front:'sliding-mirror'}}});
let slideBudget=10000,slideLang='en';
const slidePanel=mountDesignerPanel({root:doc,getProject:()=>slideProject,getLanguage:()=>slideLang,
 getDesignContext:()=>({budgetJOD:slideBudget,selectedId:slideProject.pieces[0].id}),testOnly:true,service:{
 status:async()=>status('fixture',3),proposal:async()=>response(slideProject,2)
 }});
assert.match(byClass(slidePanel,'designer-context').textContent,/Mirrored sliding-door wardrobe/);
await slidePanel.refreshStatus();byClass(slidePanel,'designer-prompt').value='Change selected wardrobe finish';await byClass(slidePanel,'designer-form').submit();
assert.equal(byClass(slidePanel,'designer-review').hidden,false);
assert.match(byClass(slidePanel,'designer-price').textContent,/Illustrative priced subtotal/);
assert.match(byClass(slidePanel,'designer-budget-note').textContent,/full budget fit cannot be confirmed/);
assert.doesNotMatch(byClass(slidePanel,'designer-budget-note').textContent,/Priced scope is within the target/);
assert.match(byClass(slidePanel,'designer-review-note').textContent,/Sliding tracks, mechanisms and mirror or finish surcharges are unquoted/);
slideLang='ar';slidePanel.setLanguage();
assert.match(byClass(slidePanel,'designer-context').textContent,/خزانة ملابس بأبواب سحّابة مرايا/);
assert.match(byClass(slidePanel,'designer-budget-note').textContent,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
assert.match(byClass(slidePanel,'designer-review-note').textContent,/يلزم تسعير المورد والمصنع/);
await byClass(slidePanel,'designer-discard').click();slideLang='en';slideBudget=1;slidePanel.refresh();
byClass(slidePanel,'designer-prompt').value='Change selected wardrobe finish';await byClass(slidePanel,'designer-form').submit();
assert.match(byClass(slidePanel,'designer-budget-note').textContent,/Priced scope over target by/);
assert.match(byClass(slidePanel,'designer-review-note').textContent,/Full budget fit cannot be confirmed/);
console.log('PASS: sliding-mirror proposal selected label and actual priced subtotal, under-target not full fit, over-target gap, bilingual unquoted supplier/factory warning.');


// A synthetic structured model response actually changes a hinged wardrobe to
// mirrored sliding front. This exercises the same validated proposal/approval
// path but is explicitly not live inference.
let conversion=newProject('wardrobe'),conversionId=conversion.pieces[0].id,conversionBefore=projectRevision(conversion),conversionCandidate,conversionApplied=0;
const conversionPanel=mountDesignerPanel({root:doc,getProject:()=>conversion,getDesignContext:()=>({budgetJOD:10000,selectedId:conversionId}),testOnly:true,
 service:{status:async()=>status(),proposal:async request=>{
  const c=proposalContract(request.project,request.scope,request.designContext);
  const current=request.project.pieces[0],interior={...interiorFor(current),front:'sliding-mirror'};
  const r=c.read({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{
    edits:[{op:'update',id:'component-1',patch:{interior}}],explanation:'Mirrored sliding fronts preserve the measured storage layout.'
  }}}]}},request.project);
  conversionCandidate=projectRevision(r.review.project);
  assert.equal(r.review.estimate.unquotedFronts.length,1);
  return {source:'fixture',model:'test-model',remaining:2,proposal:r.envelope,review:r.review};
 }},onPreview:async candidate=>{assert.equal(projectRevision(candidate),conversionCandidate);return true;},
 onApply:(proposal,review)=>{conversionApplied++;conversion=approveProposal(conversion,proposal,review).project;return true;}});
await conversionPanel.refreshStatus();byClass(conversionPanel,'designer-prompt').value='Change the selected wardrobe to mirrored sliding doors';await byClass(conversionPanel,'designer-form').submit();
assert.equal(projectRevision(conversion),conversionBefore);assert.equal(byClass(conversionPanel,'designer-review').hidden,false);
assert.match(byClass(conversionPanel,'designer-price').textContent,/Illustrative priced subtotal/);
assert.match(byClass(conversionPanel,'designer-budget-note').textContent,/full budget fit cannot be confirmed/);
assert.equal(byClass(conversionPanel,'designer-apply').disabled,true);
await byClass(conversionPanel,'designer-preview').click();await byClass(conversionPanel,'designer-apply').click();
assert.equal(conversionApplied,1);assert.equal(interiorFor(conversion.pieces[0]).front,'sliding-mirror');
assert.equal(projectRevision(conversion),conversionCandidate);
console.log('PASS: synthetic model proposal converts actual hinged wardrobe to mirrored sliding, requires preview and approval, unquoted surcharge preserved in estimate.');


// Old showroom-style consultant presentation, actual quote and local draft.
// A disconnected preview may retain a prompt, but never submit one or present
// suggested examples as live assistant replies.
let styleProject=newProject('kitchen'),styleLang='en',opened=0;
const styleOff=mountDesignerPanel({root:doc,getProject:()=>styleProject,getLanguage:()=>styleLang,getDesignContext:()=>({budgetJOD:7000}),onOpenDesign:()=>opened++});
assert.equal(byClass(styleOff,'designer-title').textContent,'ELKA AI Designer');
assert.match(byClass(styleOff,'designer-availability').textContent,/Not connected/);
assert.match(byClass(styleOff,'designer-current-title').textContent,/Kitchen/);
assert.match(byClass(styleOff,'designer-current-price').textContent,/Illustrative estimate/);
assert.match(byClass(styleOff,'designer-current-price').textContent,new RegExp(String(estimate(styleProject).total).slice(0,1)));
assert.match(byClass(styleOff,'designer-current-measures').textContent,/editable pieces/);
assert.equal(byClass(styleOff,'designer-conversation').children.length,0);
for(const button of all(styleOff).filter(n=>n.className==='designer-example'))assert.equal(button.disabled,true);
assert.equal(styleOff.setDraftText('  Design a warm walnut kitchen  '),true);
assert.equal(byClass(styleOff,'designer-prompt').value,'Design a warm walnut kitchen');
assert.equal(byClass(styleOff,'designer-prompt').disabled,true);
assert.equal(byClass(styleOff,'designer-request').disabled,true);
assert.match(byClass(styleOff,'designer-status').textContent,/Nothing has been sent/);
assert.equal(await byClass(styleOff,'designer-form').submit(),false);
assert.equal(byClass(styleOff,'designer-conversation').children.length,0);
assert.equal(styleOff.setDraftText('x'.repeat(1000)),true);
assert.equal(byClass(styleOff,'designer-prompt').value.length,800);
await byClass(styleOff,'designer-open-design').click();assert.equal(opened,1);
styleLang='ar';styleOff.setLanguage();assert.equal(styleOff.dir,'rtl');
assert.match(byClass(styleOff,'designer-title').textContent,/مصمّم إلكا الذكي/);
const styleOn=mountDesignerPanel({root:doc,getProject:()=>styleProject,testOnly:true,service:{
 status:async()=>status(),proposal:async()=>response(styleProject)
}});
await styleOn.refreshStatus();const sample=all(styleOn).find(n=>n.className==='designer-example');assert.equal(sample.disabled,false);
await sample.click();assert.match(byClass(styleOn,'designer-prompt').value,/Improve storage/);
assert.equal(byClass(styleOn,'designer-conversation').children.length,0);
await byClass(styleOn,'designer-form').submit();
assert.equal(byClass(styleOn,'designer-review').hidden,false);
assert.equal(styleOn.setDraftText('Do not replace pending review'),false);
console.log('PASS: old-style bilingual consultant card uses actual model/quote, disconnected local draft is retained but never sent, authorized examples fill only, pending review not overwritten.');

// A manually lit wardrobe has an incomplete price, even after a valid AI
// finish proposal. The fixture never invokes a real provider.
let ledDesignerProject=newProject('wardrobe'),ledDesignerLang='en',ledDesignerBudget=10000;
ledDesignerProject=applyEdit(ledDesignerProject,{op:'update',id:ledDesignerProject.pieces[0].id,patch:{lighting:'vertical-led'}});
const ledDesignerPanel=mountDesignerPanel({root:doc,getProject:()=>ledDesignerProject,getLanguage:()=>ledDesignerLang,
 getDesignContext:()=>({budgetJOD:ledDesignerBudget,selectedId:ledDesignerProject.pieces[0].id}),testOnly:true,
 service:{status:async()=>status('fixture',3),proposal:async()=>response(ledDesignerProject,2)}});
await ledDesignerPanel.refreshStatus();byClass(ledDesignerPanel,'designer-prompt').value='Change selected cabinet finish';
await byClass(ledDesignerPanel,'designer-form').submit();
assert.equal(byClass(ledDesignerPanel,'designer-review').hidden,false);
assert.match(byClass(ledDesignerPanel,'designer-price').textContent,/Illustrative priced subtotal/);
assert.match(byClass(ledDesignerPanel,'designer-review-note').textContent,/LED strips, drivers, wiring and installation are unquoted/);
assert.match(byClass(ledDesignerPanel,'designer-budget-note').textContent,/full budget fit cannot be confirmed/);
ledDesignerLang='ar';ledDesignerPanel.setLanguage();
assert.match(byClass(ledDesignerPanel,'designer-review-note').textContent,/الأسلاك أو التركيب/);
assert.match(byClass(ledDesignerPanel,'designer-budget-note').textContent,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
console.log('PASS: manual LED lighting remains unquoted after a synthetic finish proposal with bilingual budget caution.');

// Actual editable bedroom pricing is the furniture subtotal, not a furnished
// room quote. The model fixture cannot turn illustrative linens into products.
let bedScopeProject=newProject('bedroom'),bedScopeLang='en';
const bedScopePanel=mountDesignerPanel({root:doc,getProject:()=>bedScopeProject,getLanguage:()=>bedScopeLang,
 getDesignContext:()=>({budgetJOD:100000,selectedId:bedScopeProject.pieces[0].id}),testOnly:true,
 service:{status:async()=>status('fixture',3),proposal:async()=>response(bedScopeProject,2)}});
assert.match(byClass(bedScopePanel,'designer-current-price').textContent,/Priced subtotal/);
assert.match(byClass(bedScopePanel,'designer-current-warning').textContent,/bedding is staging only/);
await bedScopePanel.refreshStatus();byClass(bedScopePanel,'designer-prompt').value='Change selected finish';
await byClass(bedScopePanel,'designer-form').submit();
assert.equal(byClass(bedScopePanel,'designer-review').hidden,false);
assert.match(byClass(bedScopePanel,'designer-price').textContent,/Illustrative priced subtotal/);
assert.match(byClass(bedScopePanel,'designer-review-note').textContent,/bedding is staging only/);
assert.match(byClass(bedScopePanel,'designer-budget-note').textContent,/full budget fit cannot be confirmed/);
bedScopeLang='ar';bedScopePanel.setLanguage();
assert.match(byClass(bedScopePanel,'designer-review-note').textContent,/أغطية السرير المعروضة للتوضيح/);
console.log('PASS: bedroom furnishing-scope note remains accurate across synthetic proposal and Arabic localization.');


// Custom right-hand sofa alone proves the missing quote is the hand itself,
// not a screen, appliance or decorative furnishing. No live AI connection.
let sectionalPanelProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'sectional',w:2800,d:1600,h:850,x:500,z:500,rotation:0,finish:'walnut',sectionalHand:'right'}}),sectionalPanelLang='en';
const sectionalPanel=mountDesignerPanel({root:doc,getProject:()=>sectionalPanelProject,getLanguage:()=>sectionalPanelLang,
 getDesignContext:()=>({budgetJOD:10000,selectedId:sectionalPanelProject.pieces[0].id}),testOnly:true,
 service:{status:async()=>status('fixture',3),proposal:async()=>response(sectionalPanelProject,2)}});
assert.match(byClass(sectionalPanel,'designer-current-price').textContent,/Priced subtotal/);
assert.match(byClass(sectionalPanel,'designer-current-warning').textContent,/right-hand return as viewed facing the sofa/);
await sectionalPanel.refreshStatus();byClass(sectionalPanel,'designer-prompt').value='Change selected finish';await byClass(sectionalPanel,'designer-form').submit();
assert.equal(byClass(sectionalPanel,'designer-review').hidden,false);
assert.match(byClass(sectionalPanel,'designer-price').textContent,/Illustrative priced subtotal/);
assert.match(byClass(sectionalPanel,'designer-review-note').textContent,/configuration and assembly require separate supplier and factory pricing/);
assert.match(byClass(sectionalPanel,'designer-budget-note').textContent,/full budget fit cannot be confirmed/);
sectionalPanelLang='ar';sectionalPanel.setLanguage();
assert.match(byClass(sectionalPanel,'designer-review-note').textContent,/الامتداد إلى اليمين عند مواجهة الكنبة/);
assert.match(byClass(sectionalPanel,'designer-budget-note').textContent,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
console.log('PASS: right-hand sectional quote stays incomplete across actual synthetic edit and bilingual panel.');


// Custom upholstered sofa alone proves the missing quote is the fabric itself,
// not a screen, appliance or decorative furnishing. No live AI connection.
let upholsteryPanelProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'sofa',w:2100,d:900,h:850,x:500,z:500,rotation:0,finish:'walnut',upholsteryProfile:'linen-ivory'}}),upholsteryPanelLang='en';
const upholsteryPanel=mountDesignerPanel({root:doc,getProject:()=>upholsteryPanelProject,getLanguage:()=>upholsteryPanelLang,
 getDesignContext:()=>({budgetJOD:10000,selectedId:upholsteryPanelProject.pieces[0].id}),testOnly:true,
 service:{status:async()=>status('fixture',3),proposal:async()=>response(upholsteryPanelProject,2)}});
assert.match(byClass(upholsteryPanel,'designer-current-price').textContent,/Priced subtotal/);
assert.match(byClass(upholsteryPanel,'designer-current-warning').textContent,/Visual upholstery choices/);
await upholsteryPanel.refreshStatus();byClass(upholsteryPanel,'designer-prompt').value='Change selected finish';await byClass(upholsteryPanel,'designer-form').submit();
assert.equal(byClass(upholsteryPanel,'designer-review').hidden,false);
assert.match(byClass(upholsteryPanel,'designer-price').textContent,/Illustrative priced subtotal/);
assert.match(byClass(upholsteryPanel,'designer-review-note').textContent,/Selected fabric, upholstery and finishing costs are unquoted/);
assert.match(byClass(upholsteryPanel,'designer-budget-note').textContent,/full budget fit cannot be confirmed/);
upholsteryPanelLang='ar';upholsteryPanel.setLanguage();
assert.match(byClass(upholsteryPanel,'designer-review-note').textContent,/تكلفة الأقمشة المختارة والتنجيد والتشطيب غير مسعّرة/);
assert.match(byClass(upholsteryPanel,'designer-budget-note').textContent,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
console.log('PASS: selected upholstery quote stays incomplete across actual synthetic edit and bilingual panel.');


// Custom glazed cabinet alone proves the missing quote is the glazing itself,
// not a screen, appliance or decorative furnishing. No live AI connection.
let glazingPanelProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'display',w:900,d:420,h:2100,x:500,z:500,rotation:0,finish:'walnut',glazingProfile:'bronze-smoked'}}),glazingPanelLang='en';
const glazingPanel=mountDesignerPanel({root:doc,getProject:()=>glazingPanelProject,getLanguage:()=>glazingPanelLang,
 getDesignContext:()=>({budgetJOD:10000,selectedId:glazingPanelProject.pieces[0].id}),testOnly:true,
 service:{status:async()=>status('fixture',3),proposal:async()=>response(glazingPanelProject,2)}});
assert.match(byClass(glazingPanel,'designer-current-price').textContent,/Priced subtotal/);
assert.match(byClass(glazingPanel,'designer-current-warning').textContent,/Visual glazing choices/);
await glazingPanel.refreshStatus();byClass(glazingPanel,'designer-prompt').value='Change selected finish';await byClass(glazingPanel,'designer-form').submit();
assert.equal(byClass(glazingPanel,'designer-review').hidden,false);
assert.match(byClass(glazingPanel,'designer-price').textContent,/Illustrative priced subtotal/);
assert.match(byClass(glazingPanel,'designer-review-note').textContent,/Selected glass, finish and hardware costs are unquoted/);
assert.match(byClass(glazingPanel,'designer-budget-note').textContent,/full budget fit cannot be confirmed/);
glazingPanelLang='ar';glazingPanel.setLanguage();
assert.match(byClass(glazingPanel,'designer-review-note').textContent,/تكلفة الزجاج المختار وتشطيبه وملحقاته غير مسعّرة/);
assert.match(byClass(glazingPanel,'designer-budget-note').textContent,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
console.log('PASS: selected glazing quote stays incomplete across actual synthetic edit and bilingual panel.');


// A genuine canonical guided option with immutable measured openings and
// columns is now a manual starting point, not permission for an AI macro.
const measuredColumnFeatures=[{id:'private-north-window',type:'window',wall:'north',offsetMm:1500,widthMm:1600,sillMm:950,heightMm:1200},{id:'private-south-door',type:'door',wall:'south',offsetMm:2000,widthMm:900,sillMm:0,heightMm:2100}];
const measuredColumnSites=[{id:'private-panel-column',x:2200,z:1000,w:300,d:300}];
const measuredColumnOptions=planOptions({kind:'kitchen',w:5000,d:4000,h:2700,budget:7000,style:'warm',features:measuredColumnFeatures,columns:measuredColumnSites});
assert.ok(measuredColumnOptions.length);
let measuredColumnProject=measuredColumnOptions[0].project,measuredColumnLang='en',columnApplyCount=0;
const columnOriginalRevision=projectRevision(measuredColumnProject),columnOriginalRoom=structuredClone(measuredColumnProject.room),columnSelected=measuredColumnProject.pieces[0].id;
assert.deepEqual(columnOriginalRoom.columns,measuredColumnSites);assert.deepEqual(columnOriginalRoom.features,measuredColumnFeatures);
const measuredColumnPanel=mountDesignerPanel({root:doc,getProject:()=>measuredColumnProject,getLanguage:()=>measuredColumnLang,getDesignContext:()=>({budgetJOD:7000,selectedId:columnSelected}),testOnly:true,
 service:{status:async()=>status(),proposal:async request=>{
  const contract=proposalContract(request.project,request.scope,request.designContext);
  assert.deepEqual(contract.context.room.columns,[{id:'column-1',x:2200,z:1000,w:300,d:300}]);assert.equal(contract.context.layoutCandidates,undefined);
  assert.ok(!JSON.stringify(contract.context).includes('private-panel-column'));assert.ok(!JSON.stringify(contract.context).includes('private-north-window'));
  const r=contract.read({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits:[{op:'update',id:'component-1',patch:{finish:'white'}}],explanation:'A coordinated finish retains the measured room.'}}}]}},request.project);
  return {source:'fixture',model:'test-model',remaining:2,proposal:r.envelope,review:r.review};
 }},onPreview:async candidate=>{assert.deepEqual(candidate.room,columnOriginalRoom);return true;},
 onApply:(proposal,review)=>{columnApplyCount++;measuredColumnProject=approveProposal(measuredColumnProject,proposal,review).project;return true;}});
assert.match(byClass(measuredColumnPanel,'designer-current-measures').textContent,/Fixed measured columns: 1/);
assert.match(byClass(measuredColumnPanel,'designer-current-warning').textContent,/AI whole-room replacement is unavailable/);
await measuredColumnPanel.refreshStatus();byClass(measuredColumnPanel,'designer-prompt').value='Change selected cabinet finish';await byClass(measuredColumnPanel,'designer-form').submit();
assert.equal(projectRevision(measuredColumnProject),columnOriginalRevision);assert.equal(byClass(measuredColumnPanel,'designer-review').hidden,false);
assert.match(byClass(measuredColumnPanel,'designer-review-note').textContent,/Measured columns remain unchanged/);
measuredColumnLang='ar';measuredColumnPanel.setLanguage();
assert.match(byClass(measuredColumnPanel,'designer-current-measures').textContent,/الأعمدة الثابتة المقاسة/);
assert.match(byClass(measuredColumnPanel,'designer-review-note').textContent,/تبقى الأعمدة المقاسة دون تغيير/);
await byClass(measuredColumnPanel,'designer-preview').click();await byClass(measuredColumnPanel,'designer-apply').click();
assert.equal(columnApplyCount,1);assert.deepEqual(measuredColumnProject.room,columnOriginalRoom);assert.notEqual(projectRevision(measuredColumnProject),columnOriginalRevision);
console.log('PASS: real measured guided kitchen handoff retains exact columns and openings across synthetic proposal preview and explicit approval; bilingual site obstacle wording.');

{
// Heritage local action strip: explicit host capabilities, never a provider
// request or fabricated assistant message. Works even in disconnected preview.
const localProject=newProject('kitchen'),localRevision=projectRevision(localProject),localSeen=[];
let localLang='en',localResult=true;
const localRoutes=['design','plan','estimate','library','materials','compare'];
const localNavPanel=mountDesignerPanel({root:doc,getProject:()=>localProject,getLanguage:()=>localLang,
 localActions:[...localRoutes,'design','not-a-route'],onNavigateLocal:async route=>{localSeen.push(route);if(localResult==='throw')throw new Error('private detail');return localResult;}});
const routes=()=>all(localNavPanel).filter(n=>n.className==='designer-local-action');
assert.deepEqual(routes().map(n=>n.attrs['data-local-action']),localRoutes);assert.deepEqual(localSeen,[]);
assert.equal(byClass(localNavPanel,'designer-request').disabled,true);
assert.match(byClass(localNavPanel,'designer-availability').textContent,/Not connected/);
for(const button of routes()){assert.equal(button.disabled,false);await button.click();}
assert.deepEqual(localSeen,localRoutes);assert.equal(projectRevision(localProject),localRevision);
assert.equal(byClass(localNavPanel,'designer-conversation').children.length,0);
localLang='ar';localNavPanel.setLanguage();assert.deepEqual(localSeen,localRoutes);
assert.deepEqual(routes().map(n=>n.textContent),['عرض التصميم','المخطط ثنائي الأبعاد','التقدير','المكتبة','المواد','مقارنة التشطيبات']);
localResult=false;await routes()[0].click();assert.match(byClass(localNavPanel,'designer-local-status').textContent,/تعذّر إكمال/);
localResult='throw';await routes()[1].click();assert.match(byClass(localNavPanel,'designer-local-status').textContent,/تعذّر إكمال/);assert.ok(!byClass(localNavPanel,'designer-local-status').textContent.includes('private detail'));
localResult=true;await routes()[2].click();assert.equal(byClass(localNavPanel,'designer-local-status').hidden,true);
assert.equal(projectRevision(localProject),localRevision);assert.equal(byClass(localNavPanel,'designer-conversation').children.length,0);
for(const options of [{localActions:localRoutes},{onNavigateLocal:()=>true},{onNavigateLocal:()=>true,localActions:['unknown']}]){const absent=mountDesignerPanel({root:doc,getProject:()=>localProject,...options});assert.equal(byClass(absent,'designer-local-nav'),undefined);}
const partial=mountDesignerPanel({root:doc,getProject:()=>localProject,localActions:['plan','unknown'],onNavigateLocal:()=>true});assert.deepEqual(all(partial).filter(n=>n.className==='designer-local-action').map(n=>n.attrs['data-local-action']),['plan']);

// Local navigation does not initialize/check the service or use a generation,
// and remains available without discarding a pending reviewed proposal.
let navStatusCalls=0,navProposalCalls=0,navClicks=0;
const pendingNavPanel=mountDesignerPanel({root:doc,getProject:()=>localProject,testOnly:true,localActions:['estimate'],
 onNavigateLocal:()=>{navClicks++;return true;},service:{status:async()=>{navStatusCalls++;return status();},proposal:async()=>{navProposalCalls++;return response(localProject,2);}}});
await byClass(pendingNavPanel,'designer-local-action').click();
assert.equal(navStatusCalls,0);assert.equal(navProposalCalls,0);assert.equal(navClicks,1);
await pendingNavPanel.refreshStatus();assert.equal(navStatusCalls,1);
byClass(pendingNavPanel,'designer-prompt').value='Change selected finish';await byClass(pendingNavPanel,'designer-form').submit();
assert.equal(navProposalCalls,1);assert.equal(byClass(pendingNavPanel,'designer-review').hidden,false);
const pendingMessageCount=byClass(pendingNavPanel,'designer-conversation').children.length;
await byClass(pendingNavPanel,'designer-local-action').click();
assert.equal(navClicks,2);assert.equal(navStatusCalls,1);assert.equal(navProposalCalls,1);
assert.equal(byClass(pendingNavPanel,'designer-review').hidden,false);assert.equal(byClass(pendingNavPanel,'designer-conversation').children.length,pendingMessageCount);
assert.equal(projectRevision(localProject),localRevision);
console.log('PASS: explicit Heritage local navigation is bilingual, capability-gated, no service/quota/chat effects, preserves pending review.');
}

// Custom shelf elevation alone must make the priced scope incomplete.
// Fixture-only finish proposal: no live AI call, preview/apply explicit.
let customShelfPanelProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'wardrobe',id:'private-shelf-panel',w:1200,d:600,h:2400,x:500,z:500,rotation:0,finish:'walnut',interior:{front:'hinged',shelves:3,drawers:0,hanging:'none'},shelfHeightsMm:[300,815,1700]}}),customShelfPanelLang='en',customShelfApplied=0;
const shelfPanelRev=projectRevision(customShelfPanelProject);
const shelfPanel=mountDesignerPanel({root:doc,getProject:()=>customShelfPanelProject,getLanguage:()=>customShelfPanelLang,
 getDesignContext:()=>({budgetJOD:10000,selectedId:customShelfPanelProject.pieces[0].id}),testOnly:true,
 service:{status:async()=>status('fixture',3),proposal:async()=>response(customShelfPanelProject,2)},
 onPreview:async candidate=>{assert.deepEqual(candidate.pieces[0].shelfHeightsMm,[300,815,1700]);return true;},
 onApply:(proposal,review)=>{customShelfApplied++;customShelfPanelProject=approveProposal(customShelfPanelProject,proposal,review).project;return true;}});
assert.match(byClass(shelfPanel,'designer-current-price').textContent,/Priced subtotal/);
assert.match(byClass(shelfPanel,'designer-current-warning').textContent,/300 millimetres, 815 millimetres, 1700 millimetres/);
await shelfPanel.refreshStatus();byClass(shelfPanel,'designer-prompt').value='Change selected finish';await byClass(shelfPanel,'designer-form').submit();
assert.equal(projectRevision(customShelfPanelProject),shelfPanelRev);
assert.equal(byClass(shelfPanel,'designer-review').hidden,false);
assert.match(byClass(shelfPanel,'designer-price').textContent,/Illustrative priced subtotal/);
assert.match(byClass(shelfPanel,'designer-review-note').textContent,/Custom drilling, attachments and shelf supports are unquoted/);
assert.match(byClass(shelfPanel,'designer-budget-note').textContent,/full budget fit cannot be confirmed/);
assert.doesNotMatch(byClass(shelfPanel,'designer-budget-note').textContent,/Priced scope is within the target/);
customShelfPanelLang='ar';shelfPanel.setLanguage();
assert.match(byClass(shelfPanel,'designer-current-warning').textContent,/٣٠٠ مليمتر، ٨١٥ مليمتر، ١٧٠٠ مليمتر/);
assert.match(byClass(shelfPanel,'designer-review-note').textContent,/أعمال التخريم والتثبيت ودعامات الرفوف المخصصة غير مسعّرة/);
assert.match(byClass(shelfPanel,'designer-budget-note').textContent,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
await byClass(shelfPanel,'designer-preview').click();await byClass(shelfPanel,'designer-apply').click();
assert.equal(customShelfApplied,1);assert.deepEqual(customShelfPanelProject.pieces[0].shelfHeightsMm,[300,815,1700]);
assert.notEqual(projectRevision(customShelfPanelProject),shelfPanelRev);
console.log('PASS: custom shelf elevations remain exact through fixture-only finish preview and explicit approval, bilingual current/proposed priced subtotal and incomplete budget warning.');

// Custom right hinge only: fixture-only unrelated finish edit must retain
// the actual hinge and its incomplete quote until explicitly applied.
let hingePanelProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'base',w:600,d:600,h:900,x:500,z:500,rotation:90,finish:'walnut',doorHinge:'right'}}),hingePanelLang='en',hingePanelApplied=0;
const hingePanelRev=projectRevision(hingePanelProject);
const hingePanel=mountDesignerPanel({root:doc,getProject:()=>hingePanelProject,getLanguage:()=>hingePanelLang,
 getDesignContext:()=>({budgetJOD:10000,selectedId:hingePanelProject.pieces[0].id}),testOnly:true,
 service:{status:async()=>status('fixture',3),proposal:async()=>response(hingePanelProject,2)},
 onPreview:async candidate=>{assert.equal(candidate.pieces[0].doorHinge,'right');return true;},
 onApply:(proposal,review)=>{hingePanelApplied++;hingePanelProject=approveProposal(hingePanelProject,proposal,review).project;return true;}});
assert.match(byClass(hingePanel,'designer-current-price').textContent,/Priced subtotal/);
assert.match(byClass(hingePanel,'designer-current-warning').textContent,/right when facing the cabinet front/);
await hingePanel.refreshStatus();byClass(hingePanel,'designer-prompt').value='Change selected finish';await byClass(hingePanel,'designer-form').submit();
assert.equal(projectRevision(hingePanelProject),hingePanelRev);
assert.equal(byClass(hingePanel,'designer-review').hidden,false);
assert.match(byClass(hingePanel,'designer-price').textContent,/Illustrative priced subtotal/);
assert.match(byClass(hingePanel,'designer-review-note').textContent,/Actual hinge hardware, drilling and fitting are unquoted/);
assert.match(byClass(hingePanel,'designer-budget-note').textContent,/full budget fit cannot be confirmed/);
assert.doesNotMatch(byClass(hingePanel,'designer-budget-note').textContent,/Priced scope is within the target/);
hingePanelLang='ar';hingePanel.setLanguage();
assert.match(byClass(hingePanel,'designer-current-warning').textContent,/بمفصلات على اليمين عند مواجهة واجهة الخزانة/);
assert.match(byClass(hingePanel,'designer-review-note').textContent,/المفصلات والملحقات الفعلية والتخريم والتركيب الخاص غير مسعّرة/);
assert.match(byClass(hingePanel,'designer-budget-note').textContent,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
await byClass(hingePanel,'designer-preview').click();await byClass(hingePanel,'designer-apply').click();
assert.equal(hingePanelApplied,1);assert.equal(hingePanelProject.pieces[0].doorHinge,'right');
assert.notEqual(projectRevision(hingePanelProject),hingePanelRev);
console.log('PASS: actual custom right hinge preserved during fixture-only finish preview and explicit approval, bilingual current/proposed subtotal and budget uncertainty.');

// Handleless option only or combined with a custom hinge remains unquoted,
// never a verified mechanical system. Unrelated fixture finish edit retains both.
let handlePanelProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'base',w:600,d:600,h:900,x:500,z:500,rotation:90,finish:'walnut',handleSystem:'push-to-open'}}),handlePanelLang='en',handlePanelApplied=0;
const handlePanel=mountDesignerPanel({root:doc,getProject:()=>handlePanelProject,getLanguage:()=>handlePanelLang,
 getDesignContext:()=>({budgetJOD:10000,selectedId:handlePanelProject.pieces[0].id}),testOnly:true,
 service:{status:async()=>status('fixture',3),proposal:async()=>response(handlePanelProject,2)},
 onPreview:async candidate=>{assert.equal(candidate.pieces[0].handleSystem,'push-to-open');assert.equal(candidate.pieces[0].doorHinge,'right');return true;},
 onApply:(proposal,review)=>{handlePanelApplied++;handlePanelProject=approveProposal(handlePanelProject,proposal,review).project;return true;}});
assert.match(byClass(handlePanel,'designer-current-price').textContent,/Priced subtotal/);
assert.match(byClass(handlePanel,'designer-current-warning').textContent,/not a verified push-to-open mechanism/);
handlePanelProject=applyEdit(handlePanelProject,{op:'update',id:handlePanelProject.pieces[0].id,patch:{doorHinge:'right'}});
handlePanel.refresh();
const handlePanelRev=projectRevision(handlePanelProject);
await handlePanel.refreshStatus();byClass(handlePanel,'designer-prompt').value='Change selected finish';await byClass(handlePanel,'designer-form').submit();
assert.equal(projectRevision(handlePanelProject),handlePanelRev);
assert.equal(byClass(handlePanel,'designer-review').hidden,false);
assert.match(byClass(handlePanel,'designer-price').textContent,/Illustrative priced subtotal/);
assert.match(byClass(handlePanel,'designer-review-note').textContent,/Push-to-open hardware, drilling and installation are unquoted/);
assert.match(byClass(handlePanel,'designer-review-note').textContent,/Actual hinge hardware, drilling and fitting are unquoted/);
assert.match(byClass(handlePanel,'designer-budget-note').textContent,/full budget fit cannot be confirmed/);
assert.doesNotMatch(byClass(handlePanel,'designer-budget-note').textContent,/Priced scope is within the target/);
handlePanelLang='ar';handlePanel.setLanguage();
assert.match(byClass(handlePanel,'designer-current-warning').textContent,/ليس آلية فتح بالضغط معتمدة/);
assert.match(byClass(handlePanel,'designer-review-note').textContent,/آليات الفتح بالضغط والتخريم والتركيب الخاص غير مسعّرة/);
assert.match(byClass(handlePanel,'designer-budget-note').textContent,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
await byClass(handlePanel,'designer-preview').click();await byClass(handlePanel,'designer-apply').click();
assert.equal(handlePanelApplied,1);assert.equal(handlePanelProject.pieces[0].handleSystem,'push-to-open');assert.equal(handlePanelProject.pieces[0].doorHinge,'right');
assert.notEqual(projectRevision(handlePanelProject),handlePanelRev);
console.log('PASS: actual handleless-only and combined right hinge remain unquoted through fixture-only finish preview and explicit approval, bilingual budget uncertainty.');

// Rail-only uncertainty is independent of other unquoted options. Synthetic
// finish proposal preserves exact manual centre height through explicit apply.
let railPanelProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'wardrobe',w:1200,d:600,h:2600,x:500,z:500,finish:'walnut',interior:{front:'open',shelves:0,drawers:0,hanging:'short'},railHeightMm:1250}}),railPanelLang='en',railPanelApplied=0;
const railPanelRev=projectRevision(railPanelProject);
const railPanel=mountDesignerPanel({root:doc,getProject:()=>railPanelProject,getLanguage:()=>railPanelLang,
 getDesignContext:()=>({budgetJOD:10000,selectedId:railPanelProject.pieces[0].id}),testOnly:true,
 service:{status:async()=>status('fixture',3),proposal:async()=>response(railPanelProject,2)},
 onPreview:async candidate=>{assert.equal(candidate.pieces[0].railHeightMm,1250);return true;},
 onApply:(proposal,review)=>{railPanelApplied++;railPanelProject=approveProposal(railPanelProject,proposal,review).project;return true;}});
assert.match(byClass(railPanel,'designer-current-price').textContent,/Priced subtotal/);
assert.match(byClass(railPanel,'designer-current-warning').textContent,/1250 millimetres/);
await railPanel.refreshStatus();byClass(railPanel,'designer-prompt').value='Change selected finish';await byClass(railPanel,'designer-form').submit();
assert.equal(projectRevision(railPanelProject),railPanelRev);
assert.equal(byClass(railPanel,'designer-review').hidden,false);
assert.match(byClass(railPanel,'designer-price').textContent,/Illustrative priced subtotal/);
assert.match(byClass(railPanel,'designer-review-note').textContent,/Actual rail hardware, supports, drilling and fitting are unquoted/);
assert.match(byClass(railPanel,'designer-budget-note').textContent,/full budget fit cannot be confirmed/);
assert.doesNotMatch(byClass(railPanel,'designer-budget-note').textContent,/Priced scope is within the target/);
railPanelLang='ar';railPanel.setLanguage();
assert.match(byClass(railPanel,'designer-current-warning').textContent,/١٢٥٠ مليمتر/);
assert.match(byClass(railPanel,'designer-review-note').textContent,/ملحقات قضيب التعليق الفعلية والدعامات والتخريم والتثبيت الخاص غير مسعّرة/);
assert.match(byClass(railPanel,'designer-budget-note').textContent,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
await byClass(railPanel,'designer-preview').click();await byClass(railPanel,'designer-apply').click();
assert.equal(railPanelApplied,1);assert.equal(railPanelProject.pieces[0].railHeightMm,1250);
assert.notEqual(projectRevision(railPanelProject),railPanelRev);
console.log('PASS rail-only unquoted scope stays incomplete, exact custom centre preserved through fixture-only finish preview and explicit approval, EN/AR budget uncertainty.');

// An authenticated manual-only review is intentionally not a consent flow.
let manualRequests=0;
const manualPanel=mountDesignerPanel({root:doc,getProject:()=>project,service:{status:async()=>({enabled:false,adultAuthenticated:true,consented:false,source:'manual-review',model:null,remaining:null,resetAt:null}),proposal:async()=>{manualRequests++;throw Error('must not ask provider');}}});
assert.equal(await manualPanel.refreshStatus(),false);
assert.equal(byClass(manualPanel,'designer-request').disabled,true);
assert.match(byClass(manualPanel,'designer-status').textContent,/not configured/);
assert.doesNotMatch(byClass(manualPanel,'designer-status').textContent,/must approve/);
await byClass(manualPanel,'designer-form').submit();assert.equal(manualRequests,0);
console.log('PASS: authenticated manual review reports disabled provider, not missing consent; no model request enabled.');

questionMode='advisory';questionLang='en';questionPanel.setLanguage();await ask('Why oak?');assert.equal(byClass(questionPanel,'designer-review').hidden,true);assert.ok(all(questionPanel).some(n=>n.textContent==='Test advisory — not live AI'));assert.equal(projectRevision(questionProject),questionInitial);await ask('What about white?');assert.deepEqual(questionCalls[questionCalls.length-1].advisoryContext,{request:'Why oak?',answer:'Warm timber gives a softer visual contrast.'});questionSelection=questionProject.pieces[0].id;questionPanel.refresh();await ask('New selection');assert.equal(questionCalls[questionCalls.length-1].advisoryContext,undefined);assert.equal(questionApplies,0);
console.log('PASS: advisory transcript is distinctly fixture, no approval, bounded follow-up and selection invalidation.');

// Shelf thickness alone makes the price incomplete; a synthetic unrelated
// finish proposal preserves the manual choice.
let thickPanelProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'shelving',x:500,z:500,finish:'walnut',shelfThicknessMm:25}}),thickPanelLang='en',thickPanelApplied=0;
const thickRev=projectRevision(thickPanelProject);
const thickPanel=mountDesignerPanel({root:doc,getProject:()=>thickPanelProject,getLanguage:()=>thickPanelLang,
 getDesignContext:()=>({budgetJOD:10000,selectedId:thickPanelProject.pieces[0].id}),testOnly:true,
 service:{status:async()=>status('fixture',3),proposal:async()=>response(thickPanelProject,2)},
 onPreview:async candidate=>{assert.equal(candidate.pieces[0].shelfThicknessMm,25);return true;},
 onApply:(proposal,review)=>{thickPanelApplied++;thickPanelProject=approveProposal(thickPanelProject,proposal,review).project;return true;}});
assert.match(byClass(thickPanel,'designer-current-price').textContent,/Priced subtotal/);
assert.match(byClass(thickPanel,'designer-current-warning').textContent,/25 millimetres/);
await thickPanel.refreshStatus();byClass(thickPanel,'designer-prompt').value='Change selected finish';await byClass(thickPanel,'designer-form').submit();
assert.equal(projectRevision(thickPanelProject),thickRev);
assert.match(byClass(thickPanel,'designer-price').textContent,/Illustrative priced subtotal/);
assert.match(byClass(thickPanel,'designer-review-note').textContent,/Material, edging, machining and supports are unquoted/);
assert.match(byClass(thickPanel,'designer-budget-note').textContent,/full budget fit cannot be confirmed/);
thickPanelLang='ar';thickPanel.setLanguage();
assert.match(byClass(thickPanel,'designer-current-warning').textContent,/٢٥ مليمتر/);
assert.match(byClass(thickPanel,'designer-budget-note').textContent,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
await byClass(thickPanel,'designer-preview').click();await byClass(thickPanel,'designer-apply').click();
assert.equal(thickPanelApplied,1);assert.equal(thickPanelProject.pieces[0].shelfThicknessMm,25);
assert.notEqual(projectRevision(thickPanelProject),thickRev);
console.log('PASS custom shelf thickness quote incomplete and exact 25 mm preserved across synthetic finish proposal approval.');

// Actual custom drawer openings alone yield an incomplete price. Synthetic
// unrelated finish edit preserves exact bottom-to-top array.
let drawerPanelProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'drawer',x:500,z:500,finish:'walnut',drawerOpeningHeightsMm:[231,271,251]}}),drawerPanelLang='en',drawerPanelApplied=0;
const drawerPanelRev=projectRevision(drawerPanelProject);
const drawerPanel=mountDesignerPanel({root:doc,getProject:()=>drawerPanelProject,getLanguage:()=>drawerPanelLang,
 getDesignContext:()=>({budgetJOD:10000,selectedId:drawerPanelProject.pieces[0].id}),testOnly:true,
 service:{status:async()=>status('fixture',3),proposal:async()=>response(drawerPanelProject,2)},
 onPreview:async candidate=>{assert.deepEqual(candidate.pieces[0].drawerOpeningHeightsMm,[231,271,251]);return true;},
 onApply:(proposal,review)=>{drawerPanelApplied++;drawerPanelProject=approveProposal(drawerPanelProject,proposal,review).project;return true;}});
assert.match(byClass(drawerPanel,'designer-current-price').textContent,/Priced subtotal/);
assert.match(byClass(drawerPanel,'designer-current-warning').textContent,/231 millimetres, 271 millimetres, 251 millimetres/);
await drawerPanel.refreshStatus();byClass(drawerPanel,'designer-prompt').value='Change selected finish';await byClass(drawerPanel,'designer-form').submit();
assert.equal(projectRevision(drawerPanelProject),drawerPanelRev);
assert.equal(byClass(drawerPanel,'designer-review').hidden,false);
assert.match(byClass(drawerPanel,'designer-price').textContent,/Illustrative priced subtotal/);
assert.match(byClass(drawerPanel,'designer-review-note').textContent,/Actual drawer runners, machining and supports are unquoted/);
assert.match(byClass(drawerPanel,'designer-budget-note').textContent,/full budget fit cannot be confirmed/);
assert.doesNotMatch(byClass(drawerPanel,'designer-budget-note').textContent,/Priced scope is within the target/);
drawerPanelLang='ar';drawerPanel.setLanguage();
assert.match(byClass(drawerPanel,'designer-current-warning').textContent,/٢٣١ مليمتر، ٢٧١ مليمتر، ٢٥١ مليمتر/);
assert.match(byClass(drawerPanel,'designer-budget-note').textContent,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
await byClass(drawerPanel,'designer-preview').click();await byClass(drawerPanel,'designer-apply').click();
assert.equal(drawerPanelApplied,1);assert.deepEqual(drawerPanelProject.pieces[0].drawerOpeningHeightsMm,[231,271,251]);
assert.notEqual(projectRevision(drawerPanelProject),drawerPanelRev);
console.log('PASS custom drawer openings current and proposed incomplete quote in EN/AR, exact array preserved during synthetic finish proposal preview and explicit approval.');

// Actual divider-only cost uncertainty. Synthetic finish proposal preserves
// centre and both clear model bays through explicit approved local edit.
let partitionPanelProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'wardrobe',w:1200,d:600,h:2400,x:500,z:500,finish:'walnut',interior:{front:'open',shelves:3,drawers:0,hanging:'none'},partitionCenterMm:500}}),partitionPanelLang='en',partitionPanelApplied=0;
const partitionPanelRev=projectRevision(partitionPanelProject);
const partitionPanel=mountDesignerPanel({root:doc,getProject:()=>partitionPanelProject,getLanguage:()=>partitionPanelLang,
 getDesignContext:()=>({budgetJOD:10000,selectedId:partitionPanelProject.pieces[0].id}),testOnly:true,
 service:{status:async()=>status('fixture',3),proposal:async()=>response(partitionPanelProject,2)},
 onPreview:async candidate=>{assert.equal(candidate.pieces[0].partitionCenterMm,500);return true;},
 onApply:(proposal,review)=>{partitionPanelApplied++;partitionPanelProject=approveProposal(partitionPanelProject,proposal,review).project;return true;}});
assert.match(byClass(partitionPanel,'designer-current-price').textContent,/Priced subtotal/);
assert.match(byClass(partitionPanel,'designer-current-warning').textContent,/divider centre 500 millimetres.*left clear bay 473 and right clear bay 673 millimetres/);
await partitionPanel.refreshStatus();byClass(partitionPanel,'designer-prompt').value='Change selected finish';await byClass(partitionPanel,'designer-form').submit();
assert.equal(projectRevision(partitionPanelProject),partitionPanelRev);
assert.equal(byClass(partitionPanel,'designer-review').hidden,false);
assert.match(byClass(partitionPanel,'designer-price').textContent,/Illustrative priced subtotal/);
assert.match(byClass(partitionPanel,'designer-review-note').textContent,/Additional divider, split panels, edging, machining and supports are unquoted/);
assert.match(byClass(partitionPanel,'designer-budget-note').textContent,/full budget fit cannot be confirmed/);
assert.doesNotMatch(byClass(partitionPanel,'designer-budget-note').textContent,/Priced scope is within the target/);
partitionPanelLang='ar';partitionPanel.setLanguage();
assert.match(byClass(partitionPanel,'designer-current-warning').textContent,/مركز الفاصل ٥٠٠ مليمتر.*الفراغ الصافي يساراً ٤٧٣ ويميناً ٦٧٣ مليمتر/);
assert.match(byClass(partitionPanel,'designer-budget-note').textContent,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
await byClass(partitionPanel,'designer-preview').click();await byClass(partitionPanel,'designer-apply').click();
assert.equal(partitionPanelApplied,1);assert.equal(partitionPanelProject.pieces[0].partitionCenterMm,500);
assert.notEqual(projectRevision(partitionPanelProject),partitionPanelRev);
console.log('PASS custom divider centre and bays current/proposed EN/AR incomplete price and preserved through synthetic finish preview and explicit approval.');

// Local commands are not AI requests. Exact supported route/history commands
// execute only explicit submit, including authenticated manual-only mode.
for(const [text,key] of [['Show design','design'],['اعرض التصميم','design'],['2D plan','plan'],['المخطط ثنائي الأبعاد','plan'],['افتح المكتبة','library'],['اعرض التقدير','estimate'],['قارن التشطيبات','compare'],['undo','undo'],['أعد آخر تعديل','redo']])assert.equal(localCommandIntent(text),key);
for(const text of ['show design in oak','do not undo','تراجع وغير اللون','new kitchen plan','compare finishes and replace the room'])assert.equal(localCommandIntent(text),null);
let manualLocalProject=newProject('custom'),manualLocalPrior=manualLocalProject,manualLocalNext=applyEdit(manualLocalProject,{op:'room',patch:{w:5100}});manualLocalProject=manualLocalNext;
let localProviderCalls=0,localRoutes=[],localHistory=[];
const privateLocalPanel=mountDesignerPanel({root:doc,getProject:()=>manualLocalProject,service:{status:async()=>({enabled:false,adultAuthenticated:true,consented:false,source:'manual-review',model:null,remaining:null,resetAt:null}),proposal:async()=>{localProviderCalls++;throw Error('provider forbidden');}},localActions:['design','estimate'],onNavigateLocal:async key=>{localRoutes.push(key);return true;},onHistory:command=>{localHistory.push(command);if(command==='undo'){manualLocalProject=manualLocalPrior;return true;}if(command==='redo'){manualLocalProject=manualLocalNext;return true;}return false;}});
await privateLocalPanel.refreshStatus();
const localDraft=byClass(privateLocalPanel,'designer-prompt'),localSend=byClass(privateLocalPanel,'designer-request');
assert.equal(localDraft.disabled,false);
privateLocalPanel.setDraftText('show design');assert.equal(localRoutes.length,0);assert.equal(localSend.disabled,false);assert.match(localSend.textContent,/locally/);
await byClass(privateLocalPanel,'designer-form').submit();assert.deepEqual(localRoutes,['design']);
privateLocalPanel.setDraftText('اعرض التقدير');assert.equal(localRoutes.length,1);await byClass(privateLocalPanel,'designer-form').submit();assert.deepEqual(localRoutes,['design','estimate']);
privateLocalPanel.setDraftText('undo');assert.equal(localHistory.length,0);await byClass(privateLocalPanel,'designer-form').submit();assert.deepEqual(localHistory,['undo']);assert.equal(manualLocalProject,manualLocalPrior);
privateLocalPanel.setDraftText('أعد آخر تعديل');await byClass(privateLocalPanel,'designer-form').submit();assert.deepEqual(localHistory,['undo','redo']);assert.equal(manualLocalProject,manualLocalNext);
for(const text of ['open library','design an island','undo and redesign']){privateLocalPanel.setDraftText(text);assert.equal(localSend.disabled,true);await byClass(privateLocalPanel,'designer-form').submit();}
assert.equal(localProviderCalls,0);assert.deepEqual(localRoutes,['design','estimate']);assert.deepEqual(localHistory,['undo','redo']);

// A literal "Undo" answer remains a clarification answer, never a local
// command. This is only an authorized fixture, not a live AI call.
let literalCalls=[],literalHistory=0;
const literalProject=newProject('custom');
const literalPanel=mountDesignerPanel({root:doc,getProject:()=>literalProject,testOnly:true,onHistory:()=>{literalHistory++;return false;},service:{status:async()=>status('fixture',3),proposal:async request=>{literalCalls.push(request);return {source:'fixture',model:'test-model',remaining:3-literalCalls.length,clarification:{question:'Would you prefer the original design?'}};}}});
await literalPanel.refreshStatus();byClass(literalPanel,'designer-prompt').value='Which design should I choose?';await byClass(literalPanel,'designer-form').submit();
byClass(literalPanel,'designer-prompt').value='Undo';byClass(literalPanel,'designer-prompt').handlers.input();
assert.match(byClass(literalPanel,'designer-request').textContent,/Send answer/);
await byClass(literalPanel,'designer-form').submit();assert.equal(literalCalls.length,2);assert.equal(literalHistory,0);
assert.equal(literalCalls[1].prompt,'Undo');assert.equal(literalCalls[1].clarificationContext.request,'Which design should I choose?');
console.log('PASS exact bilingual command parser, private manual local action explicit only, unsupported/unrecognized drafts no provider, literal clarification answer never treated as history command.');

// Actual custom back board only: current and pending price incomplete;
// unrelated fixture finish edit preserves 18 mm choice, no production claim.
let backPanelProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'base',x:500,z:500,finish:'walnut',backThicknessMm:18}}),backPanelLang='en',backPanelApplied=0;
const backPanelRev=projectRevision(backPanelProject);
const backPanel=mountDesignerPanel({root:doc,getProject:()=>backPanelProject,getLanguage:()=>backPanelLang,
 getDesignContext:()=>({budgetJOD:10000,selectedId:backPanelProject.pieces[0].id}),testOnly:true,
 service:{status:async()=>status('fixture',3),proposal:async()=>response(backPanelProject,2)},
 onPreview:async candidate=>{assert.equal(candidate.pieces[0].backThicknessMm,18);return true;},
 onApply:(proposal,review)=>{backPanelApplied++;backPanelProject=approveProposal(backPanelProject,proposal,review).project;return true;}});
assert.match(byClass(backPanel,'designer-current-price').textContent,/Priced subtotal/);
assert.match(byClass(backPanel,'designer-current-warning').textContent,/18 millimetres instead of 8 millimetres/);
await backPanel.refreshStatus();byClass(backPanel,'designer-prompt').value='Change selected finish';await byClass(backPanel,'designer-form').submit();
assert.equal(projectRevision(backPanelProject),backPanelRev);assert.equal(byClass(backPanel,'designer-review').hidden,false);
assert.match(byClass(backPanel,'designer-price').textContent,/Illustrative priced subtotal/);
assert.match(byClass(backPanel,'designer-review-note').textContent,/Actual board, edging, joinery, fitting and supports are unquoted/);
assert.match(byClass(backPanel,'designer-budget-note').textContent,/full budget fit cannot be confirmed/);
backPanelLang='ar';backPanel.setLanguage();assert.match(byClass(backPanel,'designer-current-warning').textContent,/١٨ مليمتر بدلاً من ٨ مليمتر/);
assert.match(byClass(backPanel,'designer-budget-note').textContent,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
await byClass(backPanel,'designer-preview').click();await byClass(backPanel,'designer-apply').click();
assert.equal(backPanelApplied,1);assert.equal(backPanelProject.pieces[0].backThicknessMm,18);assert.notEqual(projectRevision(backPanelProject),backPanelRev);
console.log('PASS actual custom 18 mm back-board incomplete current/proposed EN/AR quote, exact retained through synthetic preview and explicit approval.');

// If the question becomes stale exactly as the user submits an answer,
// abort the answer instead of reclassifying it as a local command.
let staleAnswerProject=newProject('custom'),staleAnswerCalls=0,staleAnswerHistory=0;
const staleAnswerPanel=mountDesignerPanel({root:doc,getProject:()=>staleAnswerProject,testOnly:true,onHistory:()=>{staleAnswerHistory++;return false;},service:{status:async()=>status('fixture',3),proposal:async()=>{staleAnswerCalls++;return {source:'fixture',model:'test-model',remaining:2,clarification:{question:'Would you prefer the original design?'}};}}});
await staleAnswerPanel.refreshStatus();byClass(staleAnswerPanel,'designer-prompt').value='Clarify design';await byClass(staleAnswerPanel,'designer-form').submit();
byClass(staleAnswerPanel,'designer-prompt').value='Undo';
staleAnswerProject=applyEdit(staleAnswerProject,{op:'room',patch:{w:5100}});
await byClass(staleAnswerPanel,'designer-form').submit();assert.equal(staleAnswerHistory,0);assert.equal(staleAnswerCalls,1);
console.log('PASS stale clarification answer cannot be reinterpreted as a local command at submit.');

// Exact local finish command: detached manual review and single explicit
// local commit, no provider, no fabricated model, stale selection/tamper blocked.
for(const [phrase,finish] of [['Change selected finish to oak','oak'],['غيّر تشطيب القطعة المحددة إلى السنديان الطبيعي','oak'],['Set selected finish to ivory','white'],['غير تشطيب القطعة المحددة الى فحمي','charcoal']])assert.equal(localFinishIntent(phrase),finish);
for(const phrase of ['change selected finish to oak and move it','do not change selected finish to oak','غير تشطيب القطعة المحددة الى سنديان ثم انقلها','change all cabinets to oak'])assert.equal(localFinishIntent(phrase),null);
let finishProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'base',id:'finish-a',x:500,z:500,finish:'walnut'}});
finishProject=applyEdit(finishProject,{op:'add',piece:{type:'base',id:'finish-b',x:1800,z:500,finish:'walnut'}});
let finishSelected='finish-a',finishCommits=0,finishCalls=0,finishLang='en';
const startFinishRevision=projectRevision(finishProject);
const finishPanel=mountDesignerPanel({root:doc,getProject:()=>finishProject,getLanguage:()=>finishLang,getDesignContext:()=>({selectedId:finishSelected,budgetJOD:5000}),
 service:{status:async()=>({enabled:false,adultAuthenticated:true,consented:false,source:'manual-review',model:null,remaining:null,resetAt:null}),proposal:async()=>{finishCalls++;throw Error('must not call AI');}},
 onLocalFinish:r=>{finishProject=approveLocalFinish(finishProject,finishSelected,r);finishCommits++;return true;}});
await finishPanel.refreshStatus();finishPanel.setDraftText('Change selected finish to oak');
assert.equal(finishCommits,0);assert.match(byClass(finishPanel,'designer-request').textContent,/Review local finish/);
await byClass(finishPanel,'designer-form').submit();assert.equal(finishCommits,0);assert.equal(projectRevision(finishProject),startFinishRevision);
assert.equal(byClass(finishPanel,'local-finish-review').hidden,false);assert.match(byClass(finishPanel,'local-finish-review').children[0].textContent,/NOT AI/);
assert.match(byClass(finishPanel,'local-finish-review').children[1].textContent,/Warm walnut → Natural oak/);
finishSelected='finish-b';finishPanel.refresh();assert.equal(byClass(finishPanel,'local-finish-review').hidden,true);
await byClass(finishPanel,'local-finish-apply').click();assert.equal(finishCommits,0);
finishSelected='finish-a';finishPanel.refresh();finishLang='ar';finishPanel.setLanguage();finishPanel.setDraftText('غيّر تشطيب القطعة المحددة إلى السنديان الطبيعي');await byClass(finishPanel,'designer-form').submit();
assert.match(byClass(finishPanel,'local-finish-review').children[0].textContent,/ليست ذكاءً اصطناعياً/);
assert.match(byClass(finishPanel,'local-finish-review').children[1].textContent,/جوز دافئ → سنديان طبيعي/);
await byClass(finishPanel,'local-finish-apply').click();assert.equal(finishCommits,1);assert.equal(finishProject.pieces[0].finish,'oak');assert.equal(finishProject.pieces[1].finish,'walnut');
assert.equal(finishCalls,0);
const detached=prepareLocalFinish(finishProject,'finish-a','white');detached.candidate.pieces[1].finish='white';
assert.throws(()=>approveLocalFinish(finishProject,'finish-a',detached));
assert.throws(()=>approveLocalFinish(finishProject,'finish-b',prepareLocalFinish(finishProject,'finish-a','white')));
finishPanel.setDraftText('Set selected finish to white');await byClass(finishPanel,'designer-form').submit();
await byClass(finishPanel,'local-finish-discard').click();assert.equal(finishCommits,1);
console.log('PASS exact bilingual local manual finish detached review, no provider, explicit one commit, selected-scope tamper/stale/discard rejected.');

// Actual plinth-only uncertainty remains in current/proposed quote.
let plinthPanelProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'base',x:500,z:500,finish:'walnut',h:900,plinthHeightMm:100}}),plinthPanelLang='en',plinthPanelApplied=0;
const plinthPanelRev=projectRevision(plinthPanelProject);
const plinthPanel=mountDesignerPanel({root:doc,getProject:()=>plinthPanelProject,getLanguage:()=>plinthPanelLang,
 getDesignContext:()=>({budgetJOD:10000,selectedId:plinthPanelProject.pieces[0].id}),testOnly:true,
 service:{status:async()=>status('fixture',3),proposal:async()=>response(plinthPanelProject,2)},
 onPreview:async candidate=>{assert.equal(candidate.pieces[0].plinthHeightMm,100);return true;},
 onApply:(proposal,review)=>{plinthPanelApplied++;plinthPanelProject=approveProposal(plinthPanelProject,proposal,review).project;return true;}});
assert.match(byClass(plinthPanel,'designer-current-price').textContent,/Priced subtotal/);
assert.match(byClass(plinthPanel,'designer-current-warning').textContent,/recessed plinth height 100 millimetres, setback 70 millimetres, cabinet body height 770 millimetres/);
await plinthPanel.refreshStatus();byClass(plinthPanel,'designer-prompt').value='Change selected finish';await byClass(plinthPanel,'designer-form').submit();
assert.equal(projectRevision(plinthPanelProject),plinthPanelRev);assert.equal(byClass(plinthPanel,'designer-review').hidden,false);
assert.match(byClass(plinthPanel,'designer-price').textContent,/Illustrative priced subtotal/);
assert.match(byClass(plinthPanel,'designer-review-note').textContent,/Plinth boards, edging, joinery, supports and fitting are unquoted/);
assert.match(byClass(plinthPanel,'designer-budget-note').textContent,/full budget fit cannot be confirmed/);
plinthPanelLang='ar';plinthPanel.setLanguage();
assert.match(byClass(plinthPanel,'designer-current-warning').textContent,/ارتفاع القاعدة المرتدة ١٠٠ مليمتر، الارتداد ٧٠ مليمتر/);
assert.match(byClass(plinthPanel,'designer-budget-note').textContent,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
await byClass(plinthPanel,'designer-preview').click();await byClass(plinthPanel,'designer-apply').click();
assert.equal(plinthPanelApplied,1);assert.equal(plinthPanelProject.pieces[0].plinthHeightMm,100);assert.notEqual(projectRevision(plinthPanelProject),plinthPanelRev);
console.log('PASS plinth-only current/proposed exact bilingual dimensions and incomplete quote, synthetic finish review preserves manual plinth.');

// Exact dimensions: whole unit-bearing English/Arabic/Persian numerals only.
// Detached review, canonical collision rejection and one explicit local edit.
for(const [text,key,mm] of [['Set selected width to 800 mm','w',800],['Change the selected depth to 60 cm','d',600],['غيّر عرض القطعة المحددة إلى ٨٠٠ مم','w',800],['حدد ارتفاع القطعة المحددة إلى ۱۲۰ سم','h',1200]])assert.deepEqual(localDimensionIntent(text),{key,valueMm:mm});
for(const text of ['set selected width to 800','set selected width to 80.5 cm','set selected width to 800 mm and height to 900 mm','do not change selected width to 800 mm','عرض القطعة ٨٠٠','عرض ٨٠٠ مم'])assert.equal(localDimensionIntent(text),null);
let dimProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'base',id:'dim-a',x:500,z:500,w:600}});
dimProject=applyEdit(dimProject,{op:'add',piece:{type:'base',id:'dim-b',x:1400,z:500,w:600}});
let dimSelected='dim-a',dimLang='en',dimCommits=0,dimCalls=0;
const dimBase=structuredClone(dimProject);
const dimPanel=mountDesignerPanel({root:doc,getProject:()=>dimProject,getLanguage:()=>dimLang,getDesignContext:()=>({selectedId:dimSelected,budgetJOD:5000}),
service:{status:async()=>({enabled:false,adultAuthenticated:true,consented:false,source:'manual-review',model:null,remaining:null,resetAt:null}),proposal:async()=>{dimCalls++;throw Error('provider forbidden');}},
onLocalDimension:r=>{dimProject=approveLocalDimension(dimProject,dimSelected,r);dimCommits++;return true;}});
await dimPanel.refreshStatus();dimPanel.setDraftText('Set selected width to 1000 mm');assert.equal(dimCommits,0);
await byClass(dimPanel,'designer-form').submit();assert.equal(dimCommits,0);assert.equal(byClass(dimPanel,'local-finish-review').hidden,true);assert.equal(dimCalls,0);
dimPanel.setDraftText('Set selected width to 800 mm');
await byClass(dimPanel,'designer-form').submit();assert.equal(dimCommits,0);assert.deepEqual(dimProject,dimBase);
assert.match(byClass(dimPanel,'local-finish-review').children[0].textContent,/DIMENSION REVIEW · NOT AI/);
assert.match(byClass(dimPanel,'local-finish-review').children[1].textContent,/Width: 600 mm → 800 mm/);
dimSelected='dim-b';dimPanel.refresh();await byClass(dimPanel,'local-finish-apply').click();assert.equal(dimCommits,0);
dimSelected='dim-a';dimPanel.refresh();dimLang='ar';dimPanel.setLanguage();dimPanel.setDraftText('غيّر عرض القطعة المحددة إلى ٨٠ سم');await byClass(dimPanel,'designer-form').submit();
assert.match(byClass(dimPanel,'local-finish-review').children[1].textContent,/العرض: ٦٠٠ مم → ٨٠٠ مم/);
await byClass(dimPanel,'local-finish-apply').click();assert.equal(dimCommits,1);assert.equal(dimProject.pieces[0].w,800);assert.deepEqual(dimProject.pieces[1],dimBase.pieces[1]);assert.equal(dimCalls,0);
const detachedDim=prepareLocalDimension(dimProject,'dim-a',{key:'h',valueMm:850});detachedDim.candidate.pieces[1].h=850;
assert.throws(()=>approveLocalDimension(dimProject,'dim-a',detachedDim));
assert.throws(()=>prepareLocalDimension(dimProject,'dim-a',{key:'w',valueMm:1000}));
dimPanel.setDraftText('Set selected width to 800');assert.equal(byClass(dimPanel,'designer-request').disabled,true);
console.log('PASS exact EN/AR/Persian unit-bearing local dimensions, canonical collision, detached review, one explicit selected edit, stale/tamper rejected, no AI.');

// Cladding supplier/installation costs unquoted; local dimension review
// never represents zero catalogue rate as a free line.
let cladPanelProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'wall-cladding',id:'clad-panel',x:500,z:0,rotation:0,w:1200,d:40,h:2400}}),cladPanelLang='en',cladPanelCommits=0;
const cladPanel=mountDesignerPanel({root:doc,getProject:()=>cladPanelProject,getLanguage:()=>cladPanelLang,getDesignContext:()=>({selectedId:'clad-panel',budgetJOD:10000}),onLocalDimension:r=>{cladPanelProject=approveLocalDimension(cladPanelProject,'clad-panel',r);cladPanelCommits++;return true;}});
assert.match(byClass(cladPanel,'designer-current-warning').textContent,/Cladding supply, installation and mounting are unquoted/);
cladPanel.setDraftText('Set selected width to 1120 mm');await byClass(cladPanel,'designer-form').submit();
assert.match(byClass(cladPanel,'local-finish-review').children[2].textContent,/Selected piece: Supply \/ installation unquoted/);
assert.match(byClass(cladPanel,'local-finish-review').children[3].textContent,/full budget fit cannot be confirmed/);
await byClass(cladPanel,'local-finish-apply').click();assert.equal(cladPanelCommits,1);assert.equal(cladPanelProject.pieces[0].w,1120);
console.log('PASS cladding manual dimension review unquoted line, no free item claim, explicit one canonical edit.');

// Exact bottom elevation (not cabinet height), local review for actual
// wall-contact mounting only. Canonical bounds/collisions, no cloud.
for(const [phrase,value] of [['Set selected bottom elevation to 350 mm',350],['Change selected bottom elevation above room floor to 35 cm',350],['غيّر ارتفاع أسفل القطعة المحددة عن الأرض إلى ٣٥٠ مم',350],['حدد ارتفاع أسفل القطعة المحددة عن الأرض إلى ۳۵ سم',350]])assert.deepEqual(localDimensionIntent(phrase),{key:'y',valueMm:value});
for(const phrase of ['Set selected elevation to 350 mm','Raise cabinet 350 mm','Set selected bottom elevation to 350','ارتفاع أسفل القطعة المحددة ٣٥٠ مم'])assert.equal(localDimensionIntent(phrase),null);
let floatingPanelProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'floating-media',id:'mount-panel',x:500,z:0,w:1800,h:400,d:450,y:250}}),mountPanelLang='en',mountCommits=0;
const mountOriginal=structuredClone(floatingPanelProject);
const mountPanel=mountDesignerPanel({root:doc,getProject:()=>floatingPanelProject,getLanguage:()=>mountPanelLang,getDesignContext:()=>({selectedId:'mount-panel',budgetJOD:10000}),onLocalDimension:r=>{floatingPanelProject=approveLocalDimension(floatingPanelProject,'mount-panel',r);mountCommits++;return true;}});
assert.match(byClass(mountPanel,'designer-current-warning').textContent,/bottom elevation 250 millimetres and top elevation 650 millimetres/);
mountPanel.setDraftText('Set selected bottom elevation to 100 mm');await byClass(mountPanel,'designer-form').submit();assert.equal(byClass(mountPanel,'local-finish-review').hidden,true);assert.equal(mountCommits,0);
mountPanel.setDraftText('Set selected bottom elevation to 350 mm');await byClass(mountPanel,'designer-form').submit();
assert.equal(mountCommits,0);assert.deepEqual(floatingPanelProject,mountOriginal);
assert.match(byClass(mountPanel,'local-finish-review').children[1].textContent,/Bottom elevation above room floor: 250 mm → 350 mm/);
assert.match(byClass(mountPanel,'local-finish-review').children[2].textContent,/Supply \/ installation unquoted/);
assert.match(byClass(mountPanel,'local-finish-review').children[3].textContent,/lower edge measured from the room floor, not cabinet height/);
mountPanelLang='ar';mountPanel.setLanguage();assert.match(byClass(mountPanel,'local-finish-review').children[1].textContent,/ارتفاع أسفل القطعة عن أرض الغرفة: ٢٥٠ مم → ٣٥٠ مم/);
await byClass(mountPanel,'local-finish-apply').click();assert.equal(mountCommits,1);assert.equal(floatingPanelProject.pieces[0].y,350);assert.equal(floatingPanelProject.pieces[0].h,400);
assert.match(byClass(mountPanel,'designer-current-warning').textContent,/الحافة السفلية ٣٥٠ مليمتر والعلوية ٧٥٠ مليمتر/);
assert.throws(()=>prepareLocalDimension(floatingPanelProject,'mount-panel',{key:'y',valueMm:2500}));
const floorPiece=applyEdit(newProject('custom'),{op:'add',piece:{type:'base',id:'floor',x:500,z:500}});assert.throws(()=>prepareLocalDimension(floorPiece,'floor',{key:'y',valueMm:350}));
const detachedWall=applyEdit(newProject('custom'),{op:'add',piece:{type:'wall',id:'detached-wall',x:500,z:500}});assert.throws(()=>prepareLocalDimension(detachedWall,'detached-wall',{key:'y',valueMm:1600}));
const raisedWithBelow=applyEdit(applyEdit(newProject('custom'),{op:'add',piece:{type:'floating-media',id:'mounted',x:500,z:0,y:1000}}),{op:'add',piece:{type:'base',id:'below',x:500,z:0}});
assert.throws(()=>prepareLocalDimension(raisedWithBelow,'mounted',{key:'y',valueMm:350}));
console.log('PASS exact bottom elevation EN/AR/Persian cm/mm, detached local review and one apply, no free item, unsupported floor/detached wall/ceiling/collision rejected.');

// Floating model line remains unquoted in an unrelated approved model
// finish proposal, without mislabeling it as an appliance.
let floatQuoteProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'base',id:'quoted-base',x:3000,z:0,finish:'walnut'}});
floatQuoteProject=applyEdit(floatQuoteProject,{op:'add',piece:{type:'floating-media',id:'unquoted-float',x:500,z:0,y:250}});
let floatQuoteLang='en',floatQuoteApplied=0;
const floatQuotePanel=mountDesignerPanel({root:doc,getProject:()=>floatQuoteProject,getLanguage:()=>floatQuoteLang,getDesignContext:()=>({selectedId:'quoted-base',budgetJOD:10000}),testOnly:true,
 service:{status:async()=>status('fixture',3),proposal:async()=>response(floatQuoteProject,2)},
 onPreview:async candidate=>{assert.deepEqual(candidate.pieces[1],floatQuoteProject.pieces[1]);return true;},
 onApply:(proposal,review)=>{floatQuoteProject=approveProposal(floatQuoteProject,proposal,review).project;floatQuoteApplied++;return true;}});
assert.match(byClass(floatQuotePanel,'designer-current-warning').textContent,/Cabinet supply, installation and anchors are unquoted/);
await floatQuotePanel.refreshStatus();byClass(floatQuotePanel,'designer-prompt').value='Change selected finish';await byClass(floatQuotePanel,'designer-form').submit();
assert.equal(byClass(floatQuotePanel,'designer-review').hidden,false);
assert.match(byClass(floatQuotePanel,'designer-price').textContent,/Illustrative priced subtotal/);
assert.match(byClass(floatQuotePanel,'designer-review-note').textContent,/Cabinet supply, installation and anchors are unquoted; no television screen is included/);
assert.match(byClass(floatQuotePanel,'designer-budget-note').textContent,/full budget fit cannot be confirmed/);
floatQuoteLang='ar';floatQuotePanel.setLanguage();assert.match(byClass(floatQuotePanel,'designer-review-note').textContent,/توريد الخزانة وتركيبها ومراسيها غير مسعّرة/);
await byClass(floatQuotePanel,'designer-preview').click();await byClass(floatQuotePanel,'designer-apply').click();
assert.equal(floatQuoteApplied,1);assert.equal(floatQuoteProject.pieces[1].y,250);
console.log('PASS floating-media unquoted current/proposed actual EN/AR scope preserved through unrelated synthetic finish review/approval.');

// Exact local center rotation: signed model angle or explicit top-plan
// left/right, never unspecified direction, no provider, exact candidate.
for(const [text,delta] of [['Rotate selected +90 degrees',90],['Rotate selected -90 degrees',-90],['Rotate selected 180 degrees',180],['Turn selected left 90 degrees',90],['Rotate selected right 90 degrees',-90],['دوّر القطعة المحددة +٩٠ درجة',90],['دوّر القطعة المحددة يميناً ۹۰ درجة',-90]])assert.equal(localRotationIntent(text),delta);
for(const text of ['rotate selected 90 degrees','rotate selected right','rotate selected 180 and move it','دوّر القطعة المحددة ٩٠ درجة','rotate all furniture +90 degrees'])assert.equal(localRotationIntent(text),null);
let rotateProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'chair',id:'center-chair',x:1000,z:1000,w:500,d:550}}),rotateSelected='center-chair',rotateLang='en',rotateCommits=0,rotateCalls=0;
const rotateBase=structuredClone(rotateProject);
const rotatePanel=mountDesignerPanel({root:doc,getProject:()=>rotateProject,getLanguage:()=>rotateLang,getDesignContext:()=>({selectedId:rotateSelected,budgetJOD:5000}),onLocalRotation:r=>{rotateProject=approveLocalRotation(rotateProject,rotateSelected,r);rotateCommits++;return true;},service:{status:async()=>status('fixture',3),proposal:async()=>{rotateCalls++;throw Error('no provider');}},testOnly:true});
await rotatePanel.refreshStatus();rotatePanel.setDraftText('rotate selected 90 degrees');assert.equal(byClass(rotatePanel,'designer-request').disabled,true);await byClass(rotatePanel,'designer-form').submit();assert.equal(rotateCalls,0);
rotatePanel.setDraftText('Rotate selected +90 degrees');await byClass(rotatePanel,'designer-form').submit();
assert.equal(rotateCommits,0);assert.deepEqual(rotateProject,rotateBase);
assert.match(byClass(rotatePanel,'local-finish-review').children[0].textContent,/CENTER ROTATION · NOT AI/);
assert.match(byClass(rotatePanel,'local-finish-review').children[1].textContent,/Model angle 0° → 90° · Exact center unchanged X 1250 · Z 1275 mm · Proposed corner X 975 · Z 1025 mm/);
rotateLang='ar';rotatePanel.setLanguage();assert.match(byClass(rotatePanel,'local-finish-review').children[1].textContent,/المركز الدقيق دون تغيير X ١٢٥٠ · Z ١٢٧٥/);
await byClass(rotatePanel,'local-finish-apply').click();assert.equal(rotateCommits,1);assert.equal(rotateProject.pieces[0].rotation,90);assert.equal(rotateProject.pieces[0].x,975);assert.equal(rotateProject.pieces[0].z,1025);assert.equal(rotateCalls,0);
const tamperedRotation=prepareLocalRotation(rotateProject,'center-chair',180);tamperedRotation.candidate.pieces[0].x+=10;assert.throws(()=>approveLocalRotation(rotateProject,'center-chair',tamperedRotation));
const oddRotate=applyEdit(rotateBase,{op:'update',id:'center-chair',patch:{w:501}});assert.throws(()=>prepareLocalRotation(oddRotate,'center-chair',90),/FRACTIONAL_CENTER/);
const edgeRotate=applyEdit(rotateBase,{op:'update',id:'center-chair',patch:{x:0,z:0}});assert.throws(()=>prepareLocalRotation(edgeRotate,'center-chair',90),/PLACEMENT_BLOCKED/);
const wallRotate=applyEdit(newProject('custom'),{op:'add',piece:{type:'floating-media',id:'wall-rot',x:500,z:0,y:250}});assert.throws(()=>prepareLocalRotation(wallRotate,'wall-rot',180),/PLACEMENT_BLOCKED/);
rotatePanel.setDraftText('دوّر القطعة المحددة يميناً ٩٠ درجة');await byClass(rotatePanel,'designer-form').submit();rotateSelected='missing';rotatePanel.refresh();await byClass(rotatePanel,'local-finish-apply').click();assert.equal(rotateCommits,1);
console.log('PASS exact signed/left-right EN/AR local rotation, center and corner unchanged review, canonical fractional/blocked/contact rejection, one explicit edit, stale/tamper refused, ambiguous no provider.');

// Dressing island actual current/proposed scope stays unquoted through
// unrelated synthetic finish edit, never represented as a free appliance.
let islandQuoteProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'base',id:'base-island-quote',x:0,z:0,finish:'walnut'}});
islandQuoteProject=applyEdit(islandQuoteProject,{op:'add',piece:{type:'dressing-island',id:'island-quote',x:1000,z:1500}});
let islandQuoteLang='en',islandQuoteApplied=0;
const islandQuotePanel=mountDesignerPanel({root:doc,getProject:()=>islandQuoteProject,getLanguage:()=>islandQuoteLang,getDesignContext:()=>({selectedId:'base-island-quote',budgetJOD:10000}),testOnly:true,
 service:{status:async()=>status('fixture',3),proposal:async()=>response(islandQuoteProject,2)},
 onPreview:async candidate=>{assert.deepEqual(candidate.pieces[1],islandQuoteProject.pieces[1]);return true;},
 onApply:(proposal,review)=>{islandQuoteProject=approveProposal(islandQuoteProject,proposal,review).project;islandQuoteApplied++;return true;}});
assert.match(byClass(islandQuotePanel,'designer-current-warning').textContent,/Island supply and installation are unquoted/);
await islandQuotePanel.refreshStatus();byClass(islandQuotePanel,'designer-prompt').value='Change selected finish';await byClass(islandQuotePanel,'designer-form').submit();
assert.equal(byClass(islandQuotePanel,'designer-review').hidden,false);
assert.match(byClass(islandQuotePanel,'designer-price').textContent,/Illustrative priced subtotal/);
assert.match(byClass(islandQuotePanel,'designer-review-note').textContent,/No stone top, jewellery organiser or second access face/);
assert.match(byClass(islandQuotePanel,'designer-budget-note').textContent,/full budget fit cannot be confirmed/);
islandQuoteLang='ar';islandQuotePanel.setLanguage();assert.match(byClass(islandQuotePanel,'designer-review-note').textContent,/توريد الجزيرة وتركيبها غير مسعّر/);
await byClass(islandQuotePanel,'designer-preview').click();await byClass(islandQuotePanel,'designer-apply').click();assert.equal(islandQuoteApplied,1);
console.log('PASS dressing island current/proposed actual EN/AR unquoted scope preserved through synthetic unrelated finish review/approval.');

// Exact single-axis move: physical top-plan axes, integer explicit units,
// actual canonical placement and one detached local review/approval.
for(const [phrase,expected] of [['Move selected right 300 mm',{dx:300,dz:0}],['حرّك القطعة المحددة يميناً ٣٠ سم',{dx:300,dz:0}],['Move selected X -300 mm',{dx:-300,dz:0}],['حرّك القطعة المحددة Z +۳۰ سم',{dx:0,dz:300}],['Move selected north 20 cm',{dx:0,dz:-200}],['Move selected south 20 cm',{dx:0,dz:200}]])assert.deepEqual(localMoveIntent(phrase),expected);
for(const phrase of ['Move selected right','Move selected right 300','Move selected right 0 mm','Move selected X +0 mm','Move selected X 300 mm','Move selected right 2.5 cm','Move selected up 300 mm','Move selected right 300 mm and north 20 mm','Move selected right and rotate'])assert.equal(localMoveIntent(phrase),null);
let moveProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'chair',id:'move-a',x:1000,z:1000,w:500,d:550}}),moveSelected='move-a',moveLang='en',moveCommits=0,moveCalls=0;
const moveBase=structuredClone(moveProject);
const movePanel=mountDesignerPanel({root:doc,getProject:()=>moveProject,getLanguage:()=>moveLang,getDesignContext:()=>({selectedId:moveSelected,budgetJOD:5000}),onLocalMove:r=>{moveProject=approveLocalMove(moveProject,moveSelected,r);moveCommits++;return true;},service:{status:async()=>status('fixture',3),proposal:async()=>{moveCalls++;throw Error('no provider');}},testOnly:true});
await movePanel.refreshStatus();movePanel.setDraftText('Move selected right 0 mm');assert.equal(byClass(movePanel,'designer-request').disabled,true);await byClass(movePanel,'designer-form').submit();assert.equal(moveCalls,0);
movePanel.setDraftText('Move selected right 300 mm');await byClass(movePanel,'designer-form').submit();assert.equal(moveCommits,0);assert.deepEqual(moveProject,moveBase);
assert.match(byClass(movePanel,'local-finish-review').children[0].textContent,/PRECISION MOVE · NOT AI/);
assert.match(byClass(movePanel,'local-finish-review').children[1].textContent,/Original corner X 1000 · Z 1000 mm → Proposed corner X 1300 · Z 1000 mm/);
moveLang='ar';movePanel.setLanguage();assert.match(byClass(movePanel,'local-finish-review').children[1].textContent,/الركن الأصلي X ١٠٠٠ · Z ١٠٠٠/);
await byClass(movePanel,'local-finish-apply').click();assert.equal(moveCommits,1);assert.equal(moveProject.pieces[0].x,1300);assert.equal(moveProject.pieces[0].z,1000);assert.equal(moveProject.pieces[0].rotation,0);assert.equal(moveCalls,0);
const tamperedMove=prepareLocalMove(moveProject,'move-a',{dx:-300,dz:0});tamperedMove.candidate.pieces[0].x+=1;assert.throws(()=>approveLocalMove(moveProject,'move-a',tamperedMove));
assert.throws(()=>prepareLocalMove(moveProject,'move-a',{dx:-1301,dz:0}),/PLACEMENT_BLOCKED/);
const collisionMove=applyEdit(moveBase,{op:'add',piece:{type:'chair',id:'move-b',x:1600,z:1000,w:500,d:550}});
assert.throws(()=>prepareLocalMove(collisionMove,'move-a',{dx:300,dz:0}),/PLACEMENT_BLOCKED/);
const wallMove=applyEdit(newProject('custom'),{op:'add',piece:{type:'floating-media',id:'wall-move',x:500,z:0,y:250}});
assert.throws(()=>prepareLocalMove(wallMove,'wall-move',{dx:0,dz:300}));
assert.equal(prepareLocalMove(wallMove,'wall-move',{dx:300,dz:0}).position.x,800);
movePanel.setDraftText('حرّك القطعة المحددة يميناً ٣٠ سم');await byClass(movePanel,'designer-form').submit();moveSelected='missing';movePanel.refresh();await byClass(movePanel,'local-finish-apply').click();assert.equal(moveCommits,1);
console.log('PASS exact bilingual signed/directional single-axis movement, canonical no snap and no rounding, blocked/contact/stale/tamper rejected, explicit review and one edit, ambiguous no provider.');

// Shoe cabinet supply/install remains unquoted in current/proposed model.
let shoeQuoteProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'base',id:'base-shoe-quote',x:0,z:0,finish:'walnut'}});
shoeQuoteProject=applyEdit(shoeQuoteProject,{op:'add',piece:{type:'shoe-storage',id:'shoe-quote',x:1000,z:1500}});
let shoeQuoteLang='en',shoeQuoteApplied=0;
const shoeQuotePanel=mountDesignerPanel({root:doc,getProject:()=>shoeQuoteProject,getLanguage:()=>shoeQuoteLang,getDesignContext:()=>({selectedId:'base-shoe-quote',budgetJOD:10000}),testOnly:true,
 service:{status:async()=>status('fixture',3),proposal:async()=>response(shoeQuoteProject,2)},
 onPreview:async candidate=>{assert.deepEqual(candidate.pieces[1],shoeQuoteProject.pieces[1]);return true;},
 onApply:(proposal,review)=>{shoeQuoteProject=approveProposal(shoeQuoteProject,proposal,review).project;shoeQuoteApplied++;return true;}});
assert.match(byClass(shoeQuotePanel,'designer-current-warning').textContent,/shelf depth 342 millimetres, minimum clear vertical gap 218 millimetres/);
await shoeQuotePanel.refreshStatus();byClass(shoeQuotePanel,'designer-prompt').value='Change selected finish';await byClass(shoeQuotePanel,'designer-form').submit();
assert.equal(byClass(shoeQuotePanel,'designer-review').hidden,false);
assert.match(byClass(shoeQuotePanel,'designer-price').textContent,/Illustrative priced subtotal/);
assert.match(byClass(shoeQuotePanel,'designer-review-note').textContent,/No shoe-count capacity, ventilation or load approval is claimed/);
assert.match(byClass(shoeQuotePanel,'designer-budget-note').textContent,/full budget fit cannot be confirmed/);
shoeQuoteLang='ar';shoeQuotePanel.setLanguage();assert.match(byClass(shoeQuotePanel,'designer-review-note').textContent,/توريد الخزانة والإكسسوارات والتثبيت والتركيب غير مسعّر/);
await byClass(shoeQuotePanel,'designer-preview').click();await byClass(shoeQuotePanel,'designer-apply').click();assert.equal(shoeQuoteApplied,1);
console.log('PASS shoe-storage current/proposed actual EN/AR unquoted scope preserved through synthetic unrelated finish review/approval.');

// Measured room resize is a single local manual geometry change; site
// coordinates and every furniture record must remain unchanged.
for(const [phrase,key,mm] of [['Set room width to 5200 mm','w',5200],['غيّر عرض الغرفة إلى ٥٢٠ سم','w',5200],['حدد ارتفاع الغرفة إلى ۲۸۰ سم','h',2800],['Change the room depth to 410 cm','d',4100]])assert.deepEqual(localRoomDimensionIntent(phrase),{key,valueMm:mm});
for(const phrase of ['Set room width to 5200','Set room width to 5.2 m','Set room width to 5200 mm and depth to 4000 mm','do not change room width to 5200 mm','resize entire room'])assert.equal(localRoomDimensionIntent(phrase),null);
let roomEditProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'base',id:'room-fixed-piece',x:1000,z:0}});
roomEditProject=applyEdit(roomEditProject,{op:'room',patch:{features:[{id:'fixed-window',type:'window',wall:'north',offsetMm:3000,widthMm:750,heightMm:900,sillMm:1000}],utilities:[{id:'fixed-electric',type:'electrical',wall:'north',offsetMm:2000,heightMm:800}]}});
const roomEditOrig=structuredClone(roomEditProject);let roomLang='en',roomCommits=0,roomProvider=0,roomSelected;
const roomEditPanel=mountDesignerPanel({root:doc,getProject:()=>roomEditProject,getLanguage:()=>roomLang,getDesignContext:()=>({selectedId:roomSelected,budgetJOD:2000}),onLocalRoomDimension:r=>{roomEditProject=approveLocalRoomDimension(roomEditProject,r);roomCommits++;return true;},testOnly:true,service:{status:async()=>status('fixture',3),proposal:async()=>{roomProvider++;throw Error('no provider');}}});
await roomEditPanel.refreshStatus();roomEditPanel.setDraftText('Set room width to 5200');assert.equal(byClass(roomEditPanel,'designer-request').disabled,true);await byClass(roomEditPanel,'designer-form').submit();assert.equal(roomProvider,0);
roomEditPanel.setDraftText('Set room width to 5200 mm');await byClass(roomEditPanel,'designer-form').submit();
assert.deepEqual(roomEditProject,roomEditOrig);assert.equal(roomCommits,0);
assert.match(byClass(roomEditPanel,'local-finish-review').children[0].textContent,/ROOM DIMENSION · NOT AI/);
assert.match(byClass(roomEditPanel,'local-finish-review').children[1].textContent,/Measured room Width: 5000 mm → 5200 mm/);
assert.match(byClass(roomEditPanel,'local-finish-review').children[3].textContent,/No furniture, measured opening or utility point moves/);
roomLang='ar';roomEditPanel.setLanguage();assert.match(byClass(roomEditPanel,'local-finish-review').children[1].textContent,/الغرفة المقاسة العرض: ٥٠٠٠ مم → ٥٢٠٠ مم/);
await byClass(roomEditPanel,'local-finish-apply').click();assert.equal(roomCommits,1);assert.equal(roomEditProject.room.w,5200);assert.deepEqual(roomEditProject.pieces,roomEditOrig.pieces);assert.deepEqual(roomEditProject.room.features,roomEditOrig.room.features);assert.deepEqual(roomEditProject.room.utilities,roomEditOrig.room.utilities);assert.equal(roomProvider,0);
const eastWindow=applyEdit(newProject('custom'),{op:'room',patch:{features:[{id:'east-window',type:'window',wall:'east',offsetMm:1000,widthMm:750,heightMm:900,sillMm:1000}]}});
assert.throws(()=>prepareLocalRoomDimension(eastWindow,{key:'w',valueMm:5200}),/MEASURED_OPENING_MOVED/);
const southUtility=applyEdit(newProject('custom'),{op:'room',patch:{utilities:[{id:'south-water',type:'water',wall:'south',offsetMm:1000,heightMm:300}]}});
assert.throws(()=>prepareLocalRoomDimension(southUtility,{key:'d',valueMm:4200}),/MEASURED_UTILITY_MOVED/);
const eastMounted=applyEdit(newProject('custom'),{op:'add',piece:{type:'floating-media',id:'east-mounted',x:4550,z:1000,rotation:270,y:250}});
assert.throws(()=>prepareLocalRoomDimension(eastMounted,{key:'w',valueMm:5200}));
const notchRoom=applyEdit(newProject('custom'),{op:'room',patch:{notch:{corner:'south-east',w:1000,d:1000}}});
assert.throws(()=>prepareLocalRoomDimension(notchRoom,{key:'w',valueMm:5200}),/NOTCH_REMEASURE_REQUIRED/);
assert.equal(prepareLocalRoomDimension(notchRoom,{key:'h',valueMm:2800}).candidate.room.h,2800);
assert.throws(()=>prepareLocalRoomDimension(roomEditProject,{key:'w',valueMm:1100}));
const detachedRoom=prepareLocalRoomDimension(roomEditProject,{key:'w',valueMm:5400});detachedRoom.candidate.pieces[0].x+=10;assert.throws(()=>approveLocalRoomDimension(roomEditProject,detachedRoom));
roomEditPanel.setDraftText('Set room height to 2800 mm');await byClass(roomEditPanel,'designer-form').submit();roomEditProject=applyEdit(roomEditProject,{op:'room',patch:{w:5300}});roomEditPanel.refresh();await byClass(roomEditPanel,'local-finish-apply').click();assert.equal(roomCommits,1);
console.log('PASS exact local room resize EN/AR, no selected piece required, fixed furniture/site coordinates, measured opening/service/mount/notch/fit guards, stale/tamper rejection and no provider.');

// Exact selected worktop commands, local manual review for one property
// only, actual estimate and canonical body validation, explicit one apply.
for(const [phrase,change] of [['Set selected worktop material to granite',{material:'granite'}],['غيّر خامة سطح عمل القطعة المحددة إلى جرانيت',{material:'granite'}],['Set selected worktop thickness to 40 mm',{thicknessMm:40}],['غيّر سماكة سطح عمل القطعة المحددة إلى ۴ سم',{thicknessMm:40}]])assert.deepEqual(localWorktopIntent(phrase),change);
for(const phrase of ['Change selected worktop to granite','Set selected worktop thickness to 40','Set selected worktop material to granite and thickness to 30 mm','set selected worktop material to marble'])assert.equal(localWorktopIntent(phrase),null);
let worktopProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'base',id:'worktop-piece',x:500,z:500,w:900,finish:'walnut'}}),worktopSelected='worktop-piece',worktopLang='en',worktopCommits=0,worktopCalls=0;
const worktopBase=structuredClone(worktopProject);
const worktopPanel=mountDesignerPanel({root:doc,getProject:()=>worktopProject,getLanguage:()=>worktopLang,getDesignContext:()=>({selectedId:worktopSelected,budgetJOD:4000}),onLocalWorktop:r=>{worktopProject=approveLocalWorktop(worktopProject,worktopSelected,r);worktopCommits++;return true;},service:{status:async()=>status('fixture',3),proposal:async()=>{worktopCalls++;throw Error('no provider');}},testOnly:true});
await worktopPanel.refreshStatus();
worktopPanel.setDraftText('Set selected worktop thickness to 40');assert.equal(byClass(worktopPanel,'designer-request').disabled,true);await byClass(worktopPanel,'designer-form').submit();assert.equal(worktopCalls,0);
worktopPanel.setDraftText('Set selected worktop thickness to 25 mm');await byClass(worktopPanel,'designer-form').submit();assert.equal(worktopCommits,0);assert.equal(byClass(worktopPanel,'local-finish-review').hidden,true);
worktopPanel.setDraftText('Set selected worktop material to granite');await byClass(worktopPanel,'designer-form').submit();assert.deepEqual(worktopProject,worktopBase);assert.equal(worktopCommits,0);
assert.match(byClass(worktopPanel,'local-finish-review').children[0].textContent,/WORKTOP REVIEW · NOT AI/);
assert.match(byClass(worktopPanel,'local-finish-review').children[1].textContent,/Quartz 30 mm → Granite 30 mm/);
worktopLang='ar';worktopPanel.setLanguage();assert.match(byClass(worktopPanel,'local-finish-review').children[1].textContent,/كوارتز ٣٠ مم → جرانيت ٣٠ مم/);
await byClass(worktopPanel,'local-finish-apply').click();assert.equal(worktopCommits,1);assert.equal(worktopProject.pieces[0].worktop.material,'granite');
assert.equal(worktopProject.pieces[0].h,worktopBase.pieces[0].h);assert.equal(worktopCalls,0);
worktopPanel.setDraftText('غيّر سماكة سطح عمل القطعة المحددة إلى ٤ سم');await byClass(worktopPanel,'designer-form').submit();worktopSelected='missing';worktopPanel.refresh();await byClass(worktopPanel,'local-finish-apply').click();assert.equal(worktopCommits,1);
const worktopTamper=prepareLocalWorktop(worktopProject,'worktop-piece',{thicknessMm:40});worktopTamper.candidate.pieces[0].x+=1;assert.throws(()=>approveLocalWorktop(worktopProject,'worktop-piece',worktopTamper));
assert.throws(()=>prepareLocalWorktop(worktopProject,'worktop-piece',{material:'quartz',thicknessMm:40}));
const noWorktop=applyEdit(newProject('custom'),{op:'add',piece:{type:'chair',id:'chair-not-worktop',x:500,z:500}});assert.throws(()=>prepareLocalWorktop(noWorktop,'chair-not-worktop',{material:'granite'}));
console.log('PASS exact bilingual selected worktop material/thickness one-property review, no invalid/ambiguous provider fallback, exterior unchanged, explicit one revision, stale/tamper rejected.');

// Actual blind-corner worktop local review may change supported thickness
// only; stationary front, door bay, shelves and outside dimensions retained.
let blindPanelProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'blind-corner-base',id:'blind-panel',x:500,z:0}}),blindPanelLang='en',blindPanelCommits=0;
const blindPanelOrig=structuredClone(blindPanelProject);
const blindPanel=mountDesignerPanel({root:doc,getProject:()=>blindPanelProject,getLanguage:()=>blindPanelLang,getDesignContext:()=>({selectedId:'blind-panel',budgetJOD:10000}),onLocalWorktop:r=>{blindPanelProject=approveLocalWorktop(blindPanelProject,'blind-panel',r);blindPanelCommits++;return true;}});
assert.match(byClass(blindPanel,'designer-current-warning').textContent,/stationary left blind front 560 millimetres.*right access bay nominal width 500 millimetres/);
blindPanel.setDraftText('Set selected worktop thickness to 40 mm');await byClass(blindPanel,'designer-form').submit();
assert.deepEqual(blindPanelProject,blindPanelOrig);assert.equal(blindPanelCommits,0);
assert.match(byClass(blindPanel,'local-finish-review').children[1].textContent,/Quartz 30 mm → Quartz 40 mm/);
assert.match(byClass(blindPanel,'local-finish-review').children[2].textContent,/Supply \/ installation unquoted/);
assert.match(byClass(blindPanel,'local-finish-review').children[3].textContent,/blind-side reach, capacity/);
blindPanelLang='ar';blindPanel.setLanguage();assert.match(byClass(blindPanel,'local-finish-review').children[3].textContent,/توريد الخزانة والإكسسوارات والتركيب غير مسعّر/);
await byClass(blindPanel,'local-finish-apply').click();
assert.equal(blindPanelCommits,1);assert.equal(blindPanelProject.pieces[0].worktop.thicknessMm,40);
assert.deepEqual({...blindPanelProject.pieces[0],worktop:blindPanelOrig.pieces[0].worktop},blindPanelOrig.pieces[0]);
console.log('PASS actual blind corner local worktop review unquoted line, exact access caveat EN/AR, explicit one canonical worktop-only revision.');

// Blind-corner excluded supply/install remain visible through an unrelated
// approved fixture edit. No claimed blind access or price as zero.
let blindQuoteProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'base',id:'base-blind-quote',x:0,z:0,finish:'walnut'}});
blindQuoteProject=applyEdit(blindQuoteProject,{op:'add',piece:{type:'blind-corner-base',id:'blind-quote',x:1500,z:0}});
let blindQuoteLang='en',blindQuoteApplied=0;
const blindQuotePanel=mountDesignerPanel({root:doc,getProject:()=>blindQuoteProject,getLanguage:()=>blindQuoteLang,getDesignContext:()=>({selectedId:'base-blind-quote',budgetJOD:10000}),testOnly:true,
 service:{status:async()=>status('fixture',3),proposal:async()=>response(blindQuoteProject,2)},
 onPreview:async candidate=>{assert.deepEqual(candidate.pieces[1],blindQuoteProject.pieces[1]);return true;},
 onApply:(proposal,review)=>{blindQuoteProject=approveProposal(blindQuoteProject,proposal,review).project;blindQuoteApplied++;return true;}});
assert.match(byClass(blindQuotePanel,'designer-current-warning').textContent,/right access bay nominal width 500 millimetres with one hinged door 496 millimetres/);
await blindQuotePanel.refreshStatus();byClass(blindQuotePanel,'designer-prompt').value='Change selected finish';await byClass(blindQuotePanel,'designer-form').submit();
assert.equal(byClass(blindQuotePanel,'designer-review').hidden,false);
assert.match(byClass(blindQuotePanel,'designer-price').textContent,/Illustrative priced subtotal/);
assert.match(byClass(blindQuotePanel,'designer-review-note').textContent,/does not verify blind-side reach, capacity or a corner pull-out mechanism/);
assert.match(byClass(blindQuotePanel,'designer-budget-note').textContent,/full budget fit cannot be confirmed/);
blindQuoteLang='ar';blindQuotePanel.setLanguage();assert.match(byClass(blindQuotePanel,'designer-review-note').textContent,/توريد الخزانة والإكسسوارات والتركيب غير مسعّر/);
await byClass(blindQuotePanel,'designer-preview').click();await byClass(blindQuotePanel,'designer-apply').click();assert.equal(blindQuoteApplied,1);
console.log('PASS blind-corner current/proposed actual EN/AR unquoted scope preserved through synthetic unrelated finish review/approval.');

// One exact selected shelf or drawer count. Actual interior geometry and
// all unrelated settings validated; custom array or fixed type rejected.
for(const [phrase,key,count] of [['Set selected shelf count to 3','shelves',3],['غيّر عدد رفوف القطعة المحددة إلى ٣','shelves',3],['Set selected drawer count to 2','drawers',2],['حدد عدد أدراج القطعة المحددة إلى ۲','drawers',2]])assert.deepEqual(localStorageIntent(phrase),{key,count});
for(const phrase of ['Set selected shelves to many','Set selected shelf count to 3.5','Set selected shelf count to 3 and drawers to 2','Set selected drawer count to two'])assert.equal(localStorageIntent(phrase),null);
let storageProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'base',id:'storage-piece',x:500,z:500,w:900,finish:'walnut'}}),storageSelected='storage-piece',storageLang='en',storageCommits=0,storageCalls=0;
const storageBase=structuredClone(storageProject);
const storagePanel=mountDesignerPanel({root:doc,getProject:()=>storageProject,getLanguage:()=>storageLang,getDesignContext:()=>({selectedId:storageSelected,budgetJOD:4000}),onLocalStorage:r=>{storageProject=approveLocalStorage(storageProject,storageSelected,r);storageCommits++;return true;},service:{status:async()=>status('fixture',3),proposal:async()=>{storageCalls++;throw Error('no provider');}},testOnly:true});
await storagePanel.refreshStatus();storagePanel.setDraftText('Set selected shelf count to 3.5');assert.equal(byClass(storagePanel,'designer-request').disabled,true);await byClass(storagePanel,'designer-form').submit();assert.equal(storageCalls,0);
storagePanel.setDraftText('Set selected shelf count to 99');await byClass(storagePanel,'designer-form').submit();assert.equal(storageCommits,0);assert.equal(byClass(storagePanel,'local-finish-review').hidden,true);
storagePanel.setDraftText('Set selected shelf count to 2');await byClass(storagePanel,'designer-form').submit();assert.deepEqual(storageProject,storageBase);assert.equal(storageCommits,0);
assert.match(byClass(storagePanel,'local-finish-review').children[0].textContent,/STORAGE REVIEW · NOT AI/);
assert.match(byClass(storagePanel,'local-finish-review').children[1].textContent,/Shelf count: 1 → 2/);
storageLang='ar';storagePanel.setLanguage();assert.match(byClass(storagePanel,'local-finish-review').children[1].textContent,/عدد الرفوف: ١ → ٢/);
await byClass(storagePanel,'local-finish-apply').click();assert.equal(storageCommits,1);assert.equal(interiorFor(storageProject.pieces[0]).shelves,2);
assert.equal(storageProject.pieces[0].h,storageBase.pieces[0].h);assert.equal(storageCalls,0);
const storageTamper=prepareLocalStorage(storageProject,'storage-piece',{key:'shelves',count:3});storageTamper.candidate.pieces[0].x+=1;assert.throws(()=>approveLocalStorage(storageProject,'storage-piece',storageTamper));
storagePanel.setDraftText('غيّر عدد رفوف القطعة المحددة إلى ٣');await byClass(storagePanel,'designer-form').submit();storageSelected='missing';storagePanel.refresh();await byClass(storagePanel,'local-finish-apply').click();assert.equal(storageCommits,1);
const fixedStorage=applyEdit(newProject('custom'),{op:'add',piece:{type:'desk',id:'fixed-desk',x:500,z:500}});assert.throws(()=>prepareLocalStorage(fixedStorage,'fixed-desk',{key:'drawers',count:2}));
const drawerStorage=applyEdit(newProject('custom'),{op:'add',piece:{type:'drawer',id:'drawer-storage',x:500,z:500}});
const drawerCandidate=prepareLocalStorage(drawerStorage,'drawer-storage',{key:'drawers',count:2});
assert.equal(interiorFor(drawerCandidate.candidate.pieces[0]).drawers,2);
const customStorage=applyEdit(drawerStorage,{op:'update',id:'drawer-storage',patch:{drawerOpeningHeightsMm:[231,271,251]}});
assert.throws(()=>prepareLocalStorage(customStorage,'drawer-storage',{key:'drawers',count:2}),/CUSTOM_STORAGE_REQUIRES_EDITOR/);
console.log('PASS exact EN/AR selected shelf/drawer counts, actual geometry, fixed/custom array rejection, detached quote review, explicit one revision, stale/tamper/no provider.');

// Actual open room divider storage levels; no drawers or zero shelves.
const rdProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'room-divider',id:'divider-local',x:800,z:800}});
const rdBefore=structuredClone(rdProject),rdReview=prepareLocalStorage(rdProject,'divider-local',{key:'shelves',count:4});
assert.deepEqual(rdProject,rdBefore);
assert.equal(interiorFor(approveLocalStorage(rdProject,'divider-local',rdReview).pieces[0]).shelves,4);
assert.equal(rdReview.afterQuote.excludedItems[0].reason,'ROOM_DIVIDER_SUPPLY_AND_INSTALLATION_UNQUOTED');
for(const invalid of [{key:'drawers',count:1},{key:'shelves',count:0},{key:'shelves',count:7}])assert.throws(()=>prepareLocalStorage(rdProject,'divider-local',invalid));
console.log('PASS actual room-divider shelf levels manually reviewed; drawers/invalid levels rejected, unquoted supply preserved.');

// Existing explicit selected dimension and finish commands work on the actual
// headboardless bed, preserving its unquoted supply and no cabinet attributes.
const platformProject=applyEdit(newProject('custom'),{op:'add',piece:{type:'platform-bed',id:'local-platform',x:800,z:800,upholsteryProfile:'linen-ivory'}});
const platformBefore=structuredClone(platformProject),platformReview=prepareLocalDimension(platformProject,'local-platform',{key:'w',valueMm:2000});
assert.deepEqual(platformProject,platformBefore);
assert.equal(approveLocalDimension(platformProject,'local-platform',platformReview).pieces[0].w,2000);
assert.equal(platformReview.afterQuote.excludedItems[0].reason,'PLATFORM_BED_SUPPLY_AND_INSTALLATION_UNQUOTED');
const platformFinish=prepareLocalFinish(platformProject,'local-platform','sand');
assert.equal(approveLocalFinish(platformProject,'local-platform',platformFinish).pieces[0].finish,'sand');
assert.equal(platformFinish.candidate.pieces[0].upholsteryProfile,'linen-ivory');
for(const invalid of [{key:'w',valueMm:2500},{key:'h',valueMm:399},{key:'d',valueMm:1800},{key:'y',valueMm:100}])assert.throws(()=>prepareLocalDimension(platformProject,'local-platform',invalid));
assert.throws(()=>prepareLocalStorage(platformProject,'local-platform',{key:'shelves',count:3}));
assert.throws(()=>prepareLocalStorage(platformProject,'local-platform',{key:'drawers',count:2}));
console.log('PASS platform-bed explicit canonical dimension/finish review, invalid bounds/elevation and cabinet counts rejected, full supply unquoted.');

// Explicit optional style choices neither initiate a call nor leak across projects.
let profileProject=newProject('kitchen'),profileLang='en',profileCalls=[],profileRemaining=3;
const profilePanel=mountDesignerPanel({root:doc,getProject:()=>profileProject,getLanguage:()=>profileLang,testOnly:true,
 service:{status:async()=>status('fixture',profileRemaining),proposal:async payload=>{
  profileCalls.push(structuredClone(payload));profileRemaining--;return {source:'fixture',model:'test-model',remaining:profileRemaining,advisory:{answer:'A restrained timber palette supports the room.'}};
 }}});
const styleChoice=key=>all(profilePanel).find(n=>n.className==='designer-style-choice'&&n.name===key);
const profileBefore=projectRevision(profileProject);
styleChoice('style').value='warm-contemporary';styleChoice('style').handlers.change();
styleChoice('palette').value='walnut-ivory';styleChoice('palette').handlers.change();
styleChoice('fronts').value='solid';styleChoice('fronts').handlers.change();
styleChoice('dailyUse').value='hosting';styleChoice('dailyUse').handlers.change();
styleChoice('atmosphere').value='cozy';styleChoice('atmosphere').handlers.change();
assert.equal(profileCalls.length,0);assert.equal(projectRevision(profileProject),profileBefore);
await profilePanel.refreshStatus();
profilePanel.setDraftText('What materials would suit this room?');await byClass(profilePanel,'designer-form').submit();
assert.deepEqual(profileCalls[0].designContext.styleProfile,{style:'warm-contemporary',palette:'walnut-ivory',fronts:'solid',dailyUse:'hosting',atmosphere:'cozy'});
profilePanel.setDraftText('What should we keep as a contrast?');await byClass(profilePanel,'designer-form').submit();
assert.deepEqual(profileCalls[1].designContext.styleProfile,profileCalls[0].designContext.styleProfile);
assert.equal(projectRevision(profileProject),profileBefore);
profileLang='ar';profilePanel.setLanguage();assert.match(byClass(profilePanel,'designer-style-clear').textContent,/مسح/);
profileProject=newProject('bedroom');profilePanel.refreshProject();
assert.equal(styleChoice('style').value,'');assert.equal(styleChoice('palette').value,'');assert.equal(styleChoice('fronts').value,'');assert.equal(styleChoice('dailyUse').value,'');assert.equal(styleChoice('atmosphere').value,'');
profilePanel.setDraftText('How could we coordinate this room?');await byClass(profilePanel,'designer-form').submit();
assert.equal(profileCalls[2].designContext?.styleProfile,undefined);
profilePanel.dispose();
console.log('PASS deliberately chosen project style context retained in conversation, no unsolicited request, no cross-project preferences, EN/AR controls.');

// Safe failure notice appears in the conversation immediately; no need to
// hunt below a long form, no provider text, no auto-retry or mutation.
const diagnosticProject=newProject('kitchen'),diagnosticRevision=projectRevision(diagnosticProject);
let diagnosticCalls=0;
const diagnosticPanel=mountDesignerPanel({root:doc,getProject:()=>diagnosticProject,getLanguage:()=> 'en',testOnly:true,service:{
 status:async()=>status('fixture',2),proposal:async()=>{diagnosticCalls++;throw Object.assign(Error('PRIVATE RAW RESPONSE'),{code:'invalid_response',diagnostic:'unfinished_output',requestId:'12345678-1234-1234-1234-123456789abc',remaining:1});}
}});
await diagnosticPanel.refreshStatus();
diagnosticPanel.setDraftText('Propose a coordinated material palette.');await byClass(diagnosticPanel,'designer-form').submit();
const diagnosticRow=all(diagnosticPanel).find(n=>n.className==='designer-message designer-error');
assert.ok(diagnosticRow);assert.match(byClass(diagnosticRow,'designer-message-text').textContent,/Model output incomplete/);
assert.match(byClass(diagnosticRow,'designer-message-text').textContent,/Remaining requests: 1/);
assert.ok(!byClass(diagnosticRow,'designer-message-text').textContent.includes('PRIVATE RAW RESPONSE'));assert.equal(diagnosticCalls,1);
assert.equal(projectRevision(diagnosticProject),diagnosticRevision);
diagnosticPanel.dispose();

// The rejected check and reply outline are shown as fixed words only, and a
// shortened explanation is disclosed separately from the model's own text.
{
 const p=newProject('kitchen');let step=0;
 const panel=mountDesignerPanel({root:doc,getProject:()=>p,getLanguage:()=>'en',testOnly:true,service:{status:async()=>status('fixture',3),proposal:async()=>{
  step++;
  if(step===1)throw Object.assign(Error('PRIVATE'),{code:'invalid_response',diagnostic:'proposal_validation',remaining:2,detail:{reason:'edit_count',envelope:'chat',finish:'tool_calls',toolCalls:1,hasText:false,outputTokens:900}});
  if(step===2)throw Object.assign(Error('PRIVATE'),{code:'provider_unavailable',diagnostic:'request_rejected'});
  return {source:'fixture',model:status('fixture',3).model,remaining:0,explanationTrimmed:true,proposal:{version:1,projectId:p.id,baseRevision:projectRevision(p),edits:[{op:'update',id:p.pieces[0].id,patch:{finish:p.pieces[0].finish==='white'?'oak':'white'}}],explanation:'A lighter finish calms the room.'}};
 }}});
 const text=()=>all(panel).filter(n=>n.className==='designer-message-text').map(n=>n.textContent).join('\n');
 const send=async()=>{await panel.refreshStatus();panel.setDraftText('Propose a coordinated material palette.');return byClass(panel,'designer-form').submit();};
 await send();assert.match(text(),/More changes than one proposal may contain/);assert.match(text(),/chat \/ tool_calls \/ calls 1 \/ text no \/ output tokens 900/);
 await send();assert.match(text(),/refused the request format/);
 await send();assert.match(text(),/A lighter finish calms the room\./);assert.match(text(),/Part of the model’s explanation was left out/);
 assert.ok(!text().includes('PRIVATE'));panel.dispose();
}

// The optional long help stays accessible, with privacy and proposal scope
// always outside it. Changing language and disclosure state never sends a request.
let helpLanguage='en',helpRequests=0;
const helpPanel=mountDesignerPanel({root:doc,getProject:()=>newProject('kitchen'),getLanguage:()=>helpLanguage,testOnly:true,service:{status:async()=>status(),proposal:async()=>{helpRequests++;throw Error('Help must not request');}},onHistory:()=>true});
const help=byClass(helpPanel,'designer-guidance'),helpTitle=byClass(helpPanel,'designer-guidance-title'),helpBody=byClass(helpPanel,'designer-guidance-body'),helpForm=byClass(helpPanel,'designer-form'),helpPrompt=byClass(helpPanel,'designer-prompt'),helpScope=byClass(helpPanel,'designer-scope'),helpActions=byClass(helpPanel,'designer-actions');
const privateNotice=helpForm.children.find(n=>n.id?.endsWith('-privacy'));
assert.equal(help.tag,'details');assert.equal(helpTitle.tag,'summary');assert.equal(help.open,undefined);
assert.match(helpTitle.textContent,/Design guidance & local commands/);
assert.equal(helpBody.children.length,2);
assert.match(helpBody.children[0].textContent,/Include room dimensions/);
assert.match(helpBody.children[1].textContent,/Exact supported local commands/);
assert.match(privateNotice.textContent,/Do not enter names/);
assert.ok(helpForm.children.includes(privateNotice)&&helpForm.children.includes(helpScope));
assert.ok(helpForm.children.indexOf(help)<helpForm.children.indexOf(privateNotice)&&helpForm.children.indexOf(helpScope)<helpForm.children.indexOf(helpActions));
assert.ok(helpPrompt.attrs['aria-describedby'].split(' ').includes(privateNotice.id));
assert.ok(helpPrompt.attrs['aria-describedby'].split(' ').includes(helpTitle.id));
assert.equal(byClass(helpPanel,'designer-request').disabled,true);assert.equal(helpRequests,0);
help.open=true;helpLanguage='ar';helpPanel.setLanguage();assert.equal(helpPanel.dir,'rtl');assert.match(helpTitle.textContent,/الأوامر المحلية/);assert.match(privateNotice.textContent,/لا تُدخل أسماء/);assert.equal(help.open,true);assert.equal(helpRequests,0);
console.log('PASS compact guidance disclosure preserves bilingual reference, visible privacy/scope, accessible descriptions and default-off request state.');

// Three measured alternatives are independently checked, reviewed and applied
// only after selecting and previewing the particular option, using one fixture call.
let comparisonProject=planOptions({kind:'kitchen',w:5000,d:4000,h:2700,style:'warm'})[0].project;
const comparisonBefore=projectRevision(comparisonProject),comparisonCalls=[],comparisonPreviews=[];
const comparisonPanel=mountDesignerPanel({root:doc,getProject:()=>comparisonProject,getLanguage:()=>lang,testOnly:true,
 service:{status:async()=>status('fixture',3),proposal:async request=>{
  comparisonCalls.push(structuredClone(request));assert.equal(request.scope.compareLayouts,true);assert.equal(request.scope.allowRemove,true);assert.equal(request.scope.allowRoomChange,false);
  const c=proposalContract(comparisonProject,request.scope),seen=new Set(),options=[];
  for(const v of c.context.layoutCandidates){if(seen.has(v.topology)||options.length===3)continue;seen.add(v.topology);options.push({layoutCandidate:v.id,edits:[],explanation:'A cohesive measured composition with practical working zones.'});}
  const resolved=c.read({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits:[],explanation:'',options}}}]}});
  return {source:'fixture',model:'test-model',remaining:2,alternatives:resolved.alternatives.map(x=>({proposal:x.envelope,review:x.review}))};
 }},onPrepare:p=>validateProposal(comparisonProject,p),onPreview:async candidate=>{comparisonPreviews.push(projectRevision(candidate));return true;},onApply:(p,r)=>{comparisonProject=approveProposal(comparisonProject,p,r).project;return true;}});
await comparisonPanel.refreshStatus();
const comparisonField=name=>all(comparisonPanel).find(n=>n.name===name);
assert.equal(comparisonField('compareLayouts').checked,false);assert.equal(comparisonField('compareLayouts').disabled,true);
comparisonField('allowRemove').checked=true;comparisonField('allowRemove').handlers.change();
assert.equal(comparisonField('compareLayouts').disabled,false);
comparisonField('compareLayouts').checked=true;comparisonField('compareLayouts').handlers.change();
byClass(comparisonPanel,'designer-prompt').value='Compare three distinct layouts for hosting.';
assert.equal(await byClass(comparisonPanel,'designer-form').submit(),true);
assert.equal(comparisonCalls.length,1);assert.equal(projectRevision(comparisonProject),comparisonBefore);
assert.equal(byClass(comparisonPanel,'designer-options').hidden,false);
const cards=()=>all(comparisonPanel).filter(n=>n.className==='designer-option');
assert.equal(cards().length,3);assert.equal(cards()[0].attrs['aria-pressed'],'true');assert.equal(byClass(comparisonPanel,'designer-apply').disabled,true);
await byClass(comparisonPanel,'designer-preview').click();assert.equal(byClass(comparisonPanel,'designer-apply').disabled,false);
await cards()[1].click();assert.equal(cards()[1].attrs['aria-pressed'],'true');assert.equal(byClass(comparisonPanel,'designer-apply').disabled,true);
await byClass(comparisonPanel,'designer-preview').click();assert.equal(byClass(comparisonPanel,'designer-apply').disabled,false);
assert.notEqual(comparisonPreviews[0],comparisonPreviews[1]);assert.equal(projectRevision(comparisonProject),comparisonBefore);
await byClass(comparisonPanel,'designer-apply').click();assert.equal(projectRevision(comparisonProject),comparisonPreviews[1]);assert.equal(comparisonCalls.length,1);assert.equal(byClass(comparisonPanel,'designer-options').hidden,true);
comparisonPanel.dispose();
console.log('PASS three distinct model-selected measured proposals, one fixture request, preview required per selected choice, exact apply, no automatic mutation.');
