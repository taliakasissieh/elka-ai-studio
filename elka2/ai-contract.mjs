// Pure ELKA 2.0 model-tool contract. NOT connected to a provider or endpoint.
// Intended for a future server-owned, authenticated and consent-gated relay.
import {CATALOG,FINISHES,validate,interiorFor,WORKTOP_TYPES,WORKTOP_MATERIALS,worktopFor} from './model.mjs';
import {projectRevision,validateProposal,INTERIOR_TYPES} from './ai.mjs';

const fail=msg=>{throw new Error('Invalid model proposal: '+msg);};
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v));
const own=(o,k)=>Object.hasOwn(o,k);
function shape(v,required,optional=[]){
  if(!plain(v)||Reflect.ownKeys(v).some(k=>typeof k!=='string'||!required.includes(k)&&!optional.includes(k)||
      !('value' in Object.getOwnPropertyDescriptor(v,k)))||required.some(k=>!own(v,k)))fail('unexpected fields');
}
const integer={type:'integer'};
const dimensions={w:integer,d:integer,h:integer};
const obj=(properties,required=[])=>({type:'object',properties,required});
const interior=obj({
  front:{type:'string',enum:['hinged','open','glass']},
  shelves:{type:'integer',enum:Array.from({length:13},(_,i)=>i)},
  drawers:{type:'integer',enum:Array.from({length:7},(_,i)=>i)},
  hanging:{type:'string',enum:['none','short','long']},
  panelMm:{type:'integer',enum:[18]}
},['front','shelves','drawers','hanging','panelMm']);
const fields={...dimensions,x:integer,z:integer,y:integer,rotation:{type:'integer',enum:[0,90,180,270]},
  finish:{type:'string',enum:Object.keys(FINISHES)},interior,worktop:obj({material:{type:'string',enum:Object.keys(WORKTOP_MATERIALS)},thicknessMm:{type:'integer',enum:[20,30,40]}},['material','thicknessMm'])};
const modelFields=['w','d','h','x','z','y','rotation','finish','interior','worktop'];

/**
 * Build one server-owned tool schema and a minimal design context.
 * Project names, project IDs, customer data, price overrides and supplier
 * information are never placed in model context. Model-visible component
 * identifiers are opaque positional aliases, not user-controlled record IDs.
 * The trusted relay, not the model, binds a validated output to its snapshot.
 */
