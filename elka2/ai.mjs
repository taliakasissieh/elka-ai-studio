// ELKA 2.0: no credentials, network calls, model emulation or hidden fallback.
// This validates a future authenticated, server-wrapped model proposal against
// the current editable project. The deterministic model is the only price and
// geometry authority.
import { applyEdit, validate, estimate, INTERIOR_TYPES, interiorFor, WORKTOP_TYPES, WORKTOP_MATERIALS, worktopFor } from './model.mjs';

export const AI_STATUS = Object.freeze({
  online:false, mode:'manual',
  en:'Online AI is not connected in this preview. Use the editable design tools. No prompts are sent to a model.',
  ar:'الذكاء الاصطناعي غير متصل في هذه النسخة التجريبية. يمكنك استخدام أدوات التصميم اليدوية دون إرسال أي طلب إلى نموذج.'
});
const fail = msg => {throw new Error('Invalid design proposal: '+msg);};
const own=(o,k)=>Object.hasOwn(o,k);
const record=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&
  (Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null);
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(v);
function shape(o, required, optional=[]){
  if(!record(o))fail('expected an object');
  const ks=Reflect.ownKeys(o);
  if(ks.some(k=>typeof k!=='string'||!required.includes(k)&&!optional.includes(k)||
      !Object.getOwnPropertyDescriptor(o,k)?.enumerable||!('value' in Object.getOwnPropertyDescriptor(o,k))))fail('unexpected or unsafe field');
  if(required.some(k=>!own(o,k)))fail('missing required field');
}
const mm=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const DIM=['w','d','h'], POS=['x','z','y'];
const PIECE_FIELDS=[...DIM,...POS,'rotation','finish','interior','worktop'];
// A configurator edit must carry a complete, bounded interior record. The
// model still enforces its category and dimension/rail/shelf constraints.
export {INTERIOR_TYPES};
export function validateInteriorProposal(interior){
  shape(interior,['front','shelves','drawers','hanging','panelMm']);
  if(!['hinged','open','glass'].includes(interior.front)||
    !mm(interior.shelves,0,12)||!mm(interior.drawers,0,6)||
    !['none','short','long'].includes(interior.hanging)||interior.panelMm!==18)
    fail('invalid exact interior configuration');
}

function validateFields(o){
  for(const k of DIM)if(own(o,k)&&!mm(o[k],1,30000))fail('invalid millimetre dimension');
  for(const k of POS)if(own(o,k)&&!mm(o[k],-30000,30000))fail('invalid millimetre position');
  if(own(o,'rotation')&&![0,90,180,270].includes(o.rotation))fail('invalid rotation');
  if(own(o,'finish')&&!id(o.finish))fail('invalid finish identifier');
  if(own(o,'interior'))validateInteriorProposal(o.interior);
  if(own(o,'worktop')){shape(o.worktop,['material','thicknessMm']);if(!Object.hasOwn(WORKTOP_MATERIALS,o.worktop.material)||![20,30,40].includes(o.worktop.thicknessMm))fail('invalid exact worktop configuration');}
}
function checkInteriorType(type,interior){
  if(!INTERIOR_TYPES.includes(type)||type!=='wardrobe'&&interior.hanging!=='none')fail('interior configuration is not supported for this component');
}
function validateEdit(e){
  if(!record(e)||!own(e,'op')||!('value' in Object.getOwnPropertyDescriptor(e,'op')))fail('expected an edit');
  switch(e.op){
    case 'add':
      shape(e,['op','piece']);
      shape(e.piece,['id','type','x','z','w','d','h','rotation','finish'],['y','interior','worktop']);
      if(!id(e.piece.id)||!id(e.piece.type))fail('invalid component identifier');
      validateFields(e.piece);
      if(own(e.piece,'interior'))checkInteriorType(e.piece.type,e.piece.interior);
      if(own(e.piece,'worktop')&&!WORKTOP_TYPES.includes(e.piece.type))fail('worktop unsupported for this component');break;
    case 'update':
      shape(e,['op','id','patch']);
      if(!id(e.id))fail('invalid component identifier');
      shape(e.patch,[],PIECE_FIELDS);
      if(!Object.keys(e.patch).length)fail('empty component patch');
      validateFields(e.patch);break;
    case 'remove':
      shape(e,['op','id']);
      if(!id(e.id))fail('invalid component identifier');break;
    case 'room':
      shape(e,['op','patch']);shape(e.patch,[],DIM);
      if(!Object.keys(e.patch).length)fail('empty room patch');
      validateFields(e.patch);break;
    default:fail('unsupported operation');
  }
}
function canonical(v, depth=0){
  if(depth>24)fail('project structure too deep');
  if(v===null||typeof v==='string'||typeof v==='boolean')return JSON.stringify(v);
  if(typeof v==='number'&&Number.isFinite(v))return JSON.stringify(v);
  if(Array.isArray(v))return '['+v.map(x=>canonical(x,depth+1)).join(',')+']';
  if(!record(v))fail('non-JSON project value');
  return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k],depth+1)).join(',')+'}';
}
// Exact, collision-free local snapshot binding, not an auth credential. The
// trusted server wrapper attaches it; the model never needs to echo a snapshot.
export function projectRevision(project){
  const revision=canonical(project);
  if(revision.length>64000)fail('project too large for an AI proposal');
  return revision;
}
function checkProject(project){
  const errors=validate(project);
  if(!Array.isArray(errors)||errors.length)fail('project does not pass design validation');
}
function checkExplanation(value){
  if(typeof value!=='string'||value.length>500||value.trim().length<8||
    /[\p{N}\p{Sc}\x00-\x1f\x7f]/u.test(value)||
    /\b(?:jod|usd|eur|dinar[s]?|dollar[s]?|euro[s]?|guarantee[d]?|approved|successfully|manufacturing-ready|installed|applied)\b|دينار|دنانير|دولار|يورو|معتمد|تم التنفيذ|جاهز للتصنيع/iu.test(value))
    fail('explanation must describe design intent only, without prices, measurements or completed/approved claims');
  return value.trim();
}
/**
 * Accept exactly {version:1,projectId,baseRevision,edits,explanation}.
 * All edits are verified and executed on a detached clone. The original cannot
 * change and no edit is committed if later validation fails. Review is always
 * mandatory, including additions, removals and decreasing prices.
 */
