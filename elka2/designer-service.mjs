// Frontend adapter for the *separate* adult-authorized ELKA2 review Worker.
// It does nothing at the owner-only static Site or any other origin.
export const ADULT_REVIEW_ORIGIN='https://elka2-ai-review.talia-kasissieh.workers.dev';
import {safeProposalDetail} from './proposal-diagnostics.mjs';
const diagnostics=new Set(['response_envelope','unfinished_output','final_content','model_metadata','token_accounting','json_format','proposal_validation','request_rejected']);
export function safeProposalDiagnostic(value){return diagnostics.has(value)?value:null;}
const failure=(code,body={})=>Object.assign(new Error(code),{code,remaining:body.remaining,resetAt:body.resetAt,requestId:typeof body.requestId==='string'&&/^[a-f0-9-]{36}$/i.test(body.requestId)?body.requestId:null,diagnostic:['invalid_response','provider_unavailable'].includes(code)?safeProposalDiagnostic(body.diagnostic):null,detail:code==='invalid_response'?safeProposalDetail(body.detail):null});
export function createReviewDesignerService({origin=globalThis.location?.origin,fetchImpl=globalThis.fetch?.bind(globalThis)}={}){
 if(origin!==ADULT_REVIEW_ORIGIN||typeof fetchImpl!=='function')return null;
 const request=async(path,method,body,signal)=>{
  const init={method,credentials:'same-origin',cache:'no-store',redirect:'error',signal,headers:{Accept:'application/json'}};
  if(method==='POST'){init.headers['Content-Type']='application/json';init.body=JSON.stringify(body);}
  let response;
  try{response=await fetchImpl(path,init);}catch(e){if(e?.name==='AbortError')throw e;throw failure('provider_unavailable');}
  if(!response.headers.get('Content-Type')?.includes('application/json'))throw failure('invalid_response');
  const text=await response.text();if(text.length>4000000)throw failure('invalid_response');
  let data;try{data=JSON.parse(text)}catch{throw failure('invalid_response');}
  if(!data||typeof data!=='object'||Array.isArray(data))throw failure('invalid_response');
  if(!response.ok)throw failure(typeof data.code==='string'?data.code:'provider_unavailable',data);
  return data;
 };
 return Object.freeze({
  status:({signal}={})=>request('/api/elka2/status','GET',undefined,signal),
  proposal:(payload,{signal}={})=>request('/api/elka2/proposal','POST',payload,signal),
 });
}
