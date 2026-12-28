import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import worker,{createHandler,ELKA2Quota,ELKA2Planner,CONSENT,NATIVE_CONSENT,GPT_STUDIO_CONSENT} from './server.mjs';
import {GPT_MAX_OUTPUT_TOKENS} from './gpt-oss-chat.mjs';
import {newProject,estimate,applyEdit,interiorFor} from './model.mjs';
import {projectRevision,approveProposal} from './ai.mjs';
const ORIGIN='https://elka2-review.example.workers.dev', PASSWORD='fixture-password-not-real-1234567890';
function fixture(){
 const db=new DatabaseSync(':memory:');
 let alarmCount=0;
 const storage={setAlarm:async()=>{alarmCount++;},sql:{exec:(sql,...args)=>{const stmt=db.prepare(sql);return {toArray:()=>stmt.all(...args),...(sql.startsWith('SELECT')?{}:(stmt.run(...args),{}))};}},
   transactionSync:fn=>{db.exec('BEGIN');try{const r=fn();db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}}};
 const ledger=new ELKA2Quota({storage});
 const planner=new ELKA2Planner(),plannerCalls=[];let plannerBehaviour='normal';
 const env={ELKA2_REVIEW_ORIGIN:ORIGIN,ELKA2_ADULT_APPROVED:'true',ELKA2_FREE_PROVIDER_ENABLED:'true',ELKA2_FREE_PLAN_CONFIRMED:'true',
   ELKA2_REVIEW_PASSWORD:PASSWORD,ELKA2_SESSION_SECRET:'fixture-secret-not-real-1234567890123456789',
   ELKA2_MODEL:'@cf/zai-org/glm-4.7-flash',ELKA2_QUOTA:{idFromName:x=>x,get:()=>({fetch:(url,init)=>ledger.fetch(new Request(url,init))})},
   ELKA2_PLANNER:{idFromName:x=>x,get:()=>({fetch:async(url,init)=>{
      const request=new Request(url,init),path=new URL(url).pathname;plannerCalls.push(path);
      assert.equal(request.headers.get('Cookie'),null);assert.equal(request.headers.get('Authorization'),null);
      if(plannerBehaviour===path)throw Error('PRIVATE INTERNAL DATA');
      if(plannerBehaviour==='tamper'+path)return Response.json({revision:'wrong'});
      const response=await planner.fetch(request);
      if(plannerBehaviour==='strip-lighting-quote'&&path==='/resolve'&&response.ok){
        const data=await response.json();delete data.review.estimate.unquotedLighting;return Response.json(data);
      }
      if(plannerBehaviour==='strip-shelf-thickness-quote'&&path==='/resolve'&&response.ok){const data=await response.json();delete data.review.estimate.unquotedShelfThicknesses;return Response.json(data);}
      if(plannerBehaviour==='strip-shelf-thickness'&&path==='/resolve'&&response.ok){const data=await response.json();delete data.review.project.pieces[0].shelfThicknessMm;return Response.json(data);}
      if(plannerBehaviour==='forge-shelf-thickness-edit'&&path==='/resolve'&&response.ok){const data=await response.json();data.envelope.edits[0]={op:'update',id:data.review.project.pieces[0].id,patch:{shelfThicknessMm:18}};return Response.json(data);}
      if(plannerBehaviour==='strip-back-thickness-quote'&&path==='/resolve'&&response.ok){const data=await response.json();delete data.review.estimate.unquotedBackThicknesses;return Response.json(data);}
      if(plannerBehaviour==='strip-back-thickness'&&path==='/resolve'&&response.ok){const data=await response.json();delete data.review.project.pieces[0].backThicknessMm;return Response.json(data);}
      if(plannerBehaviour==='forge-back-thickness-edit'&&path==='/resolve'&&response.ok){const data=await response.json();data.envelope.edits[0]={op:'update',id:data.review.project.pieces[0].id,patch:{backThicknessMm:8}};return Response.json(data);}
      if(plannerBehaviour==='strip-plinth-quote'&&path==='/resolve'&&response.ok){const data=await response.json();delete data.review.estimate.unquotedPlinths;return Response.json(data);}
      if(plannerBehaviour==='strip-plinth'&&path==='/resolve'&&response.ok){const data=await response.json();delete data.review.project.pieces[0].plinthHeightMm;return Response.json(data);}
      if(plannerBehaviour==='forge-plinth-edit'&&path==='/resolve'&&response.ok){const data=await response.json();data.envelope.edits[0]={op:'update',id:data.review.project.pieces[0].id,patch:{plinthHeightMm:0}};return Response.json(data);}
      if(plannerBehaviour==='strip-cladding-quote'&&path==='/resolve'&&response.ok){const data=await response.json();data.review.estimate.excludedItems=data.review.estimate.excludedItems.filter(x=>x.type!=='wall-cladding');return Response.json(data);}
      if(plannerBehaviour==='strip-cladding'&&path==='/resolve'&&response.ok){const data=await response.json();data.review.project.pieces=data.review.project.pieces.filter(x=>x.type!=='wall-cladding');return Response.json(data);}
      if(plannerBehaviour==='forge-cladding-edit'&&path==='/resolve'&&response.ok){const data=await response.json();data.envelope.edits[0]={op:'update',id:data.review.project.pieces.find(p=>p.type==='wall-cladding').id,patch:{finish:'white'}};return Response.json(data);}
      if(plannerBehaviour==='strip-float-quote'&&path==='/resolve'&&response.ok){const data=await response.json();data.review.estimate.excludedItems=data.review.estimate.excludedItems.filter(x=>x.type!=='floating-media');return Response.json(data);}
      if(plannerBehaviour==='strip-float'&&path==='/resolve'&&response.ok){const data=await response.json();data.review.project.pieces=data.review.project.pieces.filter(x=>x.type!=='floating-media');return Response.json(data);}
      if(plannerBehaviour==='forge-float-edit'&&path==='/resolve'&&response.ok){const data=await response.json();data.envelope.edits[0]={op:'update',id:data.review.project.pieces.find(p=>p.type==='floating-media').id,patch:{finish:'white'}};return Response.json(data);}
      if(plannerBehaviour==='strip-dressing-island-quote'&&path==='/resolve'&&response.ok){const data=await response.json();data.review.estimate.excludedItems=data.review.estimate.excludedItems.filter(x=>x.type!=='dressing-island');return Response.json(data);}
      if(plannerBehaviour==='strip-dressing-island'&&path==='/resolve'&&response.ok){const data=await response.json();data.review.project.pieces=data.review.project.pieces.filter(x=>x.type!=='dressing-island');return Response.json(data);}
      if(plannerBehaviour==='forge-dressing-island-edit'&&path==='/resolve'&&response.ok){const data=await response.json();data.envelope.edits[0]={op:'update',id:data.review.project.pieces.find(p=>p.type==='dressing-island').id,patch:{finish:'white'}};return Response.json(data);}
      if(plannerBehaviour==='forge-hob-window'&&path==='/resolve'&&response.ok){const data=await response.json(),hob=data.review.project.pieces.find(p=>p.type==='hob-base');hob.x=1000;data.review.estimate=estimate(data.review.project);data.envelope.edits[0]={op:'update',id:hob.id,patch:{x:1000}};return Response.json(data);}
      if(plannerBehaviour==='strip-shoe-storage-quote'&&path==='/resolve'&&response.ok){const data=await response.json();data.review.estimate.excludedItems=data.review.estimate.excludedItems.filter(x=>x.type!=='shoe-storage');return Response.json(data);}
      if(plannerBehaviour==='strip-shoe-storage'&&path==='/resolve'&&response.ok){const data=await response.json();data.review.project.pieces=data.review.project.pieces.filter(x=>x.type!=='shoe-storage');return Response.json(data);}
      if(plannerBehaviour==='forge-shoe-storage-edit'&&path==='/resolve'&&response.ok){const data=await response.json();data.envelope.edits[0]={op:'update',id:data.review.project.pieces.find(p=>p.type==='shoe-storage').id,patch:{finish:'white'}};return Response.json(data);}
      if(plannerBehaviour==='strip-blind-corner-base-quote'&&path==='/resolve'&&response.ok){const data=await response.json();data.review.estimate.excludedItems=data.review.estimate.excludedItems.filter(x=>x.type!=='blind-corner-base');return Response.json(data);}
      if(plannerBehaviour==='strip-blind-corner-base'&&path==='/resolve'&&response.ok){const data=await response.json();data.review.project.pieces=data.review.project.pieces.filter(x=>x.type!=='blind-corner-base');return Response.json(data);}
      if(plannerBehaviour==='forge-blind-corner-base-edit'&&path==='/resolve'&&response.ok){const data=await response.json();data.envelope.edits[0]={op:'update',id:data.review.project.pieces.find(p=>p.type==='blind-corner-base').id,patch:{finish:'white'}};return Response.json(data);}
      if(plannerBehaviour==='strip-room-divider-quote'&&path==='/resolve'&&response.ok){const data=await response.json();data.review.estimate.excludedItems=data.review.estimate.excludedItems.filter(x=>x.type!=='room-divider');return Response.json(data);}
      if(plannerBehaviour==='strip-room-divider'&&path==='/resolve'&&response.ok){const data=await response.json();data.review.project.pieces=data.review.project.pieces.filter(x=>x.type!=='room-divider');return Response.json(data);}
      if(plannerBehaviour==='forge-room-divider-edit'&&path==='/resolve'&&response.ok){const data=await response.json();data.envelope.edits[0]={op:'update',id:data.review.project.pieces.find(p=>p.type==='room-divider').id,patch:{finish:'white'}};return Response.json(data);}
      if(plannerBehaviour==='strip-platform-bed-quote'&&path==='/resolve'&&response.ok){const data=await response.json();data.review.estimate.excludedItems=data.review.estimate.excludedItems.filter(x=>x.type!=='platform-bed');return Response.json(data);}
      if(plannerBehaviour==='strip-platform-bed'&&path==='/resolve'&&response.ok){const data=await response.json();data.review.project.pieces=data.review.project.pieces.filter(x=>x.type!=='platform-bed');return Response.json(data);}
      if(plannerBehaviour==='forge-platform-bed-edit'&&path==='/resolve'&&response.ok){const data=await response.json();data.envelope.edits[0]={op:'update',id:data.review.project.pieces.find(p=>p.type==='platform-bed').id,patch:{finish:'white'}};return Response.json(data);}
      if(plannerBehaviour==='strip-partition-quote'&&path==='/resolve'&&response.ok){const data=await response.json();delete data.review.estimate.unquotedPartitions;return Response.json(data);}
      if(plannerBehaviour==='strip-partition'&&path==='/resolve'&&response.ok){const data=await response.json();delete data.review.project.pieces[0].partitionCenterMm;return Response.json(data);}
      if(plannerBehaviour==='forge-partition-edit'&&path==='/resolve'&&response.ok){const data=await response.json();data.envelope.edits[0]={op:'update',id:data.review.project.pieces[0].id,patch:{partitionCenterMm:null}};return Response.json(data);}
      if(plannerBehaviour==='strip-drawer-opening-quote'&&path==='/resolve'&&response.ok){const data=await response.json();delete data.review.estimate.unquotedDrawerOpeningHeights;return Response.json(data);}
      if(plannerBehaviour==='strip-drawer-opening'&&path==='/resolve'&&response.ok){const data=await response.json();delete data.review.project.pieces[0].drawerOpeningHeightsMm;return Response.json(data);}
      if(plannerBehaviour==='forge-drawer-opening-edit'&&path==='/resolve'&&response.ok){const data=await response.json();data.envelope.edits[0]={op:'update',id:data.review.project.pieces[0].id,patch:{drawerOpeningHeightsMm:[]}};return Response.json(data);}
      if(plannerBehaviour==='strip-rail-quote'&&path==='/resolve'&&response.ok){const data=await response.json();delete data.review.estimate.unquotedRailPositions;return Response.json(data);}
      if(plannerBehaviour==='strip-rail'&&path==='/resolve'&&response.ok){const data=await response.json();delete data.review.project.pieces[0].railHeightMm;return Response.json(data);}
      if(plannerBehaviour==='forge-rail-edit'&&path==='/resolve'&&response.ok){const data=await response.json();data.envelope.edits[0]={op:'update',id:data.review.project.pieces[0].id,patch:{railHeightMm:null}};return Response.json(data);}
      if(plannerBehaviour==='strip-handle-system-quote'&&path==='/resolve'&&response.ok){
        const data=await response.json();delete data.review.estimate.unquotedHandleSystems;return Response.json(data);
      }
      if(plannerBehaviour==='strip-handle-system'&&path==='/resolve'&&response.ok){
        const data=await response.json();delete data.review.project.pieces[0].handleSystem;return Response.json(data);
      }
      if(plannerBehaviour==='forge-handle-system-edit'&&path==='/resolve'&&response.ok){
        const data=await response.json();data.envelope.edits[0]={op:'update',id:data.review.project.pieces[0].id,patch:{handleSystem:'standard'}};return Response.json(data);
      }
      if(plannerBehaviour==='strip-door-hinge-quote'&&path==='/resolve'&&response.ok){
        const data=await response.json();delete data.review.estimate.unquotedDoorHinges;return Response.json(data);
      }
      if(plannerBehaviour==='strip-door-hinge'&&path==='/resolve'&&response.ok){
        const data=await response.json();delete data.review.project.pieces[0].doorHinge;return Response.json(data);
      }
      if(plannerBehaviour==='forge-door-hinge-edit'&&path==='/resolve'&&response.ok){
        const data=await response.json();data.envelope.edits[0]={op:'update',id:data.review.project.pieces[0].id,patch:{doorHinge:'left'}};return Response.json(data);
      }
      if(plannerBehaviour==='strip-notch'&&path==='/resolve'&&response.ok){
        const data=await response.json();delete data.review.project.room.notch;return Response.json(data);
      }
      if(plannerBehaviour==='alter-notch'&&path==='/resolve'&&response.ok){
        const data=await response.json();data.review.project.room.notch.w+=10;return Response.json(data);
      }
      if(plannerBehaviour==='forge-notch-edit'&&path==='/resolve'&&response.ok){
        const data=await response.json();data.envelope.edits[0]={op:'room',patch:{notch:null}};return Response.json(data);
      }
      if(plannerBehaviour==='alter-return-opening'&&path==='/resolve'&&response.ok){const data=await response.json();data.review.project.room.features[0].offsetMm+=10;return Response.json(data);}
      if(plannerBehaviour==='forge-return-opening'&&path==='/resolve'&&response.ok){const data=await response.json();data.envelope.edits[0]={op:'room',patch:{features:[]}};return Response.json(data);}
      if(plannerBehaviour==='strip-utilities'&&path==='/resolve'&&response.ok){
        const data=await response.json();delete data.review.project.room.utilities;return Response.json(data);
      }
      if(plannerBehaviour==='alter-utilities'&&path==='/resolve'&&response.ok){
        const data=await response.json();data.review.project.room.utilities[0].heightMm+=10;return Response.json(data);
      }
      if(plannerBehaviour==='forge-utility-edit'&&path==='/resolve'&&response.ok){
        const data=await response.json();data.envelope.edits[0]={op:'room',patch:{utilities:[]}};return Response.json(data);
      }
      if(plannerBehaviour==='strip-columns'&&path==='/resolve'&&response.ok){
        const data=await response.json();delete data.review.project.room.columns;return Response.json(data);
      }
      if(plannerBehaviour==='alter-columns'&&path==='/resolve'&&response.ok){
        const data=await response.json();data.review.project.room.columns[0].x+=10;return Response.json(data);
      }
      if(plannerBehaviour==='forge-column-edit'&&path==='/resolve'&&response.ok){
        const data=await response.json();data.envelope.edits[0]={op:'room',patch:{columns:[]}};return Response.json(data);
      }
      if(plannerBehaviour==='strip-glazing-profile-quote'&&path==='/resolve'&&response.ok){
        const data=await response.json();delete data.review.estimate.unquotedGlazingProfiles;return Response.json(data);
      }
      if(plannerBehaviour==='strip-upholstery-profile-quote'&&path==='/resolve'&&response.ok){
        const data=await response.json();delete data.review.estimate.unquotedUpholsteryProfiles;return Response.json(data);
      }
      if(plannerBehaviour==='strip-sectional-hand-quote'&&path==='/resolve'&&response.ok){
        const data=await response.json();delete data.review.estimate.unquotedSectionalHands;return Response.json(data);
      }
      if(plannerBehaviour==='strip-table-profile-quote'&&path==='/resolve'&&response.ok){
        const data=await response.json();delete data.review.estimate.unquotedTableProfiles;return Response.json(data);
      }
      if(plannerBehaviour==='strip-front-quote'&&path==='/resolve'&&response.ok){
        const data=await response.json();delete data.review.estimate.unquotedFronts;return Response.json(data);
      }
      return response;
   }})},ELKA2_RATE_LIMITER:{async limit(){return {success:true};}},ELKA2_ASSETS:{async fetch(req){assert.equal(req.headers.get('cookie'),null);return new Response('Protected fixture asset '+new URL(req.url).pathname,{headers:{'Set-Cookie':'must-not-forward=1','Cache-Control':'public','Content-Type':new URL(req.url).pathname==='/'?'text/html':'text/javascript'}});}}};
 const calls=[];let behaviour='valid';
 const h=createHandler({fixtureProvider:async(model,payload)=>{
   calls.push({model,payload});
   if(model==='@cf/openai/gpt-oss-120b'){
     assert.deepEqual(Object.keys(payload).sort(),['max_tokens','messages','parallel_tool_calls','stream','temperature','tool_choice','tools']);assert.equal(payload.stream,false);assert.equal(payload.max_tokens,GPT_MAX_OUTPUT_TOKENS);assert.match(payload.messages[0].content,/Return exactly one propose_design function call/);assert.ok(Buffer.byteLength(JSON.stringify(payload))<=48000);
     const data=behaviour==='layout'?{layoutCandidate:'layout-1',edits:[],explanation:'A coordinated working zone.'}:behaviour==='clarify'?{edits:[],explanation:'',clarification:'Should the existing island remain?'}:behaviour==='advisory'?{edits:[],explanation:'',advisory:'Warm oak provides a restrained natural palette.'}:behaviour==='illegal'?{edits:[{op:'update',id:'component-1',patch:{x:-100}}],explanation:'Adjust the cabinet.'}:behaviour==='style-followup'?{edits:[{op:'update',id:'component-1',patch:{finish:'oak'}},{op:'update',id:'component-2',patch:{finish:'charcoal'}}],explanation:'Natural oak and charcoal create the requested contrast.'}:{edits:[{op:'update',id:'component-1',patch:{finish:'white'}}],explanation:'White gives the cabinet a lighter character.'};
     const choice={index:0,message:{role:'assistant',content:JSON.stringify(data),reasoning_content:'PRIVATE REASONING'},finish_reason:behaviour==='truncated'?'length':'stop'};
     if(behaviour==='reasoning-only')choice.message.content=null;
     if(behaviour==='refused')choice.message.refusal='refused';
     const usage={prompt_tokens:1200,completion_tokens:70,total_tokens:1270};
     if(behaviour==='bad-usage')usage.total_tokens=0;
     return {model,choices:[choice,...(behaviour==='bad'?[{...choice,index:1}]:[])],usage};
   }

   if(behaviour==='layout'){
     const schema=payload.tools[0].function.parameters.properties;
     assert.ok(schema.layoutCandidate.enum.includes('layout-1'));
     assert.ok(Buffer.byteLength(JSON.stringify(payload))<40000);
     return {message:{role:'assistant',content:'',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{layoutCandidate:'layout-1',edits:[],explanation:'A coordinated island layout improves working zones.'}}}]}};
   }
   if(behaviour==='advisory'||behaviour==='advisory-bad')return {message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits:behaviour==='advisory-bad'?[{op:'update',id:'component-1',patch:{finish:'oak'}}]:[],explanation:'',advisory:'Warm timber can soften the contrast between cabinetry and the room.'}}}]}};
   if(behaviour==='clarify'||behaviour==='clarifyBad'){
     return {message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{
       edits:behaviour==='clarifyBad'?[{op:'update',id:'component-1',patch:{finish:'oak'}}]:[],explanation:'',
       clarification:'Should the island remain in its current position?'
     }}}]}};
   }
   if(behaviour==='worktop'){
     const context=JSON.parse(payload.messages[0].content.split('\nMeasured design: ')[1]);
     const proposed=context.designContext.worktopCostComparison.options.find(x=>x.targetMaterial==='laminate');
     assert.ok(proposed?.changes.length);
     return {message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{
       edits:proposed.changes.map(c=>({op:'update',id:c.component,patch:{worktop:c.worktop}})),
       explanation:'Use the coordinated worktop material while retaining the room layout.'
     }}}]}};
   }
   if(behaviour==='wall-detach'||behaviour==='wall-lower')return {message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits:[{op:'update',id:'component-2',patch:behaviour==='wall-detach'?{z:100}:{y:1200}}],explanation:'Adjust the cabinet placement.'}}}]}};
   if(behaviour==='selected'){
     const context=JSON.parse(payload.messages[0].content.split('\nMeasured design: ')[1]);
     return {message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{
       edits:[{op:'update',id:context.designContext.selectedComponent,patch:{finish:'oak'}}],explanation:'Oak creates a warmer appearance on this selected unit.'
     }}}]}};
   }
   if(behaviour==='sliding'){
     const context=JSON.parse(payload.messages[0].content.split('\nMeasured design: ')[1]);
     return {message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{
       edits:[{op:'update',id:'component-1',patch:{interior:{...context.pieces[0].interior,front:'sliding-mirror',drawers:0}}}],
       explanation:'Mirrored sliding leaves retain the existing wardrobe storage layout.'
     }}}]}};
   }
   if(behaviour==='office-block')return {message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits:[{op:'add',piece:{type:'console',x:550,z:1500,w:1200,d:350,h:800,rotation:0,finish:'walnut'}}],explanation:'A console provides separate office storage.'}}}]}};
   if(behaviour==='desk-worsen'||behaviour==='desk-improve')return {message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits:[{op:'update',id:'component-2',patch:{z:behaviour==='desk-worsen'?1350:1450}}],explanation:'Adjust the furniture spacing.'}}}]}};
   if(behaviour==='entryway-block')return {message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits:[{op:'update',id:'component-3',patch:{z:1050}}],explanation:'Adjust the bench position.'}}}]}};
   if(behaviour==='console-worsen'||behaviour==='console-improve')return {message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits:[{op:'update',id:'component-2',patch:{z:behaviour==='console-worsen'?925:975}}],explanation:'Adjust the furniture spacing.'}}}]}};
   if(behaviour==='vanity-worsen'||behaviour==='vanity-improve')return {message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits:[{op:'update',id:'component-2',patch:{z:behaviour==='vanity-worsen'?1075:1125}}],explanation:'Adjust the furniture spacing.'}}}]}};
   if(behaviour==='bad')return {message:{role:'assistant',content:'fake',tool_calls:[]}};
   if(behaviour==='failure')throw Object.assign(Error('PRIVATE KEY/PROMPT'),{code:'provider_quota'});
   return {message:{role:'assistant',content:'',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits:[{op:'update',id:'component-1',patch:{finish:behaviour==='followup'?'sage':'oak'}}],explanation:'Oak gives this room a warm character.'}}}]}};
 }});
 const req=(path,body,session='',extra={})=>{
   const post=body!==undefined,r=new Request(ORIGIN+path,{method:post?'POST':'GET',headers:{Origin:ORIGIN,'Sec-Fetch-Site':'same-origin','CF-Connecting-IP':'203.0.113.7',...(session?{Cookie:session}:{}),...(post?{'Content-Type':'application/json'}:{}),...extra},...(post?{body:JSON.stringify(body)}:{})});
   return h.fetch(r,env);
 };
 const login=async()=>{const r=await req('/review/login',{password:PASSWORD});assert.equal(r.status,200);assert.match(r.headers.get('set-cookie'),/HttpOnly; Secure; SameSite=Strict/);return r.headers.get('set-cookie').split(';')[0];};
 const consent=async(s)=>{const r=await req('/api/elka2/consent',{approved:true,consent:CONSENT},s);assert.equal(r.status,200);return r.headers.get('set-cookie').split(';')[0];};
 return {env,h,req,login,consent,calls,plannerCalls,planner,db,ledger,alarmCount:()=>alarmCount,behave:v=>behaviour=v,plannerBehave:v=>plannerBehaviour=v};
}
const body=p=>({project:p,baseRevision:projectRevision(p),prompt:'Use a warmer oak finish.',scope:{allowRoomChange:false,allowRemove:false},demoOnly:true});
test('disabled by default, separate exact origin, adult private authentication and explicit consent',async()=>{
 const f=fixture();try{
   assert.equal((await worker.fetch(new Request(ORIGIN+'/api/elka2/status'),{})).status,503);
   assert.equal((await f.req('/review/login',{password:PASSWORD},'',{Origin:'https://wrong.example'})).status,403);
   assert.equal((await f.req('/review/login',{password:'wrong'})).status,401);
   assert.equal((await f.req('/api/elka2/proposal',body(newProject('kitchen')))).status,401);
   const s=await f.login();
   assert.equal((await f.req('/api/elka2/proposal',body(newProject('kitchen')),s)).status,403);
   assert.equal(f.calls.length,0);
   assert.equal((await f.req('/api/elka2/consent',{approved:true,consent:'wrong'},s)).status,403);
   const a=await f.consent(s),status=await(await f.req('/api/elka2/status',undefined,a)).json();
   assert.equal(status.consented,true);assert.equal(status.source,'fixture');assert.equal(status.remaining,3);
   const loggedOut=await f.req('/review/logout',{},a);assert.equal(loggedOut.status,200);
   assert.equal((await f.req('/api/elka2/proposal',body(newProject('kitchen')),a)).status,401,'replayed revoked cookie rejected');
   assert.equal(f.calls.length,0);
 }finally{f.db.close();}
});
test('server-owned tool, redacted bounded history, exact review; tampered/stale projects rejected before quota',async()=>{
 const f=fixture();try{
   const a=await f.consent(await f.login()),p=newProject('kitchen'),b=body(p),original=projectRevision(p);
   p.name='PRIVATE NAME';b.baseRevision=projectRevision(p);const snapshot=projectRevision(p);
   for(const invalid of [{...b,baseRevision:original},{...b,demoOnly:false},{...b,model:'paid'},{...b,tools:[]},{...b,priorRequests:Array(5).fill('x')}]){
     assert.equal((await f.req('/api/elka2/proposal',invalid,a)).status,400);
   }
   assert.equal(f.calls.length,0);
   const response=await f.req('/api/elka2/proposal',{...b,prompt:'Use oak. email me user@example.com',priorRequests:['Keep this layout.']},a);
   assert.equal(response.status,200);const j=await response.json();
   assert.equal(j.source,'fixture');assert.equal(j.review.requiresApproval,true);assert.equal(j.remaining,2);
   assert.equal(f.calls.length,1);assert.equal(f.calls[0].payload.tools.length,1);assert.equal(f.calls[0].payload.tools[0].function.name,'propose_design');
   const text=JSON.stringify(f.calls[0].payload);assert.ok(!text.includes('PRIVATE NAME')&&!text.includes(p.id)&&!text.includes('user@example.com'));
   assert.equal(projectRevision(p),snapshot);assert.deepEqual(j.review.estimate,estimate(j.review.project));assert.equal(j.review.project.pieces[0].finish,'oak');
   assert.deepEqual(approveProposal(p,j.proposal,j.review).project,j.review.project);
 }finally{f.db.close();}
});
test('persistent hard three-per-day budget, two-per-session minute, failed response counts, no retry or leak',async()=>{
 const f=fixture();try{
   const a=await f.consent(await f.login()),b=body(newProject('kitchen'));
   f.behave('bad');let r=await f.req('/api/elka2/proposal',b,a);assert.equal(r.status,502);assert.equal((await r.json()).remaining,2);
   f.behave('failure');r=await f.req('/api/elka2/proposal',b,a);assert.equal(r.status,429);let content=await r.text();assert.ok(!content.includes('PRIVATE'));assert.equal(JSON.parse(content).remaining,1);
   r=await f.req('/api/elka2/proposal',b,a);assert.equal(r.status,429);assert.equal((await r.json()).code,'rate');
   assert.equal(f.calls.length,2);
   const renewed=await f.consent(await f.login());f.behave('valid');
   r=await f.req('/api/elka2/proposal',b,renewed);assert.equal(r.status,200);assert.equal((await r.json()).remaining,0);
   r=await f.req('/api/elka2/proposal',b,renewed);assert.equal(r.status,429);assert.equal((await r.json()).code,'quota');
   assert.equal(f.calls.length,3);
 }finally{f.db.close();}
});
test('wrong configuration, billing or provider binding cannot enable the actual path',async()=>{
 const f=fixture();try{
   for(const patch of [{ELKA2_ADULT_APPROVED:'false'},{ELKA2_FREE_PLAN_CONFIRMED:'false'},{ELKA2_MODEL:'@cf/zai-org/glm-5.3'},{ELKA2_REVIEW_ORIGIN:'https://elka-gemini-v15.example.workers.dev'},{ELKA2_RATE_LIMITER:null},{ELKA2_PLANNER:null}]){
     const r=await f.h.fetch(new Request(ORIGIN+'/api/elka2/status',{headers:{Origin:ORIGIN}}),{...f.env,...patch});
     assert.equal(r.status,503);
   }
   assert.equal((await worker.fetch(new Request(ORIGIN+'/api/elka2/status',{headers:{Origin:ORIGIN}}),f.env)).status,503);
   assert.equal(f.calls.length,0);
 }finally{f.db.close();}
});

