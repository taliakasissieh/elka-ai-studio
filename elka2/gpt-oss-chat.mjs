// Offline candidate only. This is a pure adapter, with no transport,
// credentials, storage, provider access, or execution of external tools.
import {GPT_OSS_MODEL} from './gpt-oss-responses.mjs';
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v));
const own=(o,k)=>Object.hasOwn(o,k);
const bytes=v=>new TextEncoder().encode(v).byteLength;
const fail=(code='invalid_response',stage='response_envelope')=>{throw Object.assign(Error(code),{code,stage});};
export function gptOssChatRequest(chat){
 const t=chat?.tools?.[0],m=chat?.messages;
 if(!Array.isArray(m)||m.length!==2||m[0]?.role!=='system'||m[1]?.role!=='user'||
    m.some(x=>typeof x.content!=='string')||chat.tools?.length!==1||t.type!=='function'||
    t.function?.name!=='propose_design'||!plain(t.function.parameters)||typeof t.function.description!=='string')fail();
 // Use the model's documented Chat Completions tool-call envelope. Schema
 // remains server-owned, not duplicated as freeform prose. A tool result is
 // only a proposal, never an actual invocation or permission to apply.
 const contract='Return exactly one propose_design function call. Supply only the fields allowed by its schema. For a finish-only request, use update edits with exact component aliases and finish IDs; omit unrelated dimensions and fields. For an advisory or clarification use the matching field, empty edits and empty explanation. No markdown, other tools or claimed application. ';
 return {messages:[{role:'system',content:contract+m[0].content},{role:'user',content:m[1].content}],tools:[structuredClone(t)],tool_choice:'required',parallel_tool_calls:false,max_tokens:1800,temperature:0.2,stream:false};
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
 if(own(raw,'model')&&raw.model!==GPT_OSS_MODEL)fail('invalid_response','model_metadata');
 if(!plain(raw.usage))fail('invalid_response','token_accounting');
 const usage=raw.usage,input=usage.prompt_tokens??usage.input_tokens,output=usage.completion_tokens??usage.output_tokens;
 if((own(usage,'prompt_tokens')&&own(usage,'input_tokens')&&usage.prompt_tokens!==usage.input_tokens)||
    (own(usage,'completion_tokens')&&own(usage,'output_tokens')&&usage.completion_tokens!==usage.output_tokens)||
    !Number.isSafeInteger(input)||input<1||input>48000||!Number.isSafeInteger(output)||output<1||output>1800||
    !Number.isSafeInteger(usage.total_tokens)||usage.total_tokens!==input+output)fail('invalid_response','token_accounting');
 let args;
 const c=raw.choices?.[0],m=c?.message;
 if(c?.finish_reason==='tool_calls'){
  if(!Array.isArray(raw.choices)||raw.choices.length!==1||own(raw,'response')||own(raw,'output')||own(raw,'output_text')||raw.error||
     !plain(c)||c.index!==0||!plain(m)||m.role!=='assistant'||(m.refusal!==undefined&&m.refusal!==null))fail();
  if((m.content!==null&&m.content!==undefined&&m.content!=='')||(m.function_call!==null&&m.function_call!==undefined)||
     !Array.isArray(m.tool_calls)||m.tool_calls.length!==1)fail();
  const call=m.tool_calls[0],fn=call?.function;
  if(!plain(call)||call.type!=='function'||typeof call.id!=='string'||!call.id||call.id.length>200||!plain(fn)||fn.name!=='propose_design'||
     typeof fn.arguments!=='string'||bytes(fn.arguments)>24000)fail('invalid_response','final_content');
  try{args=JSON.parse(fn.arguments);}catch{fail('invalid_response','json_format');}
 }else{
  // Some documented Chat Completions backends return a complete JSON
  // assistant message despite tool_choice. It is still parsed and validated.
  const finalText=finalGptChatText(raw);
  try{args=JSON.parse(finalText);}catch{fail('invalid_response','json_format');}
 }
 if(!plain(args))fail('invalid_response','json_format');
 // This is an internal envelope, not an API tool call or authorization.
 // The canonical planner resolves and validates the full argument object.
 return {message:{role:'assistant',content:'',tool_calls:[{type:'function',id:'proposal',function:{name:'propose_design',arguments:args}}]}};
}
