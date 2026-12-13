import assert from 'node:assert/strict';
import worker from '../../worker/index.mjs';
const origin='https://taliakasissieh.github.io';
const env={LIMIT:{limit:async()=>({success:true})},AI:{run:async(model,input)=>{
  if(model.includes('whisper')){
    assert.equal(atob(input.audio).slice(0,4),'RIFF');
    return {text:'بدي خزانة'};
  }
  assert.ok(input.messages[0].content.includes('set_piece_finish'));
  return {response:JSON.stringify(output)};
}}};
let output={reply:'شو عرض الحيط؟'};
const call=(path,body,from=origin,type='application/json')=>worker.fetch(new Request('https://example.org/api/'+path,{
  method:body?'POST':'GET',headers:{Origin:from,'Content-Type':type,'Content-Length':String(body?.length||0)},body
}),env);
assert.equal((await call('health',null,'https://bad.example')).status,403);
assert.equal((await call('health')).status,200);
assert.equal((await call('agent/chat','a'.repeat(100000))).status,413);
assert.equal((await call('agent/chat','{}')).status,503);
const body=JSON.stringify({messages:[{role:'system',content:'Current project: {}'},{role:'user',content:'بدي خزانة'}]});
assert.equal((await (await call('agent/chat',body)).json()).message.content,output.reply);
output={calls:[{name:'wardrobe_edit',arguments:{ops:[{op:'setSize',W:2600}]}}]};
const result=await (await call('agent/chat',body)).json();
assert.equal(JSON.parse(result.message.tool_calls[0].function.arguments.ops)[0].W,2600);
output.calls[0].name='arbitrary';
assert.equal((await call('agent/chat',body)).status,503);
const wav=Buffer.alloc(2000);
wav.write('RIFF0000WAVE');
assert.equal((await (await call('voice/stt',wav,origin,'audio/wav')).json()).text,'بدي خزانة');
env.LIMIT.limit=async()=>({success:false});
assert.equal((await call('agent/chat',body)).status,429);
console.log('PASS Worker contract with simulated AI, origin, limits, bilingual response and tool restrictions');