test('Safari navigation: adult login, explicit bilingual native consent/manual path, protected assets and revoked logout',async()=>{
 const f=fixture();try{
   const nav=(path,cookie='')=>f.h.fetch(new Request(ORIGIN+path,{headers:cookie?{Cookie:cookie}:{}}),f.env);
   const root=await nav('/');assert.equal(root.status,200);assert.match(await root.text(),/Eligible adult account owner only/);
   assert.equal((await nav('/app.mjs')).status,401);
   const login=await f.h.fetch(new Request(ORIGIN+'/review/login',{method:'POST',headers:{Origin:ORIGIN,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({password:PASSWORD})}),f.env);
   assert.equal(login.status,303);assert.equal(login.headers.get('location'),'/review/consent');
   const cookie=login.headers.get('set-cookie').split(';')[0];
   const notice=await nav('/review/consent',cookie);assert.equal(notice.status,200);const noticeHtml=await notice.text();assert.match(noticeHtml,/Continue manually without cloud AI/);assert.match(noticeHtml,/صاحب الحساب البالغ/);
   assert.equal((await (await f.req('/api/elka2/status',undefined,cookie)).json()).consented,false);
   const protectedRoot=await nav('/',cookie);assert.equal(protectedRoot.status,200);assert.match(await protectedRoot.text(),/Protected fixture asset/);assert.match(protectedRoot.headers.get('cache-control'),/no-store/);assert.equal(protectedRoot.headers.get('set-cookie'),null);assert.match(protectedRoot.headers.get('content-security-policy'),/connect-src 'self'/);assert.match(protectedRoot.headers.get('content-security-policy'),/frame-ancestors 'none'/);
   assert.equal((await nav('/app.mjs',cookie)).status,200);
   assert.equal((await nav('/api/elka2/status',cookie)).status,403,'API cannot use navigation exception');
   const oldSafari=await f.h.fetch(new Request(ORIGIN+'/api/elka2/status',{headers:{Cookie:cookie,Referer:ORIGIN+'/'}}),f.env);
   assert.equal(oldSafari.status,200);
   const badReferer=await f.h.fetch(new Request(ORIGIN+'/api/elka2/status',{headers:{Cookie:cookie,Referer:'https://wrong.example/'}}),f.env);
   assert.equal(badReferer.status,403);
   const form=(path,fields,origin=ORIGIN,token=cookie)=>f.h.fetch(new Request(ORIGIN+path,{method:'POST',headers:{Origin:origin,Cookie:token,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(fields)}),f.env);
   assert.equal((await form('/review/consent',{approved:'true',consent:CONSENT},'https://wrong.example')).status,403);
   assert.equal((await form('/review/consent',{approved:'true',consent:'wrong'})).status,403);
   assert.equal((await (await f.req('/api/elka2/status',undefined,cookie)).json()).consented,false);
   const accepted=await form('/review/consent',{approved:'true',consent:CONSENT});
   assert.equal(accepted.status,303);assert.equal(accepted.headers.get('location'),'/');
   const acceptedCookie=accepted.headers.get('set-cookie').split(';')[0];
   assert.equal((await (await f.req('/api/elka2/status',undefined,acceptedCookie)).json()).consented,true);
   assert.equal((await nav('/',acceptedCookie)).status,200);
   assert.equal((await nav('/review/consent')).status,401);
   const out=await form('/review/logout',{logout:'1'},ORIGIN,acceptedCookie);
   assert.equal(out.status,303);assert.equal(out.headers.get('location'),'/');assert.match(out.headers.get('set-cookie'),/Max-Age=0/);
   assert.equal((await nav('/app.mjs',acceptedCookie)).status,401);assert.equal((await nav('/app.mjs',cookie)).status,401);assert.equal(f.calls.length,0);
 }finally{f.db.close();}
});

test('authenticated consent-gated full layout consumes exactly one quota attempt, then supports normal follow-up',async()=>{
 const f=fixture();try{
   const p=newProject('kitchen'),a=await f.consent(await f.login()),original=projectRevision(p);
   const b={...body(p),prompt:'Replace with a complete kitchen island composition.',scope:{allowRemove:true,allowRoomChange:false}};
   f.behave('layout');
   const response=await f.req('/api/elka2/proposal',b,a);assert.equal(response.status,200);
   const j=await response.json();
   assert.equal(j.source,'fixture');assert.equal(j.remaining,2);assert.equal(f.calls.length,1);assert.deepEqual(f.plannerCalls,['/prepare','/resolve']);
   assert.ok(j.proposal.layout.prefixCount>12);assert.ok(j.review.project.pieces.length>=16);
   assert.equal(projectRevision(p),original);assert.deepEqual(j.review.project.room,p.room);
   assert.deepEqual(j.review.estimate,estimate(j.review.project));
   const approved=approveProposal(p,j.proposal,j.review).project;
   f.behave('followup');
   const next=await f.req('/api/elka2/proposal',body(approved),a),n=await next.json();
   assert.equal(next.status,200);assert.equal(n.remaining,1);assert.equal(f.calls.length,2);
   assert.equal(n.proposal.layout,undefined);assert.equal(n.review.project.pieces[0].id,approved.pieces[0].id);
   assert.deepEqual(n.review.estimate,estimate(n.review.project));
   assert.equal(f.calls[1].payload.tools[0].function.parameters.properties.layoutCandidate,undefined);
 }finally{f.db.close();}
});

test('internal planner binding fails closed before quota; failed resolve consumes the already attempted generation only',async()=>{
 const f=fixture();try{
   const a=await f.consent(await f.login()),p=newProject('kitchen'),b=body(p);
   for(const behaviour of ['/prepare','tamper/prepare']){
     f.plannerBehave(behaviour);const r=await f.req('/api/elka2/proposal',b,a);
     assert.equal(r.status,503);const j=await r.json();assert.equal(j.code,'planner_unavailable');assert.ok(!JSON.stringify(j).includes('PRIVATE'));
     assert.equal(f.calls.length,0);assert.equal((await(await f.req('/api/elka2/status',undefined,a)).json()).remaining,3);
   }
   f.plannerBehave('/resolve');
   const r=await f.req('/api/elka2/proposal',b,a);assert.equal(r.status,503);
   const j=await r.json();assert.equal(j.code,'planner_unavailable');assert.equal(j.remaining,2);assert.equal(f.calls.length,1);
   f.plannerBehave('tamper/resolve');
   const next=await f.req('/api/elka2/proposal',b,a);assert.equal(next.status,503);assert.equal((await next.json()).remaining,1);
   assert.equal(f.calls.length,2);assert.equal(f.plannerCalls.filter(x=>x==='/resolve').length,2);
   // Public routes cannot reach the compute class, even with an authenticated session.
   assert.equal((await f.req('/prepare',{project:p,baseRevision:projectRevision(p),scope:b.scope},a)).status,404);
   assert.equal((await f.req('/resolve',{project:p,baseRevision:projectRevision(p),scope:b.scope,result:{}},a)).status,404);
   assert.equal(f.calls.length,2);
 }finally{f.db.close();}
});
test('planner has exact internal route, bounded payload, strict scope/revision and never touches storage',async()=>{
 const planner=new ELKA2Planner({storage:new Proxy({},{get(){throw Error('must not persist design');}})},new Proxy({},{get(){throw Error('must not access environment or provider');}}));
 const p=newProject('kitchen'),input={project:p,baseRevision:projectRevision(p),scope:{allowRemove:true,allowRoomChange:false}};
 const request=(path,value,host='https://planner.internal')=>planner.fetch(new Request(host+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(value)}));
 assert.equal((await request('/prepare',input,'https://public.example')).status,404);
 assert.equal((await request('/prepare?query=1',input)).status,404);
 assert.equal((await request('/prepare',{...input,baseRevision:'wrong'})).status,400);
 assert.equal((await request('/prepare',{...input,scope:{...input.scope,extra:true}})).status,400);
 assert.equal((await request('/prepare',{...input,password:'never-forward'})).status,400);
 assert.equal((await request('/prepare',{...input,project:{...p,name:'x'.repeat(200000)}})).status,400);
 const prepared=await request('/prepare',input);assert.equal(prepared.status,200);const j=await prepared.json();
 assert.equal(j.revision,input.baseRevision);assert.equal(j.tool.function.name,'propose_design');
 assert.ok(!JSON.stringify(j.context).includes(p.id));
 const invalid=await request('/resolve',{...input,result:{message:{role:'assistant',tool_calls:[]}}});assert.equal(invalid.status,400);
 assert.equal((await invalid.json()).code,'invalid_response');
});

// workerd treats top-level named exports as entrypoints/DO classes. Never
// expose non-handler protocol constants or unit-test factories from its entry.
test('runtime module exports only fetch handler and Durable Object classes',async()=>{
 const runtime=await import('./worker-entry.mjs');
 assert.deepEqual(Object.keys(runtime).sort(),['ELKA2Planner','ELKA2Quota','default']);
 assert.equal(runtime.default,worker);
 assert.equal(typeof runtime.default.fetch,'function');
 assert.equal(runtime.ELKA2Planner,ELKA2Planner);
 assert.equal(runtime.ELKA2Quota,ELKA2Quota);
});

test('bounded active budget and selected index reach model only as exact priced-scope metrics and opaque alias',async()=>{
 const f=fixture();try{
   const a=await f.consent(await f.login()),p=newProject('kitchen');p.pieces[1].id='private-selection-id';
   const b=body(p),invalid=[null,{},[],{budgetJOD:0},{budgetJOD:-1},{budgetJOD:1000001},{budgetJOD:'7000'},{selectedComponentIndex:-1},{selectedComponentIndex:1.5},{selectedComponentIndex:p.pieces.length},{selectedId:'private-selection-id'},{budgetJOD:7000,privateName:'no'}];
   for(const designContext of invalid){const r=await f.req('/api/elka2/proposal',{...b,designContext},a);assert.equal(r.status,400);}
   assert.equal(f.calls.length,0);assert.equal(f.plannerCalls.length,0);
   assert.equal((await(await f.req('/api/elka2/status',undefined,a)).json()).remaining,3);
   const target=700;f.behave('selected');
   const r=await f.req('/api/elka2/proposal',{...b,designContext:{budgetJOD:target,selectedComponentIndex:1}},a);
   assert.equal(r.status,200);
   const j=await r.json(),payload=f.calls[0].payload,raw=payload.messages[0].content.split('\nMeasured design: ')[1],ctx=JSON.parse(raw);
   assert.equal(ctx.designContext.targetBudgetJOD,target);
   assert.equal(ctx.designContext.currentPricedScopeGapJOD,Math.max(0,Math.round((estimate(p).total-target)*100)/100));
   assert.equal(ctx.designContext.selectedComponent,'component-2');assert.equal(ctx.designContext.currentPricedScopeWithinTarget,false);
   assert.equal(ctx.designContext.finishCostComparison.scope,'selected-component');assert.ok(ctx.designContext.finishCostComparison.options.every(x=>x.components.length===1&&x.components[0]==='component-2'&&x.provisional));
   assert.ok(!JSON.stringify(payload).includes('private-selection-id'));
   assert.deepEqual(j.review.estimate,estimate(j.review.project));assert.equal(j.remaining,2);
   assert.equal(j.review.project.pieces[1].id,p.pieces[1].id);assert.equal(j.review.project.pieces[1].finish,'oak');
   assert.deepEqual(j.review.project.pieces.filter((_,i)=>i!==1),p.pieces.filter((_,i)=>i!==1));
 }finally{f.db.close();}
});
test('real model fixture clarification makes no edit, counts once, and answer carries separate bounded untrusted exchange',async()=>{
 const f=fixture();try{
   const a=await f.consent(await f.login()),p=newProject('kitchen'),b=body(p),before=projectRevision(p);
   for(const clarificationContext of [null,{}, {request:'Change it',question:'Visit https://example.com?'},{request:'Change it',question:'First? Second?'},{request:'x'.repeat(801),question:'Which finish should change?'},{request:'Change it',question:'What is your email address user@example.com?'},{request:'Change it',question:'Call 0791234567?'},{request:'Change it',question:'Which finish?',scope:true}]){
      const r=await f.req('/api/elka2/proposal',{...b,clarificationContext},a);assert.equal(r.status,400);
   }
   assert.equal(f.calls.length,0);assert.equal(f.plannerCalls.length,0);
   f.behave('clarify');
   const questionResponse=await f.req('/api/elka2/proposal',{...b,prompt:'Make it more open.'},a),q=await questionResponse.json();
   assert.equal(questionResponse.status,200);assert.deepEqual(q.clarification,{question:'Should the island remain in its current position?'});
   assert.equal(q.proposal,undefined);assert.equal(q.review,undefined);assert.equal(q.source,'fixture');
   assert.equal(q.remaining,2);assert.equal(f.calls.length,1);assert.deepEqual(f.plannerCalls,['/prepare','/resolve']);
   assert.equal(projectRevision(p),before);
   f.behave('valid');
   const answer=await f.req('/api/elka2/proposal',{...b,prompt:'Yes, use oak.',priorRequests:['Keep the existing room.'],
       clarificationContext:{request:'Make it more open; email person@example.com',question:q.clarification.question}},a),j=await answer.json();
   assert.equal(answer.status,200);assert.equal(j.remaining,1);assert.equal(f.calls.length,2);
   assert.equal(j.clarification,undefined);assert.ok(j.review.requiresApproval);
   const context=JSON.parse(f.calls[1].payload.messages[1].content);
   assert.deepEqual(context.priorDesignRequests,['Keep the existing room.']);
   assert.equal(context.currentDesignRequest,'Yes, use oak.');
   assert.deepEqual(context.unresolvedClarification,{request:'Make it more open; email [email removed]',question:q.clarification.question});
   assert.equal(projectRevision(p),before);
 }finally{f.db.close();}
});
test('mixed clarification and edits fail closed after the single reserved attempt',async()=>{
 const f=fixture();try{
   const a=await f.consent(await f.login());f.behave('clarifyBad');
   const r=await f.req('/api/elka2/proposal',body(newProject('kitchen')),a),j=await r.json();
   assert.equal(r.status,502);assert.equal(j.code,'invalid_response');assert.equal(j.remaining,2);assert.equal(f.calls.length,1);
   assert.equal(j.clarification,undefined);assert.equal(j.proposal,undefined);
 }finally{f.db.close();}
});

test('isolated authenticated fixture supports actual mirrored sliding front and carries unquoted scope through review and follow-up',async()=>{
 const f=fixture();try{
   const a=await f.consent(await f.login()),p=newProject('wardrobe'),before=projectRevision(p);
   p.pieces[0].id='private-wardrobe-id';const b={...body(p),prompt:'Convert selected wardrobe to mirrored sliding doors.',designContext:{budgetJOD:10000,selectedComponentIndex:0}};
   f.behave('sliding');
   const response=await f.req('/api/elka2/proposal',b,a),j=await response.json();
   assert.equal(response.status,200);assert.equal(j.remaining,2);assert.equal(f.calls.length,1);
   assert.equal(interiorFor(j.review.project.pieces[0]).front,'sliding-mirror');
   assert.equal(j.review.estimate.unquotedFronts[0].id,p.pieces[0].id);
   assert.equal(j.review.estimate.items[0].frontPriceStatus,'unquoted-sliding-front');
   assert.deepEqual(j.review.estimate,estimate(j.review.project));
   const approved=approveProposal(p,j.proposal,j.review).project;
   f.behave('selected');
   const next=await f.req('/api/elka2/proposal',{...body(approved),prompt:'Change the selected wardrobe finish to oak.',designContext:b.designContext},a),n=await next.json();
   assert.equal(next.status,200);assert.equal(n.remaining,1);
   const ctx=JSON.parse(f.calls[1].payload.messages[0].content.split('\nMeasured design: ')[1]);
   assert.equal(ctx.designContext.currentPricedScopeWithinTarget,null);assert.equal(ctx.designContext.quoteIncomplete,true);
   assert.equal(ctx.currentDesign.unquotedSlidingFronts[0].component,'component-1');
   assert.ok(!JSON.stringify(f.calls[1].payload).includes('private-wardrobe-id'));
   assert.equal(n.review.project.pieces[0].finish,'oak');assert.equal(interiorFor(n.review.project.pieces[0]).front,'sliding-mirror');
   assert.deepEqual(n.review.estimate,estimate(n.review.project));assert.ok(n.review.estimate.unquotedFronts.length);
   assert.equal(f.calls.length,2);assert.equal(interiorFor(p.pieces[0]).front,'hinged');
 }finally{f.db.close();}
});
test('unsafe drawer conversion and stripped unquoted quote fail closed after one reserved attempt each',async()=>{
 const f=fixture();try{
   const a=await f.consent(await f.login()),p=newProject('wardrobe');
   const drawer=applyEdit(p,{op:'update',id:p.pieces[0].id,patch:{interior:{...interiorFor(p.pieces[0]),drawers:1,shelves:1}}});
   f.behave('sliding');
   const blocked=await f.req('/api/elka2/proposal',{...body(drawer),prompt:'Change this to a sliding mirror.'},a),bad=await blocked.json();
   assert.equal(blocked.status,502);assert.equal(bad.code,'invalid_response');assert.equal(bad.remaining,2);
   assert.equal(interiorFor(drawer.pieces[0]).drawers,1);
   f.plannerBehave('strip-front-quote');
   const stripped=await f.req('/api/elka2/proposal',{...body(p),prompt:'Change this to a sliding mirror.'},a),j=await stripped.json();
   assert.equal(stripped.status,503);assert.equal(j.code,'planner_unavailable');assert.equal(j.remaining,1);assert.equal(j.proposal,undefined);
   assert.equal(f.calls.length,2);
 }finally{f.db.close();}
});

// Exercise the *actual* production handler and its binding normalization with
// a synthetic env.AI.run implementation. This is not real model inference.
test('Qwen benchmark requires separate adult flag, uses only bounded real-binding contract and no fallback',async()=>{
 const f=fixture();try{
  const model='@cf/qwen/qwen3.8-27b',calls=[];
  let mode='valid';
  const args={edits:[{op:'update',id:'component-1',patch:{finish:'oak'}}],explanation:'Oak gives the selected cabinet a warm finish.'};
  const answer={finish_reason:'tool_calls',message:{role:'assistant',content:null,tool_calls:[{id:'local-qwen-call',type:'function',function:{name:'propose_design',arguments:JSON.stringify(args)}}]}};
  const env={...f.env,ELKA2_MODEL:model,ELKA2_QWEN_BENCHMARK_APPROVED:'true',ELKA2_AI:{async run(name,payload){
    calls.push({name,payload:structuredClone(payload)});
    assert.equal(name,model);assert.equal(payload.reasoning_effort,'low');
    assert.equal(payload.tool_choice,'required');assert.equal(payload.parallel_tool_calls,false);
    assert.equal(payload.max_completion_tokens,1800);assert.equal(payload.store,false);
    assert.equal(payload.tools.length,1);assert.equal(payload.tools[0].function.name,'propose_design');
    if(mode==='paid')throw Object.assign(Error('private provider text'),{code:'5035'});
    if(mode==='malformed')return {choices:[answer,answer]};
    return {choices:[answer],usage:{prompt_tokens:1000,completion_tokens:100}};
  }}};
  const req=(path,body,session='',override={})=>{
   const post=body!==undefined;return worker.fetch(new Request(ORIGIN+path,{method:post?'POST':'GET',
    headers:{Origin:ORIGIN,'Sec-Fetch-Site':'same-origin','CF-Connecting-IP':'203.0.113.7',...(session?{Cookie:session}:{}),...(post?{'Content-Type':'application/json'}:{})},
    ...(post?{body:JSON.stringify(body)}:{})}),{...env,...override});
  };
  for(const override of [{ELKA2_QWEN_BENCHMARK_APPROVED:undefined},{ELKA2_QWEN_BENCHMARK_APPROVED:'false'},{ELKA2_QWEN_BENCHMARK_APPROVED:true},
    {ELKA2_ADULT_APPROVED:'false'},{ELKA2_FREE_PLAN_CONFIRMED:'false'},{ELKA2_MODEL:'@cf/openai/gpt-oss-120b'},{ELKA2_MODEL:'@cf/zai-org/glm-5.3-flash'}]){
   const r=await req('/api/elka2/status',undefined,'',override);assert.equal(r.status,503);assert.equal((await r.json()).code,'not_configured');
  }
  assert.equal(calls.length,0);
  const login=async()=>{const r=await req('/review/login',{password:PASSWORD});assert.equal(r.status,200);return r.headers.get('set-cookie').split(';')[0];};
  const consent=async(s)=>{const r=await req('/api/elka2/consent',{approved:true,consent:CONSENT},s);assert.equal(r.status,200);return r.headers.get('set-cookie').split(';')[0];};
  const p=newProject('kitchen'),b=body(p),snapshot=projectRevision(p);
  const s=await login();assert.equal((await req('/api/elka2/proposal',b,s)).status,403);assert.equal(calls.length,0);
  const a=await consent(s);
  assert.equal((await req('/api/elka2/proposal',{...b,model:'@cf/qwen/qwen3.8-27b'},a)).status,400);assert.equal(calls.length,0);
  const first=await req('/api/elka2/proposal',b,a),j=await first.json();
  assert.equal(first.status,200);assert.equal(j.model,model);assert.equal(j.source,'workers-ai');
  assert.equal(j.remaining,2);assert.equal(calls.length,1);assert.equal(projectRevision(p),snapshot);
  assert.equal(j.review.project.pieces[0].finish,'oak');assert.deepEqual(j.review.estimate,estimate(j.review.project));
  mode='malformed';
  const next=await req('/api/elka2/proposal',b,a);assert.equal(next.status,502);assert.equal((await next.json()).code,'invalid_response');assert.equal(calls.length,2);
  // Fresh authenticated session, same account-wide ledger and daily cap.
  const renewed=await consent(await login());mode='paid';
  const blocked=await req('/api/elka2/proposal',b,renewed),failure=await blocked.json();
  assert.equal(blocked.status,503);assert.equal(failure.code,'model_paid_only');assert.equal(failure.remaining,0);
  assert.ok(!JSON.stringify(failure).includes('private provider text'));assert.equal(calls.length,3);
  const exhausted=await req('/api/elka2/proposal',b,renewed);assert.equal(exhausted.status,429);assert.equal((await exhausted.json()).code,'quota');
  assert.equal(calls.length,3);
 }finally{f.db.close();}
});

test('manual LED context is read-only, exact aliased quote preserved, tampered lighting quote rejected',async()=>{
 const f=fixture();try{
   const a=await f.consent(await f.login()),starter=newProject('wardrobe');
   starter.pieces[0].id='private-lit-cabinet';
   const p=applyEdit(starter,{op:'update',id:starter.pieces[0].id,patch:{lighting:'vertical-led'}});
   const b={...body(p),scope:{allowRoomChange:false,allowRemove:true},designContext:{budgetJOD:10000,selectedComponentIndex:0}};
   f.behave('selected');
   const r=await f.req('/api/elka2/proposal',b,a),j=await r.json();
   assert.equal(r.status,200);assert.equal(j.remaining,2);assert.equal(f.calls.length,1);
   const context=JSON.parse(f.calls[0].payload.messages[0].content.split('\nMeasured design: ')[1]);
   assert.equal(context.layoutCandidates,undefined);assert.equal(context.pieces[0].lighting,'vertical-led');
   assert.equal(context.designContext.currentPricedScopeWithinTarget,null);assert.equal(context.designContext.quoteIncomplete,true);
   assert.equal(context.currentDesign.unquotedLighting[0].component,'component-1');
   assert.ok(!JSON.stringify(f.calls[0].payload).includes('private-lit-cabinet'));
   assert.equal(j.review.project.pieces[0].lighting,'vertical-led');assert.deepEqual(j.review.estimate,estimate(j.review.project));
   assert.equal(j.review.estimate.items[0].lightingPriceStatus,'unquoted-integrated-lighting');
   assert.equal(j.review.estimate.unquotedLighting[0].id,p.pieces[0].id);
   assert.deepEqual(approveProposal(p,j.proposal,j.review).project,j.review.project);
   f.plannerBehave('strip-lighting-quote');
   const fail=await f.req('/api/elka2/proposal',b,a),failure=await fail.json();
   assert.equal(fail.status,503);assert.equal(failure.code,'planner_unavailable');assert.equal(failure.remaining,1);assert.equal(failure.proposal,undefined);
 }finally{f.db.close();}
});

test('authenticated synthetic office follow-up exposes exact paired access and rejects blocked workspace after one reserved attempt',async()=>{
 const f=fixture();try{
  const a=await f.consent(await f.login()),p=applyEdit(newProject('office'),{op:'add',piece:{type:'chair',id:'private-office-chair',x:550,z:700,w:500,d:550,h:840,rotation:180,finish:'sand'}});
  const b={...body(p),designContext:{budgetJOD:5000,selectedComponentIndex:0}},before=projectRevision(p);
  f.behave('selected');
  const ok=await f.req('/api/elka2/proposal',b,a),r=await ok.json();
  assert.equal(ok.status,200);assert.equal(r.remaining,2);assert.equal(f.calls.length,1);
  const context=JSON.parse(f.calls[0].payload.messages[0].content.split('\nMeasured design: ')[1]);
  assert.equal(context.currentDesign.pairedWorkstations,1);
  assert.ok(context.currentDesign.officeConceptAccess.some(x=>x.component==='component-3'&&x.desk==='component-1'&&x.gapMm===2750&&x.targetMm===800));
  assert.ok(!JSON.stringify(f.calls[0].payload).includes('private-office-chair'));
  assert.deepEqual(r.review.estimate,estimate(r.review.project));assert.equal(projectRevision(p),before);
  f.behave('office-block');
  const refused=await f.req('/api/elka2/proposal',b,a),error=await refused.json();
  assert.equal(refused.status,502);assert.equal(error.code,'invalid_response');assert.equal(error.remaining,1);
  assert.equal(error.proposal,undefined);assert.equal(f.calls.length,2);
  assert.equal(projectRevision(p),before);
 }finally{f.db.close();}
});

test('authenticated synthetic custom desk drawer proposal rejects numeric worsening, permits improvement under same reserved budget',async()=>{
 const f=fixture();try{
   const a=await f.consent(await f.login()),p={...newProject('custom'),room:{w:4000,d:3000,h:2700},pieces:[
    {id:'private-desk-fixture',type:'desk',x:1000,z:500,w:1600,d:700,h:750,rotation:0,finish:'oak'},
    {id:'private-target-fixture',type:'side-table',x:1000,z:1400,w:500,d:500,h:550,rotation:0,finish:'oak'}
   ]},before=projectRevision(p),b=body(p);
   f.behave('desk-worsen');
   const bad=await f.req('/api/elka2/proposal',b,a),bj=await bad.json();
   assert.equal(bad.status,502);assert.equal(bj.code,'invalid_response');assert.equal(bj.remaining,2);assert.equal(bj.proposal,undefined);
   const context=JSON.parse(f.calls[0].payload.messages[0].content.split('\nMeasured design: ')[1]);
   assert.equal(context.currentDesign.deskDrawerConceptCount,3);
   assert.ok(context.currentDesign.deskDrawerConcepts[0].warnings.every(w=>w.target==='component-2'&&w.obstructedTravelMm===287.25));
   assert.ok(!JSON.stringify(context).includes('private-desk-fixture')&&!JSON.stringify(context).includes('private-target-fixture'));
   f.behave('desk-improve');
   const ok=await f.req('/api/elka2/proposal',b,a),j=await ok.json();
   assert.equal(ok.status,200);assert.equal(j.remaining,1);assert.equal(f.calls.length,2);
   assert.equal(j.review.project.pieces[1].z,1450);assert.equal(projectRevision(p),before);
   assert.deepEqual(j.review.estimate,estimate(j.review.project));
   assert.deepEqual(approveProposal(p,j.proposal,j.review).project,j.review.project);
 }finally{f.db.close();}
});

test('authenticated synthetic entryway proposal preserves real directional access and one-attempt guard',async()=>{
 const f=fixture();try{
   const a=await f.consent(await f.login()),starter=newProject('entryway'),p=applyEdit(starter,{op:'update',id:starter.pieces[0].id,patch:{finish:'white'}}),before=projectRevision(p),b={...body(p),designContext:{budgetJOD:3500,selectedComponentIndex:0}};
   f.behave('entryway-block');
   const refused=await f.req('/api/elka2/proposal',b,a),bad=await refused.json();
   assert.equal(refused.status,502);assert.equal(bad.code,'invalid_response');assert.equal(bad.remaining,2);assert.equal(bad.proposal,undefined);
   const ctx=JSON.parse(f.calls[0].payload.messages[0].content.split('\nMeasured design: ')[1]);
   assert.ok(ctx.currentDesign.entrywayConceptAccess.some(x=>x.component==='component-1'&&x.kind==='ENTRY_CONSOLE_FRONT_ACCESS'&&x.gapMm===750&&x.targetMm===800));
   assert.ok(!JSON.stringify(ctx).includes(p.pieces[0].id));
   f.behave('selected');
   const ok=await f.req('/api/elka2/proposal',b,a),j=await ok.json();
   assert.equal(ok.status,200);assert.equal(j.remaining,1);assert.equal(f.calls.length,2);
   assert.equal(j.review.project.pieces[0].finish,'oak');
   assert.deepEqual(j.review.project.pieces.slice(1),p.pieces.slice(1));
   assert.deepEqual(j.review.estimate,estimate(j.review.project));assert.equal(projectRevision(p),before);
 }finally{f.db.close();}
});

test('authenticated synthetic custom console drawer proposal rejects numeric worsening, accepts improvement and exact quote',async()=>{
 const f=fixture();try{
   const a=await f.consent(await f.login()),p={...newProject('custom'),room:{w:4000,d:3000,h:2700},pieces:[
    {id:'private-console-fixture',type:'console',x:1000,z:500,w:1200,d:350,h:800,rotation:0,finish:'oak'},
    {id:'private-target-fixture',type:'dresser',x:1000,z:950,w:1200,d:500,h:900,rotation:0,finish:'oak'}
   ]},before=projectRevision(p),b=body(p);
   f.behave('console-worsen');
   const bad=await f.req('/api/elka2/proposal',b,a),bj=await bad.json();
   assert.equal(bad.status,502);assert.equal(bj.code,'invalid_response');assert.equal(bj.remaining,2);assert.equal(bj.proposal,undefined);
   const context=JSON.parse(f.calls[0].payload.messages[0].content.split('\nMeasured design: ')[1]);
   assert.equal(context.currentDesign.consoleDrawerConceptCount,2);
   assert.ok(context.currentDesign.consoleDrawerConcepts[0].warnings.every(w=>w.target==='component-2'&&w.obstructedTravelMm===102.34375));
   assert.ok(!JSON.stringify(context).includes('private-console-fixture')&&!JSON.stringify(context).includes('private-target-fixture'));
   f.behave('console-improve');
   const ok=await f.req('/api/elka2/proposal',b,a),j=await ok.json();
   assert.equal(ok.status,200);assert.equal(j.remaining,1);assert.equal(f.calls.length,2);
   assert.equal(j.review.project.pieces[1].z,975);assert.equal(projectRevision(p),before);
   assert.deepEqual(j.review.estimate,estimate(j.review.project));assert.deepEqual(approveProposal(p,j.proposal,j.review).project,j.review.project);
 }finally{f.db.close();}
});

test('authenticated synthetic custom vanity drawer proposal rejects numeric worsening, accepts improvement and exact quote',async()=>{
 const f=fixture();try{
   const a=await f.consent(await f.login()),p={...newProject('custom'),room:{w:4000,d:3000,h:2700},pieces:[
    {id:'private-vanity-fixture',type:'vanity',x:1000,z:500,w:1200,d:500,h:1800,rotation:0,finish:'oak'},
    {id:'private-target-fixture',type:'dresser',x:1000,z:1100,w:1200,d:500,h:900,rotation:0,finish:'oak'}
   ]},before=projectRevision(p),b=body(p);
   f.behave('vanity-worsen');
   const bad=await f.req('/api/elka2/proposal',b,a),bj=await bad.json();
   assert.equal(bad.status,502);assert.equal(bj.code,'invalid_response');assert.equal(bj.remaining,2);assert.equal(bj.proposal,undefined);
   const context=JSON.parse(f.calls[0].payload.messages[0].content.split('\nMeasured design: ')[1]);
   assert.equal(context.currentDesign.vanityDrawerConceptCount,3);
   assert.ok(context.currentDesign.vanityDrawerConcepts[0].warnings.every(w=>w.target==='component-2'&&w.obstructedTravelMm===200.38750000000005));
   assert.ok(!JSON.stringify(context).includes('private-vanity-fixture')&&!JSON.stringify(context).includes('private-target-fixture'));
   f.behave('vanity-improve');
   const ok=await f.req('/api/elka2/proposal',b,a),j=await ok.json();
   assert.equal(ok.status,200);assert.equal(j.remaining,1);assert.equal(f.calls.length,2);
   assert.equal(j.review.project.pieces[1].z,1125);assert.equal(projectRevision(p),before);
   assert.deepEqual(j.review.estimate,estimate(j.review.project));assert.deepEqual(approveProposal(p,j.proposal,j.review).project,j.review.project);
 }finally{f.db.close();}
});

test('optional finish comparison drops whole before quota when actual provider payload exceeds cap',async()=>{
 const f=fixture();try{
  const a=await f.consent(await f.login()),base=newProject('wardrobe').pieces[0],p={id:'fixture',name:'Fixture',kind:'custom',room:{w:20000,d:20000,h:3000},pieces:Array.from({length:80},(_,i)=>({...base,id:'fixture-'+i,x:(i%10)*1800,z:Math.floor(i/10)*1800}))},focus={budgetJOD:7000,selectedComponentIndex:0};
  const prompt='Preserve the measured layout and improve the finish. '.repeat(30).slice(0,1199),previous='Preserve the existing functional storage. '.repeat(30).slice(0,1199),priorRequests=Array(4).fill(previous);
  const r=await f.req('/api/elka2/proposal',{...body(p),prompt,priorRequests,designContext:focus,clarificationContext:{request:'Keep measured openings and storage. '.repeat(30).slice(0,799),question:'Should the cabinet finish become oak?'}},a);
  assert.equal(r.status,200);const j=await r.json(),payload=f.calls[0].payload,ctx=JSON.parse(payload.messages[0].content.split('\nMeasured design: ')[1]);
  assert.equal(ctx.designContext.finishCostComparison,undefined);assert.equal(ctx.pieces.length,80);assert.equal(ctx.designContext.selectedComponent,'component-1');assert.equal(ctx.designContext.targetBudgetJOD,7000);assert.equal(f.calls.length,1);assert.deepEqual(f.plannerCalls,['/prepare','/resolve']);assert.ok(Buffer.byteLength(JSON.stringify(payload))<=48000);assert.equal(j.remaining,2);assert.deepEqual(j.review.estimate,estimate(j.review.project));
  const ar='حافظ على القياسات والتخزين الموجود. '.repeat(40).slice(0,1199);
  const tooLarge=await f.req('/api/elka2/proposal',{...body(p),prompt:ar,priorRequests:Array(4).fill(ar),designContext:focus,clarificationContext:{request:'احتفظ بفتحات الغرفة. '.repeat(50).slice(0,799),question:'هل تفضل تشطيب السنديان؟'}},a);
  assert.equal(tooLarge.status,400);assert.equal((await tooLarge.json()).code,'invalid_request');assert.equal(f.calls.length,1);assert.deepEqual(f.plannerCalls,['/prepare','/resolve','/prepare']);assert.equal((await (await f.req('/api/elka2/status',undefined,a)).json()).remaining,2);
 }finally{f.db.close();}
});


test('manual rounded table context is read-only and quote tampering fails after one synthetic reserved attempt',async()=>{
 const f=fixture();try{
   const a=await f.consent(await f.login()),starter=newProject('dining'),i=starter.pieces.findIndex(p=>p.type==='dining-table'),alias='component-'+(i+1);
   starter.pieces[i].id='private-rounded-table';
   const p=applyEdit(starter,{op:'update',id:starter.pieces[i].id,patch:{tableProfile:'rounded',finish:'walnut'}});
   const b={...body(p),scope:{allowRoomChange:false,allowRemove:true},designContext:{budgetJOD:10000,selectedComponentIndex:i}};
   f.behave('selected');
   const r=await f.req('/api/elka2/proposal',b,a),j=await r.json();
   assert.equal(r.status,200);assert.equal(j.remaining,2);assert.equal(f.calls.length,1);
   const context=JSON.parse(f.calls[0].payload.messages[0].content.split('\nMeasured design: ')[1]);
   assert.equal(context.layoutCandidates,undefined);assert.equal(context.pieces[i].tableProfile,'rounded');
   assert.equal(context.designContext.currentPricedScopeWithinTarget,null);assert.equal(context.designContext.quoteIncomplete,true);
   assert.equal(context.currentDesign.unquotedTableProfiles[0].component,alias);
   assert.ok(!JSON.stringify(f.calls[0].payload).includes('private-rounded-table'));
   assert.equal(j.review.project.pieces[i].tableProfile,'rounded');assert.deepEqual(j.review.estimate,estimate(j.review.project));
   assert.equal(j.review.estimate.items[i].tableProfilePriceStatus,'unquoted-rounded-table-profile');
   assert.equal(j.review.estimate.unquotedTableProfiles[0].id,p.pieces[i].id);
   assert.deepEqual(approveProposal(p,j.proposal,j.review).project,j.review.project);
   f.plannerBehave('strip-table-profile-quote');
   const fail=await f.req('/api/elka2/proposal',b,a),failure=await fail.json();
   assert.equal(fail.status,503);assert.equal(failure.code,'planner_unavailable');assert.equal(failure.remaining,1);assert.equal(failure.proposal,undefined);
 }finally{f.db.close();}
});


test('manual right-hand sectional context is read-only and missing quote is rejected after synthetic reserved attempt',async()=>{
 const f=fixture();try{
   const a=await f.consent(await f.login()),starter=newProject('custom');
   const p=applyEdit(starter,{op:'add',piece:{id:'private-right-sectional',type:'sectional',w:2800,d:1600,h:850,x:500,z:500,rotation:0,finish:'walnut',sectionalHand:'right'}});
   const b={...body(p),scope:{allowRoomChange:false,allowRemove:true},designContext:{budgetJOD:10000,selectedComponentIndex:0}};
   f.behave('selected');
   const r=await f.req('/api/elka2/proposal',b,a),j=await r.json();
   assert.equal(r.status,200);assert.equal(j.remaining,2);assert.equal(f.calls.length,1);
   const context=JSON.parse(f.calls[0].payload.messages[0].content.split('\nMeasured design: ')[1]);
   assert.equal(context.layoutCandidates,undefined);assert.equal(context.pieces[0].sectionalHand,'right');
   assert.equal(context.designContext.currentPricedScopeWithinTarget,null);assert.equal(context.designContext.quoteIncomplete,true);
   assert.equal(context.currentDesign.unquotedSectionalHands[0].component,'component-1');
   assert.ok(!JSON.stringify(f.calls[0].payload).includes('private-right-sectional'));
   assert.equal(j.review.project.pieces[0].sectionalHand,'right');assert.deepEqual(j.review.estimate,estimate(j.review.project));
   assert.equal(j.review.estimate.items[0].sectionalHandPriceStatus,'unquoted-sectional-hand');
   assert.equal(j.review.estimate.unquotedSectionalHands[0].id,p.pieces[0].id);
   assert.deepEqual(approveProposal(p,j.proposal,j.review).project,j.review.project);
   f.plannerBehave('strip-sectional-hand-quote');
   const fail=await f.req('/api/elka2/proposal',b,a),failure=await fail.json();
   assert.equal(fail.status,503);assert.equal(failure.code,'planner_unavailable');assert.equal(failure.remaining,1);assert.equal(failure.proposal,undefined);
 }finally{f.db.close();}
});


test('manual upholstery profile context is read-only and missing quote is rejected after synthetic reserved attempt',async()=>{
 const f=fixture();try{
   const a=await f.consent(await f.login()),starter=newProject('custom');
   const p=applyEdit(starter,{op:'add',piece:{id:'private-upholstery-sofa',type:'sofa',w:2100,d:900,h:850,x:500,z:500,rotation:0,finish:'walnut',upholsteryProfile:'linen-ivory'}});
   const b={...body(p),scope:{allowRoomChange:false,allowRemove:true},designContext:{budgetJOD:10000,selectedComponentIndex:0}};
   f.behave('selected');
   const r=await f.req('/api/elka2/proposal',b,a),j=await r.json();
   assert.equal(r.status,200);assert.equal(j.remaining,2);assert.equal(f.calls.length,1);
   const context=JSON.parse(f.calls[0].payload.messages[0].content.split('\nMeasured design: ')[1]);
   assert.equal(context.layoutCandidates,undefined);assert.equal(context.pieces[0].upholsteryProfile,'linen-ivory');
   assert.equal(context.designContext.currentPricedScopeWithinTarget,null);assert.equal(context.designContext.quoteIncomplete,true);
   assert.equal(context.currentDesign.unquotedUpholsteryProfiles[0].component,'component-1');
   assert.ok(!JSON.stringify(f.calls[0].payload).includes('private-upholstery-sofa'));
   assert.equal(j.review.project.pieces[0].upholsteryProfile,'linen-ivory');assert.deepEqual(j.review.estimate,estimate(j.review.project));
   assert.equal(j.review.estimate.items[0].upholsteryProfilePriceStatus,'unquoted-upholstery-profile');
   assert.equal(j.review.estimate.unquotedUpholsteryProfiles[0].id,p.pieces[0].id);
   assert.deepEqual(approveProposal(p,j.proposal,j.review).project,j.review.project);
   f.plannerBehave('strip-upholstery-profile-quote');
   const fail=await f.req('/api/elka2/proposal',b,a),failure=await fail.json();
   assert.equal(fail.status,503);assert.equal(failure.code,'planner_unavailable');assert.equal(failure.remaining,1);assert.equal(failure.proposal,undefined);
 }finally{f.db.close();}
});


test('manual glazing profile context is read-only and missing quote is rejected after synthetic reserved attempt',async()=>{
 const f=fixture();try{
   const a=await f.consent(await f.login()),starter=newProject('custom');
   const p=applyEdit(starter,{op:'add',piece:{id:'private-glazing-display',type:'display',w:900,d:420,h:2100,x:500,z:500,rotation:0,finish:'walnut',glazingProfile:'bronze-smoked'}});
   const b={...body(p),scope:{allowRoomChange:false,allowRemove:true},designContext:{budgetJOD:10000,selectedComponentIndex:0}};
   f.behave('selected');
   const r=await f.req('/api/elka2/proposal',b,a),j=await r.json();
   assert.equal(r.status,200);assert.equal(j.remaining,2);assert.equal(f.calls.length,1);
   const context=JSON.parse(f.calls[0].payload.messages[0].content.split('\nMeasured design: ')[1]);
   assert.equal(context.layoutCandidates,undefined);assert.equal(context.pieces[0].glazingProfile,'bronze-smoked');
   assert.equal(context.designContext.currentPricedScopeWithinTarget,null);assert.equal(context.designContext.quoteIncomplete,true);
   assert.equal(context.currentDesign.unquotedGlazingProfiles[0].component,'component-1');
   assert.ok(!JSON.stringify(f.calls[0].payload).includes('private-glazing-display'));
   assert.equal(j.review.project.pieces[0].glazingProfile,'bronze-smoked');assert.deepEqual(j.review.estimate,estimate(j.review.project));
   assert.equal(j.review.estimate.items[0].glazingProfilePriceStatus,'unquoted-glazing-profile');
   assert.equal(j.review.estimate.unquotedGlazingProfiles[0].id,p.pieces[0].id);
   assert.deepEqual(approveProposal(p,j.proposal,j.review).project,j.review.project);
   f.plannerBehave('strip-glazing-profile-quote');
   const fail=await f.req('/api/elka2/proposal',b,a),failure=await fail.json();
   assert.equal(fail.status,503);assert.equal(failure.code,'planner_unavailable');assert.equal(failure.remaining,1);assert.equal(failure.proposal,undefined);
 }finally{f.db.close();}
});


test('measured columns are opaque and immutable across synthetic authenticated Planner response; tampering fails closed',async()=>{
 for(const behaviour of ['strip-columns','alter-columns','forge-column-edit']){
  const f=fixture();try{
   const a=await f.consent(await f.login()),p=applyEdit(newProject('kitchen'),{op:'room',patch:{columns:[{id:'private-column-server',x:3800,z:1900,w:400,d:400}]}});
   const b={...body(p),scope:{allowRoomChange:true,allowRemove:true},designContext:{budgetJOD:10000,selectedComponentIndex:0}};
   f.behave('selected');const r=await f.req('/api/elka2/proposal',b,a),j=await r.json();
   assert.equal(r.status,200);assert.equal(j.remaining,2);assert.equal(f.calls.length,1);
   const context=JSON.parse(f.calls[0].payload.messages[0].content.split('\nMeasured design: ')[1]);
   assert.equal(context.layoutCandidates,undefined);assert.deepEqual(context.room.columns,[{id:'column-1',x:3800,z:1900,w:400,d:400}]);
   assert.ok(!JSON.stringify(f.calls[0].payload).includes('private-column-server'));
   assert.deepEqual(j.review.project.room.columns,p.room.columns);assert.deepEqual(j.review.estimate,estimate(j.review.project));
   assert.deepEqual(approveProposal(p,j.proposal,j.review).project,j.review.project);
   f.plannerBehave(behaviour);const fail=await f.req('/api/elka2/proposal',b,a),failure=await fail.json();
   assert.equal(fail.status,503);assert.equal(failure.code,'planner_unavailable');assert.equal(failure.remaining,1);assert.equal(failure.proposal,undefined);
  }finally{f.db.close();}
 }
});

test('measured utility markers are opaque and immutable across synthetic authenticated Planner response',async()=>{
 for(const behaviour of ['strip-utilities','alter-utilities','forge-utility-edit']){
  const f=fixture();try{
   const a=await f.consent(await f.login()),p=applyEdit(newProject('kitchen'),{op:'room',patch:{utilities:[{id:'private-utility-server',type:'water',wall:'north',offsetMm:1400,heightMm:500}]}});
   const b={...body(p),scope:{allowRoomChange:true,allowRemove:true},designContext:{budgetJOD:10000,selectedComponentIndex:0}};
   f.behave('selected');const r=await f.req('/api/elka2/proposal',b,a),j=await r.json();
   assert.equal(r.status,200);assert.equal(j.remaining,2);assert.equal(f.calls.length,1);
   const context=JSON.parse(f.calls[0].payload.messages[0].content.split('\nMeasured design: ')[1]);
   assert.equal(context.layoutCandidates,undefined);assert.deepEqual(context.room.utilities,[{id:'utility-1',type:'water',wall:'north',offsetMm:1400,heightMm:500}]);
   assert.ok(!JSON.stringify(f.calls[0].payload).includes('private-utility-server'));
   assert.deepEqual(j.review.project.room.utilities,p.room.utilities);assert.deepEqual(j.review.estimate,estimate(j.review.project));
   assert.deepEqual(approveProposal(p,j.proposal,j.review).project,j.review.project);
   f.plannerBehave(behaviour);const fail=await f.req('/api/elka2/proposal',b,a),failure=await fail.json();
   assert.equal(fail.status,503);assert.equal(failure.code,'planner_unavailable');assert.equal(failure.remaining,1);assert.equal(failure.proposal,undefined);
  }finally{f.db.close();}
 }
});
test('measured L-notch is immutable across synthetic authenticated Planner response',async()=>{
 for(const behaviour of ['strip-notch','alter-notch','forge-notch-edit']){
  const f=fixture();try{
   const a=await f.consent(await f.login()),p=applyEdit({...newProject('custom'),pieces:[],room:{w:5000,d:4000,h:2700,notch:{corner:'north-west',w:1000,d:1000}}},{op:'add',piece:{id:'notch-safe-base',type:'base',x:1200,z:0,w:800,d:600,h:820,rotation:0,finish:'walnut'}});
   const b={...body(p),scope:{allowRoomChange:true,allowRemove:true},designContext:{budgetJOD:10000,selectedComponentIndex:0}};
   f.behave('selected');const r=await f.req('/api/elka2/proposal',b,a),j=await r.json();
   assert.equal(r.status,200);assert.equal(j.remaining,2);assert.equal(f.calls.length,1);
   const context=JSON.parse(f.calls[0].payload.messages[0].content.split('\nMeasured design: ')[1]);
   assert.equal(context.layoutCandidates,undefined);assert.deepEqual(context.room.notch,p.room.notch);
   assert.deepEqual(j.review.project.room.notch,p.room.notch);assert.deepEqual(j.review.estimate,estimate(j.review.project));
   assert.deepEqual(approveProposal(p,j.proposal,j.review).project,j.review.project);
   f.plannerBehave(behaviour);const fail=await f.req('/api/elka2/proposal',b,a),failure=await fail.json();
   assert.equal(fail.status,503);assert.equal(failure.code,'planner_unavailable');assert.equal(failure.remaining,1);assert.equal(failure.proposal,undefined);
  }finally{f.db.close();}
 }
});
test('manual single-leaf hinge is opaque, immutable and unquoted across synthetic authenticated Planner response',async()=>{
 for(const behaviour of ['strip-door-hinge-quote','strip-door-hinge','forge-door-hinge-edit']){
  const f=fixture();try{
   const a=await f.consent(await f.login()),p=applyEdit({...newProject('kitchen'),pieces:[]},{op:'add',piece:{id:'private-door-hinge-server',type:'base',x:1500,z:1400,w:600,d:600,h:820,rotation:0,finish:'walnut',doorHinge:'right'}});
   const b={...body(p),scope:{allowRoomChange:true,allowRemove:true},designContext:{budgetJOD:10000,selectedComponentIndex:0}};
   f.behave('selected');const r=await f.req('/api/elka2/proposal',b,a),j=await r.json();
   assert.equal(r.status,200);assert.equal(j.remaining,2);assert.equal(f.calls.length,1);
   const context=JSON.parse(f.calls[0].payload.messages[0].content.split('\nMeasured design: ')[1]);
   assert.equal(context.layoutCandidates,undefined);assert.equal(context.pieces[0].doorHinge,'right');assert.equal(context.designContext.currentPricedScopeWithinTarget,null);
   assert.ok(!JSON.stringify(f.calls[0].payload).includes('private-door-hinge-server'));
   assert.equal(j.review.project.pieces[0].doorHinge,'right');assert.deepEqual(j.review.estimate,estimate(j.review.project));
   assert.deepEqual(approveProposal(p,j.proposal,j.review).project,j.review.project);
   f.plannerBehave(behaviour);const fail=await f.req('/api/elka2/proposal',b,a),failure=await fail.json();
   assert.equal(fail.status,503);assert.equal(failure.code,'planner_unavailable');assert.equal(failure.remaining,1);assert.equal(failure.proposal,undefined);
  }finally{f.db.close();}
 }
});
test('manual push-to-open appearance with right hinge is immutable and unquoted across synthetic authenticated Planner response',async()=>{
 for(const behaviour of ['strip-handle-system-quote','strip-handle-system','forge-handle-system-edit']){
  const f=fixture();try{
   const a=await f.consent(await f.login()),p=applyEdit({...newProject('kitchen'),pieces:[]},{op:'add',piece:{id:'private-handle-system-server',type:'base',x:1500,z:1400,w:600,d:600,h:820,rotation:0,finish:'walnut',doorHinge:'right',handleSystem:'push-to-open'}});
   const b={...body(p),scope:{allowRoomChange:true,allowRemove:true},designContext:{budgetJOD:10000,selectedComponentIndex:0}};
   f.behave('selected');const r=await f.req('/api/elka2/proposal',b,a),j=await r.json();
   assert.equal(r.status,200);assert.equal(j.remaining,2);assert.equal(f.calls.length,1);
   const context=JSON.parse(f.calls[0].payload.messages[0].content.split('\nMeasured design: ')[1]);
   assert.equal(context.layoutCandidates,undefined);assert.equal(context.pieces[0].handleSystem,'push-to-open');assert.equal(context.pieces[0].doorHinge,'right');assert.equal(context.designContext.currentPricedScopeWithinTarget,null);
   assert.ok(!JSON.stringify(f.calls[0].payload).includes('private-handle-system-server'));
   assert.equal(j.review.project.pieces[0].handleSystem,'push-to-open');assert.equal(j.review.project.pieces[0].doorHinge,'right');assert.deepEqual(j.review.estimate,estimate(j.review.project));
   assert.deepEqual(approveProposal(p,j.proposal,j.review).project,j.review.project);
   f.plannerBehave(behaviour);const fail=await f.req('/api/elka2/proposal',b,a),failure=await fail.json();
   assert.equal(fail.status,503);assert.equal(failure.code,'planner_unavailable');assert.equal(failure.remaining,1);assert.equal(failure.proposal,undefined);
  }finally{f.db.close();}
 }
});
test('optional worktop hints drop before finish hints when full payload would exceed cap',async()=>{
 for(const [n,expected] of [[65,'finish-only'],[70,'neither'],[75,'reject']]){
   const f=fixture();try{
    const a=await f.consent(await f.login()),p={...newProject('custom'),room:{w:20000,d:20000,h:3000},pieces:Array.from({length:n},(_,i)=>({id:'item-'+i,type:'base',x:i%10*1800,z:Math.floor(i/10)*1800,w:800,d:600,h:820,rotation:0,finish:'walnut',worktop:{material:'granite',thicknessMm:30}}))};
    const prompt='Keep the measured layout and lower the worktop estimate. '.repeat(30).slice(0,1199),b={...body(p),prompt,priorRequests:Array(4).fill(prompt),designContext:{budgetJOD:7000,selectedComponentIndex:0}};
    const r=await f.req('/api/elka2/proposal',b,a),j=await r.json();
    if(expected==='reject'){assert.equal(r.status,400);assert.equal(j.code,'invalid_request');assert.equal(f.calls.length,0);assert.equal((await (await f.req('/api/elka2/status',undefined,a)).json()).remaining,3);continue;}
    assert.equal(r.status,200);assert.equal(f.calls.length,1);assert.equal(j.remaining,2);
    const payload=f.calls[0].payload,context=JSON.parse(payload.messages[0].content.split('\nMeasured design: ')[1]);
    assert.equal(context.designContext.worktopCostComparison,undefined);assert.equal(!!context.designContext.finishCostComparison,expected==='finish-only');
    assert.equal(context.pieces.length,n);assert.equal(context.designContext.selectedComponent,'component-1');assert.ok(Buffer.byteLength(JSON.stringify(payload))<=48000);
   }finally{f.db.close();}
 }
});


test('actual synthetic authenticated worktop comparison resolves one exact review preserving geometry',async()=>{
 const f=fixture();try{
   const a=await f.consent(await f.login()),starter=newProject('kitchen'),id=starter.pieces[0].id,p=applyEdit(starter,{op:'update',id,patch:{worktop:{material:'granite',thicknessMm:40}}});
   const b={...body(p),prompt:'Reduce selected worktop price without changing slab thickness or layout.',designContext:{budgetJOD:5000,selectedComponentIndex:0}};
   f.behave('worktop');const r=await f.req('/api/elka2/proposal',b,a),j=await r.json();
   assert.equal(r.status,200);assert.equal(j.remaining,2);assert.equal(f.calls.length,1);
   const context=JSON.parse(f.calls[0].payload.messages[0].content.split('\nMeasured design: ')[1]);
   const row=context.designContext.worktopCostComparison.options.find(x=>x.targetMaterial==='laminate');
   assert.deepEqual(row.changes,[{component:'component-1',worktop:{material:'laminate',thicknessMm:40}}]);
   assert.deepEqual(j.review.project.room,p.room);assert.deepEqual(j.review.project.pieces.slice(1),p.pieces.slice(1));
   assert.equal(j.review.project.pieces[0].id,id);assert.deepEqual(j.review.project.pieces[0].worktop,{material:'laminate',thicknessMm:40});
   assert.equal(j.review.estimate.total,row.pricedSubtotalJOD);assert.deepEqual(j.review.estimate,estimate(j.review.project));
   assert.deepEqual(approveProposal(p,j.proposal,j.review).project,j.review.project);
 }finally{f.db.close();}
});

test('explicit adult manual-only review signs in, serves private assets, denies every AI endpoint and never reserves model quota',async()=>{
 const f=fixture();try{
   f.env.ELKA2_MANUAL_REVIEW_ENABLED='true';f.env.ELKA2_FREE_PROVIDER_ENABLED='false';
   const planner=f.env.ELKA2_PLANNER;delete f.env.ELKA2_PLANNER;delete f.env.ELKA2_MODEL;
   const operations=[],quotaBinding=f.env.ELKA2_QUOTA;
   f.env.ELKA2_QUOTA={...quotaBinding,get:(id)=>{const stub=quotaBinding.get(id);return {fetch:(url,init)=>{operations.push(new URL(url).pathname);return stub.fetch(url,init);}};}};
   const open=await f.h.fetch(new Request(ORIGIN+'/'),f.env);assert.equal(open.status,200);assert.match(await open.text(),/manual-only/);
   assert.equal((await f.req('/app.mjs')).status,401);
   assert.equal((await f.req('/api/elka2/status')).status,401);
   const signIn=await f.req('/review/login',{password:PASSWORD});assert.equal(signIn.status,200);const loginBody=await signIn.json();assert.equal(loginBody.source,'manual-review');assert.equal(loginBody.consented,false);
   const s=signIn.headers.get('Set-Cookie').split(';')[0];assert.match(signIn.headers.get('Set-Cookie'),/HttpOnly; Secure; SameSite=Strict/);
   const asset=await f.req('/app.mjs',undefined,s);assert.equal(asset.status,200);assert.equal(asset.headers.get('Set-Cookie'),null);assert.match(asset.headers.get('Cache-Control'),/no-store/);
   const st=await f.req('/api/elka2/status',undefined,s);assert.equal(st.status,200);const safe=await st.json();
   assert.equal(safe.enabled,false);assert.equal(safe.adultAuthenticated,true);assert.equal(safe.consented,false);assert.equal(safe.model,null);assert.equal(safe.remaining,null);assert.equal(safe.resetAt,null);
   const page=await f.req('/review/consent',undefined,s);assert.equal(page.status,200);const html=await page.text();assert.match(html,/Online AI is disabled/);assert.doesNotMatch(html,/I approve online AI|name="consent"/);
   for(const [url,data] of [['/api/elka2/consent',{approved:true,consent:CONSENT}],['/review/consent',{approved:true,consent:CONSENT}],['/api/elka2/proposal',body(newProject('kitchen'))]]){
     const result=await f.req(url,data,s);assert.equal(result.status,503);assert.equal((await result.json()).code,'not_configured');
   }
   assert.equal((await f.req('/api/elka2/proposal',body(newProject('kitchen')),s,{Origin:'https://wrong.example'})).status,403);
   assert.equal(f.calls.length,0);assert.equal(f.plannerCalls.length,0);assert.ok(!operations.includes('/take')&&!operations.includes('/usage'));
   // A manual cookie cannot become a consented online session on activation.
   f.env.ELKA2_MANUAL_REVIEW_ENABLED='false';f.env.ELKA2_FREE_PROVIDER_ENABLED='true';f.env.ELKA2_MODEL='@cf/zai-org/glm-4.7-flash';f.env.ELKA2_PLANNER=planner;
   assert.equal((await f.req('/api/elka2/status',undefined,s)).status,401);
   assert.equal((await f.req('/api/elka2/proposal',body(newProject('kitchen')),s)).status,401);
   assert.equal(f.calls.length,0);
 }finally{f.db.close();}
});
test('manual activation is explicit, requires adult Free approval and distinct secrets; mixed or incomplete provider mode fails closed',async()=>{
 const f=fixture();try{
   f.env.ELKA2_FREE_PROVIDER_ENABLED='false';
   assert.equal((await f.req('/review/login',{password:PASSWORD})).status,503);
   f.env.ELKA2_MANUAL_REVIEW_ENABLED='true';
   for(const [key,bad] of [['ELKA2_ADULT_APPROVED','false'],['ELKA2_FREE_PLAN_CONFIRMED','false'],['ELKA2_FREE_PROVIDER_ENABLED',undefined],['ELKA2_REVIEW_ORIGIN','https://wrong.example'],['ELKA2_SESSION_SECRET',PASSWORD],['ELKA2_RATE_LIMITER',undefined],['ELKA2_ASSETS',undefined],['ELKA2_QUOTA',undefined]]){
     const prior=f.env[key];f.env[key]=bad;assert.equal((await f.req('/review/login',{password:PASSWORD})).status,503,key);f.env[key]=prior;
   }
   f.env.ELKA2_FREE_PROVIDER_ENABLED='true';assert.equal((await f.req('/review/login',{password:PASSWORD})).status,503,'conflicting flags');
   f.env.ELKA2_MANUAL_REVIEW_ENABLED='false';delete f.env.ELKA2_PLANNER;assert.equal((await f.req('/review/login',{password:PASSWORD})).status,503,'enabled incomplete provider');
   assert.equal(f.calls.length,0);assert.equal(f.plannerCalls.length,0);
 }finally{f.db.close();}
});

test('custom rail server review preserves exact position and rejects tampering',async()=>{
 for(const behaviour of ['strip-rail-quote','strip-rail','forge-rail-edit']){
 const f=fixture();try{
 const a=await f.consent(await f.login()),p=applyEdit({...newProject('wardrobe'),pieces:[]},{op:'add',piece:{id:'private-rail-server',type:'wardrobe',x:1000,z:1000,w:1200,d:600,h:2600,rotation:0,finish:'walnut',interior:{front:'open',shelves:0,drawers:0,hanging:'long',panelMm:18},railHeightMm:1700}});
 const b={...body(p),scope:{allowRoomChange:true,allowRemove:true},designContext:{budgetJOD:7000,selectedComponentIndex:0}};f.behave('selected');let r=await f.req('/api/elka2/proposal',b,a),j=await r.json();assert.equal(r.status,200);assert.equal(j.review.project.pieces[0].railHeightMm,1700);assert.equal(j.remaining,2);assert.deepEqual(j.review.estimate,estimate(j.review.project));f.plannerBehave(behaviour);r=await f.req('/api/elka2/proposal',b,a);j=await r.json();assert.equal(r.status,503);assert.equal(j.code,'planner_unavailable');assert.equal(j.remaining,1);assert.equal(j.proposal,undefined);
 }finally{f.db.close();}
 }
});

test('qualitative advisory uses one synthetic reserved attempt and bounded follow-up without mutation',async()=>{const f=fixture();try{const a=await f.consent(await f.login()),p=newProject('kitchen'),b=body(p),rev=projectRevision(p);f.behave('advisory');const r=await f.req('/api/elka2/proposal',b,a),j=await r.json();assert.equal(r.status,200);assert.equal(j.source,'fixture');assert.equal(j.remaining,2);assert.equal(j.proposal,undefined);assert.equal(j.review,undefined);assert.equal(projectRevision(p),rev);assert.equal(f.calls.length,1);const next=await f.req('/api/elka2/proposal',{...b,advisoryContext:{request:'Why oak?',answer:j.advisory.answer}},a);assert.equal(next.status,200);assert.equal(JSON.parse(f.calls[1].payload.messages[1].content).priorAdvisory.answer,j.advisory.answer);assert.equal(f.calls.length,2);}finally{f.db.close();}});

test('authenticated wall mounting fixtures reject floating upper or reduced workspace gap, preserve exact safe finish',async()=>{for(const behaviour of ['wall-detach','wall-lower']){const f=fixture();try{const a=await f.consent(await f.login());let p={...newProject('custom'),pieces:[]};p=applyEdit(p,{op:'add',piece:{id:'base-private',type:'base',x:1000,z:0,w:600,d:600,h:820,rotation:0,finish:'oak'}});p=applyEdit(p,{op:'add',piece:{id:'wall-private',type:'wall',x:1000,z:0,w:600,d:320,y:1450,h:700,rotation:0,finish:'walnut'}});const b={...body(p),designContext:{budgetJOD:7000,selectedComponentIndex:1}};f.behave('selected');let r=await f.req('/api/elka2/proposal',b,a),j=await r.json();assert.equal(r.status,200);assert.deepEqual(j.review.estimate,estimate(j.review.project));assert.equal(j.review.project.pieces[1].z,0);assert.ok(!JSON.stringify(f.calls[0].payload).includes('wall-private'));f.behave(behaviour);r=await f.req('/api/elka2/proposal',b,a);j=await r.json();assert.equal(r.status,502);assert.equal(j.remaining,1);assert.equal(j.proposal,undefined);}finally{f.db.close();}}});

test('custom shelf thickness server preserves exact unquoted position and rejects tampering',async()=>{for(const behaviour of ['strip-shelf-thickness-quote','strip-shelf-thickness','forge-shelf-thickness-edit']){const f=fixture();try{const a=await f.consent(await f.login()),p=applyEdit({...newProject('wardrobe'),pieces:[]},{op:'add',piece:{id:'private-shelf-thickness-server',type:'wardrobe',x:1000,z:1000,w:1200,d:600,h:2600,rotation:0,finish:'walnut',interior:{front:'open',shelves:3,drawers:0,hanging:'none',panelMm:18},shelfThicknessMm:36}});const b={...body(p),scope:{allowRoomChange:true,allowRemove:true},designContext:{budgetJOD:7000,selectedComponentIndex:0}};f.behave('selected');let r=await f.req('/api/elka2/proposal',b,a),j=await r.json();assert.equal(r.status,200);assert.equal(j.review.project.pieces[0].shelfThicknessMm,36);assert.equal(j.remaining,2);assert.deepEqual(j.review.estimate,estimate(j.review.project));f.plannerBehave(behaviour);r=await f.req('/api/elka2/proposal',b,a);j=await r.json();assert.equal(r.status,503);assert.equal(j.remaining,1);assert.equal(j.proposal,undefined);}finally{f.db.close();}}});

test('authenticated return opening fixture preserves exact measured site, rejects forged edit or changed offset',async()=>{for(const behaviour of ['alter-return-opening','forge-return-opening']){const f=fixture();try{const a=await f.consent(await f.login()),p=applyEdit({...newProject('custom'),pieces:[],room:{w:6000,d:5000,h:2700,notch:{corner:'north-west',w:1600,d:1800},features:[{id:'private-inner-door',type:'door',wall:'notch-horizontal',offsetMm:100,widthMm:900,sillMm:0,heightMm:2100}]}},{op:'add',piece:{id:'base-safe',type:'base',x:2000,z:0,w:600,d:600,h:820,rotation:0,finish:'walnut'}});const b={...body(p),scope:{allowRoomChange:true,allowRemove:true},designContext:{budgetJOD:7000,selectedComponentIndex:0}};f.behave('selected');let r=await f.req('/api/elka2/proposal',b,a),j=await r.json();assert.equal(r.status,200);assert.deepEqual(j.review.project.room,p.room);assert.equal(j.remaining,2);assert.ok(!JSON.stringify(f.calls[0].payload).includes('private-inner-door'));f.plannerBehave(behaviour);r=await f.req('/api/elka2/proposal',b,a);j=await r.json();assert.equal(r.status,503);assert.equal(j.remaining,1);assert.equal(j.proposal,undefined);}finally{f.db.close();}}});

test('custom drawer openings server preserves exact unquoted position and rejects tampering',async()=>{for(const behaviour of ['strip-drawer-opening-quote','strip-drawer-opening','forge-drawer-opening-edit']){const f=fixture();try{const a=await f.consent(await f.login()),p=applyEdit({...newProject('wardrobe'),pieces:[]},{op:'add',piece:{id:'private-drawer-opening-server',type:'wardrobe',x:1000,z:1000,w:1200,d:600,h:2600,rotation:0,finish:'walnut',interior:{front:'open',shelves:3,drawers:3,hanging:'none',panelMm:18},drawerOpeningHeightsMm:[220,260,240]}});const b={...body(p),scope:{allowRoomChange:true,allowRemove:true},designContext:{budgetJOD:7000,selectedComponentIndex:0}};f.behave('selected');let r=await f.req('/api/elka2/proposal',b,a),j=await r.json();assert.equal(r.status,200);assert.deepEqual(j.review.project.pieces[0].drawerOpeningHeightsMm,[220,260,240]);assert.equal(j.remaining,2);assert.deepEqual(j.review.estimate,estimate(j.review.project));f.plannerBehave(behaviour);r=await f.req('/api/elka2/proposal',b,a);j=await r.json();assert.equal(r.status,503);assert.equal(j.remaining,1);assert.equal(j.proposal,undefined);}finally{f.db.close();}}});

test('custom partition server preserves exact unquoted position and rejects tampering',async()=>{for(const behaviour of ['strip-partition-quote','strip-partition','forge-partition-edit']){const f=fixture();try{const a=await f.consent(await f.login()),p=applyEdit({...newProject('wardrobe'),pieces:[]},{op:'add',piece:{id:'private-partition-server',type:'wardrobe',x:1000,z:1000,w:1200,d:600,h:2600,rotation:0,finish:'walnut',interior:{front:'open',shelves:3,drawers:0,hanging:'none',panelMm:18},partitionCenterMm:500}});const b={...body(p),scope:{allowRoomChange:true,allowRemove:true},designContext:{budgetJOD:7000,selectedComponentIndex:0}};f.behave('selected');let r=await f.req('/api/elka2/proposal',b,a),j=await r.json();assert.equal(r.status,200);assert.equal(j.review.project.pieces[0].partitionCenterMm,500);assert.equal(j.remaining,2);assert.deepEqual(j.review.estimate,estimate(j.review.project));f.plannerBehave(behaviour);r=await f.req('/api/elka2/proposal',b,a);j=await r.json();assert.equal(r.status,503);assert.equal(j.remaining,1);assert.equal(j.proposal,undefined);}finally{f.db.close();}}});

test('custom back thickness server preserves exact unquoted position and rejects tampering',async()=>{for(const behaviour of ['strip-back-thickness-quote','strip-back-thickness','forge-back-thickness-edit']){const f=fixture();try{const a=await f.consent(await f.login()),p=applyEdit({...newProject('wardrobe'),pieces:[]},{op:'add',piece:{id:'private-back-thickness-server',type:'wardrobe',x:1000,z:1000,w:1200,d:600,h:2600,rotation:0,finish:'walnut',interior:{front:'open',shelves:3,drawers:0,hanging:'none',panelMm:18},backThicknessMm:18}});const b={...body(p),scope:{allowRoomChange:true,allowRemove:true},designContext:{budgetJOD:7000,selectedComponentIndex:0}};f.behave('selected');let r=await f.req('/api/elka2/proposal',b,a),j=await r.json();assert.equal(r.status,200);assert.equal(j.review.project.pieces[0].backThicknessMm,18);assert.equal(j.remaining,2);assert.deepEqual(j.review.estimate,estimate(j.review.project));f.plannerBehave(behaviour);r=await f.req('/api/elka2/proposal',b,a);j=await r.json();assert.equal(r.status,503);assert.equal(j.remaining,1);assert.equal(j.proposal,undefined);}finally{f.db.close();}}});

test('custom plinth server preserves exact unquoted position and rejects tampering',async()=>{for(const behaviour of ['strip-plinth-quote','strip-plinth','forge-plinth-edit']){const f=fixture();try{const a=await f.consent(await f.login()),p=applyEdit({...newProject('kitchen'),pieces:[]},{op:'add',piece:{id:'private-plinth-server',type:'drawer',x:1000,z:1000,w:800,d:600,h:820,rotation:0,finish:'walnut',plinthHeightMm:100}});const b={...body(p),scope:{allowRoomChange:true,allowRemove:true},designContext:{budgetJOD:7000,selectedComponentIndex:0}};f.behave('selected');let r=await f.req('/api/elka2/proposal',b,a),j=await r.json();assert.equal(r.status,200);assert.equal(j.review.project.pieces[0].plinthHeightMm,100);assert.equal(j.remaining,2);assert.deepEqual(j.review.estimate,estimate(j.review.project));f.plannerBehave(behaviour);r=await f.req('/api/elka2/proposal',b,a);j=await r.json();assert.equal(r.status,503);assert.equal(j.remaining,1);assert.equal(j.proposal,undefined);}finally{f.db.close();}}});

test('manual cladding synthetic authenticated server preserves exact excluded scope and rejects tampering',async()=>{for(const behaviour of ['strip-cladding-quote','strip-cladding','forge-cladding-edit']){const f=fixture();try{const a=await f.consent(await f.login()),base=applyEdit({...newProject('kitchen'),pieces:[]},{op:'add',piece:{id:'private-base',type:'base',x:1000,z:1000,w:600,d:600,h:820,rotation:0,finish:'walnut'}}),p=applyEdit(base,{op:'add',piece:{id:'private-clad',type:'wall-cladding',x:1000,z:0,w:1200,d:40,h:2400,rotation:0,finish:'walnut'}});const b={...body(p),scope:{allowRoomChange:true,allowRemove:true},designContext:{budgetJOD:7000,selectedComponentIndex:0}};f.behave('selected');let r=await f.req('/api/elka2/proposal',b,a),j=await r.json();assert.equal(r.status,200);assert.deepEqual(j.review.project.pieces[1],p.pieces[1]);assert.equal(j.remaining,2);assert.deepEqual(j.review.estimate,estimate(j.review.project));f.plannerBehave(behaviour);r=await f.req('/api/elka2/proposal',b,a);j=await r.json();assert.equal(r.status,503);assert.equal(j.remaining,1);assert.equal(j.proposal,undefined);}finally{f.db.close();}}});

test('manual float synthetic authenticated server preserves exact excluded scope and rejects tampering',async()=>{for(const behaviour of ['strip-float-quote','strip-float','forge-float-edit']){const f=fixture();try{const a=await f.consent(await f.login()),base=applyEdit({...newProject('kitchen'),pieces:[]},{op:'add',piece:{id:'private-base',type:'base',x:3200,z:1200,w:600,d:600,h:820,rotation:0,finish:'walnut'}}),p=applyEdit(base,{op:'add',piece:{id:'private-clad',type:'floating-media',x:1000,z:0,w:1800,d:450,h:400,y:250,rotation:0,finish:'walnut'}});const b={...body(p),scope:{allowRoomChange:true,allowRemove:true},designContext:{budgetJOD:7000,selectedComponentIndex:0}};f.behave('selected');let r=await f.req('/api/elka2/proposal',b,a),j=await r.json();assert.equal(r.status,200);assert.deepEqual(j.review.project.pieces[1],p.pieces[1]);assert.equal(j.remaining,2);assert.deepEqual(j.review.estimate,estimate(j.review.project));f.plannerBehave(behaviour);r=await f.req('/api/elka2/proposal',b,a);j=await r.json();assert.equal(r.status,503);assert.equal(j.remaining,1);assert.equal(j.proposal,undefined);}finally{f.db.close();}}});

test('manual dressing island synthetic authenticated server preserves exact excluded scope and rejects tampering',async()=>{for(const behaviour of ['strip-dressing-island-quote','strip-dressing-island','forge-dressing-island-edit']){const f=fixture();try{const a=await f.consent(await f.login()),base=applyEdit({...newProject('kitchen'),pieces:[]},{op:'add',piece:{id:'private-base',type:'base',x:0,z:1200,w:600,d:600,h:820,rotation:0,finish:'walnut'}}),p=applyEdit(base,{op:'add',piece:{id:'private-clad',type:'dressing-island',x:1800,z:1650,w:1200,d:700,h:850,rotation:0,finish:'walnut'}});const b={...body(p),scope:{allowRoomChange:true,allowRemove:true},designContext:{budgetJOD:7000,selectedComponentIndex:0}};f.behave('selected');let r=await f.req('/api/elka2/proposal',b,a),j=await r.json();assert.equal(r.status,200);assert.deepEqual(j.review.project.pieces[1],p.pieces[1]);assert.equal(j.remaining,2);assert.deepEqual(j.review.estimate,estimate(j.review.project));f.plannerBehave(behaviour);r=await f.req('/api/elka2/proposal',b,a);j=await r.json();assert.equal(r.status,503);assert.equal(j.remaining,1);assert.equal(j.proposal,undefined);}finally{f.db.close();}}});

test('manual shoe storage synthetic authenticated server preserves exact excluded scope and rejects tampering',async()=>{for(const behaviour of ['strip-shoe-storage-quote','strip-shoe-storage','forge-shoe-storage-edit']){const f=fixture();try{const a=await f.consent(await f.login()),base=applyEdit({...newProject('kitchen'),pieces:[]},{op:'add',piece:{id:'private-base',type:'base',x:3200,z:1200,w:600,d:600,h:820,rotation:0,finish:'walnut'}}),p=applyEdit(base,{op:'add',piece:{id:'private-clad',type:'shoe-storage',x:1000,z:0,w:1000,d:350,h:1200,rotation:0,finish:'walnut'}});const b={...body(p),scope:{allowRoomChange:true,allowRemove:true},designContext:{budgetJOD:7000,selectedComponentIndex:0}};f.behave('selected');let r=await f.req('/api/elka2/proposal',b,a),j=await r.json();assert.equal(r.status,200);assert.deepEqual(j.review.project.pieces[1],p.pieces[1]);assert.equal(j.remaining,2);assert.deepEqual(j.review.estimate,estimate(j.review.project));f.plannerBehave(behaviour);r=await f.req('/api/elka2/proposal',b,a);j=await r.json();assert.equal(r.status,503);assert.equal(j.remaining,1);assert.equal(j.proposal,undefined);}finally{f.db.close();}}});

test('authenticated synthetic measured cooktop placement rejects forged window adjacency after one attempt',async()=>{const f=fixture();try{const a=await f.consent(await f.login()),p=applyEdit({...newProject('kitchen'),pieces:[],room:{w:5000,d:4000,h:2700,features:[{id:'private-window',type:'window',wall:'north',offsetMm:1000,widthMm:1000,sillMm:950,heightMm:1250}]}},{op:'add',piece:{id:'private-hob',type:'hob-base',x:0,z:0,w:800,d:600,h:820,rotation:0,finish:'walnut'}});const b={...body(p),scope:{allowRoomChange:true,allowRemove:true},designContext:{budgetJOD:7000,selectedComponentIndex:0}};f.behave('selected');let r=await f.req('/api/elka2/proposal',b,a),j=await r.json();assert.equal(r.status,200);assert.equal(j.review.project.pieces[0].x,0);assert.equal(j.remaining,2);f.plannerBehave('forge-hob-window');r=await f.req('/api/elka2/proposal',b,a);j=await r.json();assert.equal(r.status,503);assert.equal(j.remaining,1);assert.equal(j.proposal,undefined);}finally{f.db.close();}});

test('manual blind corner synthetic authenticated server preserves exact excluded scope and rejects tampering',async()=>{for(const behaviour of ['strip-blind-corner-base-quote','strip-blind-corner-base','forge-blind-corner-base-edit']){const f=fixture();try{const a=await f.consent(await f.login()),base=applyEdit({...newProject('kitchen'),pieces:[]},{op:'add',piece:{id:'private-base',type:'base',x:3200,z:1200,w:600,d:600,h:820,rotation:0,finish:'walnut'}}),p=applyEdit(base,{op:'add',piece:{id:'private-clad',type:'blind-corner-base',x:0,z:0,w:1100,d:600,h:820,rotation:0,finish:'walnut'}});const b={...body(p),scope:{allowRoomChange:true,allowRemove:true},designContext:{budgetJOD:7000,selectedComponentIndex:0}};f.behave('selected');let r=await f.req('/api/elka2/proposal',b,a),j=await r.json();assert.equal(r.status,200);assert.deepEqual(j.review.project.pieces[1],p.pieces[1]);assert.equal(j.remaining,2);assert.deepEqual(j.review.estimate,estimate(j.review.project));f.plannerBehave(behaviour);r=await f.req('/api/elka2/proposal',b,a);j=await r.json();assert.equal(r.status,503);assert.equal(j.remaining,1);assert.equal(j.proposal,undefined);}finally{f.db.close();}}});

test('manual room divider synthetic authenticated server preserves exact excluded scope and rejects tampering',async()=>{for(const behaviour of ['strip-room-divider-quote','strip-room-divider','forge-room-divider-edit']){const f=fixture();try{const a=await f.consent(await f.login()),base=applyEdit({...newProject('kitchen'),pieces:[]},{op:'add',piece:{id:'private-base',type:'base',x:3200,z:1200,w:600,d:600,h:820,rotation:0,finish:'walnut'}}),p=applyEdit(base,{op:'add',piece:{id:'private-divider',type:'room-divider',x:0,z:1000,w:1600,d:400,h:1800,rotation:0,finish:'walnut'}});const b={...body(p),scope:{allowRoomChange:true,allowRemove:true},designContext:{budgetJOD:7000,selectedComponentIndex:0}};f.behave('selected');let r=await f.req('/api/elka2/proposal',b,a),j=await r.json();assert.equal(r.status,200);assert.deepEqual(j.review.project.pieces[1],p.pieces[1]);assert.equal(j.remaining,2);assert.deepEqual(j.review.estimate,estimate(j.review.project));f.plannerBehave(behaviour);r=await f.req('/api/elka2/proposal',b,a);j=await r.json();assert.equal(r.status,503,behaviour);assert.equal(j.remaining,1);assert.equal(j.proposal,undefined);}finally{f.db.close();}}});

test('manual platform bed synthetic authenticated server preserves exact excluded scope and rejects tampering',async()=>{for(const behaviour of ['strip-platform-bed-quote','strip-platform-bed','forge-platform-bed-edit']){const f=fixture();try{const a=await f.consent(await f.login()),base=applyEdit({...newProject('kitchen'),pieces:[]},{op:'add',piece:{id:'private-base',type:'base',x:3200,z:1200,w:600,d:600,h:820,rotation:0,finish:'walnut'}}),p=applyEdit(base,{op:'add',piece:{id:'private-platform',type:'platform-bed',x:0,z:0,w:1900,d:2100,h:520,rotation:0,finish:'walnut'}});const b={...body(p),scope:{allowRoomChange:true,allowRemove:true},designContext:{budgetJOD:7000,selectedComponentIndex:0}};f.behave('selected');let r=await f.req('/api/elka2/proposal',b,a),j=await r.json();assert.equal(r.status,200);assert.deepEqual(j.review.project.pieces[1],p.pieces[1]);assert.equal(j.remaining,2);assert.deepEqual(j.review.estimate,estimate(j.review.project));f.plannerBehave(behaviour);r=await f.req('/api/elka2/proposal',b,a);j=await r.json();assert.equal(r.status,503,behaviour);assert.equal(j.remaining,1);assert.equal(j.proposal,undefined);}finally{f.db.close();}}});

test('GPT-OSS candidate is offline fixture only, one Chat Completions call with exact approved schema and canonical multi-turn edits',async()=>{
 const f=fixture();try{
  f.env.ELKA2_MODEL='@cf/openai/gpt-oss-120b';
  assert.equal((await f.req('/api/elka2/status',undefined)).status,503);
  f.env.ELKA2_GPT_OSS_OFFLINE_FIXTURE='true';
  let forbiddenCalls=0;
  const request=new Request(ORIGIN+'/api/elka2/status',{headers:{Origin:ORIGIN,'Sec-Fetch-Site':'same-origin'}});
  assert.equal((await worker.fetch(request,{...f.env,ELKA2_AI:{run(){forbiddenCalls++;throw Error('must not contact');}}})).status,503);
  assert.equal(forbiddenCalls,0);
  const p={...newProject('kitchen'),pieces:[]},b={...body(p),scope:{allowRoomChange:false,allowRemove:true},prompt:'Plan a complete kitchen.'},rev=projectRevision(p);
  const login=await f.login();assert.equal((await f.req('/api/elka2/proposal',b,login)).status,403);assert.equal(f.calls.length,0);
  const a=await f.consent(login);f.behave('layout');
  let r=await f.req('/api/elka2/proposal',b,a),j=await r.json();assert.equal(r.status,200,JSON.stringify(j));assert.equal(j.source,'fixture');assert.equal(j.remaining,2);assert.equal(f.calls.length,1);assert.equal(projectRevision(p),rev);
  const sent=f.calls[0].payload.messages[0].content;
  assert.match(sent,/ELKA reference knowledge/);
  assert.match(sent,/elka-offline-design-knowledge\/1 \| kitchen/);
  assert.match(sent,/\[management-required\] factory-gate/);
  assert.match(sent,/kitchen-zones/);
  const measured=JSON.parse(sent.split('\nMeasured design: ')[1]);
  assert.equal(measured.kind,'kitchen');assert.deepEqual(measured.room,{...p.room,features:[]});
  const q=approveProposal(p,j.proposal,j.review).project;
  assert.ok(q.pieces.length>=4);assert.deepEqual(j.review.estimate,estimate(q));
  f.behave('valid');r=await f.req('/api/elka2/proposal',{...body(q),prompt:'Change the first cabinet to white.'},a);j=await r.json();
  assert.equal(r.status,200,JSON.stringify(j));assert.equal(j.remaining,1);assert.equal(f.calls.length,2);const next=approveProposal(q,j.proposal,j.review).project;assert.equal(next.pieces[0].finish,'white');assert.deepEqual(j.review.estimate,estimate(next));
  const renewed=await f.consent(await f.login());f.behave('bad');r=await f.req('/api/elka2/proposal',body(next),renewed);j=await r.json();assert.equal(r.status,502);assert.equal(j.remaining,0);assert.equal(f.calls.length,3);assert.equal(j.proposal,undefined);
  assert.equal((await f.req('/api/elka2/proposal',body(next),renewed)).status,429);assert.equal(f.calls.length,3);
 }finally{f.db.close();}
});


test('GPT-OSS fixture retrieves bounded Arabic wardrobe guidance without copying customer data, and the canonical quote remains authoritative',async()=>{
 const f=fixture();try{
  f.env.ELKA2_MODEL='@cf/openai/gpt-oss-120b';f.env.ELKA2_GPT_OSS_OFFLINE_FIXTURE='true';
  const a=await f.consent(await f.login()),p={...newProject('wardrobe'),name:'PRIVATE-project-sentinel'};
  const rev=projectRevision(p);
  const r=await f.req('/api/elka2/proposal',{...body(p),prompt:'غيّر لون الخزانة إلى الأبيض، حافظ على الرفوف والتخزين.',designContext:{budgetJOD:6000,selectedComponentIndex:0}},a);
  assert.equal(r.status,200,await r.clone().text());const j=await r.json(),sent=f.calls[0].payload.messages[0].content;
  assert.match(sent,/elka-offline-design-knowledge\/1 \| wardrobe/);assert.match(sent,/التخزين/);assert.match(sent,/wardrobe-organization/);
  assert.equal(sent.includes('PRIVATE-project-sentinel'),false);
  assert.ok(Buffer.byteLength(JSON.stringify(f.calls[0].payload))<=48000);
  const measured=JSON.parse(sent.split('\nMeasured design: ')[1]);
  assert.deepEqual(measured.room,{...p.room,features:[]});assert.equal(measured.designContext.targetBudgetJOD,6000);
  assert.equal(projectRevision(p),rev);
  const next=approveProposal(p,j.proposal,j.review).project;
  assert.equal(next.pieces[0].finish,'white');assert.deepEqual(next.pieces.slice(1),p.pieces.slice(1));
  assert.deepEqual(j.review.estimate,estimate(next));
 }finally{f.db.close();}
});

test('GPT-OSS fixture removes knowledge whole before quota if a larger measured request needs the wire budget',async()=>{
 const f=fixture();try{
  f.env.ELKA2_MODEL='@cf/openai/gpt-oss-120b';f.env.ELKA2_GPT_OSS_OFFLINE_FIXTURE='true';
  const a=await f.consent(await f.login()),base=newProject('wardrobe').pieces[0],p={id:'fixture',name:'Fixture',kind:'custom',room:{w:20000,d:20000,h:3000},pieces:Array.from({length:75},(_,i)=>({...base,id:'fixture-'+i,x:(i%10)*1800,z:Math.floor(i/10)*1800}))},focus={budgetJOD:7000,selectedComponentIndex:0};
  const text='Preserve the measured layout and improve the finish. '.repeat(30).slice(0,1199);
  const r=await f.req('/api/elka2/proposal',{...body(p),prompt:text,priorRequests:Array(4).fill(text),designContext:focus,clarificationContext:{request:'Keep measured openings and storage. '.repeat(30).slice(0,799),question:'Should the cabinet finish become oak?'}},a);
  assert.equal(r.status,200,await r.clone().text());const j=await r.json(),payload=f.calls[0].payload,content=payload.messages[0].content;
  assert.doesNotMatch(content,/ELKA reference knowledge/);
  const measured=JSON.parse(content.split('\nMeasured design: ')[1]);
  assert.equal(measured.pieces.length,75);assert.equal(measured.designContext.selectedComponent,'component-1');assert.equal(measured.designContext.targetBudgetJOD,7000);
  assert.equal(f.calls.length,1);assert.equal(j.remaining,2);assert.ok(Buffer.byteLength(JSON.stringify(payload))<=48000);assert.deepEqual(j.review.estimate,estimate(j.review.project));
 }finally{f.db.close();}
});

test('isolated GPT compatibility mode accepts one fixed synthetic finish edit only; disabled default/auth/consent/atomic lifetime cap',async()=>{
 const f=fixture();try{
  const origin='https://elka2-ai-review.talia-kasissieh.workers.dev',model='@cf/openai/gpt-oss-120b',calls=[];
  const env={...f.env,ELKA2_REVIEW_ORIGIN:origin,ELKA2_MODEL:model,ELKA2_FREE_PROVIDER_ENABLED:'false',ELKA2_MANUAL_REVIEW_ENABLED:'false',ELKA2_QWEN_BENCHMARK_APPROVED:'false',ELKA2_GPT_OSS_COMPATIBILITY_APPROVED:'true',ELKA2_AI:{async run(name,payload){calls.push({name,payload});assert.equal(name,model);assert.equal(payload.tools.length,1);assert.equal(payload.tools[0].name,'propose_design');assert.equal(payload.store,false);assert.equal(payload.parallel_tool_calls,false);assert.equal(payload.max_output_tokens,1800);assert.deepEqual(payload.tool_choice,{type:'function',name:'propose_design'});assert.ok(!JSON.stringify(payload).includes(PASSWORD));return {model,status:'completed',usage:{input_tokens:1000,output_tokens:60,total_tokens:1060},output:[{type:'reasoning',ignored:'PRIVATE REASONING'},{type:'function_call',name:'propose_design',status:'completed',call_id:'synthetic-test',arguments:JSON.stringify({edits:[{op:'update',id:'component-1',patch:{finish:'oak'}}],explanation:'Oak creates a warm character.'})}]};}}};
  const req=(path,body,cookie='',override={},form=false)=>worker.fetch(new Request(origin+path,{method:body===undefined?'GET':'POST',headers:{Origin:origin,'Sec-Fetch-Site':'same-origin','CF-Connecting-IP':'203.0.113.7',...(cookie?{Cookie:cookie}:{}),...(body===undefined?{}:{'Content-Type':form?'application/x-www-form-urlencoded':'application/json'})},...(body===undefined?{}:{body:form?new URLSearchParams(body):JSON.stringify(body)})}),{...env,...override});
  for(const patch of [{ELKA2_GPT_OSS_COMPATIBILITY_APPROVED:'false'},{ELKA2_GPT_OSS_COMPATIBILITY_APPROVED:true},{ELKA2_ADULT_APPROVED:'false'},{ELKA2_FREE_PLAN_CONFIRMED:'false'},{ELKA2_FREE_PROVIDER_ENABLED:'true'},{ELKA2_MANUAL_REVIEW_ENABLED:'true'},{ELKA2_QWEN_BENCHMARK_APPROVED:'true'},{ELKA2_REVIEW_ORIGIN:ORIGIN}])assert.equal((await req('/api/elka2/status',undefined,'',patch)).status,503);
  assert.equal((await req('/review/gpt-compatibility',{confirmed:'true'},'',{},true)).status,401);
  const login=async()=>{const r=await req('/review/login',{password:PASSWORD});assert.equal(r.status,200);return r.headers.get('set-cookie').split(';')[0];};
  const consent=async(cookie)=>{const r=await req('/api/elka2/consent',{approved:true,consent:CONSENT},cookie);assert.equal(r.status,200);return r.headers.get('set-cookie').split(';')[0];};
  const s=await login();assert.equal((await req('/review/gpt-compatibility',{confirmed:'true'},s,{},true)).status,403);
  const a=await consent(s);assert.equal((await req('/api/elka2/proposal',body(newProject('kitchen')),a)).status,503);
  assert.equal((await req('/review/gpt-compatibility',{confirmed:'true',prompt:'private data'},a,{},true)).status,400);assert.equal(calls.length,0);
  const attempts=await Promise.all([req('/review/gpt-compatibility',{confirmed:'true'},a,{},true),req('/review/gpt-compatibility',{confirmed:'true'},a,{},true)]);assert.deepEqual(attempts.map(r=>r.status).sort(),[303,303]);assert.equal(calls.length,0);assert.equal(f.alarmCount(),1);assert.match(await (await req('/',undefined,a)).text(),/Working…/);assert.equal((await req('/review/gpt-result',undefined,a)).status,409);f.ledger.env=env;await f.ledger.alarm();await f.ledger.alarm();assert.equal(calls.length,1);const marker=f.db.prepare('SELECT count,expires FROM counters WHERE key=?').get('gpt-compatibility-once');assert.equal(marker.count,1);assert.equal(marker.expires,Number.MAX_SAFE_INTEGER);
  const j=await (await req('/review/gpt-result',undefined,a)).json();assert.equal(j.accepted,true);assert.equal(j.synthetic,true);assert.equal(j.remaining,0);assert.equal(j.review.project.pieces[0].finish,'oak');assert.deepEqual(j.review.estimate,estimate(j.review.project));assert.ok(!JSON.stringify(j).includes('PRIVATE REASONING'));
  const renewed=await consent(await login());assert.equal((await req('/review/gpt-compatibility',{confirmed:'true'},renewed,{},true)).status,303);assert.equal(calls.length,1);assert.equal(f.alarmCount(),1);assert.equal((await req('/review/gpt-result',undefined,renewed)).status,200);assert.equal((await req('/review/gpt-result',undefined,'')).status,401);
 }finally{f.db.close();}
});

test('GPT compatibility failed response consumes the sole reservation; capped usage, refusal, unsupported or forged call fail closed',async()=>{for(const mode of ['oversized','wrong-model','multiple','wrong-edit','incomplete','refused','paid']){
 const f=fixture();try{
  const origin='https://elka2-ai-review.talia-kasissieh.workers.dev',model='@cf/openai/gpt-oss-120b';let calls=0;
  const env={...f.env,ELKA2_REVIEW_ORIGIN:origin,ELKA2_MODEL:model,ELKA2_FREE_PROVIDER_ENABLED:'false',ELKA2_MANUAL_REVIEW_ENABLED:'false',ELKA2_QWEN_BENCHMARK_APPROVED:'false',ELKA2_GPT_OSS_COMPATIBILITY_APPROVED:'true',ELKA2_AI:{async run(){calls++;if(mode==='paid')throw Object.assign(Error('SECRET PROVIDER ERROR'),{code:'5035'});const call={type:'function_call',name:'propose_design',status:'completed',call_id:'test',arguments:JSON.stringify({edits:[{op:'update',id:'component-1',patch:{finish:mode==='wrong-edit'?'white':'oak'}}],explanation:'Oak creates a warm character.'})};return {model:mode==='wrong-model'?'other':model,status:mode==='incomplete'?'incomplete':'completed',usage:{input_tokens:100,output_tokens:mode==='oversized'?1801:50,total_tokens:mode==='oversized'?1901:150},output:mode==='multiple'?[call,call]:mode==='refused'?[{type:'message',content:[{type:'refusal'}]}]:[call]};}}};
  const req=(path,body,cookie='',form=false)=>worker.fetch(new Request(origin+path,{method:body===undefined?'GET':'POST',headers:{Origin:origin,'Sec-Fetch-Site':'same-origin','CF-Connecting-IP':'203.0.113.7',...(cookie?{Cookie:cookie}:{}),'Content-Type':form?'application/x-www-form-urlencoded':'application/json'},...(body===undefined?{}:{body:form?new URLSearchParams(body):JSON.stringify(body)})}),env);
  const login=await req('/review/login',{password:PASSWORD}),s=login.headers.get('set-cookie').split(';')[0],consent=await req('/api/elka2/consent',{approved:true,consent:CONSENT},s),a=consent.headers.get('set-cookie').split(';')[0];
  assert.equal((await req('/review/gpt-compatibility',{confirmed:'true'},a,true)).status,303);f.ledger.env=env;await f.ledger.alarm();const r=await req('/review/gpt-result',undefined,a),j=await r.json();assert.equal(r.status,mode==='paid'?503:mode==='refused'?422:502,mode);assert.equal(j.remaining,0);assert.ok(!JSON.stringify(j).includes('SECRET PROVIDER ERROR'));assert.equal(j.proposal,undefined);assert.equal(calls,1);
  assert.equal((await req('/review/gpt-compatibility',{confirmed:'true'},a,true)).status,303);await f.ledger.alarm();assert.equal(calls,1);
 }finally{f.db.close();}
}});
test('queued GPT job refuses inference when adult mode is disabled before the alarm; repeated alarms never retry',async()=>{
 const f=fixture();try{
  let calls=0;f.ledger.env={...f.env,ELKA2_GPT_OSS_COMPATIBILITY_APPROVED:'false',ELKA2_AI:{async run(){calls++;throw Error('must not run');}}};
  const session='00000000-0000-0000-0000-000000000001',visitor='0123456789abcdef01234567';
  const r=await f.ledger.fetch(new Request('https://quota.internal/take-gpt-compatibility',{method:'POST',body:JSON.stringify({session,visitor})}));
  assert.equal((await r.json()).allowed,true);assert.equal(f.alarmCount(),1);
  await f.ledger.alarm();await f.ledger.alarm();
  assert.equal(calls,0);assert.equal(f.ledger.job().state,'complete');assert.equal(f.ledger.job().result.code,'not_configured');
  assert.equal(f.db.prepare('SELECT count FROM counters WHERE key=?').get('gpt-compatibility-once').count,1);
 }finally{f.db.close();}
});
test('previously consumed GPT test stays unavailable after result recovery upgrade',async()=>{
 const f=fixture();try{
  f.db.prepare('INSERT INTO counters VALUES (?,?,?)').run('gpt-compatibility-once',Number.MAX_SAFE_INTEGER,1);
  const session='00000000-0000-0000-0000-000000000001',visitor='0123456789abcdef01234567';
  const r=await f.ledger.fetch(new Request('https://quota.internal/take-gpt-compatibility',{method:'POST',body:JSON.stringify({session,visitor})}));
  assert.equal((await r.json()).allowed,false);assert.equal(f.alarmCount(),0);assert.equal(f.ledger.job(),null);
  assert.equal(f.db.prepare('SELECT count FROM counters WHERE key=?').get('gpt-compatibility-once').count,1);
 }finally{f.db.close();}
});
test('real isolated Wrangler manifest is byte-identical to example and all activation flags remain false',()=>{const a=readFileSync(new URL('./wrangler.toml',import.meta.url),'utf8'),b=readFileSync(new URL('./wrangler.elka2-review.toml.example',import.meta.url),'utf8');assert.equal(a,b);for(const key of ['ELKA2_ADULT_APPROVED','ELKA2_FREE_PROVIDER_ENABLED','ELKA2_MANUAL_REVIEW_ENABLED','ELKA2_FREE_PLAN_CONFIRMED','ELKA2_QWEN_BENCHMARK_APPROVED','ELKA2_GPT_OSS_COMPATIBILITY_APPROVED','ELKA2_GPT_NATIVE_REVIEW_APPROVED','ELKA2_GPT_STUDIO_APPROVED'])assert.match(a,new RegExp('^'+key+' = "false"$','m'));assert.match(a,/name = "elka2-ai-review"/);assert.match(a,/run_worker_first = true/);assert.match(a,/preview_urls = false/);});
const nativeOrigin='https://elka2-ai-review.talia-kasissieh.workers.dev',nativeModel='@cf/openai/gpt-oss-120b';
const nativeArgs={edits:[{op:'update',id:'component-2',patch:{finish:'charcoal'}}],explanation:'A dark accent balances the warm oak.'};
const nativeRaw=()=>({model:nativeModel,choices:[{index:0,message:{role:'assistant',content:JSON.stringify(nativeArgs),reasoning_content:'PRIVATE REASONING'},finish_reason:'stop'}],usage:{prompt_tokens:1200,completion_tokens:70,total_tokens:1270}});
function nativeEnv(f,run){return {...f.env,ELKA2_REVIEW_ORIGIN:nativeOrigin,ELKA2_MODEL:nativeModel,ELKA2_FREE_PROVIDER_ENABLED:'false',ELKA2_MANUAL_REVIEW_ENABLED:'false',ELKA2_QWEN_BENCHMARK_APPROVED:'false',ELKA2_GPT_OSS_COMPATIBILITY_APPROVED:'false',ELKA2_GPT_NATIVE_REVIEW_APPROVED:'true',ELKA2_AI:{run}};}
function nativeRequest(env){
 return (path,body,cookie='',override={},form=false)=>worker.fetch(new Request(nativeOrigin+path,{method:body===undefined?'GET':'POST',headers:{Origin:nativeOrigin,'Sec-Fetch-Site':'same-origin','CF-Connecting-IP':'203.0.113.19',...(cookie?{Cookie:cookie}:{}),...(body===undefined?{}:{'Content-Type':form?'application/x-www-form-urlencoded':'application/json'})},...(body===undefined?{}:{body:form?new URLSearchParams(body):JSON.stringify(body)})}),{...env,...override});
}
async function nativeLogin(req,override={}){const r=await req('/review/login',{password:PASSWORD},'',override);assert.equal(r.status,200);return r.headers.get('set-cookie').split(';')[0];}
async function nativeConsent(req,cookie){const r=await req('/api/elka2/consent',{approved:true,consent:NATIVE_CONSENT},cookie);assert.equal(r.status,200);return r.headers.get('set-cookie').split(';')[0];}
test('native living-room review is disabled unless distinct adult/free/native gates and exclusive mode are enabled',async()=>{
 const f=fixture();try{
  let callCount=0;const env=nativeEnv(f,async()=>{callCount++;return nativeRaw();}),req=nativeRequest(env);
  for(const override of [{ELKA2_GPT_NATIVE_REVIEW_APPROVED:'false'},{ELKA2_GPT_NATIVE_REVIEW_APPROVED:true},{ELKA2_GPT_OSS_COMPATIBILITY_APPROVED:'true'},{ELKA2_ADULT_APPROVED:'false'},{ELKA2_FREE_PLAN_CONFIRMED:'false'},{ELKA2_FREE_PROVIDER_ENABLED:'true'},{ELKA2_MANUAL_REVIEW_ENABLED:'true'},{ELKA2_QWEN_BENCHMARK_APPROVED:'true'},{ELKA2_MODEL:'other'},{ELKA2_REVIEW_PASSWORD:'short'}])assert.equal((await req('/',undefined,'',override)).status,503);
  assert.equal((await req('/review/gpt-native',{confirmed:'true'},'',{},true)).status,401);
  const old=await nativeLogin(req,{ELKA2_GPT_NATIVE_REVIEW_APPROVED:'false',ELKA2_GPT_OSS_COMPATIBILITY_APPROVED:'true'});
  assert.equal((await req('/review/gpt-native',{confirmed:'true'},old,{},true)).status,401);
  const s=await nativeLogin(req);assert.equal((await req('/review/gpt-native',{confirmed:'true'},s,{},true)).status,403);
  assert.equal((await req('/api/elka2/consent',{approved:true,consent:CONSENT},s)).status,403);
  const a=await nativeConsent(req,s);
  assert.equal((await req('/api/elka2/proposal',body(newProject('kitchen')),a)).status,503);
  assert.equal((await req('/review/gpt-compatibility',{confirmed:'true'},a,{},true)).status,503);
  assert.equal((await req('/review/gpt-result',undefined,a)).status,404);
  assert.equal((await req('/review/gpt-native',{confirmed:'true',prompt:'private data'},a,{},true)).status,400);
  assert.match(await (await req('/',undefined,a)).text(),/living-room material coordination review/);assert.equal(callCount,0);
 }finally{f.db.close();}
});
test('different native design decision uses same daily ledger, preserves old spent marker and saves one validated result',async()=>{
 const f=fixture();try{
  const now=Date.now(),day=Math.floor(now/86400000),old={key:'gpt-compatibility-once',expires:Number.MAX_SAFE_INTEGER,count:1};
  f.db.prepare('INSERT INTO counters VALUES (?,?,?)').run(old.key,old.expires,old.count);
  f.db.prepare('INSERT INTO counters VALUES (?,?,?)').run('day:'+day,(day+1)*86400000,1);
  const calls=[],env=nativeEnv(f,async(name,payload)=>{calls.push({name,payload});assert.equal(name,nativeModel);assert.equal(payload.max_tokens,1024);assert.equal(payload.stream,false);assert.ok(!JSON.stringify(payload).includes(PASSWORD));assert.ok(!('tools' in payload));return {...nativeRaw(),reasoning:'PRIVATE REASONING'};}),req=nativeRequest(env);
  const a=await nativeConsent(req,await nativeLogin(req));
  const attempts=await Promise.all([req('/review/gpt-native',{confirmed:'true'},a,{},true),req('/review/gpt-native',{confirmed:'true'},a,{},true)]);
  assert.deepEqual(attempts.map(r=>r.status),[303,303]);assert.equal(f.alarmCount(),1);assert.equal(calls.length,0);
  assert.match(await (await req('/',undefined,a)).text(),/Working/);assert.equal((await req('/review/gpt-native-result',undefined,a)).status,409);
  f.ledger.env=env;await f.ledger.alarm();await f.ledger.alarm();assert.equal(calls.length,1);
  const result=await req('/review/gpt-native-result',undefined,a),j=await result.json();assert.equal(result.status,200);assert.equal(j.accepted,true);assert.equal(j.providerModelReported,true);assert.equal(j.configuredModel,nativeModel);assert.equal(j.review.project.pieces[1].finish,'charcoal');assert.deepEqual(j.review.estimate,estimate(j.review.project));assert.ok(!JSON.stringify(j).includes('PRIVATE REASONING'));
  assert.equal(f.db.prepare('SELECT count FROM counters WHERE key=?').get('day:'+day).count,2);
  assert.deepEqual({...f.db.prepare('SELECT key,expires,count FROM counters WHERE key=?').get(old.key)},old);
  assert.equal(f.db.prepare('SELECT count FROM counters WHERE key=?').get('gpt-native-living-review-once').count,1);
  assert.equal(f.db.prepare('SELECT state FROM gpt_review WHERE id=1').get(),undefined);
  const renewed=await nativeConsent(req,await nativeLogin(req));assert.equal((await req('/review/gpt-native',{confirmed:'true'},renewed,{},true)).status,303);await f.ledger.alarm();assert.equal(calls.length,1);assert.equal((await req('/review/gpt-native-result',undefined,renewed)).status,200);
  assert.equal((await req('/review/gpt-native-result',undefined,'')).status,401);
 }finally{f.db.close();}
});
test('native review still rejects exhausted shared daily budget and does not create its reservation',async()=>{
 const f=fixture();try{
  let calls=0;const env=nativeEnv(f,async()=>{calls++;return nativeRaw();}),req=nativeRequest(env),day=Math.floor(Date.now()/86400000);
  f.db.prepare('INSERT INTO counters VALUES (?,?,?)').run('day:'+day,(day+1)*86400000,3);
  const a=await nativeConsent(req,await nativeLogin(req));
  assert.equal((await req('/review/gpt-native',{confirmed:'true'},a,{},true)).status,303);
  assert.equal(f.alarmCount(),0);assert.equal(f.db.prepare('SELECT count FROM counters WHERE key=?').get('gpt-native-living-review-once'),undefined);
  f.ledger.env=env;await f.ledger.alarm();assert.equal(calls,0);
 }finally{f.db.close();}
});
test('native failed, missing usage, paid error or unauthorized mode never retries',async()=>{
 for(const scenario of ['missing-usage','oversized-usage','wrong-model','bad-edit','truncated','reasoning-only','paid','disabled','revoked']){
  const f=fixture();try{
   let calls=0;const env=nativeEnv(f,async()=>{calls++;if(scenario==='paid')throw Object.assign(Error('PRIVATE DATA'),{code:'5035'});const r=nativeRaw();if(scenario==='missing-usage')delete r.usage;if(scenario==='oversized-usage')r.usage={prompt_tokens:1000,completion_tokens:1025,total_tokens:2025};if(scenario==='wrong-model')r.model='other';if(scenario==='truncated')r.choices[0].finish_reason='length';if(scenario==='reasoning-only')r.choices[0].message.content=null;if(scenario==='bad-edit')r.choices[0].message.content=JSON.stringify({...nativeArgs,edits:[{op:'update',id:'component-1',patch:{finish:'charcoal'}}]});return r;}),req=nativeRequest(env);
   const a=await nativeConsent(req,await nativeLogin(req));assert.equal((await req('/review/gpt-native',{confirmed:'true'},a,{},true)).status,303);
   if(scenario==='revoked')assert.equal((await req('/review/logout',{logout:'1'},a,{},true)).status,303);
   f.ledger.env=scenario==='disabled'?{...env,ELKA2_GPT_NATIVE_REVIEW_APPROVED:'false'}:env;
   await f.ledger.alarm();await f.ledger.alarm();assert.equal(calls,['disabled','revoked'].includes(scenario)?0:1,scenario);
   const renewed=await nativeConsent(req,await nativeLogin(req)),r=await req('/review/gpt-native-result',undefined,renewed),j=await r.json();
   assert.ok([502,503].includes(r.status),scenario);assert.equal(j.remaining,0);assert.equal(j.proposal,undefined);assert.ok(!JSON.stringify(j).includes('PRIVATE DATA'));
   assert.equal((await req('/review/gpt-native',{confirmed:'true'},renewed,{},true)).status,303);f.ledger.env=env;await f.ledger.alarm();assert.equal(calls,['disabled','revoked'].includes(scenario)?0:1);
  }finally{f.db.close();}
 }
});

test('stored native invalid response and both spent lifetime markers survive parser correction',async()=>{
 const f=fixture();try{
  const prior={code:'invalid_response',requestId:'00000000-0000-0000-0000-000000000002',remaining:0};
  for(const key of ['gpt-compatibility-once','gpt-native-living-review-once'])f.db.prepare('INSERT INTO counters VALUES (?,?,?)').run(key,Number.MAX_SAFE_INTEGER,1);
  f.db.prepare('INSERT INTO gpt_review VALUES (?,?,?,?,?,?)').run(2,'complete',Date.now(),'00000000-0000-0000-0000-000000000001',502,JSON.stringify(prior));
  let calls=0;const env=nativeEnv(f,async()=>{calls++;return nativeRaw();}),req=nativeRequest(env);
  const a=await nativeConsent(req,await nativeLogin(req));
  assert.equal((await req('/review/gpt-native',{confirmed:'true'},a,{},true)).status,303);
  await f.ledger.alarm();
  const r=await req('/review/gpt-native-result',undefined,a);
  assert.equal(r.status,502);assert.deepEqual(await r.json(),prior);
  assert.equal(calls,0);assert.equal(f.alarmCount(),0);
  for(const key of ['gpt-compatibility-once','gpt-native-living-review-once'])assert.equal(f.db.prepare('SELECT count FROM counters WHERE key=?').get(key).count,1);
 }finally{f.db.close();}
});

test('GPT chat normal studio supports advisory then clarification and approved follow-up, preserving measured design, quote, and spent one-offs',async()=>{
 const f=fixture();try{
  f.env.ELKA2_MODEL=nativeModel;f.env.ELKA2_GPT_OSS_OFFLINE_FIXTURE='true';
  for(const key of ['gpt-compatibility-once','gpt-native-living-review-once'])f.db.prepare('INSERT INTO counters VALUES (?,?,?)').run(key,Number.MAX_SAFE_INTEGER,1);
  const p=newProject('kitchen'),original=projectRevision(p),a=await f.consent(await f.login());
  f.behave('advisory');let r=await f.req('/api/elka2/proposal',{...body(p),prompt:'Which finish is more inviting?'},a),j=await r.json();
  assert.equal(r.status,200,JSON.stringify(j));assert.equal(j.source,'fixture');assert.equal(j.remaining,2);assert.equal(j.proposal,undefined);
  assert.ok(j.advisory.answer);assert.equal(projectRevision(p),original);
  f.behave('clarify');r=await f.req('/api/elka2/proposal',{...body(p),prompt:'Make the kitchen brighter.',advisoryContext:{request:'Which finish is more inviting?',answer:j.advisory.answer}},a);j=await r.json();
  assert.equal(r.status,200,JSON.stringify(j));assert.equal(j.clarification.question,'Should the existing island remain?');assert.equal(j.proposal,undefined);
  assert.equal(JSON.parse(f.calls[1].payload.messages[1].content).priorAdvisory.request,'Which finish is more inviting?');
  const renewed=await f.consent(await f.login());
  f.behave('valid');r=await f.req('/api/elka2/proposal',{...body(p),prompt:'Yes, keep the island and change the first finish to white.',priorRequests:['Keep existing cupboards.'],clarificationContext:{request:'Make the kitchen brighter.',question:j.clarification.question}},renewed);j=await r.json();
  assert.equal(r.status,200,JSON.stringify(j));assert.equal(j.remaining,0);assert.equal(j.review.requiresApproval,true);
  assert.equal(projectRevision(p),original);const next=approveProposal(p,j.proposal,j.review).project;
  assert.equal(next.pieces[0].finish,'white');assert.deepEqual(next.pieces.slice(1),p.pieces.slice(1));assert.deepEqual(next.room,p.room);
  assert.deepEqual(j.review.estimate,estimate(next));assert.ok(!JSON.stringify(j).includes('PRIVATE REASONING'));
  const context=JSON.parse(f.calls[2].payload.messages[1].content);
  assert.deepEqual(context.priorDesignRequests,['Keep existing cupboards.']);assert.equal(context.unresolvedClarification.question,'Should the existing island remain?');
  assert.equal((await f.req('/api/elka2/proposal',body(next),renewed)).status,429);assert.equal(f.calls.length,3);
  for(const key of ['gpt-compatibility-once','gpt-native-living-review-once'])assert.equal(f.db.prepare('SELECT count FROM counters WHERE key=?').get(key).count,1);
  assert.equal(f.db.prepare('SELECT COUNT(*) AS count FROM gpt_review').get().count,0);
 }finally{f.db.close();}
});

for(const mode of ['truncated','reasoning-only','refused','bad-usage','bad','illegal'])test('GPT normal studio fails closed exactly once for '+mode,async()=>{
 const f=fixture();try{
  f.env.ELKA2_MODEL=nativeModel;f.env.ELKA2_GPT_OSS_OFFLINE_FIXTURE='true';
  const p=newProject('kitchen'),rev=projectRevision(p),a=await f.consent(await f.login());
  f.behave(mode);const r=await f.req('/api/elka2/proposal',body(p),a),j=await r.json();
  assert.equal(r.status,mode==='refused'?422:502,JSON.stringify(j));assert.equal(j.remaining,2);
  assert.equal(j.proposal,undefined);assert.equal(j.review,undefined);assert.equal(f.calls.length,1);
  assert.equal(projectRevision(p),rev);assert.ok(!JSON.stringify(j).includes('PRIVATE REASONING'));
  assert.equal(f.alarmCount(),0);
 }finally{f.db.close();}
});

test('GPT private studio candidate remains off without exclusive explicit adult scope, correct model and existing exact host',async()=>{
 const f=fixture();try{
  let calls=0;const env={...nativeEnv(f,async()=>{calls++;return nativeRaw();}),ELKA2_GPT_NATIVE_REVIEW_APPROVED:'false',ELKA2_GPT_STUDIO_APPROVED:'true'},req=nativeRequest(env);
  for(const override of [{ELKA2_GPT_STUDIO_APPROVED:'false'},{ELKA2_GPT_STUDIO_APPROVED:true},{ELKA2_ADULT_APPROVED:'false'},{ELKA2_FREE_PLAN_CONFIRMED:'false'},{ELKA2_FREE_PROVIDER_ENABLED:'true'},{ELKA2_MANUAL_REVIEW_ENABLED:'true'},{ELKA2_GPT_NATIVE_REVIEW_APPROVED:'true'},{ELKA2_GPT_OSS_COMPATIBILITY_APPROVED:'true'},{ELKA2_QWEN_BENCHMARK_APPROVED:'true'},{ELKA2_GPT_OSS_OFFLINE_FIXTURE:'true'},{ELKA2_MODEL:'other'},{ELKA2_AI:undefined},{ELKA2_PLANNER:undefined}]){
   assert.equal((await req('/',undefined,'',override)).status,503,JSON.stringify(override));
  }
  assert.equal((await req('/api/elka2/proposal',body(newProject('kitchen')))).status,401);
  assert.equal(calls,0);
 }finally{f.db.close();}
});
test('ordinary GPT studio uses actual binding path with fake transport, fresh consent and shared quota; both prior reservations and result stay spent',async()=>{
 const f=fixture();try{
  const day=Math.floor(Date.now()/86400000),prior={code:'invalid_response',requestId:'00000000-0000-0000-0000-000000000002',remaining:0};
  for(const key of ['gpt-compatibility-once','gpt-native-living-review-once'])f.db.prepare('INSERT INTO counters VALUES (?,?,?)').run(key,Number.MAX_SAFE_INTEGER,1);
  f.db.prepare('INSERT INTO counters VALUES (?,?,?)').run('day:'+day,(day+1)*86400000,1);
  f.db.prepare('INSERT INTO gpt_review VALUES (?,?,?,?,?,?)').run(2,'complete',Date.now(),'00000000-0000-0000-0000-000000000001',502,JSON.stringify(prior));
  const calls=[];
  const env={...nativeEnv(f,async(model,payload)=>{
   calls.push({model,payload});assert.equal(model,nativeModel);
   assert.deepEqual(Object.keys(payload).sort(),['max_tokens','messages','parallel_tool_calls','stream','temperature','tool_choice','tools']);
   assert.equal(payload.max_tokens,GPT_MAX_OUTPUT_TOKENS);assert.equal(payload.stream,false);assert.ok(!JSON.stringify(payload).includes(PASSWORD));
   const data={edits:[{op:'update',id:'component-1',patch:{finish:'white'}}],explanation:'White gives the cabinet a lighter character.'};
   return {model,choices:[{index:0,message:{role:'assistant',content:null,tool_calls:[{id:'call_example',type:'function',function:{name:'propose_design',arguments:JSON.stringify(data)}}],reasoning_content:'PRIVATE REASONING'},finish_reason:calls.length===1?'tool_calls':'length'}],usage:{prompt_tokens:1200,completion_tokens:70,total_tokens:1270}};
  }),ELKA2_GPT_NATIVE_REVIEW_APPROVED:'false',ELKA2_GPT_STUDIO_APPROVED:'true'},req=nativeRequest(env);
  const old=await nativeLogin(req,{ELKA2_GPT_STUDIO_APPROVED:'false',ELKA2_GPT_NATIVE_REVIEW_APPROVED:'true'});
  assert.equal((await req('/api/elka2/proposal',body(newProject('kitchen')),old)).status,401);
  const a0=await nativeLogin(req);assert.equal((await req('/api/elka2/proposal',body(newProject('kitchen')),a0)).status,403);
  const consentHtml=await (await req('/review/consent',undefined,a0)).text();assert.match(consentHtml,/GPT-OSS-120B ordinary studio evaluation/);assert.match(consentHtml,new RegExp(GPT_STUDIO_CONSENT));
  assert.equal((await req('/api/elka2/consent',{approved:true,consent:CONSENT},a0)).status,403);
  const consent=await req('/review/consent',{approved:'true',consent:GPT_STUDIO_CONSENT},a0,{},true);
  assert.equal(consent.status,303);const a=consent.headers.get('set-cookie').split(';')[0];
  const status=await(await req('/api/elka2/status',undefined,a)).json();assert.equal(status.source,'workers-ai');assert.equal(status.model,nativeModel);assert.equal(status.remaining,2);
  const p=newProject('kitchen'),base=projectRevision(p);
  const valid=await req('/api/elka2/proposal',body(p),a),j=await valid.json();assert.equal(valid.status,200,JSON.stringify(j));assert.equal(j.remaining,1);assert.equal(j.source,'workers-ai');assert.equal(j.review.project.pieces[0].finish,'white');assert.equal(projectRevision(p),base);assert.deepEqual(j.review.estimate,estimate(j.review.project));assert.ok(!JSON.stringify(j).includes('PRIVATE REASONING'));
  const rejected=await req('/api/elka2/proposal',body(p),a),failure=await rejected.json();assert.equal(rejected.status,502);assert.equal(failure.code,'invalid_response');assert.equal(failure.diagnostic,'unfinished_output');assert.equal(failure.remaining,0);assert.equal(failure.proposal,undefined);
  assert.equal((await req('/api/elka2/proposal',body(p),a)).status,429);assert.equal(calls.length,2);
  assert.equal((await req('/review/gpt-native',{confirmed:'true'},a,{},true)).status,404);
  assert.equal((await req('/review/gpt-compatibility',{confirmed:'true'},a,{},true)).status,404);
  assert.equal(f.alarmCount(),0);
  assert.deepEqual(JSON.parse(f.db.prepare('SELECT result FROM gpt_review WHERE id=2').get().result),prior);
  for(const key of ['gpt-compatibility-once','gpt-native-living-review-once'])assert.equal(f.db.prepare('SELECT count FROM counters WHERE key=?').get(key).count,1);
  assert.equal(f.db.prepare('SELECT COUNT(*) n FROM gpt_review').get().n,1);
 }finally{f.db.close();}
});

test('normal GPT studio fixture sends bounded chosen style profile and retains canonical multi-turn quote and geometry',async()=>{
 const f=fixture();try{
  f.env.ELKA2_MODEL=nativeModel;f.env.ELKA2_GPT_OSS_OFFLINE_FIXTURE='true';
  const p=newProject('kitchen'),profile={style:'warm-contemporary',palette:'walnut-ivory',storage:'concealed',priority:'value'},ctx={budgetJOD:7000,styleProfile:profile};
  const a=await f.consent(await f.login());
  const rejected=await f.req('/api/elka2/proposal',{...body(p),designContext:{styleProfile:{...profile,instagram:'private reference'}}},a);
  assert.equal(rejected.status,400);assert.equal(f.calls.length,0);
  const r=await f.req('/api/elka2/proposal',{...body(p),prompt:'Propose a finish change that improves the room.',designContext:ctx},a),j=await r.json();
  assert.equal(r.status,200,JSON.stringify(j));assert.equal(j.source,'fixture');
  const wire=f.calls[0].payload.messages[0].content;
  assert.match(wire,/"style":"warm-contemporary"/);assert.match(wire,/"anchor":"walnut"/);assert.match(wire,/latest explicit request/);
  assert.ok(!wire.includes('private reference'));assert.deepEqual(j.review.project.room,p.room);assert.deepEqual(j.review.estimate,estimate(j.review.project));
  const updated=approveProposal(p,j.proposal,j.review).project;
  f.behave('style-followup');
  const next=await f.req('/api/elka2/proposal',{...body(updated),prompt:'Change the first cabinet to oak and the second to charcoal; keep all other pieces.',designContext:ctx,priorRequests:['Propose a finish change that improves the room.']},a);
  assert.equal(next.status,200,await next.clone().text());const n=await next.json();
  assert.equal(n.review.project.pieces[0].finish,'oak');assert.equal(n.review.project.pieces[1].finish,'charcoal');assert.deepEqual(n.review.project.pieces.slice(2),updated.pieces.slice(2));assert.deepEqual(n.review.project.room,updated.room);
  assert.match(f.calls[1].payload.messages[0].content,/"palette":"walnut-ivory"/);
  assert.match(f.calls[1].payload.messages[1].content,/Change the first cabinet to oak/);
 }finally{f.db.close();}
});
test('exact sixteen-piece fictional kitchen accepts a coordinated native tool response without room or furniture movement',async()=>{
 const f=fixture();try{
  const {planOptions}=await import('./planner.mjs');const p=planOptions({kind:'kitchen',w:5000,d:4000,h:2700,style:'warm'}).find(o=>o.id==='island').project;
  assert.equal(p.pieces.length,16);assert.equal(estimate(p).total,5332.88);
  const edits=p.pieces.flatMap((piece,i)=>piece.type==='wall'?[{op:'update',id:'component-'+(i+1),patch:{finish:'white'}}]:[]);
  assert.ok(edits.length>1);const response={edits,explanation:'Ivory wall units lighten the upper sightline; natural oak bases and warm walnut focal island create a restrained timber hierarchy.'};
  let calls=0;
  const env={...nativeEnv(f,async(model,payload)=>{
   calls++;assert.equal(model,nativeModel);assert.equal(payload.tool_choice,'required');assert.equal(payload.tools.length,1);assert.equal(payload.tools[0].function.name,'propose_design');
   assert.match(payload.messages[0].content,/purposeful focal element/);
   return {model,choices:[{index:0,message:{role:'assistant',content:null,tool_calls:[{id:'call_kitchen',type:'function',function:{name:'propose_design',arguments:JSON.stringify(response)}}]},finish_reason:'tool_calls'}],usage:{prompt_tokens:1300,completion_tokens:160,total_tokens:1460}};
  }),ELKA2_GPT_NATIVE_REVIEW_APPROVED:'false',ELKA2_GPT_STUDIO_APPROVED:'true'},req=nativeRequest(env);
  const login=await nativeLogin(req),consent=await req('/review/consent',{approved:'true',consent:GPT_STUDIO_CONSENT},login,{},true);
  assert.equal(consent.status,303);const a=consent.headers.get('set-cookie').split(';')[0],before=projectRevision(p);
  const r=await req('/api/elka2/proposal',{...body(p),prompt:'Propose a sophisticated contemporary material palette for this fictional kitchen. Make coordinated editable finish changes while keeping all sixteen pieces, island and room dimensions unchanged.'},a),j=await r.json();
  assert.equal(r.status,200,JSON.stringify(j));assert.equal(calls,1);assert.equal(j.remaining,2);assert.equal(j.review.requiresApproval,true);
  assert.equal(projectRevision(p),before);assert.deepEqual(j.review.project.room,p.room);
  for(const [i,piece] of p.pieces.entries())assert.deepEqual(j.review.project.pieces[i],piece.type==='wall'?{...piece,finish:'white'}:piece);
  assert.deepEqual(j.review.estimate,estimate(j.review.project));assert.deepEqual(approveProposal(p,j.proposal,j.review).project,j.review.project);
 }finally{f.db.close();}
});

test('private root configuration diagnostic identifies failures without public disclosure or provider calls',async t=>{
 const f=fixture();try{
  let calls=0;const env={...nativeEnv(f,async()=>{calls++;throw Error('never called');}),ELKA2_GPT_NATIVE_REVIEW_APPROVED:'false',ELKA2_GPT_STUDIO_APPROVED:'true'},req=nativeRequest(env);
  const records=[];t.mock.method(console,'warn',value=>records.push(JSON.parse(value)));
  const cases=[
   [{ELKA2_REVIEW_PASSWORD:'private-short-value'},['review_password_requirement']],
   [{ELKA2_SESSION_SECRET:'private-short-value'},['session_secret_requirement']],
   [{ELKA2_SESSION_SECRET:PASSWORD},['distinct_secrets_requirement']],
   [{ELKA2_ASSETS:undefined},['assets_binding']],
   [{ELKA2_AI:undefined,ELKA2_PLANNER:undefined},['ai_binding','planner_binding']],
   [{ELKA2_QUOTA:undefined,ELKA2_RATE_LIMITER:undefined},['quota_binding','rate_limiter_binding']],
   [{ELKA2_REVIEW_ORIGIN:'https://wrong.example.workers.dev'},['review_origin','gpt_studio_origin']],
   [{ELKA2_MODEL:'private-unexpected-model'},['gpt_model']],
   [{ELKA2_GPT_NATIVE_REVIEW_APPROVED:'true'},['native_mode_off']],
   [{ELKA2_GPT_STUDIO_APPROVED:'false'},['gpt_studio_not_enabled']],
   [{ELKA2_ADULT_APPROVED:'false',ELKA2_FREE_PLAN_CONFIRMED:'false',ELKA2_GPT_STUDIO_APPROVED:'false',ELKA2_AI:undefined},['adult_approval','free_plan_confirmation','gpt_studio_not_enabled','ai_binding']]
  ];
  for(const [override,checks] of cases){
   const r=await req('/',undefined,'',override),j=await r.json(),record=records.pop();
   assert.equal(r.status,503);assert.deepEqual(Object.keys(j).sort(),['code','requestId']);assert.equal(j.code,'not_configured');
   assert.deepEqual(record,{event:'elka2_configuration_unavailable',requestId:j.requestId,checks});
   assert.ok(!JSON.stringify(record).includes('private-short-value'));assert.ok(!JSON.stringify(record).includes(PASSWORD));
   assert.equal(records.length,0);
  }
  assert.equal((await req('/api/elka2/status',undefined,'',{ELKA2_ASSETS:undefined})).status,503);
  assert.equal(records.length,0);
  assert.equal((await req('/',undefined,'',{})).status,200);
  assert.equal(records.length,0);assert.equal(calls,0);
 }finally{f.db.close();}
});
