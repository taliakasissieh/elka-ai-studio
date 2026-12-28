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
 const contract='Return exactly one JSON object as final assistant content, no markdown, prose outside JSON or external tool calls. The internal ELKA editor validates your JSON after generation; nothing is applied until the owner approves. Schema: '+JSON.stringify(t.function.parameters)+'\nContract: '+t.function.description+'\n';
 const system=m[0].content.replaceAll('Use the sole tool','Return one JSON object').replaceAll('use the sole tool','return one JSON object');
 return {messages:[{role:'system',content:contract+system},{role:'user',content:m[1].content}],max_tokens:1800,temperature:0.2,stream:false};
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
 const finalText=finalGptChatText(raw);
 try{args=JSON.parse(finalText);}catch{fail('invalid_response','json_format');}
 if(!plain(args))fail('invalid_response','json_format');
 // This is an internal envelope, not an API tool call or authorization.
 // The canonical planner resolves and validates the full argument object.
 return {message:{role:'assistant',content:'',tool_calls:[{type:'function',id:'proposal',function:{name:'propose_design',arguments:args}}]}};
}
