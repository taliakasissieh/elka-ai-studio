// Optional local workerd/Miniflare smoke against the real Wrangler dry-run
// bundle. No real AI or external bindings; all activation flags stay false.
// Run after wrangler deploy --dry-run --outdir PATH:
// ELKA2_WORKER_BUNDLE=PATH/worker-entry.js ELKA2_MINIFLARE=PATH_TO_MINIFLARE_ENTRY node worker-runtime-smoke.mjs
import assert from 'node:assert/strict';
import {newProject,validate,estimate,applyEdit,bom} from './model.mjs';
import {planOptions} from './planner.mjs';
import {projectRevision,approveProposal} from './ai.mjs';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import {dirname,basename} from 'node:path';
const {Miniflare}=await import(process.env.ELKA2_MINIFLARE?pathToFileURL(process.env.ELKA2_MINIFLARE):'miniflare');
const scriptPath=process.env.ELKA2_WORKER_BUNDLE;if(!scriptPath)throw Error('Provide the local Wrangler dry-run bundle path');
const file=basename(scriptPath),worker='local';
const mf=new Miniflare({telemetry:{enabled:false},workers:[{config:{name:worker,compatibilityDate:'2026-11-01',
 manifest:{mainModule:file,modulesRoot:dirname(scriptPath),modules:{[file]:{type:'esm',contents:readFileSync(scriptPath,'utf8')}}},
 env:{ELKA2_PLANNER:{type:'durable-object',worker,exportName:'ELKA2Planner'},ELKA2_QUOTA:{type:'durable-object',worker,exportName:'ELKA2Quota'},
  ...Object.fromEntries(Object.entries({ELKA2_ADULT_APPROVED:'false',ELKA2_FREE_PROVIDER_ENABLED:'false',ELKA2_FREE_PLAN_CONFIRMED:'false',ELKA2_QWEN_BENCHMARK_APPROVED:'false',ELKA2_REVIEW_ORIGIN:'https://elka2-ai-review.talia-kasissieh.workers.dev'}).map(([k,value])=>[k,{type:'json',value}]))},
 exports:{ELKA2Planner:{type:'durable-object',storage:'sqlite'},ELKA2Quota:{type:'durable-object',storage:'sqlite'}}},dev:{unsafeRegisterWorker:false}}]});
