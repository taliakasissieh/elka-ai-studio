// Offline candidate protocol. No transport, credentials, storage or tool execution.
// A future binding compatibility check must establish that the provider honors
// every supplied bound. This module alone does not authorize live inference.
export const GPT_OSS_MODEL='@cf/openai/gpt-oss-120b';
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v));
const fail=code=>{throw Object.assign(Error(code),{code});};
export function gptOssRequest(chat){
 const tool=chat?.tools?.[0];
 if(!Array.isArray(chat?.messages)||chat.messages.length!==2||chat.messages[0]?.role!=='system'||chat.messages[1]?.role!=='user'||chat.messages.some(m=>typeof m.content!=='string')||
    chat.tools.length!==1||tool.type!=='function'||tool.function?.name!=='propose_design'||!plain(tool.function.parameters))fail('invalid_response');
 return {input:structuredClone(chat.messages),tools:[{type:'function',name:'propose_design',description:tool.function.description,parameters:structuredClone(tool.function.parameters),strict:false}],
  tool_choice:{type:'function',name:'propose_design'},parallel_tool_calls:false,max_output_tokens:1800,reasoning:{effort:'low'},store:false,stream:false};
}
export function normalizeGptOssResponse(raw){
 if(!plain(raw)||raw.status!=='completed'||!Array.isArray(raw.output)||raw.output.length<1||raw.output.length>8||raw.error||raw.incomplete_details)fail('invalid_response');
 // Reasoning metadata is ignored; it is never persisted, presented or
 // executed. Only one actual, completed custom call may be passed onward.
 const calls=[];
 for(const item of raw.output){
  if(!plain(item))fail('invalid_response');
  if(item.type==='reasoning')continue;
  if(item.type==='message'&&Array.isArray(item.content)&&item.content.some(c=>c?.type==='refusal'))fail('blocked');
  if(item.type!=='function_call'||item.name!=='propose_design'||item.status!=='completed'||typeof item.call_id!=='string'||!item.call_id||typeof item.arguments!=='string'||item.arguments.length>24000)fail('invalid_response');
  calls.push(item);
 }
 if(calls.length!==1)fail('invalid_response');
 // Require a JSON object before forwarding; the existing server-owned
 // proposalContract validates nested shape, edit authorization and geometry.
 let args;try{args=JSON.parse(calls[0].arguments);}catch{fail('invalid_response');}
 if(!plain(args))fail('invalid_response');
 return {message:{role:'assistant',content:'',tool_calls:[{type:'function',id:'proposal',function:{name:'propose_design',arguments:args}}]}};
}
