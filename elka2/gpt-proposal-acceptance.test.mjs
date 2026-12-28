// End-to-end acceptance of realistic GPT-OSS reply variants through the real
// private-studio route: sign-in, consent, quota, planner and canonical review.
// The provider is a scripted local function. Nothing here is live inference.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import worker,{ELKA2Quota,ELKA2Planner,GPT_STUDIO_CONSENT,asTable} from './server.mjs';
import {GPT_MAX_OUTPUT_TOKENS,normalizeGptChatProposal} from './gpt-oss-chat.mjs';
import {proposalReason,replyOutline,safeProposalDetail,PROPOSAL_REASONS} from './proposal-diagnostics.mjs';
import {createReviewDesignerService,ADULT_REVIEW_ORIGIN} from './designer-service.mjs';
import {proposalContract} from './ai-contract.mjs';
import {planOptions} from './planner.mjs';
import {estimate} from './model.mjs';
import {approveProposal,projectRevision} from './ai.mjs';
const PASSWORD='fixture-password-not-real-1234567890',MODEL='@cf/openai/gpt-oss-120b';
const kitchen=()=>planOptions({kind:'kitchen',w:5000,d:4000,h:2700,style:'warm'}).find(o=>o.id==='island').project;
const edits=(n,finish='white')=>Array.from({length:n},(_,i)=>({op:'update',id:'component-'+(i+1),patch:{finish}}));
const good={edits:edits(3),explanation:'Ivory tones soften the room against warm timber.'};
const usage=(output=400)=>({prompt_tokens:9000,completion_tokens:output,total_tokens:9000+output});
const reply=(data,change=()=>{})=>{const r={id:'chatcmpl-x',model:MODEL,choices:[{index:0,finish_reason:'tool_calls',message:{role:'assistant',content:null,reasoning_content:'PRIVATE REASONING',tool_calls:[{id:'call_1',type:'function',function:{name:'propose_design',arguments:JSON.stringify(data)}}]}}],usage:usage()};change(r);return r;};
async function studio(run){
 const db=new DatabaseSync(':memory:'),calls=[];
 const storage={setAlarm:async()=>{},sql:{exec:(sql,...a)=>{const s=db.prepare(sql);return {toArray:()=>s.all(...a),...(sql.startsWith('SELECT')?{}:(s.run(...a),{}))};}},transactionSync:fn=>fn()};
 const ledger=new ELKA2Quota({storage}),planner=new ELKA2Planner(),bind=o=>({idFromName:x=>x,get:()=>({fetch:(u,i)=>o.fetch(new Request(u,i))})});
 const off=Object.fromEntries(['FREE_PROVIDER_ENABLED','MANUAL_REVIEW_ENABLED','QWEN_BENCHMARK_APPROVED','GPT_OSS_COMPATIBILITY_APPROVED','GPT_NATIVE_REVIEW_APPROVED'].map(k=>['ELKA2_'+k,'false']));
 const env={...off,ELKA2_REVIEW_ORIGIN:ADULT_REVIEW_ORIGIN,ELKA2_ADULT_APPROVED:'true',ELKA2_FREE_PLAN_CONFIRMED:'true',ELKA2_GPT_STUDIO_APPROVED:'true',ELKA2_REVIEW_PASSWORD:PASSWORD,ELKA2_SESSION_SECRET:'fixture-secret-not-real-1234567890123456789',ELKA2_MODEL:MODEL,
  ELKA2_QUOTA:bind(ledger),ELKA2_PLANNER:bind(planner),ELKA2_RATE_LIMITER:{limit:async()=>({success:true})},ELKA2_ASSETS:{fetch:async()=>new Response('')},ELKA2_AI:{run:async(model,payload)=>{assert.equal(model,MODEL);calls.push(payload);return run(payload);}}};
 const post=(path,b,cookie)=>worker.fetch(new Request(ADULT_REVIEW_ORIGIN+path,{method:'POST',headers:{Origin:ADULT_REVIEW_ORIGIN,'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(b)}),env);
 const jar=r=>r.headers.get('set-cookie').split(';')[0];
 const cookie=jar(await post('/api/elka2/consent',{approved:true,consent:GPT_STUDIO_CONSENT},jar(await post('/review/login',{password:PASSWORD}))));
 return {calls,close:()=>db.close(),async propose(project,prompt='Propose a calm contemporary palette.',extra={}){
  const r=await post('/api/elka2/proposal',{project,baseRevision:projectRevision(project),prompt,demoOnly:true,scope:{allowRoomChange:false,allowRemove:false},...extra},cookie);
  const text=await r.text();assert.ok(!text.includes('PRIVATE REASONING'));return {status:r.status,body:JSON.parse(text)};}};
}
async function once(raw,project=kitchen(),...rest){const s=await studio(()=>raw);try{const r=await s.propose(project,...rest);assert.equal(s.calls.length,1,'exactly one model call, never a retry');return r;}finally{s.close();}}

const accepted={
 'finish_reason stop with a complete call':reply(good,r=>{r.choices[0].finish_reason='stop';}),
 'short preamble beside the call':reply(good,r=>{r.choices[0].message.content='PRIVATE REASONING I will propose a palette.';}),
 'arguments already parsed':reply(good,r=>{r.choices[0].message.tool_calls[0].function.arguments=good;}),
 'served model name without the @cf prefix':reply(good,r=>{r.model='openai/gpt-oss-120b';}),
 'null padding':reply({...good,advisory:null,clarification:null,edits:good.edits.map(e=>({...e,piece:null,patch:{...e.patch,w:null,interior:null}}))}),
 'empty unused strings':reply({...good,advisory:'',clarification:'',layoutCandidate:''}),
 'line breaks in the explanation':reply({...good,explanation:'Ivory tones soften the room\nagainst warm timber.'}),
 'reasoning plus answer above the old cap':reply(good,r=>{r.usage=usage(2600);}),
 'Workers AI native function envelope':{response:null,tool_calls:[{name:'propose_design',arguments:good}],usage:usage()},
 'fenced JSON message':reply(good,r=>{r.choices[0].finish_reason='stop';r.choices[0].message.tool_calls=[];r.choices[0].message.content='```json\n'+JSON.stringify(good)+'\n```';})
};
for(const [name,raw] of Object.entries(accepted))test('accepted unchanged in meaning: '+name,async()=>{
 const p=kitchen(),before=projectRevision(p),r=await once(raw,p);
 assert.equal(r.status,200,JSON.stringify(r.body));
 const next=r.body.review.project;
 assert.deepEqual(next.room,p.room);assert.equal(next.pieces.length,p.pieces.length);
 for(const [i,piece] of p.pieces.entries())assert.deepEqual(next.pieces[i],i<3?{...piece,finish:'white'}:piece);
 assert.deepEqual(r.body.review.estimate,estimate(next));assert.equal(r.body.review.requiresApproval,true);assert.equal(projectRevision(p),before);
 assert.equal(r.body.review.explanation,good.explanation);assert.equal(r.body.explanationTrimmed,undefined);
 assert.deepEqual(approveProposal(p,r.body.proposal,r.body.review).project,next);
});

test('forbidden sentences are hidden and disclosed, never rewritten; an explanation with nothing allowed is still rejected',async()=>{
 const r=await once(reply({...good,explanation:'Ivory tones soften the room. All 16 pieces cost 900 JOD. The finish is applied to the uppers. Timber keeps it warm.'}));
 assert.equal(r.status,200,JSON.stringify(r.body));assert.equal(r.body.review.explanation,'Ivory tones soften the room. Timber keeps it warm.');assert.equal(r.body.explanationTrimmed,true);
 const ar=await once(reply({...good,explanation:'ألوان عاجية تضفي هدوءاً على المطبخ. تم التنفيذ على ١٦ قطعة. هل يناسبك هذا الطابع الدافئ؟'}),kitchen(),'خلي المطبخ أهدى وأفخم، بدون تغيير بالقياسات');
 assert.equal(ar.status,200,JSON.stringify(ar.body));assert.equal(ar.body.review.explanation,'ألوان عاجية تضفي هدوءاً على المطبخ. هل يناسبك هذا الطابع الدافئ؟');
 for(const explanation of ['Approved for manufacturing at 900 JOD.','',null]){const bad=await once(reply({...good,explanation}));assert.equal(bad.status,502);assert.equal(bad.body.diagnostic,'proposal_validation');assert.equal(bad.body.detail.reason,explanation===null?'edit_fields':'explanation_policy');assert.equal(bad.body.proposal,undefined);}
});

test('unsafe or incomplete replies still fail closed and now name the exact check without exposing content',async()=>{
 const p=kitchen(),PRIVATE='PRIVATE MODEL TEXT';
 const cases=[
  [reply(good,r=>{r.choices[0].finish_reason='length';}),'unfinished_output'],
  [{response:null,tool_calls:[{name:'propose_design',arguments:good}],usage:usage(GPT_MAX_OUTPUT_TOKENS)},'unfinished_output'],
  [reply(good,r=>{r.choices[0].message.tool_calls.push(r.choices[0].message.tool_calls[0]);}),'response_envelope'],
  [reply(good,r=>{r.choices[0].message.tool_calls[0].function.name='web_search';}),'final_content'],
  [reply(good,r=>{r.model='someone/else';}),'model_metadata'],
  [reply(good,r=>{delete r.usage;}),'token_accounting'],
  [reply(good,r=>{r.usage=usage(GPT_MAX_OUTPUT_TOKENS+1);}),'token_accounting'],
  [{response:PRIVATE,usage:usage()},'response_envelope'],
  [reply({...good,edits:edits(33)}),'proposal_validation','edit_count'],
  [reply({...good,edits:[{op:'update',id:'component-99',patch:{finish:'white'}}]}),'proposal_validation','unknown_component'],
  [reply({...good,edits:edits(1,'gold')}),'proposal_validation','unsupported_finish'],
  [reply({...good,edits:edits(1,p.pieces[0].finish)}),'proposal_validation','no_change'],
  [reply({...good,edits:[{op:'update',id:'component-1',patch:{x:-100}}]}),'proposal_validation','geometry'],
  [reply({...good,edits:[{op:'remove',id:'component-1'}]}),'proposal_validation','edit_fields'],
  [reply({...good,edits:[{op:'update',id:'component-1',patch:{finish:'white',secret:PRIVATE}}]}),'proposal_validation','edit_fields'],
  [reply({edits:[],explanation:'',advisory:'It costs 900 JOD.'}),'proposal_validation','advisory_policy']
 ];
 for(const [raw,diagnostic,reason] of cases){
  const r=await once(raw,p);assert.equal(r.status,502);assert.equal(r.body.code,'invalid_response');assert.equal(r.body.diagnostic,diagnostic,JSON.stringify(r.body));
  assert.equal(r.body.detail.reason,reason);assert.equal(r.body.remaining,2);assert.equal(r.body.proposal,undefined);assert.ok(!JSON.stringify(r.body).includes(PRIVATE));
  assert.deepEqual(safeProposalDetail(r.body.detail),r.body.detail);
 }
});

test('a request-format refusal is told apart from an outage and never leaks the provider message',async()=>{
 for(const [error,expected] of [[{code:5006},'request_rejected'],[{status:400},'request_rejected'],[{},undefined]]){
  const s=await studio(()=>{throw Object.assign(Error('PRIVATE PROVIDER MESSAGE'),error);});
  try{const r=await s.propose(kitchen());assert.equal(r.status,503);assert.equal(r.body.code,'provider_unavailable');assert.equal(r.body.diagnostic,expected);assert.ok(!JSON.stringify(r.body).includes('PRIVATE PROVIDER'));}finally{s.close();}
 }
});

test('full-room redesign reaches the model for every room type inside the unchanged byte cap, with all measured data retained',async()=>{
 for(const kind of ['kitchen','wardrobe','bedroom','living','dining','office','dressing','entryway','laundry'])for(const [w,d] of [[5000,4000],[8000,6000]]){
  const p=planOptions({kind,w,d,h:2800,style:'warm'})[0].project,scope={allowRoomChange:false,allowRemove:true},designContext={budgetJOD:9000};
  const s=await studio(()=>reply({edits:[],layoutCandidate:'layout-1',explanation:'A calm composition with one clear focal wall.'}));
  try{
   const r=await s.propose(p,'صمّم الغرفة كاملة بطابع فاخر ودافئ مع تخزين مدروس.',{scope,designContext});
   assert.equal(s.calls.length,1,kind+' '+w+': '+JSON.stringify(r.body));assert.ok(Buffer.byteLength(JSON.stringify(s.calls[0]))<=48000);
   const sent=JSON.parse(s.calls[0].messages[0].content.split('\nMeasured design: ')[1]),full=proposalContract(p,scope,designContext).context;
   const expand=t=>Array.isArray(t)?t:t.rows.map(row=>Object.fromEntries(t.columns.map((c,i)=>[c,row[i]]).filter(([,v])=>v!==null)));
   assert.deepEqual(expand(sent.catalogue),full.catalogue);assert.deepEqual(expand(sent.layoutCandidates),full.layoutCandidates);
   for(const key of ['kind','room','pieces','layoutGeometries','currentDesign'])assert.deepEqual(sent[key],full[key]);
  }finally{s.close();}
 }
});

test('diagnostic helpers have a closed vocabulary and drop anything else',()=>{
 assert.deepEqual(asTable([{a:1},{b:null,a:2}]),{columns:['a','b'],rows:[[1,null],[2,null]]});
 assert.equal(proposalReason(Error('something new')),'other');assert.equal(proposalReason(null),'other');
 for(const raw of [null,'x',{},{choices:'x'},{choices:[null]},{output:[{type:'function_call'}]},{choices:[{finish_reason:'PRIVATE',message:{content:'PRIVATE',tool_calls:[{name:'PRIVATE'}]}}]}]){const o=replyOutline(raw);assert.ok(!JSON.stringify(o).includes('PRIVATE'));assert.deepEqual(safeProposalDetail(o),o);}
 const o=replyOutline(reply(good));
 for(const bad of [{...o,raw:'x'},{...o,reason:'PRIVATE'},{...o,finish:'PRIVATE'},{...o,toolCalls:1.5},{...o,outputTokens:'400'},null,[]])assert.equal(safeProposalDetail(bad),null);
 assert.equal(new Set(PROPOSAL_REASONS).size,PROPOSAL_REASONS.length);
 assert.throws(()=>normalizeGptChatProposal(reply(null,r=>{r.choices[0].message.tool_calls[0].function.arguments='['.repeat(5000);})),/invalid_response/);
 assert.throws(()=>normalizeGptChatProposal(reply(null,r=>{r.choices[0].message.tool_calls[0].function.arguments='{"edits":'+'['.repeat(2000)+']'.repeat(2000)+'}';})),/invalid_response/);
});
test('browser service passes on only the validated outline',async()=>{
 const detail=replyOutline(reply(good));
 for(const [sent,seen] of [[{reason:'geometry',...detail},{reason:'geometry',...detail}],[{...detail,text:'PRIVATE'},null]]){
  const s=createReviewDesignerService({origin:ADULT_REVIEW_ORIGIN,fetchImpl:async()=>Response.json({code:'invalid_response',diagnostic:'proposal_validation',detail:sent,remaining:1},{status:502})});
  await assert.rejects(s.proposal({}),e=>{assert.deepEqual(e.detail,seen);return true;});
 }
});

test('reviewed adapter refuses mixed, explicitly blocked or incomplete native envelopes and unknown null padding',async()=>{
 const native={response:null,tool_calls:[{name:'propose_design',arguments:good}],usage:usage()};
 for(const [raw,code] of [
  [{...native,finish_reason:'content_filter'},'blocked'],
  [{...native,refusal:'PRIVATE MODEL TEXT'},'blocked'],
  [{...native,status:'incomplete'},'invalid_response'],
  [{...native,finish_reason:'length'},'invalid_response'],
  [{...reply(good),tool_calls:native.tool_calls},'invalid_response'],
  [{...native,tool_calls:[{...native.tool_calls[0],thought_signature:'PRIVATE MODEL TEXT'}]},'invalid_response']
 ]){
  const r=await once(raw);assert.equal(r.body.code,code,JSON.stringify(r.body));assert.equal(r.body.proposal,undefined);assert.ok(!JSON.stringify(r.body).includes('PRIVATE MODEL TEXT'));
 }
 for(const data of [{...good,unknown:null},{...good,edits:[{op:'update',id:'component-1',patch:{finish:'white',unknown:null}}]}]){
  const r=await once(reply(data));assert.equal(r.status,502);assert.equal(r.body.diagnostic,'proposal_validation');assert.equal(r.body.detail.reason,'edit_fields');assert.equal(r.body.proposal,undefined);
 }
});

test('single coordinated palette changes eighteen selected kitchen components, preserving locked island and appliances',async()=>{
 const p=planOptions({kind:'kitchen',w:6500,d:5000,h:2700,style:'warm'}).find(o=>o.id==='island').project;
 assert.equal(p.pieces.length,21);
 const chosen=p.pieces.flatMap((piece,i)=>['fridge','dishwasher','island'].includes(piece.type)?[]:[{op:'update',id:'component-'+(i+1),patch:{finish:piece.type==='wall'?'white':piece.finish==='walnut'?'sand':'walnut'}}]);
 assert.equal(chosen.length,18);
 const raw=reply({edits:chosen,explanation:'Ivory uppers lighten the perimeter while rich timber anchors the cabinetry and softer sand balances tall storage.'});
 const s=await studio(()=>raw);
 try{
  const r=await s.propose(p,'Coordinate finishes throughout the cabinetry. Preserve the island, refrigerator, dishwasher and room geometry.');
  assert.equal(r.status,200,JSON.stringify(r.body));assert.equal(s.calls.length,1);assert.equal(r.body.remaining,2);
  assert.equal(s.calls[0].tools[0].function.parameters.properties.edits.maxItems,32);
  assert.match(s.calls[0].messages[0].content,/up to thirty-two unique existing-component update edits/i);
  assert.equal(r.body.review.editCount,18);assert.equal(r.body.review.requiresApproval,true);
  const next=r.body.review.project;assert.deepEqual(next.room,p.room);assert.equal(next.pieces.length,p.pieces.length);
  for(const [i,piece] of p.pieces.entries()){
   const e=chosen.find(x=>x.id==='component-'+(i+1));assert.deepEqual(next.pieces[i],e?{...piece,finish:e.patch.finish}:piece);
   if(e)assert.notEqual(next.pieces[i].finish,piece.finish);
  }
  assert.deepEqual(estimate(next),r.body.review.estimate);
  assert.deepEqual(approveProposal(p,r.body.proposal,r.body.review).project,next);
  assert.equal(projectRevision(p),r.body.review.baseRevision);
 }finally{s.close();}
});
test('extended palette scope fails closed for duplicate targets, any geometry field, room changes, and extra fields',async()=>{
 const p=planOptions({kind:'kitchen',w:6500,d:5000,h:2700,style:'warm'}).find(o=>o.id==='island').project;
 const palette=edits(13);
 for(const changed of [
  [...palette.slice(0,12),palette[0]],
  [...palette.slice(0,12),{...palette[12],patch:{finish:'white',x:0}}],
  [...palette.slice(0,12),{op:'room',patch:{w:6600}}],
  [...palette.slice(0,12),{...palette[12],unexpected:true}],
  [...palette.slice(0,12),{op:'update',id:'component-99',patch:{finish:'white'}}],
  edits(33)
 ]){
  const result=await once(reply({edits:changed,explanation:good.explanation}),p);
  assert.equal(result.status,502,JSON.stringify(result.body));assert.equal(result.body.proposal,undefined);assert.equal(result.body.remaining,2);
 }
});

test('GPT receives user-selected daily use, atmosphere and real palette-role groups before validating exact edits',async()=>{
 const p=kitchen(),profile={dailyUse:'hosting',atmosphere:'cozy',style:'warm-contemporary',palette:'walnut-ivory'},before=projectRevision(p);
 const s=await studio(()=>reply(good));
 try{
  const r=await s.propose(p,'Make this fictional kitchen welcoming for hosting, with a cozy timber palette and only the requested edits.',{designContext:{styleProfile:profile}});
  assert.equal(r.status,200,JSON.stringify(r.body));assert.equal(s.calls.length,1);
  const context=JSON.parse(s.calls[0].messages[0].content.split('\nMeasured design: ')[1]);
  assert.deepEqual(context.designContext.stylePreferences.choices,profile);
  assert.match(context.designContext.stylePreferences.dailyUseDirection,/gathering/);
  assert.match(context.designContext.stylePreferences.atmosphereDirection,/warm existing timber/);
  assert.equal(context.compositionBrief.directions.length,3);
  assert.ok(context.compositionBrief.currentFinishGroups.baseWork);
  assert.ok(Buffer.byteLength(JSON.stringify(s.calls[0]))<=48000);
  assert.equal(projectRevision(p),before);assert.deepEqual(r.body.review.project.room,p.room);
 }finally{s.close();}
});

function comparisonFixture(p){
 const c=proposalContract(p,{allowRemove:true,allowRoomChange:false,compareLayouts:true});
 const chosen=[],seen=new Set();
 const explanations=['A central island anchors the social kitchen while keeping the perimeter work zones organized.','A continuous three-wall composition prioritizes practical storage and quieter visual continuity.','Parallel work zones make a focused culinary studio with a restrained palette.'];
 for(const v of c.context.layoutCandidates){
  if(seen.has(v.topology)||chosen.length===3)continue;
  seen.add(v.topology);
  const one=proposalContract(p,{allowRemove:true}).read({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits:[],explanation:explanations[chosen.length],layoutCandidate:v.id}}}]}});
  const finish=one.review.project.pieces[0].finish==='white'?'oak':'white';
  chosen.push({layoutCandidate:v.id,edits:[{op:'update',id:'selected-piece-1',patch:{finish}}],explanation:explanations[chosen.length]});
 }
 assert.equal(chosen.length,3);
 return {edits:[],explanation:'',options:chosen};
}

