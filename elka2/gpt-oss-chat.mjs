// Offline candidate only. This is a pure adapter, with no transport,
// credentials, storage, provider access, or execution of external tools.
import {GPT_OSS_MODEL} from './gpt-oss-responses.mjs';
import {explanationAllowed,MAX_FINISH_ONLY_EDITS} from './ai.mjs';
// Reasoning is billed and counted inside the same output cap as the answer.
// Twelve complete cabinet additions need roughly 900 tokens, so 1800 left too
// little room for a reasoning model. Still one bounded, non-streaming call.
export const GPT_MAX_OUTPUT_TOKENS=4096;
// Names for this one model only. The binding call itself pins the model.
const MODEL_NAMES=new Set([GPT_OSS_MODEL,'openai/gpt-oss-120b','gpt-oss-120b']);
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v));
const own=(o,k)=>Object.hasOwn(o,k);
const bytes=v=>new TextEncoder().encode(v).byteLength;
const fail=(code='invalid_response',stage='response_envelope')=>{throw Object.assign(Error(code),{code,stage});};
// Limits the canonical validator already enforces, now stated to the model in
// the schema. Cloudflare's published input schema also asks for a description
// on every top-level tool property. Validation itself is unchanged.
const HINTS={
 edits:{description:'Exact changes, one per component; empty for an advisory or clarification.',maxItems:MAX_FINISH_ONLY_EDITS},
 explanation:{description:'Short design intent in words; empty for an advisory or clarification.',maxLength:500},
 clarification:{description:'One essential question, otherwise omit.',maxLength:300},
 advisory:{description:'Qualitative advice without changes, otherwise omit.',maxLength:700},
 layoutCandidate:{description:'One offered measured layout for a full-room request, otherwise omit.'},
 options:{description:'Only for an explicitly enabled comparison: exactly three distinct layout choices, best first, with separate measured refinements.'}
};
function describedTool(tool){
 const copy=structuredClone(tool);
 for(const [name,hint] of Object.entries(HINTS))if(plain(copy.function.parameters.properties?.[name]))Object.assign(copy.function.parameters.properties[name],hint);
 return copy;
}
export function gptOssChatRequest(chat){
 const t=chat?.tools?.[0],m=chat?.messages;
 if(!Array.isArray(m)||m.length!==2||m[0]?.role!=='system'||m[1]?.role!=='user'||
    m.some(x=>typeof x.content!=='string')||chat.tools?.length!==1||t.type!=='function'||
    t.function?.name!=='propose_design'||!plain(t.function.parameters)||typeof t.function.description!=='string')fail();
 // Use the model's documented Chat Completions tool-call envelope. Schema
 // remains server-owned, not duplicated as freeform prose. A tool result is
 // only a proposal, never an actual invocation or permission to apply.
 const contract='Return exactly one propose_design function call. Supply only the fields allowed by its schema. For a finish-only request, use update edits with exact component aliases and finish IDs; omit unrelated dimensions and fields. For an advisory or clarification use the matching field, empty edits and empty explanation. No markdown, other tools or claimed application. Leave unused fields out completely rather than sending null or empty values. Send at most twelve ordinary edits, one per component. For finish-only requests on the current room, send up to thirty-two unique existing-component update edits, each patch containing only finish; preserve every other field. No layoutCandidate with this extended finish-only allowance. If more than thirty-two finishes or more than twelve ordinary changes are needed, explicitly describe the scope of a partial proposal rather than claiming completion. The explanation is one short paragraph of design intent in words only: no digits, line breaks, prices or currency, and never the words applied, installed, approved, guaranteed or successfully. ';
 const compare=own(t.function.parameters.properties??{},'options')?'For this comparison use the options array exactly as described; top-level edits and explanation are empty, and each option must be a distinct topology with at most four refinements. If not feasible, ask a clarification or give qualitative advisory. ':'';
 return {messages:[{role:'system',content:contract+compare+m[0].content},{role:'user',content:m[1].content}],tools:[describedTool(t)],tool_choice:'required',parallel_tool_calls:false,max_tokens:GPT_MAX_OUTPUT_TOKENS,temperature:0.2,stream:false};
}
// Cloudflare GPT-OSS messages uses Chat Completions. Accept only one
// finished assistant choice and bounded final content. Reasoning is ignored.
export function finalGptChatText(raw,{maxBytes=24000,legacyFixture=false}={}){
 if(!plain(raw)||raw.error||own(raw,'output')||own(raw,'output_text'))fail();
 let content;
 if(own(raw,'choices')){
  if(own(raw,'response')||!Array.isArray(raw.choices)||raw.choices.length!==1)fail();
  const c=raw.choices[0],m=c?.message;
  if(!plain(c)||c.index!==0||!plain(m)||m.role!=='assistant')fail();
  if(c.finish_reason==='content_filter'||(m.refusal!==undefined&&m.refusal!==null))fail('blocked');
  if(c.finish_reason!=='stop')fail('invalid_response','unfinished_output');
  if(
    (m.tool_calls!==undefined&&m.tool_calls!==null&&(!Array.isArray(m.tool_calls)||m.tool_calls.length!==0))||
    (m.function_call!==undefined&&m.function_call!==null))fail();
  content=m.content;
 }else{
  if(!legacyFixture)fail();
  content=raw.response;
 }
 if(typeof content!=='string'||bytes(content)>maxBytes)fail('invalid_response','final_content');
 return content;
}
export function normalizeGptChatProposal(raw){
 if(!plain(raw)||bytes(JSON.stringify(raw))>256000)fail();
 if(raw.refusal!==undefined&&raw.refusal!==null||raw.finish_reason==='content_filter'||raw.status==='blocked')fail('blocked');
 if(raw.finish_reason!==undefined&&raw.finish_reason!==null&&!['stop','tool_calls'].includes(raw.finish_reason)||raw.status!==undefined&&raw.status!==null&&!['completed','success'].includes(raw.status))fail('invalid_response','unfinished_output');
 if(own(raw,'choices')&&own(raw,'tool_calls')||raw.function_call!==undefined&&raw.function_call!==null)fail();
 if(own(raw,'model')&&!MODEL_NAMES.has(raw.model))fail('invalid_response','model_metadata');
 if(!plain(raw.usage))fail('invalid_response','token_accounting');
 const usage=raw.usage,input=usage.prompt_tokens??usage.input_tokens,output=usage.completion_tokens??usage.output_tokens;
 if((own(usage,'prompt_tokens')&&own(usage,'input_tokens')&&usage.prompt_tokens!==usage.input_tokens)||
    (own(usage,'completion_tokens')&&own(usage,'output_tokens')&&usage.completion_tokens!==usage.output_tokens)||
    !Number.isSafeInteger(input)||input<1||input>48000||!Number.isSafeInteger(output)||output<1||output>GPT_MAX_OUTPUT_TOKENS||
    !Number.isSafeInteger(usage.total_tokens)||usage.total_tokens!==input+output)fail('invalid_response','token_accounting');
 let args;
 const calls=toolCallsIn(raw);
 if(calls){
  if(calls.length!==1)fail();
  const call=calls[0],fn=call?.function;
  if(!plain(call)||call.thought_signature||call.type!=='function'||typeof call.id!=='string'||!call.id||call.id.length>200||!plain(fn)||fn.name!=='propose_design')fail('invalid_response','final_content');
  // Some backends return the arguments already parsed. Same size bound.
  const text=plain(fn.arguments)?JSON.stringify(fn.arguments):fn.arguments;
  if(typeof text!=='string'||bytes(text)>24000)fail('invalid_response','final_content');
  try{args=JSON.parse(text);}catch{fail('invalid_response','json_format');}
 }else{
  // Some documented Chat Completions backends return a complete JSON
  // assistant message despite tool_choice. It is still parsed and validated.
  const finalText=finalGptChatText(raw).trim(),fenced=/^```(?:json)?\s*\n([\s\S]*)\n```$/i.exec(finalText);
  try{args=JSON.parse(fenced?fenced[1]:finalText);}catch{fail('invalid_response','json_format');}
 }
 if(!plain(args))fail('invalid_response','json_format');
 const tidy=tidyArguments(args);
 // This is an internal envelope, not an API tool call or authorization.
 // The canonical planner resolves and validates the full argument object.
 return {message:{role:'assistant',content:'',tool_calls:[{type:'function',id:'proposal',function:{name:'propose_design',arguments:tidy.args}}]},...(tidy.trimmed?{explanationTrimmed:true}:{})};
}
// A completed assistant turn that carries tool calls. Cloudflare's changelog
// records finish_reason having been hardcoded to "stop" for tool calls, and
// GPT-OSS can write a short preamble beside its call. That text is bounded and
// discarded, never shown or parsed. Truncated, refused, filtered, mixed or
// legacy-function replies still fail exactly as before.
function toolCallsIn(raw){
 // Workers AI's own function-calling envelope, already accepted by the
 // server for its other models. It has no finish_reason, so a reply that used
 // the whole output cap is treated as truncated.
 if(!own(raw,'choices')&&Array.isArray(raw.tool_calls)&&raw.tool_calls.length){
  if(own(raw,'output')||own(raw,'output_text')||raw.error||(raw.response!==null&&raw.response!==undefined&&(typeof raw.response!=='string'||bytes(raw.response)>24000)))fail();
  if((raw.usage.completion_tokens??raw.usage.output_tokens)>=GPT_MAX_OUTPUT_TOKENS)fail('invalid_response','unfinished_output');
  if(raw.tool_calls.some(call=>call?.thought_signature))fail('invalid_response','final_content');
  return raw.tool_calls.map(call=>plain(call)&&!own(call,'function')?{id:'native',type:'function',function:{name:call.name,arguments:call.arguments}}:call);
 }
 const c=raw.choices?.[0],m=c?.message;
 const present=Array.isArray(m?.tool_calls)&&m.tool_calls.length>0;
 if(c?.finish_reason!=='tool_calls'&&!(c?.finish_reason==='stop'&&present))return null;
 if(!Array.isArray(raw.choices)||raw.choices.length!==1||own(raw,'response')||own(raw,'output')||own(raw,'output_text')||raw.error||
    !plain(c)||c.index!==0||!plain(m)||m.role!=='assistant')fail();
 if(m.refusal!==undefined&&m.refusal!==null)fail('blocked');
 if((m.content!==null&&m.content!==undefined&&(typeof m.content!=='string'||bytes(m.content)>24000))||(m.function_call!==null&&m.function_call!==undefined)||!present)fail();
 return m.tool_calls;
}
// Remove padding only: null is never a legal value in this contract, and an
// empty unused optional string says nothing. A required field that was null is
// therefore missing, and the canonical validator still rejects it.
function checkDepth(v,depth=0){
 if(depth>8)fail('invalid_response','json_format');
 if(Array.isArray(v)||plain(v))for(const x of Object.values(v))checkDepth(x,depth+1);
}
// Only remove nulls from known schema properties and retain unknown keys for
// canonical validation. Never discard a requested unknown operation/field.
const stripNulls=(v,keys)=>plain(v)?Object.fromEntries(Object.entries(v).filter(([k,x])=>x!==null||!keys.includes(k))):v;
function tidyArguments(input){
 checkDepth(input);
 const args=stripNulls(input,['edits','explanation','advisory','clarification','layoutCandidate','options']);let trimmed=false;
 if(Array.isArray(args.options))args.options=args.options.map(o=>{if(!plain(o))return o;const t=tidyArguments(o);trimmed=trimmed||t.trimmed;return t.args;});
 if(Array.isArray(args.edits))args.edits=args.edits.map(edit=>{
  const e=stripNulls(edit,['op','id','piece','patch']);
  if(!plain(e))return e;
  const shared=['w','d','h','x','z','y','rotation','finish','interior','worktop'];
  if(plain(e.piece))e.piece=stripNulls(e.piece,['type',...shared]);
  if(plain(e.patch))e.patch=stripNulls(e.patch,e.op==='room'?['w','d','h']:shared);
  return e;
 });
 for(const k of ['advisory','clarification','layoutCandidate'])if(args[k]==='')delete args[k];
 for(const k of ['advisory','clarification','explanation'])if(typeof args[k]==='string')args[k]=args[k].replace(/\s*[\r\n\t]+\s*/g,' ').trim();
 if(own(args,'advisory')||own(args,'clarification')){
  if(!own(args,'edits'))args.edits=[];
  if(!own(args,'explanation'))args.explanation='';
 }else if(typeof args.explanation==='string'&&!explanationAllowed(args.explanation)){
  // Hide only whole sentences the existing wording rule forbids (figures,
  // prices, approval or completion claims). Nothing is written on the model's
  // behalf; the reviewer is told, and if no sentence passes it is rejected.
  let kept='';
  for(const s of args.explanation.split(/(?<=[.!?؟])\s+/u)){
   const next=kept?kept+' '+s:s;
   if(explanationAllowed(s)&&next.length<=500)kept=next;
  }
  if(kept){args.explanation=kept;trimmed=true;}
 }
 return {args,trimmed};
}
