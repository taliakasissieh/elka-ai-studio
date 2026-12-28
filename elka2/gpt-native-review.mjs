// Offline experiment only: documented native Workers AI messages transport.
// No network, no caller-supplied prompt, no credentials, no quota or server
// routes. The original GPT-OSS Responses compatibility allowance is untouched.
import {proposalContract} from './ai-contract.mjs';
import {projectRevision} from './ai.mjs';
import {finalGptChatText} from './gpt-oss-chat.mjs';
import {GPT_OSS_MODEL} from './gpt-oss-responses.mjs';
const fail=()=>{throw Object.assign(new Error('invalid_response'),{code:'invalid_response'});};
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v));
const exact=(v,keys)=>plain(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const bytes=v=>new TextEncoder().encode(v).byteLength;
function sample(){return {id:'gpt-native-living-review',name:'Fictional living room',kind:'custom',
 room:{w:5000,d:4000,h:2700},pieces:[
 {id:'fixed-sofa',type:'sofa',w:2200,d:950,h:800,x:0,z:0,rotation:0,finish:'oak'},
 {id:'fixed-chair',type:'lounge-chair',w:860,d:860,h:800,x:3200,z:1700,rotation:90,finish:'walnut'}
 ]};}
export function prepareNativeReview(){
 const p=sample(),c=proposalContract(p,{allowRoomChange:false,allowRemove:false});
 // This is a different design-choice experiment, not a retry of the old
 // forced function call. Do not request JSON-mode constraints that Cloudflare
 // does not explicitly list as supported on GPT-OSS. Validate text locally.
 const payload={messages:[{role:'system',content:'ELKA synthetic living-room material coordination exercise. Return exactly one JSON object, with keys "edits" and "explanation". Select a coherent finish for the lounge chair from oak or charcoal to coordinate with the existing sofa. Only one update to component-2, patch containing finish only. Leave all geometry unchanged. Explain your material choice briefly without numbers, prices, certifications or claims that edits were applied. No markdown. Context: '+JSON.stringify({pieces:c.context.pieces,room:c.context.room})},{role:'user',content:'Make the lounge chair coordinate with the oak sofa for a contemporary luxury living room.'}],stream:false,max_tokens:1024,temperature:0.2};
 if(bytes(JSON.stringify(payload))>12000)throw new Error('invalid_request');
 return {model:GPT_OSS_MODEL,payload,baseRevision:projectRevision(p)};
}
export function validateNativeReview(raw){
 // Exact response shape for this offline candidate. No extraction from
 // markdown, invisible reasoning, arbitrary tool names, or unbounded data.
 let a;try{a=JSON.parse(finalGptChatText(raw,{maxBytes:6000,legacyFixture:true}));}catch{fail();}
 if(!exact(a,['edits','explanation'])||typeof a.explanation!=='string'||!a.explanation.trim()||a.explanation.length>240||
 !Array.isArray(a.edits)||a.edits.length!==1)fail();
 const edit=a.edits[0];
 if(!exact(edit,['op','id','patch'])||edit.op!=='update'||edit.id!=='component-2'||!exact(edit.patch,['finish'])||!['oak','charcoal'].includes(edit.patch.finish))fail();
 const p=sample(),c=proposalContract(p,{allowRoomChange:false,allowRemove:false});
 const result=c.read({message:{role:'assistant',content:'',tool_calls:[{type:'function',id:'native-candidate-synthetic',function:{name:'propose_design',arguments:a}}]}},p);
 const expected={...p,pieces:[p.pieces[0],{...p.pieces[1],finish:edit.patch.finish}]};
 if(!result.review.requiresApproval||projectRevision(result.review.project)!==projectRevision(expected))fail();
 return {source:'offline-native-protocol-fixture',model:GPT_OSS_MODEL,baseRevision:projectRevision(p),proposal:result.envelope,review:result.review};
}