test('one exact GPT request returns three distinct locally validated measured layouts with independently priced refinements',async()=>{
 const p=kitchen(),before=projectRevision(p),scope={allowRoomChange:false,allowRemove:true,compareLayouts:true},raw=comparisonFixture(p);
 const s=await studio(()=>reply(raw));
 try{
  const r=await s.propose(p,'Compare three distinct kitchen designs for a fictional household that loves hosting.',{scope,designContext:{styleProfile:{dailyUse:'hosting',atmosphere:'cozy'}}});
  assert.equal(r.status,200,JSON.stringify(r.body));assert.equal(s.calls.length,1);assert.equal(r.body.remaining,2);
  assert.ok(s.calls[0].tools[0].function.parameters.properties.options);assert.ok(Buffer.byteLength(JSON.stringify(s.calls[0]))<=48000);
  assert.equal(r.body.alternatives.length,3);assert.equal(r.body.proposal,undefined);assert.equal(projectRevision(p),before);
  const geometries=new Set();
  for(const option of r.body.alternatives){
   assert.deepEqual(option.review.project.room,p.room);assert.equal(option.review.requiresApproval,true);assert.equal(option.proposal.edits.length-option.proposal.layout.prefixCount,1);
   assert.deepEqual(option.review.estimate,estimate(option.review.project));
   assert.deepEqual(approveProposal(p,option.proposal,option.review).project,option.review.project);
   geometries.add(JSON.stringify(option.review.project.pieces.map(x=>[x.type,x.x,x.z,x.w,x.d,x.h,x.rotation])));
  }
  assert.equal(geometries.size,3);
 }finally{s.close();}
});