export function proposalContract(project,{allowRoomChange=false,allowRemove=false}={}){
  if(typeof allowRoomChange!=='boolean'||typeof allowRemove!=='boolean'||validate(project).length)fail('invalid trusted scope or project');
  const snapshot=structuredClone(project),revision=projectRevision(snapshot);
  // Keep context comfortably below the old relay's byte cap. Larger scenes
  // need a deliberately scoped selection, not silent truncation of geometry.
  if(snapshot.pieces.length>80)fail('select a smaller design before requesting AI');
  const aliases=new Map(snapshot.pieces.map((p,i)=>['component-'+(i+1),p.id]));
  const ids=[...aliases.keys()];
  const operations=['add',...(ids.length?['update']:[]),...(allowRemove&&ids.length?['remove']:[]),...(allowRoomChange?['room']:[])];
  const piece=obj({type:{type:'string',enum:CATALOG.map(c=>c.type)},...fields},
    ['type','w','d','h','x','z','rotation','finish']);
  const edit=obj({op:{type:'string',enum:operations},...(ids.length?{id:{type:'string',enum:ids}}:{}),piece,patch:obj(fields)},['op']);
  const tool={type:'function',function:{name:'propose_design',
    description:'Propose a complete editable design change, never apply it. Use only real supported components/finishes and whole millimetres. Add uses piece; update uses an existing component id and patch. For a supported cabinet, interior is optional but if present supply all five exact fields; preserve the other interior settings, never invent panel thickness or storage beyond the measured cabinet. Do not attach an interior to other furniture. For a supported worktop use exact material and thickness, keeping the overall piece height. Measured doors/windows are immutable; remove uses existing id only if authorized; room uses only authorized measured dimensions. Up to twelve changes. Explanation must describe design intent only without prices, numbers, manufacturing approval or success claims.',
    parameters:obj({edits:{type:'array',items:edit},explanation:{type:'string'}},['edits','explanation'])}};
  const context={kind:snapshot.kind,room:{w:snapshot.room.w,d:snapshot.room.d,h:snapshot.room.h,features:(snapshot.room.features||[]).map(({type,wall,offsetMm,widthMm,sillMm,heightMm},i)=>({id:'opening-'+(i+1),type,wall,offsetMm,widthMm,sillMm,heightMm}))},pieces:snapshot.pieces.map((p,i)=>({
    id:ids[i],type:p.type,...Object.fromEntries(modelFields.filter(k=>!['interior','worktop'].includes(k)&&own(p,k)).map(k=>[k,p[k]])),...(INTERIOR_TYPES.includes(p.type)?{interior:interiorFor(p)}:{}),...(WORKTOP_TYPES.includes(p.type)?{worktop:worktopFor(p)}:{})
  })),catalogue:CATALOG.map(({type,w,d,h})=>({type,w,d,h,supportsInterior:INTERIOR_TYPES.includes(type),supportsWorktop:WORKTOP_TYPES.includes(type)})),finishes:Object.keys(FINISHES),
    allowRoomChange,allowRemove};
  const read=(response,currentProject=snapshot)=>{
    if(projectRevision(currentProject)!==revision)fail('project changed while the proposal was running');
    const message=response?.message??response;
    if(!plain(message)||message.role!=='assistant'||!Array.isArray(message.tool_calls)||message.tool_calls.length!==1)fail('expected exactly one complete structured proposal');
    const call=message.tool_calls[0];
    if(!plain(call)||call.type!=='function'||!plain(call.function)||call.function.name!=='propose_design'||call.thought_signature)fail('unsupported tool or route');
    let args=call.function.arguments;
    if(typeof args==='string'){
      if(args.length>24000)fail('proposal too large');
      try{args=JSON.parse(args);}catch{fail('invalid arguments JSON');}
    }
    shape(args,['edits','explanation']);
    if(!Array.isArray(args.edits)||args.edits.length<1||args.edits.length>12)fail('invalid edit count');
    const used=new Set(snapshot.pieces.map(p=>p.id));
    const nextId=()=>{let i=1;while(used.has('proposal-piece-'+i))i++;const id='proposal-piece-'+i;used.add(id);return id;};
    const target=id=>{if(!aliases.has(id))fail('unknown selected component');return aliases.get(id);};
    const edits=args.edits.map(e=>{
      if(!plain(e)||!operations.includes(e.op))fail('operation not authorized');
      if(e.op==='add'){
        shape(e,['op','piece']);
        shape(e.piece,['type','w','d','h','x','z','rotation','finish'],['y','interior','worktop']);
        if(!Object.hasOwn(FINISHES,e.piece.finish))fail('unsupported catalogue finish');
        return {op:'add',piece:{...e.piece,id:nextId()}};
      }
      if(e.op==='update'){
        shape(e,['op','id','patch']);shape(e.patch,[],modelFields);
        if(own(e.patch,'finish')&&!Object.hasOwn(FINISHES,e.patch.finish))fail('unsupported catalogue finish');
        return {op:'update',id:target(e.id),patch:e.patch};
      }
      if(e.op==='remove'){
        shape(e,['op','id']);return {op:'remove',id:target(e.id)};
      }
      shape(e,['op','patch']);shape(e.patch,[],['w','d','h']);
      return {op:'room',patch:e.patch};
    });
    const envelope={version:1,projectId:currentProject.id,baseRevision:revision,edits,explanation:args.explanation};
    return {envelope,review:validateProposal(currentProject,envelope)};
  };
  return {tool,context,read};
}
