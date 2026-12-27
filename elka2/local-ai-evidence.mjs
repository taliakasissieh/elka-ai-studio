// Offline local-only demonstration, never deploy or import into browser.
// Model weights/runtime are separate public Apache/MIT artifacts.
// All geometry is fictional. Exactly one local inference request per turn.
import fs from 'node:fs';
import {proposalContract} from './ai-contract.mjs';
import {approveProposal,projectRevision} from './ai.mjs';
import {newProject,estimate,validate} from './model.mjs';
const URL='http://127.0.0.1:8765/v1/chat/completions';
const model='Qwen3-4B-Q4_K_M.gguf';
const identity={model:'Qwen/Qwen3-4B-GGUF',quantization:'Q4_K_M',revision:'bc640142c66e1fdd12af0bd68f40445458f3869b',license:'Apache-2.0',runtime:'llama.cpp b13733 / fa786e7e9',engine:'local CPU only',notGPTOSS:true,notLiveProvider:true};
const wrap=arg=>({message:{role:'assistant',content:'',tool_calls:[{type:'function',function:{name:'propose_design',arguments:arg}}]}});
const text=v=>JSON.stringify(v);
const out={schema:'elka-recorded-local-ai/1',source:'recorded-local-model-not-live',fictional:true,model:identity,turns:[]};
function save(){fs.writeFileSync('local-ai-evidence.json',JSON.stringify(out,null,2));}
async function run(p,scope,focus,prompt,context,schema){
 const c=proposalContract(p,scope,focus),snapshot=projectRevision(p);
 const input={model,messages:[{role:'system',content:'You are an ELKA architectural furniture designer. Output only a JSON object for the sole propose_design function. Use the validated option IDs and current furniture aliases. Never invent supplier costs, installation approval or claim budget fit. Explanation describes actual design intent only, no prices or measurements. The model does not apply edits. /no_think'},{role:'user',content:prompt+'\nActual measured ELKA contract evidence: '+text(context(c.context))+'\nRespond with exactly the JSON object matching the schema. The explanation must be a short qualitative sentence about furniture placement and materials ONLY. No numbers, IDs, price, budget, costs, savings, currency, approval or claims that a design was applied.'}],temperature:0.1,top_p:0.8,max_tokens:400,stream:false,chat_template_kwargs:{enable_thinking:false},response_format:{type:'json_object',schema:schema(c.tool.function.parameters)}};
 let ms=performance.now(),r=await fetch(URL,{method:'POST',headers:{'Content-Type':'application/json'},body:text(input),signal:AbortSignal.timeout(240000)}),j=await r.json();ms=Math.round(performance.now()-ms);
 if(!r.ok)throw Error('Local runtime status '+r.status+': '+text(j).slice(0,500));
 const raw=j.choices?.[0]?.message?.content;
 if(typeof raw!=='string')throw Error('No final structured model output');
 // Never save reasoning_content. Preserve final model output verbatim.
 let parsed;try{parsed=JSON.parse(raw);}catch{parsed=null;}
 const result={prompt,elapsedMs:ms,usage:j.usage??null,finalStructuredResponse:parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?parsed:null,requestContextBytes:Buffer.byteLength(text(input)),originalProject:p,accepted:false};
 out.turns.push(result);save();
 try{
  if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw Error('Final response was not a JSON object');const v=c.read(wrap(parsed),p);const q=approveProposal(p,v.envelope,v.review).project;
  if(projectRevision(p)!==snapshot||validate(q).length)throw Error('Unexpected mutation or invalid geometry');
  Object.assign(result,{accepted:true,proposal:v.envelope,revision:projectRevision(q),project:q,estimate:estimate(q),review:v.review});save();
  return q;
 }catch(e){result.validationError=String(e.message);save();throw e;}
}
const p={...newProject('kitchen'),id:'fictional-kitchen',name:'Fictional local kitchen',room:{w:5000,d:4000,h:2700},pieces:[]};
const obj=(properties,required)=>({type:'object',properties,required,additionalProperties:false});
const scope={allowRemove:true,allowRoomChange:false};
const initialPrompt='Design a complete fictional kitchen. Prefer a real independent island, warm timber and storage, with a 7,000 JOD priced-component target. Select one actual measured layout candidate. No edits after selecting it.';
const q=await run(p,scope,{budgetJOD:7000},initialPrompt,c=>({kind:c.kind,room:c.room,layoutCandidates:c.layoutCandidates,layoutGeometries:c.layoutGeometries.map(g=>({id:g.id,program:g.program,clearances:g.clearances})),designContext:c.designContext,layoutInstruction:c.layoutInstruction}),schema=>obj({layoutCandidate:schema.properties.layoutCandidate,edits:{type:'array',maxItems:0,items:{type:'object'}},explanation:{type:'string',minLength:8,maxLength:160,pattern:"^[A-Za-z ,.'-]+$"}},['layoutCandidate','edits','explanation']));
const eligible=q.pieces.findIndex(v=>v.type==='island'&&v.finish!=='oak')>=0?q.pieces.findIndex(v=>v.type==='island'&&v.finish!=='oak'):q.pieces.findIndex(v=>['base','drawer','wall','tall','island'].includes(v.type)&&v.finish!=='oak');
if(eligible<0)throw Error('Selected layout lacks eligible non-oak cabinet for requested follow-up');
const focus={budgetJOD:7000,selectedComponentIndex:eligible};
const next=await run(q,{allowRemove:false,allowRoomChange:false},focus,'Change only the selected '+q.pieces[eligible].type+' to light oak, keep every dimension and other component unchanged.',c=>({kind:c.kind,room:c.room,pieces:c.pieces,currentDesign:c.currentDesign,designContext:c.designContext,finishes:c.finishes}),schema=>obj({edits:{type:'array',minItems:1,maxItems:1,items:obj({op:{type:'string',enum:['update']},id:schema.properties.edits.items.properties.id,patch:obj({finish:{type:'string',enum:['oak','walnut','white','sage','charcoal','sand']}},['finish'])},['op','id','patch'])},explanation:{type:'string',minLength:8,maxLength:160,pattern:"^[A-Za-z ,.'-]+$"}},['edits','explanation']));
out.followupExact=next.pieces.length===q.pieces.length&&next.pieces.every((v,i)=>i===eligible?JSON.stringify({...v,finish:q.pieces[i].finish})===JSON.stringify(q.pieces[i])&&v.finish==='oak':JSON.stringify(v)===JSON.stringify(q.pieces[i]));
save();if(!out.followupExact)throw Error('Follow-up did not satisfy requested exact finish-only edit');
console.log(JSON.stringify({model:identity,turns:out.turns.map(t=>({elapsedMs:t.elapsedMs,usage:t.usage,accepted:t.accepted,finalStructuredResponse:t.finalStructuredResponse,total:t.estimate.total,componentCount:t.project.pieces.length})),followupExact:out.followupExact},null,2));
