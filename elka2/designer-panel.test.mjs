import assert from 'node:assert/strict';
import {mountDesignerPanel,authorizedDesignerStatus} from './designer-panel.mjs';
import {newProject,applyEdit,estimate} from './model.mjs';
import {proposalContract} from './ai-contract.mjs';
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