test('comparison cannot expand scope, repeat a palette topology, send a single proposal, or preserve invalid partial options',async()=>{
 const p=kitchen(),baseline=projectRevision(p),goodOptions=comparisonFixture(p),scope={allowRoomChange:false,allowRemove:true,compareLayouts:true};
 for(const result of [
  {...goodOptions,options:[goodOptions.options[0],{...goodOptions.options[0],layoutCandidate:'layout-4'},goodOptions.options[2]]},
  {...goodOptions,options:goodOptions.options.slice(0,2)},
  {...goodOptions,options:[goodOptions.options[0],goodOptions.options[1],{...goodOptions.options[2],edits:[{op:'update',id:'component-1',patch:{finish:'white'}}]}]},
  {...goodOptions,options:[goodOptions.options[0],goodOptions.options[1],{...goodOptions.options[2],edits:[{op:'update',id:'selected-piece-1',patch:{x:-10000}}]}]},
  {...goodOptions,options:[goodOptions.options[0],goodOptions.options[1],{...goodOptions.options[2],explanation:'Manufacturing approved and applied.'}]},
  good
 ]){
  const s=await studio(()=>reply(result));
  try{const r=await s.propose(p,'Compare three measured options.',{scope});assert.equal(r.status,502,JSON.stringify(r.body));assert.equal(s.calls.length,1);assert.equal(r.body.remaining,2);assert.equal(r.body.alternatives,undefined);assert.equal(projectRevision(p),baseline);}finally{s.close();}
 }
 for(const invalidScope of [{allowRoomChange:false,allowRemove:false,compareLayouts:true},{allowRoomChange:true,allowRemove:true,compareLayouts:true},{allowRoomChange:false,allowRemove:true,compareLayouts:'true'}]){
  const s=await studio(()=>reply(goodOptions));try{const r=await s.propose(p,'Compare options',{scope:invalidScope});assert.equal(r.status,400);assert.equal(s.calls.length,0);}finally{s.close();}
 }
 const ordinary=await studio(()=>reply(goodOptions));try{const r=await ordinary.propose(p,'Choose a finish');assert.equal(r.status,502);assert.equal(r.body.alternatives,undefined);}finally{ordinary.close();}
});
