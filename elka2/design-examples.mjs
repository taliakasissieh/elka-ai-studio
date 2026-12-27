// Review intake only. No persistence, upload, approval, training or provider.
// Free-text checks catch obvious contact/secret patterns, not every identifier.
// The person creating/importing must review the text for private information.
import {validate,estimate,bom} from './model.mjs';
export const DESIGN_EXAMPLE_SCHEMA='elka-design-example/1';
export const DESIGN_EXAMPLE_MAX=10;
export const DESIGN_EXAMPLE_REVIEW_STATUS='requires-management-review';
export const DESIGN_EXAMPLE_PROVENANCE=Object.freeze(['synthetic','staff-concept','manual-study']);
export const DESIGN_EXAMPLE_STYLES=Object.freeze(['warm','minimal','luxury','other','unspecified']);
const MAX_PACKET=512000,MAX_EXPORT=2000000;
const bytes=v=>new TextEncoder().encode(v).byteLength;
const fail=m=>{throw Error(m);};
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v));
const own=(o,k)=>Object.hasOwn(o,k);
const shape=(o,required,optional=[])=>plain(o)&&required.every(k=>own(o,k))&&Object.keys(o).every(k=>required.includes(k)||optional.includes(k));
// Inspect only enumerable JSON-safe values; no getters, prototypes, cycles,
// symbols, non-finite numbers or arbitrary objects in input/packet.
function jsonData(v,depth=0,seen=new Set(),counter={n:0}){
 if(++counter.n>100000||depth>22)fail('Example data exceeds safe bounds.');
 if(v===null||typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v))return;
 if(!(Array.isArray(v)||plain(v))||seen.has(v))fail('Example must contain plain JSON data.');
 seen.add(v);
 const keys=Reflect.ownKeys(v);
 if(Array.isArray(v)&&(Object.getPrototypeOf(v)!==Array.prototype||keys.length!==v.length+1||keys.some(k=>k!=='length'&&(typeof k!=='string'||! /^(?:0|[1-9]\d*)$/.test(k)||Number(k)>=v.length))))fail('Example arrays must be dense JSON arrays.');
 for(const k of keys){if(Array.isArray(v)&&k==='length')continue;const d=Object.getOwnPropertyDescriptor(v,k);if(typeof k!=='string'||['__proto__','constructor','prototype'].includes(k)||!d?.enumerable||!own(d,'value'))fail('Example must contain plain JSON data.');jsonData(d.value,depth+1,seen,counter);}
 seen.delete(v);
}
function textField(value,max,fallback=''){
 if(value===undefined)value=fallback;
 if(typeof value!=='string'||value.length>max||/[\u0000-\u0009\u000b-\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value))fail('Invalid example text.');
 const s=value.replace(/\r\n|\r|\n/g,' ').trim().normalize('NFC');
 // Common emails, URLs/handles, phone, public or private API credentials,
 // exact address/contact labels, social usernames. This is not a complete
 // PII detector; generic professional notes and explicit review are required.
 const ascii=s.replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-0x660)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-0x6f0));
 const phone=[...ascii.matchAll(/\+?\d[\d ().-]{5,}\d/gu)].some(m=>m[0].replace(/\D/g,'').length>=7);
 if(/@|https?:|www\.|(?:mailto|tel):|\b(?:sk-[a-z0-9_-]{8,}|bearer\s+\S+|api[ _-]?key|password|passcode|access[ _-]?token|secret[ _-]?key|private[ _-]?key|customer[ _-]?id|client[ _-]?id|credit card|e-?mail|phone number|mobile number|street address)\b|(?:كلمة المرور|رقم الهاتف|رقم الجوال|بريد إلكتروني|عنوان المنزل|رقم العميل|اسم العميل)/iu.test(ascii)||phone)fail('Remove possible personal, contact or credential information.');
 return s;
}
function deidentify(project){
 jsonData(project);
 if(validate(project).length)fail('Example requires a valid editable project.');
 const p=structuredClone(project);
 p.id='example-project';p.name='ELKA '+p.kind+' example';
 p.pieces=p.pieces.map((c,i)=>({...c,id:'example-component-'+(i+1)}));
 for(const [key,prefix] of [['features','opening'],['columns','column'],['utilities','utility']])if(own(p.room,key))p.room[key]=p.room[key].map((c,i)=>({...c,id:'example-'+prefix+'-'+(i+1)}));
 if(validate(p).length)fail('Example geometry could not be preserved.');
 return p;
}
const order=v=>Array.isArray(v)?v.map(order):plain(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,order(v[k])])):v;
const same=(a,b)=>JSON.stringify(order(a))===JSON.stringify(order(b));
function references(project){
 const quote=estimate(project),manufacturing=bom(project);
 // Exact quote from aliased geometry; compact BOM reference is recomputable
 // from the included full model and intentionally not a production packet.
 return {estimateReference:{...quote,provisional:true},bomReference:{schema:manufacturing.schema,status:manufacturing.status,nativeImportVerified:false,units:manufacturing.units,projectId:manufacturing.projectId,pieceCount:manufacturing.pieces.length,panelCount:manufacturing.panels.length,issueCount:manufacturing.issues.length,provisional:true}};
}
export function createDesignExample(project,input){
 jsonData(input);
 if(!shape(input,['confirmed','provenance'],['title','style','intent','reason','lessons','corrections'])||input.confirmed!==true||!DESIGN_EXAMPLE_PROVENANCE.includes(input.provenance)||!DESIGN_EXAMPLE_STYLES.includes(input.style??'unspecified'))fail('Confirm privacy review and choose a valid source and style.');
 const p=deidentify(project);
 const title=textField(input.title,80,p.name)||p.name;
 const packet={schema:DESIGN_EXAMPLE_SCHEMA,reviewStatus:DESIGN_EXAMPLE_REVIEW_STATUS,title,kind:p.kind,style:input.style??'unspecified',intent:textField(input.intent,600),reason:textField(input.reason,600),lessons:textField(input.lessons,600),corrections:textField(input.corrections,600),provenance:input.provenance,project:p,...references(p)};
 if(bytes(JSON.stringify(packet))>MAX_PACKET)fail('Example packet is too large.');
 return packet;
}
export function validateDesignExample(packet){
 jsonData(packet);
 if(!shape(packet,['schema','reviewStatus','title','kind','style','intent','reason','lessons','corrections','provenance','project','estimateReference','bomReference'])||packet.schema!==DESIGN_EXAMPLE_SCHEMA||packet.reviewStatus!==DESIGN_EXAMPLE_REVIEW_STATUS||packet.kind!==packet.project?.kind)fail('Invalid or unsupported example packet.');
 if(bytes(JSON.stringify(packet))>MAX_PACKET)fail('Example packet is too large.');
 const verified=createDesignExample(packet.project,{confirmed:true,title:packet.title,style:packet.style,intent:packet.intent,reason:packet.reason,lessons:packet.lessons,corrections:packet.corrections,provenance:packet.provenance});
 if(!same(packet,verified))fail('Example must contain exact deidentified geometry and canonical provisional references.');
 return verified;
}
function validateList(list){
 if(!Array.isArray(list)||Object.getPrototypeOf(list)!==Array.prototype||list.length>DESIGN_EXAMPLE_MAX||Object.keys(list).length!==list.length)fail('At most ten example packets.');
 jsonData(list);
 return list.map(validateDesignExample);
}
export function exportDesignExamples(list){
 const out=JSON.stringify(validateList(list),null,2);
 if(bytes(out)>MAX_EXPORT)fail('Example export is too large.');
 return out;
}
export function importDesignExamples(text){
 if(typeof text!=='string'||text.length>MAX_EXPORT||bytes(text)>MAX_EXPORT)fail('Example import is too large or invalid.');
 let value;try{value=JSON.parse(text);}catch{fail('Invalid example JSON.');}
 return validateList(value);
}
