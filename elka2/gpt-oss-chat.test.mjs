import test from 'node:test';
import assert from 'node:assert/strict';
import {gptOssChatRequest,normalizeGptChatProposal,finalGptChatText} from './gpt-oss-chat.mjs';
import {proposalContract} from './ai-contract.mjs';
import {newProject} from './model.mjs';
const answer={edits:[{op:'update',id:'component-1',patch:{finish:'oak'}}],explanation:'The oak finish adds warmth.'};
const raw=()=>({id:'chatcmpl-fixture',model:'@cf/openai/gpt-oss-120b',choices:[{index:0,message:{role:'assistant',content:JSON.stringify(answer),reasoning_content:'NEVER EXPOSE REASONING',refusal:null,tool_calls:null},finish_reason:'stop'}],usage:{prompt_tokens:1200,completion_tokens:70,total_tokens:1270}});
test('offline Chat Completions wire carries exact server-owned schema and measured user content, no storage, tools or unsupported controls',()=>{
 const c=proposalContract(newProject('kitchen'));
 const messages=[{role:'system',content:'Use the sole tool for the current measured design.'},{role:'user',content:'Use oak.'}];
 const req=gptOssChatRequest({messages,tools:[c.tool]});
 assert.deepEqual(Object.keys(req).sort(),['max_tokens','messages','stream','temperature']);
 assert.equal(req.max_tokens,1800);assert.equal(req.stream,false);
 const sys=req.messages[0].content;
 assert.ok(sys.includes(JSON.stringify(c.tool.function.parameters)));assert.ok(sys.includes(c.tool.function.description));
 assert.ok(!sys.includes('Use the sole tool'));assert.deepEqual(req.messages[1],messages[1]);
 assert.throws(()=>gptOssChatRequest({messages,tools:[c.tool,{type:'web_search'}]}),/invalid_response/);
});
test('normal studio final content becomes only the internal proposal envelope, not an external tool or approval',()=>{
 const result=normalizeGptChatProposal(raw());
 assert.deepEqual(result.message.tool_calls[0].function.arguments,answer);
 assert.ok(!JSON.stringify(result).includes('NEVER EXPOSE REASONING'));
 assert.equal(result.message.tool_calls[0].function.name,'propose_design');
 assert.throws(()=>normalizeGptChatProposal({response:JSON.stringify(answer),usage:raw().usage}),/invalid_response/);
});
test('rejects interrupted, mixed, malformed, unsupported model, forged usage, reasoning-only and external call responses',()=>{
 const invalid=[
  r=>{r.response=JSON.stringify(answer);},r=>{r.output=[{}];},r=>{r.choices=[];},r=>{r.choices.push(r.choices[0]);},
  r=>{r.choices[0].index=1;},r=>{r.choices[0].finish_reason='length';},
  r=>{r.choices[0].finish_reason='tool_calls';},r=>{r.choices[0].message.role='user';},
  r=>{r.choices[0].message.content=null;r.choices[0].message.reasoning_content=JSON.stringify(answer);},
  r=>{r.choices[0].message.tool_calls=[{id:'unexpected'}];},
  r=>{r.choices[0].message.function_call={name:'unexpected'};},
  r=>{r.choices[0].message.content='not JSON';},
  r=>{r.choices[0].message.content='[]';},
  r=>{r.choices[0].message.content='x'.repeat(24001);},
  r=>{r.model='other';},r=>{r.error='error';},r=>{delete r.usage;},
  r=>{r.usage.total_tokens=1;},r=>{r.usage.completion_tokens=1801;r.usage.total_tokens=3001;},
  r=>{r.usage.input_tokens=1;},r=>{r.choices[0].message.reasoning_content='x'.repeat(256001);}
 ];
 for(const change of invalid){const r=raw();change(r);assert.throws(()=>normalizeGptChatProposal(r),/invalid_response/);}
 const declined=raw();declined.choices[0].message.refusal='blocked';assert.throws(()=>normalizeGptChatProposal(declined),/blocked/);
 const filtered=raw();filtered.choices[0].finish_reason='content_filter';assert.throws(()=>normalizeGptChatProposal(filtered),/blocked/);
});
test('legacy native fixture response is available only when explicitly requested and cannot coexist with choices',()=>{
 assert.equal(finalGptChatText({response:'{}'},{legacyFixture:true}),'{}');
 assert.throws(()=>finalGptChatText({response:'{}'}),/invalid_response/);
 assert.throws(()=>finalGptChatText({...raw(),response:'{}'},{legacyFixture:true}),/invalid_response/);
});