export function validateProposal(project, proposal){
  checkProject(project);
  shape(proposal,['version','projectId','baseRevision','edits','explanation']);
  if(proposal.version!==1||!id(proposal.projectId)||proposal.projectId!==project.id)fail('wrong project or protocol version');
  const baseRevision=projectRevision(project);
  if(typeof proposal.baseRevision!=='string'||proposal.baseRevision!==baseRevision)fail('stale project');
  if(!Array.isArray(proposal.edits)||proposal.edits.length<1||proposal.edits.length>12||
    Reflect.ownKeys(proposal.edits).length!==proposal.edits.length+1||
    Array.from({length:proposal.edits.length},(_,i)=>i).some(i=>!own(proposal.edits,i)||!('value' in Object.getOwnPropertyDescriptor(proposal.edits,i))))fail('invalid edit count');
  const explanation=checkExplanation(proposal.explanation);
  // Validate *all* edit shapes before invoking the domain engine even once.
  proposal.edits.forEach(validateEdit);
  let candidate=structuredClone(project);
  for(const edit of proposal.edits){
    if(edit.op==='update'&&own(edit.patch,'interior'))checkInteriorType(candidate.pieces.find(p=>p.id===edit.id)?.type,edit.patch.interior);
    if(edit.op==='update'&&own(edit.patch,'worktop')&&!WORKTOP_TYPES.includes(candidate.pieces.find(p=>p.id===edit.id)?.type))fail('worktop unsupported for this component');
    candidate=applyEdit(candidate,structuredClone(edit));
    checkProject(candidate);
    if(candidate.id!==project.id)fail('project identity changed');
    const interior=edit.op==='add'?edit.piece.interior:edit.op==='update'?edit.patch.interior:undefined;
    if(interior!==undefined&&canonical(interiorFor(candidate.pieces.find(p=>p.id===(edit.op==='add'?edit.piece.id:edit.id))))!==canonical(interior))
      fail('the resulting interior differs from the exact proposal');
    const worktop=edit.op==='add'?edit.piece.worktop:edit.op==='update'?edit.patch.worktop:undefined;
    if(worktop!==undefined&&canonical(worktopFor(candidate.pieces.find(p=>p.id===(edit.op==='add'?edit.piece.id:edit.id))))!==canonical(worktop))
      fail('the resulting worktop differs from the exact proposal');
    if(canonical(candidate.room.features??[])!==canonical(project.room.features??[]))fail('measured room openings changed');
  }
  if(projectRevision(candidate)===baseRevision)fail('proposal contains no design change');
  const calculated=estimate(candidate);
  if(!calculated||!Number.isFinite(calculated.total)||calculated.provisional!==true)fail('invalid provisional estimate');
  return {project:candidate,projectId:project.id,baseRevision,explanation,
    editCount:proposal.edits.length,requiresApproval:true,estimate:calculated};
}
// Approval must revalidate the exact reviewed effects against the current
// revision immediately before the UI commits. The reviewed result is not a
// substitute for the authoritative model.
export function approveProposal(project, proposal, reviewed){
  if(reviewed?.requiresApproval!==true||reviewed.baseRevision!==projectRevision(project))fail('review is missing or stale');
  const next=validateProposal(project,proposal);
  if(next.explanation!==reviewed.explanation||projectRevision(next.project)!==projectRevision(reviewed.project)||canonical(next.estimate)!==canonical(reviewed.estimate))fail('proposal changed after review');
  return next;
}
