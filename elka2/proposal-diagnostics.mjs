// Closed-vocabulary diagnostics for a rejected model proposal. Shared by the
// review Worker, its planner and the browser. Nothing here can carry model
// text, reasoning, prompts, project data or credentials: every value is either
// one of the fixed words below or a bounded count. It never changes a decision;
// it only says which existing check made it.
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v));
export const PROPOSAL_REASONS=Object.freeze(['edit_count','edit_fields','unknown_component','unsupported_finish','explanation_policy','advisory_policy','clarification_policy','protected_component','access_or_clearance','geometry','no_change','layout_choice','other']);
export const ENVELOPES=Object.freeze(['chat','native','responses','text_only','none']);
export const FINISHES_SEEN=Object.freeze(['tool_calls','stop','length','content_filter','other','none']);
// Server-owned validator messages, most specific first.
const RULES=[
 [/invalid edit count/,'edit_count'],
 [/unknown selected component/,'unknown_component'],
 [/unsupported catalogue finish|invalid finish identifier/,'unsupported_finish'],
 [/explanation must describe|require[s]? design-only explanation/,'explanation_policy'],
 [/advisory/,'advisory_policy'],
 [/clarification/,'clarification_policy'],
 [/contains no design change/,'no_change'],
 [/must be preserved|is manual only|manual glazing profile requires|reset .*manually first/,'protected_component'],
 [/layout replacement|refinement violates|layout/,'layout_choice'],
 [/access|clearance|obstruct|sweep|adjacency|rear alignment|workspace gap/,'access_or_clearance'],
 [/unexpected (?:fields|or unsafe field)|missing required field|expected an (?:object|edit)|operation not authorized|empty component patch|empty room patch|unsupported operation/,'edit_fields'],
 [/design validation|millimetre|rotation|interior|worktop|measured room|geometry|room /,'geometry']
];
export function proposalReason(error){
 const message=typeof error?.message==='string'?error.message:'';
 return RULES.find(([test])=>test.test(message))?.[1]??'other';
}
const finish=v=>v===undefined||v===null?'none':FINISHES_SEEN.includes(v)?v:'other';
const count=v=>Array.isArray(v)?Math.min(v.length,9):0;
const tokens=v=>Number.isSafeInteger(v)&&v>=0&&v<=1000000?v:null;
/** Describe only the outline of a provider reply. Never returns its content. */
export function replyOutline(raw){
 if(!plain(raw))return {envelope:'none',finish:'none',toolCalls:0,hasText:false,outputTokens:null};
 const choice=Array.isArray(raw.choices)?raw.choices[0]:null,message=plain(choice?.message)?choice.message:null;
 const envelope=message?'chat':Array.isArray(raw.output)?'responses':Array.isArray(raw.tool_calls)?'native':typeof raw.response==='string'?'text_only':'none';
 const text=message?message.content:raw.response;
 return {envelope,finish:finish(choice?.finish_reason),
  toolCalls:envelope==='responses'?Math.min(raw.output.filter(x=>x?.type==='function_call').length,9):count(message?message.tool_calls:raw.tool_calls),
  hasText:typeof text==='string'&&text.trim().length>0,
  outputTokens:tokens(raw.usage?.completion_tokens??raw.usage?.output_tokens)};
}
/** Re-validate at every trust boundary; unknown shapes or values become null. */
export function safeProposalDetail(value){
 if(!plain(value))return null;
 const keys=['reason','envelope','finish','toolCalls','hasText','outputTokens'];
 if(Object.keys(value).some(k=>!keys.includes(k)))return null;
 if(value.reason!==undefined&&!PROPOSAL_REASONS.includes(value.reason)||!ENVELOPES.includes(value.envelope)||!FINISHES_SEEN.includes(value.finish)||
  !Number.isSafeInteger(value.toolCalls)||value.toolCalls<0||value.toolCalls>9||typeof value.hasText!=='boolean'||
  value.outputTokens!==null&&tokens(value.outputTokens)===null)return null;
 return Object.fromEntries(keys.filter(k=>value[k]!==undefined).map(k=>[k,value[k]]));
}
