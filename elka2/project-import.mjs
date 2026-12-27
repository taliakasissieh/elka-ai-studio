// Explicit device-local concept-package import. Only canonical editable
// geometry and a declared budget target are trusted after validation. Derived
// estimates, review, and BOM supplied by a file are never imported.
import {validate} from './model.mjs';
export const MAX_CONCEPT_BYTES=8*1024*1024;
const FORMAT='ELKA-2.0-concept-v1',STATUS='PRELIMINARY_NOT_FOR_PRODUCTION';
const allowed=new Set(['format','manufacturingStatus','project','budgetJOD','estimate','review','bom']);
const validBudget=v=>typeof v==='number'&&Number.isFinite(v)&&v>0&&v<=1000000;
export function parseConceptPackage(text){
 if(typeof text!=='string'||text.length>MAX_CONCEPT_BYTES||new TextEncoder().encode(text).length>MAX_CONCEPT_BYTES)throw Error('Concept package exceeds 8 MiB');
 let packet;try{packet=JSON.parse(text)}catch{throw Error('Invalid JSON concept package')}
 if(!packet||typeof packet!=='object'||Array.isArray(packet)||Object.keys(packet).some(k=>!allowed.has(k))||packet.format!==FORMAT||packet.manufacturingStatus!==STATUS)throw Error('Unsupported concept package');
 if(validate(packet.project).length)throw Error('Invalid editable project');
 if(Object.hasOwn(packet,'budgetJOD')&&packet.budgetJOD!==null&&!validBudget(packet.budgetJOD))throw Error('Invalid declared budget');
 return {project:structuredClone(packet.project),budget:validBudget(packet.budgetJOD)?packet.budgetJOD:null};
}
export function independentConceptCopy(data,newId,suffix=' · Imported'){
 if(!data||validate(data.project).length||typeof newId!=='string'||newId===data.project.id||typeof suffix!=='string'||!suffix.trim()||suffix.length>=100)throw Error('Invalid independent concept');
 const project={...structuredClone(data.project),id:newId,name:data.project.name.slice(0,100-suffix.length)+suffix};
 if(validate(project).length)throw Error('Invalid imported project identifier');
 return {project,budget:validBudget(data.budget)?data.budget:null};
}