try{
 const denied=await mf.dispatchFetch('https://elka2-ai-review.talia-kasissieh.workers.dev/api/elka2/status',{headers:{Origin:'https://elka2-ai-review.talia-kasissieh.workers.dev'}});assert.equal(denied.status,503);assert.equal((await denied.json()).code,'not_configured');
 const ns=await mf.getDurableObjectNamespace('ELKA2_PLANNER','local'),stub=ns.get(ns.idFromName('local-test-only'));
 const project={...newProject('bedroom'),pieces:[]},baseRevision=projectRevision(project),scope={allowRoomChange:false,allowRemove:false};
 const input={project,baseRevision,scope},call=async(path,b)=>stub.fetch('https://planner.internal/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)});
 const prep=await call('prepare',input);assert.equal(prep.status,200);const contract=await prep.json();assert.ok(contract.context.layoutCandidates.length>=3);
 const candidate=contract.context.layoutCandidates.find(c=>c.style==='warm');assert.ok(candidate);
 // Synthetic tool result only; no model/provider is configured or called.
 const result={message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{layoutCandidate:candidate.id,edits:[],explanation:'A balanced bedroom composition'}}}]}};
 const completed=await call('resolve',{...input,result});assert.equal(completed.status,200);const resolved=await completed.json();
 assert.ok(resolved.review.requiresApproval);const applied=approveProposal(project,resolved.envelope,resolved.review);assert.deepEqual(validate(applied.project),[]);assert.deepEqual(estimate(applied.project),resolved.review.estimate);
 // Actual local workerd planner selects the distinct canonical luxury room,
 // then checks exact price and actual editable geometry. Synthetic binding only.
 const premium=contract.context.layoutCandidates.find(c=>c.canonicalLuxury===true);assert.ok(premium);assert.equal(premium.pricedSubtotalJOD,5640.19);
 const premiumResult={message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{layoutCandidate:premium.id,edits:[],explanation:'A coordinated bedroom retreat'}}}]}};
 const pr=await call('resolve',{...input,result:premiumResult});assert.equal(pr.status,200);const pv=await pr.json(),pa=approveProposal(project,pv.envelope,pv.review);assert.equal(pa.project.pieces.length,8);assert.deepEqual(estimate(pa.project),pv.review.estimate);assert.equal(pa.project.pieces.find(p=>p.type==='bed').w,2000);
 const premiumFollow={project:pa.project,baseRevision:projectRevision(pa.project),scope,designContext:{budgetJOD:7000,selectedComponentIndex:0}};
 const pp=await call('prepare',premiumFollow);assert.equal(pp.status,200);const pc=await pp.json();assert.equal(pc.context.currentDesign.beddingIllustrativeNotSeparatelyQuoted,true);
 const premiumEdit={message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits:[{op:'update',id:'component-1',patch:{finish:'white'}}],explanation:'A softer ivory finish.'}}}]}};
 const pe=await call('resolve',{...premiumFollow,result:premiumEdit});assert.equal(pe.status,200);const pev=await pe.json(),pea=approveProposal(pa.project,pev.envelope,pev.review);assert.deepEqual(pea.project.pieces.slice(1),pa.project.pieces.slice(1));assert.equal(pea.project.pieces[0].finish,'white');assert.deepEqual(pev.review.estimate,estimate(pea.project));
 // Actual local premium living macro and follow-up safety, using only a
 // synthetic model tool envelope. Screen/staging is never part of the project.
 const living={...newProject('living'),room:{w:5000,d:4200,h:2700},pieces:[]};
 const livingInput={project:living,baseRevision:projectRevision(living),scope,designContext:{budgetJOD:6000}};
 const vl=await call('prepare',livingInput);assert.equal(vl.status,200);const vc=await vl.json();
 const premiumLiving=vc.context.layoutCandidates.find(c=>c.canonicalLuxury===true);assert.ok(premiumLiving);assert.equal(premiumLiving.pricedSubtotalJOD,6653.32);
 const livingTool={message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{layoutCandidate:premiumLiving.id,edits:[],explanation:'A coordinated media lounge'}}}]}};
 const vres=await call('resolve',{...livingInput,result:livingTool});assert.equal(vres.status,200);const vv=await vres.json(),va=approveProposal(living,vv.envelope,vv.review);
 assert.equal(va.project.pieces.length,9);assert.equal(va.project.pieces.filter(p=>p.type==='display').length,2);assert.equal(va.project.pieces.find(p=>p.type==='media-wall').w,2800);assert.deepEqual(vv.review.estimate,estimate(va.project));
 const vi={project:va.project,baseRevision:projectRevision(va.project),scope,designContext:{budgetJOD:6000}};
 const vf=await call('prepare',vi);assert.equal(vf.status,200);assert.equal((await vf.json()).context.currentDesign.screenSupplyExcluded,true);
 const blockedLiving={message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits:[{op:'update',id:'component-2',patch:{z:1400}}],explanation:'Move the coffee table closer.'}}}]}};assert.equal((await call('resolve',{...vi,result:blockedLiving})).status,400);
 const mediaIndex=va.project.pieces.findIndex(p=>p.type==='media-wall'),validLiving=structuredClone(blockedLiving);validLiving.message.tool_calls[0].function.arguments.edits=[{op:'update',id:'component-'+(mediaIndex+1),patch:{finish:'oak'}}];
 const vedit=await call('resolve',{...vi,result:validLiving});assert.equal(vedit.status,200);const ve=await vedit.json(),vea=approveProposal(va.project,ve.envelope,ve.review);assert.equal(vea.project.pieces[mediaIndex].finish,'oak');assert.deepEqual(vea.project.pieces.filter((_,i)=>i!==mediaIndex),va.project.pieces.filter((_,i)=>i!==mediaIndex));
 // Separate actual local office Planner, canonical work programme selected
 // through synthetic tool data. No provider, account or credential is used.
 const office={...newProject('office'),room:{w:3800,d:3200,h:2700},pieces:[]};
 const officeInput={project:office,baseRevision:projectRevision(office),scope,designContext:{budgetJOD:3500}};
 const oprep=await call('prepare',officeInput);assert.equal(oprep.status,200);const oc=await oprep.json();
 const premiumOffice=oc.context.layoutCandidates.find(c=>c.canonicalLuxury===true);assert.ok(premiumOffice);assert.equal(premiumOffice.pricedSubtotalJOD,3602.04);
 const officeTool={message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{layoutCandidate:premiumOffice.id,edits:[],explanation:'A coordinated executive office'}}}]}};
 const ores=await call('resolve',{...officeInput,result:officeTool});assert.equal(ores.status,200);const ov=await ores.json(),oa=approveProposal(office,ov.envelope,ov.review);
 assert.equal(oa.project.pieces.length,7);assert.deepEqual(validate(oa.project),[]);assert.deepEqual(ov.review.estimate,estimate(oa.project));
 const deskIndex=oa.project.pieces.findIndex(p=>p.type==='desk'),chairIndex=oa.project.pieces.findIndex(p=>p.type==='chair'),oi={project:oa.project,baseRevision:projectRevision(oa.project),scope,designContext:{budgetJOD:3500,selectedComponentIndex:deskIndex}};
 const of=await call('prepare',oi);assert.equal(of.status,200);const ofc=(await of.json()).context;assert.equal(ofc.currentDesign.pairedWorkstations,1);assert.ok(ofc.currentDesign.officeConceptAccess.some(c=>c.kind==='OFFICE_CHAIR_REAR_ACCESS'&&c.component==='component-'+(chairIndex+1)&&c.desk==='component-'+(deskIndex+1)&&c.targetMm===800));
 const oblocked={message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits:[{op:'update',id:'component-'+(chairIndex+1),patch:{rotation:0}}],explanation:'Adjust the chair direction.'}}}]}};assert.equal((await call('resolve',{...oi,result:oblocked})).status,400);
 const oedit=structuredClone(oblocked);oedit.message.tool_calls[0].function.arguments.edits=[{op:'update',id:'component-'+(deskIndex+1),patch:{finish:'white'}}];
 const oe=await call('resolve',{...oi,result:oedit});assert.equal(oe.status,200);const oev=await oe.json(),oea=approveProposal(oa.project,oev.envelope,oev.review);assert.equal(oea.project.pieces[deskIndex].finish,'white');assert.deepEqual(oea.project.pieces.filter((_,i)=>i!==deskIndex),oa.project.pieces.filter((_,i)=>i!==deskIndex));assert.deepEqual(oev.review.estimate,estimate(oea.project));
 // Actual custom-room desk drawer continuation through local workerd:
 // numeric obstruction can improve, but not worsen against the same target.
 const deskRoom={...newProject('custom'),room:{w:4000,d:3000,h:2700},pieces:[
  {id:'private-desk-fixture',type:'desk',x:1000,z:500,w:1600,d:700,h:750,rotation:0,finish:'oak'},
  {id:'private-target-fixture',type:'side-table',x:1000,z:1400,w:500,d:500,h:550,rotation:0,finish:'oak'}
 ]};
 const drawerInput={project:deskRoom,baseRevision:projectRevision(deskRoom),scope};
 const dp=await call('prepare',drawerInput);assert.equal(dp.status,200);const dc=(await dp.json()).context;
 assert.equal(dc.currentDesign.deskDrawerConceptCount,3);
 assert.ok(dc.currentDesign.deskDrawerConcepts[0].warnings.every(w=>w.target==='component-2'&&w.obstructedTravelMm===287.25));
 assert.ok(!JSON.stringify(dc).includes('private-desk-fixture')&&!JSON.stringify(dc).includes('private-target-fixture'));
 const dblocked={message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits:[{op:'update',id:'component-2',patch:{z:1350}}],explanation:'Adjust the furniture spacing.'}}}]}};
 assert.equal((await call('resolve',{...drawerInput,result:dblocked})).status,400);
 const dedit=structuredClone(dblocked);dedit.message.tool_calls[0].function.arguments.edits=[{op:'update',id:'component-2',patch:{z:1450}}];
 const de=await call('resolve',{...drawerInput,result:dedit});assert.equal(de.status,200);const dev=await de.json(),dea=approveProposal(deskRoom,dev.envelope,dev.review);
 assert.equal(dea.project.pieces[1].z,1450);assert.deepEqual(dea.project.pieces[0],deskRoom.pieces[0]);assert.deepEqual(dev.review.estimate,estimate(dea.project));
 // Canonical premium entryway selected through synthetic tool data.
 const luxuryFoyer={...newProject('entryway'),room:{w:3500,d:2500,h:2700},pieces:[]};
 const luxuryFoyerInput={project:luxuryFoyer,baseRevision:projectRevision(luxuryFoyer),scope,designContext:{budgetJOD:2000}};
 const lfp=await call('prepare',luxuryFoyerInput);assert.equal(lfp.status,200);const lfc=await lfp.json(),lf=lfc.context.layoutCandidates.find(c=>c.canonicalLuxury===true);
 assert.ok(lf);assert.equal(lf.topology,'storage-wall-and-bench');assert.equal(lf.pricedSubtotalJOD,2323.93);
 const lfTool={message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{layoutCandidate:lf.id,edits:[],explanation:'A coordinated coat and arrival storage area.'}}}]}};
 const lfr=await call('resolve',{...luxuryFoyerInput,result:lfTool});assert.equal(lfr.status,200);const lfv=await lfr.json(),lfa=approveProposal(luxuryFoyer,lfv.envelope,lfv.review);
 assert.equal(lfa.project.pieces.length,4);assert.deepEqual(validate(lfa.project),[]);assert.deepEqual(lfv.review.estimate,estimate(lfa.project));
 const lfi={project:lfa.project,baseRevision:projectRevision(lfa.project),scope},lfb=lfa.project.pieces.findIndex(p=>p.type==='bench');
 const lfblocked={message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits:[{op:'update',id:'component-'+(lfb+1),patch:{x:2450,z:1100,w:1000}}],explanation:'Adjust the entrance bench.'}}}]}};
 assert.equal((await call('resolve',{...lfi,result:lfblocked})).status,400);
 // Real local entryway Planner access: old compact concept remains
 // editable, but no subsequent model proposal may worsen measured gaps.
 const foyerStarter=newProject('entryway'),foyer=applyEdit(foyerStarter,{op:'update',id:foyerStarter.pieces[0].id,patch:{finish:'white'}});
 const foyerInput={project:foyer,baseRevision:projectRevision(foyer),scope,designContext:{budgetJOD:3500,selectedComponentIndex:0}};
 const fp=await call('prepare',foyerInput);assert.equal(fp.status,200);const fc=(await fp.json()).context;
 assert.ok(fc.currentDesign.entrywayConceptAccess.some(x=>x.kind==='ENTRY_CONSOLE_FRONT_ACCESS'&&x.component==='component-1'&&x.gapMm===750&&x.targetMm===800));
 const fbad={message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits:[{op:'update',id:'component-3',patch:{z:1050}}],explanation:'Adjust the entrance bench.'}}}]}};
 assert.equal((await call('resolve',{...foyerInput,result:fbad})).status,400);
 const fedit=structuredClone(fbad);fedit.message.tool_calls[0].function.arguments.edits=[{op:'update',id:'component-1',patch:{finish:'oak'}}];
 const fe=await call('resolve',{...foyerInput,result:fedit});assert.equal(fe.status,200);const fcv=await fe.json(),fca=approveProposal(foyer,fcv.envelope,fcv.review);
 assert.equal(fca.project.pieces[0].finish,'oak');assert.deepEqual(fca.project.pieces.slice(1),foyer.pieces.slice(1));assert.deepEqual(fcv.review.estimate,estimate(fca.project));
 // Actual local custom console fixed drawer envelopes. Synthetic model
 // proposals cannot worsen the same target, or resize away operability.
 const consoleRoom={...newProject('custom'),room:{w:4000,d:3000,h:2700},pieces:[
  {id:'private-console-fixture',type:'console',x:1000,z:500,w:1200,d:350,h:800,rotation:0,finish:'oak'},
  {id:'private-target-fixture',type:'dresser',x:1000,z:950,w:1200,d:500,h:900,rotation:0,finish:'oak'}
 ]};
 const consoleInput={project:consoleRoom,baseRevision:projectRevision(consoleRoom),scope};
 const cop=await call('prepare',consoleInput);assert.equal(cop.status,200);const coc=(await cop.json()).context;
 assert.equal(coc.currentDesign.consoleDrawerConceptCount,2);
 assert.ok(coc.currentDesign.consoleDrawerConcepts[0].warnings.every(w=>w.target==='component-2'&&w.obstructedTravelMm===102.34375));
 assert.ok(!JSON.stringify(coc).includes('private-console-fixture')&&!JSON.stringify(coc).includes('private-target-fixture'));
 const coblocked={message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits:[{op:'update',id:'component-2',patch:{z:925}}],explanation:'Adjust the console spacing.'}}}]}};
 assert.equal((await call('resolve',{...consoleInput,result:coblocked})).status,400);
 const coshrink=structuredClone(coblocked);coshrink.message.tool_calls[0].function.arguments.edits=[{op:'update',id:'component-1',patch:{w:300}}];
 assert.equal((await call('resolve',{...consoleInput,result:coshrink})).status,400);
 const coedit=structuredClone(coblocked);coedit.message.tool_calls[0].function.arguments.edits=[{op:'update',id:'component-2',patch:{z:975}}];
 const coe=await call('resolve',{...consoleInput,result:coedit});assert.equal(coe.status,200);const coev=await coe.json(),coea=approveProposal(consoleRoom,coev.envelope,coev.review);
 assert.equal(coea.project.pieces[1].z,975);assert.deepEqual(coea.project.pieces[0],consoleRoom.pieces[0]);assert.deepEqual(coev.review.estimate,estimate(coea.project));
 // Actual local custom vanity fixed drawer envelopes. Synthetic model
 // proposals cannot worsen the same target, or resize away operability.
 const vanityRoom={...newProject('custom'),room:{w:4000,d:3000,h:2700},pieces:[
  {id:'private-vanity-fixture',type:'vanity',x:1000,z:500,w:1200,d:500,h:1800,rotation:0,finish:'oak'},
  {id:'private-target-fixture',type:'dresser',x:1000,z:1100,w:1200,d:500,h:900,rotation:0,finish:'oak'}
 ]};
 const vanityInput={project:vanityRoom,baseRevision:projectRevision(vanityRoom),scope};
 const vancop=await call('prepare',vanityInput);assert.equal(vancop.status,200);const vancoc=(await vancop.json()).context;
 assert.equal(vancoc.currentDesign.vanityDrawerConceptCount,3);
 assert.ok(vancoc.currentDesign.vanityDrawerConcepts[0].warnings.every(w=>w.target==='component-2'&&w.obstructedTravelMm===200.38750000000005));
 assert.ok(!JSON.stringify(vancoc).includes('private-vanity-fixture')&&!JSON.stringify(vancoc).includes('private-target-fixture'));
 const vancoblocked={message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits:[{op:'update',id:'component-2',patch:{z:1075}}],explanation:'Adjust the vanity spacing.'}}}]}};
 assert.equal((await call('resolve',{...vanityInput,result:vancoblocked})).status,400);
 const vancoshrink=structuredClone(vancoblocked);vancoshrink.message.tool_calls[0].function.arguments.edits=[{op:'update',id:'component-1',patch:{w:500}}];
 assert.equal((await call('resolve',{...vanityInput,result:vancoshrink})).status,400);
 const vancoedit=structuredClone(vancoblocked);vancoedit.message.tool_calls[0].function.arguments.edits=[{op:'update',id:'component-2',patch:{z:1125}}];
 const vancoe=await call('resolve',{...vanityInput,result:vancoedit});assert.equal(vancoe.status,200);const vancoev=await vancoe.json(),vancoea=approveProposal(vanityRoom,vancoev.envelope,vancoev.review);
 assert.equal(vancoea.project.pieces[1].z,1125);assert.deepEqual(vancoea.project.pieces[0],vanityRoom.pieces[0]);assert.deepEqual(vancoev.review.estimate,estimate(vancoea.project));
 const current=applied.project,followup={project:current,baseRevision:projectRevision(current),scope,designContext:{budgetJOD:3000,selectedComponentIndex:0}};
 const preparedFollowup=await call('prepare',followup);assert.equal(preparedFollowup.status,200);const focused=await preparedFollowup.json();
 assert.equal(focused.context.designContext.selectedComponent,'component-1');
 assert.equal(focused.context.designContext.targetBudgetJOD,3000);
 assert.equal(focused.context.designContext.currentPricedScopeGapJOD,Math.max(0,Math.round((estimate(current).total-3000)*100)/100));
 assert.ok(!JSON.stringify(focused.context).includes(current.pieces[0].id));
 const question='Which finish should the selected furniture use?';
 const clarification={message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits:[],explanation:'',clarification:question}}}]}};
 const ask=await call('resolve',{...followup,result:clarification});assert.equal(ask.status,200);const asked=await ask.json();
 assert.deepEqual(asked.clarification,{question});assert.ok(!Object.hasOwn(asked,'envelope')&&!Object.hasOwn(asked,'review'));
 // Actual measured mirrored sliding layout proposal in the local Planner;
 // supplier surcharge stays unquoted and the model has no raw component IDs.
 const wardrobe={...newProject('wardrobe'),pieces:[]};
 const wardInput={project:wardrobe,baseRevision:projectRevision(wardrobe),scope,designContext:{budgetJOD:7000}};
 const wp=await call('prepare',wardInput);assert.equal(wp.status,200);const wc=await wp.json();
 const mirrored=wc.context.layoutCandidates.find(c=>c.style==='warm'&&c.frontPreference==='sliding-mirror');assert.ok(mirrored);assert.equal(mirrored.budgetFitKnown,false);
 const mirrorResult={message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{layoutCandidate:mirrored.id,edits:[],explanation:'Coordinated mirrored wardrobe banks'}}}]}};
 const wr=await call('resolve',{...wardInput,result:mirrorResult});assert.equal(wr.status,200);const wv=await wr.json();
 const wa=approveProposal(wardrobe,wv.envelope,wv.review);assert.deepEqual(validate(wa.project),[]);assert.deepEqual(estimate(wa.project),wv.review.estimate);
 assert.ok(wa.project.pieces.filter(p=>p.type==='wardrobe').every(p=>p.interior.front==='sliding-mirror'&&p.interior.drawers===0));
 assert.ok(wv.review.estimate.unquotedFronts.length>0);
 // Actual local Planner binding with manual-only lighting: preserve the lit
 // component and explicitly incomplete estimate on a simulated finish edit.
 const litBase=newProject('wardrobe'),litId=litBase.pieces[0].id,lit=applyEdit(litBase,{op:'update',id:litId,patch:{lighting:'vertical-led'}});
 const litInput={project:lit,baseRevision:projectRevision(lit),scope:{allowRoomChange:false,allowRemove:true},designContext:{budgetJOD:10000}};
 const lp=await call('prepare',litInput);assert.equal(lp.status,200);const lc=await lp.json();assert.equal(lc.context.pieces[0].lighting,'vertical-led');assert.equal(lc.context.layoutCandidates,undefined);assert.equal(lc.context.designContext.currentPricedScopeWithinTarget,null);
 const litTool={message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits:[{op:'update',id:'component-1',patch:{finish:'oak'}}],explanation:'A natural oak finish.'}}}]}};
 const lr=await call('resolve',{...litInput,result:litTool});assert.equal(lr.status,200);const lv=await lr.json(),la=approveProposal(lit,lv.envelope,lv.review);assert.equal(la.project.pieces[0].lighting,'vertical-led');assert.equal(la.project.pieces[0].id,litId);assert.deepEqual(lv.review.estimate,estimate(la.project));assert.equal(lv.review.estimate.unquotedLighting[0].reason,'LED_AND_INSTALLATION_UNQUOTED');
 const removeLit=structuredClone(litTool);removeLit.message.tool_calls[0].function.arguments.edits=[{op:'remove',id:'component-1'}];assert.equal((await call('resolve',{...litInput,result:removeLit})).status,400);

 // Exact current warm island budget comparison through the real local
 // SQLite Planner Durable Object. No provider call, approval or hidden edit.
 const budgetKitchen=planOptions({kind:'kitchen',w:5000,d:4000,h:2700,style:'warm',budget:7000}).find(o=>o.id==='island').project;
 const kitchenSnapshot=JSON.stringify([budgetKitchen,estimate(budgetKitchen),bom(budgetKitchen),projectRevision(budgetKitchen)]);
 assert.equal(budgetKitchen.pieces.length,16);assert.equal(estimate(budgetKitchen).total,5332.88);
 const fkInput={project:budgetKitchen,baseRevision:projectRevision(budgetKitchen),scope,designContext:{budgetJOD:7000}};
 const fkp=await call('prepare',fkInput);assert.equal(fkp.status,200);const fkc=(await fkp.json()).context.designContext.finishCostComparison;
 assert.equal(fkc.scope,'all-eligible-cabinetry');assert.ok(fkc.exclusions.applianceSupplyExcluded.includes('fridge'));
 assert.deepEqual(fkc.options.map(o=>[o.targetFinish,o.scope,o.components.length,o.pricedSubtotalJOD,o.savingJOD]),[
  ['white','same-finish-cabinet-group',11,5170.99,161.89],['sand','same-finish-cabinet-group',11,5251.94,80.94],['oak','all-eligible-cabinetry',3,5132.14,200.74]
 ]);
 for(const option of fkc.options){assert.ok(option.provisional&&option.quoteIncomplete&&!option.budgetFitKnown);assert.equal(option.pricedScopeWithinTarget,null);assert.equal(option.pricedScopeGapJOD,0);}
 const oak=fkc.options.find(o=>o.targetFinish==='oak');assert.deepEqual(oak.components,['component-8','component-15','component-16']);
 const fkTool={message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits:oak.components.map(id=>({op:'update',id,patch:{finish:'oak'}})),explanation:'Use the coordinated natural oak cabinet finish.'}}}]}};
 const fkr=await call('resolve',{...fkInput,result:fkTool});assert.equal(fkr.status,200);const fkv=await fkr.json();
 assert.ok(fkv.review.requiresApproval);assert.equal(JSON.stringify([budgetKitchen,estimate(budgetKitchen),bom(budgetKitchen),projectRevision(budgetKitchen)]),kitchenSnapshot);
 const fka=approveProposal(budgetKitchen,fkv.envelope,fkv.review);assert.equal(estimate(fka.project).total,5132.14);assert.deepEqual(fkv.review.estimate,estimate(fka.project));assert.deepEqual(validate(fka.project),[]);
 assert.deepEqual(fka.project.room,budgetKitchen.room);assert.ok(fka.project.pieces.every((p,i)=>JSON.stringify(p)===JSON.stringify(oak.components.includes('component-'+(i+1))?{...budgetKitchen.pieces[i],finish:'oak'}:budgetKitchen.pieces[i])));
 assert.deepEqual(bom(fka.project).panels.map(({finish,...p})=>p),bom(budgetKitchen).panels.map(({finish,...p})=>p));
 const selectedKitchen={...fkInput,designContext:{budgetJOD:7000,selectedComponentIndex:14}};
 const fks=await call('prepare',selectedKitchen);assert.equal(fks.status,200);const fksc=(await fks.json()).context.designContext.finishCostComparison;assert.equal(fksc.scope,'selected-component');assert.ok(fksc.options.every(o=>o.components.length===1&&o.components[0]==='component-15'&&o.quoteIncomplete));
 const mixedKitchen={...fkInput,designContext:{budgetJOD:5232.88}};
 const fkm=await call('prepare',mixedKitchen);assert.equal(fkm.status,200);const fkmc=(await fkm.json()).context.designContext.finishCostComparison;assert.deepEqual(fkmc.options.map(o=>[o.targetFinish,o.pricedScopeGapJOD]),[['white',0],['sand',19.06],['oak',0]]);
 console.log('PASS actual local SQLite same-geometry finish comparison 16/5332.88, scoped oak3/5132.14 synthetic approval, selected-only and mixed target; incomplete appliance scope.');
 // Actual rounded tabletop is manual-only; no hidden provider calls or price claims.
 const bareTable=applyEdit(newProject('custom'),{op:'add',piece:{id:'manual-rounded-table',type:'dining-table',x:1000,z:1000,w:2200,d:1100,h:750,rotation:0,finish:'walnut'}});
 const roundedTable=applyEdit(bareTable,{op:'update',id:'manual-rounded-table',patch:{tableProfile:'rounded'}});
 const rtInput={project:roundedTable,baseRevision:projectRevision(roundedTable),scope:{allowRoomChange:false,allowRemove:true},designContext:{budgetJOD:10000,selectedComponentIndex:0}};
 const rtPrep=await call('prepare',rtInput);assert.equal(rtPrep.status,200);const rtc=(await rtPrep.json()).context;
 assert.equal(rtc.pieces[0].tableProfile,'rounded');assert.equal(rtc.currentDesign.quoteIncomplete,true);assert.ok(!rtc.layoutCandidates?.length);
 assert.deepEqual(rtc.currentDesign.unquotedTableProfiles,[{component:'component-1',tableProfile:'rounded',reason:'ROUNDED_TABLE_MACHINING_UNQUOTED'}]);
 assert.equal(rtc.designContext.currentPricedScopeWithinTarget,null);assert.equal(rtc.designContext.quoteIncomplete,true);
 assert.equal(estimate(roundedTable).total,estimate(bareTable).total);
 const rtTool=edits=>({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits,explanation:'A coordinated natural timber finish.'}}}]}});
 for(const edit of [{op:'update',id:'component-1',patch:{tableProfile:'rectangular'}},{op:'remove',id:'component-1'}]){
   assert.equal((await call('resolve',{...rtInput,result:rtTool([edit])})).status,400);
 }
 const rtApproved=await call('resolve',{...rtInput,result:rtTool([{op:'update',id:'component-1',patch:{finish:'oak'}}])});
 assert.equal(rtApproved.status,200);const rtv=await rtApproved.json(),rta=approveProposal(roundedTable,rtv.envelope,rtv.review);
 assert.equal(rta.project.pieces[0].tableProfile,'rounded');assert.equal(rta.project.pieces[0].finish,'oak');
 assert.deepEqual(rtv.review.estimate,estimate(rta.project));assert.ok(rtv.review.estimate.unquotedTableProfiles.length);
 assert.ok(bom(rta.project).issues.some(x=>x.code==='ROUNDED_TABLE_MACHINING_TEMPLATE_REQUIRED'));
 console.log('PASS actual local SQLite rounded manual profile preserved, baseline unquoted scope, synthetic finish approved, profile/reset/removal fail closed.');
 // Actual right-hand sectional remains manual-only with unquoted supplier configuration.
 const leftSectional=applyEdit(newProject('custom'),{op:'add',piece:{id:'manual-right-sectional',type:'sectional',x:500,z:500,w:2800,d:1600,h:850,rotation:0,finish:'walnut'}});
 const rightSectional=applyEdit(leftSectional,{op:'update',id:'manual-right-sectional',patch:{sectionalHand:'right'}});
 const shInput={project:rightSectional,baseRevision:projectRevision(rightSectional),scope:{allowRoomChange:false,allowRemove:true},designContext:{budgetJOD:10000,selectedComponentIndex:0}};
 const shPrep=await call('prepare',shInput);assert.equal(shPrep.status,200);const shc=(await shPrep.json()).context;
 assert.equal(shc.pieces[0].sectionalHand,'right');assert.equal(shc.currentDesign.quoteIncomplete,true);assert.ok(!shc.layoutCandidates?.length);
 assert.deepEqual(shc.currentDesign.unquotedSectionalHands,[{component:'component-1',sectionalHand:'right',reason:'SECTIONAL_HAND_CONFIGURATION_UNQUOTED'}]);
 assert.equal(shc.designContext.currentPricedScopeWithinTarget,null);assert.equal(shc.designContext.quoteIncomplete,true);
 assert.equal(estimate(rightSectional).total,estimate(leftSectional).total);
 for(const edit of [{op:'update',id:'component-1',patch:{sectionalHand:'left'}},{op:'remove',id:'component-1'}])
  assert.equal((await call('resolve',{...shInput,result:rtTool([edit])})).status,400);
 const shApproved=await call('resolve',{...shInput,result:rtTool([{op:'update',id:'component-1',patch:{finish:'oak'}}])});
 assert.equal(shApproved.status,200);const shv=await shApproved.json(),sha=approveProposal(rightSectional,shv.envelope,shv.review);
 assert.equal(sha.project.pieces[0].sectionalHand,'right');assert.equal(sha.project.pieces[0].finish,'oak');
 assert.deepEqual(shv.review.estimate,estimate(sha.project));assert.equal(shv.review.estimate.unquotedSectionalHands[0].reason,'SECTIONAL_HAND_CONFIGURATION_UNQUOTED');
 console.log('PASS actual local SQLite protected manual right-hand sectional, unchanged baseline total, synthetic finish approved, reset/removal rejected.');
 // Manual fabric is a protected, unquoted concept profile; it coexists with right-hand return.
 const fabricSectional=applyEdit(rightSectional,{op:'update',id:'manual-right-sectional',patch:{upholsteryProfile:'boucle-taupe'}});
 const fabricInput={...shInput,project:fabricSectional,baseRevision:projectRevision(fabricSectional)};
 const fabricPrep=await call('prepare',fabricInput);assert.equal(fabricPrep.status,200);const fabricContext=(await fabricPrep.json()).context;
 assert.equal(fabricContext.pieces[0].upholsteryProfile,'boucle-taupe');assert.equal(fabricContext.pieces[0].sectionalHand,'right');
 assert.equal(fabricContext.currentDesign.quoteIncomplete,true);assert.equal(fabricContext.layoutCandidates,undefined);
 assert.deepEqual(fabricContext.currentDesign.unquotedUpholsteryProfiles,[{component:'component-1',upholsteryProfile:'boucle-taupe',reason:'UPHOLSTERY_PROFILE_CONFIGURATION_UNQUOTED'}]);
 assert.equal(fabricContext.designContext.currentPricedScopeWithinTarget,null);assert.equal(estimate(fabricSectional).total,estimate(rightSectional).total);
 for(const edit of [{op:'update',id:'component-1',patch:{upholsteryProfile:'standard'}},{op:'remove',id:'component-1'}])
  assert.equal((await call('resolve',{...fabricInput,result:rtTool([edit])})).status,400);
 const fabApproved=await call('resolve',{...fabricInput,result:rtTool([{op:'update',id:'component-1',patch:{finish:'oak'}}])});
 assert.equal(fabApproved.status,200);const fabv=await fabApproved.json(),faba=approveProposal(fabricSectional,fabv.envelope,fabv.review);
 assert.equal(faba.project.pieces[0].upholsteryProfile,'boucle-taupe');assert.equal(faba.project.pieces[0].sectionalHand,'right');
 assert.deepEqual(fabv.review.estimate,estimate(faba.project));assert.equal(fabv.review.estimate.unquotedUpholsteryProfiles[0].reason,'UPHOLSTERY_PROFILE_CONFIGURATION_UNQUOTED');
 assert.equal(fabv.review.estimate.unquotedSectionalHands[0].reason,'SECTIONAL_HAND_CONFIGURATION_UNQUOTED');
 console.log('PASS actual local SQLite protected manual upholstery plus right-hand sectional, unchanged baseline, synthetic frame finish approved, profile reset/removal rejected.');
 assert.equal((await call('prepare',{...followup,designContext:{selectedComponentIndex:999}})).status,400);
 assert.equal((await call('prepare',{...input,baseRevision:'stale'})).status,400);
 assert.equal((await stub.fetch('https://planner.internal/prepare')).status,404);
 const quota=await mf.getDurableObjectNamespace('ELKA2_QUOTA','local'),qs=quota.get(quota.idFromName('local-test-only'));
 const qcall=async(path,session)=>qs.fetch('https://quota.internal/'+path,{method:'POST',body:JSON.stringify({visitor:'0'.repeat(24),session})});
 const s1='00000000-0000-4000-8000-000000000001',s2='00000000-0000-4000-8000-000000000002';
 assert.equal((await (await qcall('usage',s1)).json()).remaining,3);
 for(const session of [s1,s1,s2])assert.equal((await (await qcall('take',session)).json()).allowed,true);
 const blocked=await (await qcall('take',s2)).json();assert.equal(blocked.allowed,false);assert.equal(blocked.code,'quota');assert.equal(blocked.remaining,0);
 await qcall('revoke',s1);assert.equal((await (await qcall('session',s1)).json()).allowed,false);
 console.log('PASS real local workerd disabled API and SQLite Planner/Quota classes and bounded context/clarification; synthetic tool result creates '+applied.project.pieces.length+' validated editable components plus distinct luxury bedroom/follow-up, luxury living validated media/follow-up rejection, executive office pairing/follow-up rejection, custom desk, console and vanity drawer numeric sweep guards, canonical luxury entryway and access follow-up, mirrored wardrobe and protected manual lighting; no provider call.');
}finally{await mf.dispose();}
