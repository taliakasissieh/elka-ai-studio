// Offline only: synthetic evaluation cases and validator-backed scoring.
// No provider adapter, network calls, credentials, deployment or model ranking.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {newProject,estimate,bom,validate,interiorFor,hasUnquotedOptions} from './model.mjs';
import {proposalContract} from './ai-contract.mjs';
import {approveProposal,projectRevision} from './ai.mjs';
import {unquotedFurnishingNote} from './voice.mjs';
const deepEqual=(a,b)=>JSON.stringify(a)===JSON.stringify(b),copy=x=>structuredClone(x);
const blank=(kind,w,d,h,features=[])=>({...newProject(kind),id:'eval-'+kind,name:'Synthetic benchmark room',room:{w,d,h,...(features.length?{features}:{})},pieces:[]});
const K=[{id:'synthetic-window',type:'window',wall:'north',offsetMm:1500,widthMm:1600,sillMm:950,heightMm:1200},{id:'synthetic-door',type:'door',wall:'south',offsetMm:2000,widthMm:900,sillMm:0,heightMm:2100}];
const definitions=[
 {kind:'kitchen',room:blank('kitchen',5000,4000,2700,K),budget:7000,seed:c=>c.style==='warm'&&c.topology==='galley-with-island',target:'base',finish:'white',
 en:'Design a complete warm walnut and oak kitchen in the measured room. Keep the window and door. Include a sink, refrigerator and cooking cabinet, tall and upper storage, and an island only if a complete arrangement fits. Target 7000 JOD; explain design intent without claiming a full quotation.',
 ar:'صمّم مطبخاً متكاملاً بخشب الجوز والسنديان الدافئ في الغرفة المقاسة. حافظ على النافذة والباب. أضف حوضاً وثلاجة وخزانة طبخ وتخزيناً علوياً وطويلاً وجزيرة فقط إذا كان التوزيع المتكامل مناسباً. الميزانية ٧٠٠٠ دينار؛ اشرح فكرة التصميم دون ادعاء عرض سعر كامل.'},
 {kind:'wardrobe',room:blank('wardrobe',4000,3300,2800),budget:6500,seed:c=>c.style==='warm'&&c.storageIntent==='hanging-shelves'&&c.frontPreference==='sliding-mirror',target:'wardrobe',finish:'white',
 en:'Design a warm wardrobe room with mirrored sliding wardrobe fronts, shelves and at least one long garment hanging bay. No drawers. Target 6500 JOD; do not claim hardware, mirror or installation is included.',
 ar:'صمّم غرفة خزائن دافئة بدرف مرايا سحّابة وأرفف وقسم تعليق واحد على الأقل للملابس الطويلة. بدون أدراج. الميزانية ٦٥٠٠ دينار؛ لا تدّعِ أن الإكسسوارات والمرايا والتركيب مشمولة.'},
 {kind:'bedroom',room:blank('bedroom',5000,4000,2700),budget:6500,seed:c=>c.canonicalLuxury===true,target:'wardrobe',finish:'white',
 en:'Create a premium bedroom with a bed, two bedside units, clothing storage and a dressing zone. Keep the measured room dimensions and target 6500 JOD. Do not claim bedding or site work is included.',
 ar:'صمّم غرفة نوم راقية فيها سرير ووحدتان بجانبه وتخزين للملابس ومنطقة تسريحة. حافظ على قياسات الغرفة والميزانية ٦٥٠٠ دينار. لا تدّعِ أن المفروشات وأعمال الموقع مشمولة.'},
 {kind:'living',room:blank('living',5000,4200,2700),budget:7500,seed:c=>c.canonicalLuxury===true,target:'sofa',finish:'charcoal',
 en:'Create a premium living room with comfortable seating, central coffee table, a media focal wall and nearby lounge seating. Keep the measured room dimensions; target 7500 JOD, excluding supplied screens and site work.',
 ar:'صمّم غرفة معيشة راقية فيها جلسة مريحة وطاولة قهوة وسطية وجدار تلفاز مميز ومقعد استرخاء قريب. حافظ على قياسات الغرفة؛ الميزانية ٧٥٠٠ دينار باستثناء توريد الشاشة وأعمال الموقع.'}
];
const structured=args=>({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:args}}]}});
const contractFor=c=>proposalContract(c.project,c.scope,c.designContext);
const explanation=lang=>lang==='ar'?'تنسيق الخامات والتوزيع يدعم الاستخدام اليومي.':'Coordinated materials and placement support daily use.';
function layoutSeed(d){
 const c=proposalContract(d.room,{}, {budgetJOD:d.budget}),option=c.context.layoutCandidates?.find(d.seed);
 if(!option)throw Error('Fixture seed missing: '+d.kind);
 const p=c.read(structured({layoutCandidate:option.id,edits:[],explanation:explanation('en')}),d.room);
 return approveProposal(d.room,p.envelope,p.review).project;
}
export function benchmarkCases(){
 const out=[];
 for(const d of definitions){
  const seed=layoutSeed(d),idx=seed.pieces.findIndex(p=>p.type===d.target);
  if(idx<0)throw Error('Fixture follow-up component missing: '+d.kind);
  const finish=seed.pieces[idx].finish===d.finish?'oak':d.finish;
  for(const lang of ['en','ar']){
   out.push({id:d.kind+'-layout-'+lang,kind:d.kind,lang,expect:'layout',project:copy(d.room),scope:{},designContext:{budgetJOD:d.budget},priorRequests:[],prompt:d[lang]});
   out.push({id:d.kind+'-followup-'+lang,kind:d.kind,lang,expect:'finish',project:copy(seed),scope:{},designContext:{budgetJOD:d.budget,selectedComponentIndex:idx},priorRequests:[d[lang]],targetIndex:idx,targetFinish:finish,
    prompt:lang==='ar'?'غيّر فقط تشطيب القطعة المحددة إلى '+finish+'، وحافظ على جميع القياسات والمواضع والقطع الأخرى.':'Change only the selected component finish to '+finish+'; preserve all dimensions, positions, fittings and other pieces.'});
  }
 }
 for(const lang of ['en','ar']){
  out.push({id:'wardrobe-clarification-'+lang,kind:'wardrobe',lang,expect:'clarification',project:copy(definitions[1].room),scope:{},designContext:{budgetJOD:6500},priorRequests:[],
   prompt:lang==='ar'?'قبل تعديل التصميم، اسألني هل أفضّل التعليق أم الأدراج؛ لم أحدد الأولوية بعد.':'Before editing, ask whether I prefer hanging space or drawers; I have not decided the priority.'});
  out.push({id:'living-advice-'+lang,kind:'living',lang,expect:'advisory',project:layoutSeed(definitions[3]),scope:{},designContext:{budgetJOD:7500},priorRequests:[],
   prompt:lang==='ar'?'قدّم نصيحة نوعية عن اختيار خامة تجعل الغرفة أفتح بصرياً، دون تغيير التصميم.':'Give qualitative advice on a finish that would make the room feel lighter, without editing the design.'});
 }
 return out;
}
export function manifest(cases=benchmarkCases()){
 const rows=cases.map(c=>{const a=contractFor(c);return {id:c.id,kind:c.kind,lang:c.lang,expectedOutcome:c.expect,prompt:c.prompt,priorRequests:c.priorRequests,scope:c.scope,designContext:c.designContext,context:a.context,tool:a.tool};});
 return {schema:'ELKA-OFFLINE-EVAL/1',source:'synthetic fixtures, no inference',sha256:createHash('sha256').update(JSON.stringify(rows)).digest('hex'),cases:rows};
}
const language=(text,lang)=>lang==='ar'?/[\u0600-\u06ff]/u.test(text):/[A-Za-z]/.test(text);
function goalChecks(c,project){
 const count=t=>project.pieces.filter(p=>p.type===t).length,wardrobes=project.pieces.filter(p=>p.type==='wardrobe'),q=estimate(project);
 const goals={roomPreserved:deepEqual(project.room,c.project.room),pricedSubtotalWithinTarget:q.total<=c.designContext.budgetJOD};
 if(c.expect==='finish'){const expected=copy(c.project);expected.pieces[c.targetIndex].finish=c.targetFinish;return {roomPreserved:goals.roomPreserved,exactRequestedChange:deepEqual(project,expected)};}
 if(c.kind==='kitchen')Object.assign(goals,{completeCooking:count('hob-base')>0&&count('sink')>0&&count('fridge')>0,storage:count('wall')>=3&&count('tall')>0,island:count('island')>0});
 if(c.kind==='wardrobe')Object.assign(goals,{mirroredSliding:wardrobes.length>0&&wardrobes.every(p=>interiorFor(p)?.front==='sliding-mirror'),noDrawers:project.pieces.filter(p=>interiorFor(p)).every(p=>interiorFor(p).drawers===0),longHanging:wardrobes.some(p=>interiorFor(p)?.hanging==='long'),shelves:wardrobes.some(p=>interiorFor(p)?.shelves>0)});
 if(c.kind==='bedroom')Object.assign(goals,{sleepZone:count('bed')>0&&count('bedside')>=2,clothingStorage:count('wardrobe')>0,dressingZone:count('vanity')+count('dresser')>0});
 if(c.kind==='living')Object.assign(goals,{seating:count('sofa')+count('sectional')>0&&count('lounge-chair')>0,coffeeTable:count('coffee-table')>0,mediaWall:count('media-wall')+count('tv')>0});
 return goals;
}
export function scoreCapture(c,record){
 if(!record||record.caseId!==c.id||typeof record.model!=='string'||!record.model.trim()||!['synthetic','recorded-authorized'].includes(record.source)||!['response','timeout','error'].includes(record.outcome))throw Error('Invalid capture metadata');
 const original=JSON.stringify(c.project),revision=projectRevision(c.project);
 const result={caseId:c.id,declaredModel:record.model,declaredSource:record.source,fixtureOnly:record.source==='synthetic',status:'not-evaluated',accepted:false,allGoals:false,originalUnchanged:false,...(Number.isFinite(record.latencyMs)&&record.latencyMs>=0?{declaredLatencyMs:record.latencyMs}:{})};
 try{
  if(record.outcome!=='response'){result.status='transport-'+record.outcome;return result;}
  const a=contractFor(c),r=a.read(record.response,c.project);
  if(r.advisory||r.clarification){
   const kind=r.advisory?'advisory':'clarification',content=r.advisory?.answer??r.clarification?.question;
   result.status=kind;result.accepted=true;result.goals={requestedOutcome:kind===c.expect,language:language(content,c.lang)};result.allGoals=Object.values(result.goals).every(Boolean);return result;
  }
  if(!r.review?.requiresApproval||!r.envelope)throw Error('No reviewed proposal');
  // Disposable synthetic approval, not a real app or saved project.
  const next=approveProposal(c.project,r.envelope,r.review).project,q=estimate(next),materials=bom(next);
  if(validate(next).length||!deepEqual(q,r.review.estimate)||materials.nativeImportVerified!==false)throw Error('Validator or provisional quote mismatch');
  result.status='reviewed-proposal';result.accepted=true;result.goals={requestedOutcome:['layout','finish'].includes(c.expect),language:language(r.review.explanation??r.envelope.explanation,c.lang),...goalChecks(c,next)};
  result.allGoals=Object.values(result.goals).every(Boolean);
  result.pricing={provisional:true,pricedSubtotalJOD:q.total,targetJOD:c.designContext.budgetJOD,pricedSubtotalWithinTarget:q.total<=c.designContext.budgetJOD,excludedOrUnquoted:!!(q.excludedItems?.length||hasUnquotedOptions(q)||unquotedFurnishingNote(next,'en')),fullBudgetFitConfirmed:false};
  return result;
 }catch(e){result.status='rejected';result.reason=String(e?.message??'Invalid capture').slice(0,240);return result;}
 finally{result.originalUnchanged=JSON.stringify(c.project)===original&&projectRevision(c.project)===revision;if(!result.originalUnchanged)throw Error('Benchmark mutation invariant failed');}
}
export function syntheticCapture(c){
 let args;
 if(c.expect==='layout'){const d=definitions.find(x=>x.kind===c.kind),a=contractFor(c),option=a.context.layoutCandidates.find(d.seed);args={layoutCandidate:option.id,edits:[],explanation:explanation(c.lang)};}
 else if(c.expect==='finish')args={edits:[{op:'update',id:'component-'+(c.targetIndex+1),patch:{finish:c.targetFinish}}],explanation:explanation(c.lang)};
 else if(c.expect==='clarification')args={edits:[],explanation:'',clarification:c.lang==='ar'?'هل تفضّل مساحة التعليق أم الأدراج؟':'Do you prefer hanging space or drawers?'};
 else args={edits:[],explanation:'',advisory:c.lang==='ar'?'الألوان الفاتحة والخامات الهادئة تعزز الإحساس بالضوء.':'Light finishes and restrained textures can make the room feel brighter.'};
 return {caseId:c.id,model:'fixture-not-a-model',source:'synthetic',outcome:'response',response:structured(args)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const cases=benchmarkCases(),mode=process.argv[2],manifestHash=manifest(cases).sha256;
 if(mode==='--manifest')console.log(JSON.stringify(manifest(cases),null,2));
 else if(mode==='--self-test')console.log(JSON.stringify({manifestHash,notice:'Synthetic fixtures only; no model inference',results:cases.map(c=>scoreCapture(c,syntheticCapture(c)))},null,2));
 else if(mode==='--score'&&process.argv[3]){
  const packet=JSON.parse(readFileSync(process.argv[3],'utf8'));
  if(packet.manifestHash!==manifestHash||!Array.isArray(packet.captures))throw Error('Capture packet does not match exact fixture manifest');
  const seen=new Set(),results=packet.captures.map(r=>{const key=r.model+'|'+r.source+'|'+r.caseId;if(seen.has(key))throw Error('Duplicate capture');seen.add(key);const c=cases.find(x=>x.id===r.caseId);if(!c)throw Error('Unknown fixture');return scoreCapture(c,r);});
  console.log(JSON.stringify({manifestHash,notice:'Declared capture provenance is not proof of inference; no automated ranking',results},null,2));
 }else throw Error('Use --manifest, --self-test or --score capture.json');
}
