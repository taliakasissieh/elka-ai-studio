// Exact world-space center rotation on integer millimetre coordinates.
// No hidden rounding, relocation or changes to non-position properties.
import {bounds,validate,estimate,hasUnquotedOptions} from './model.mjs';
export function proposeCenteredRotation(project,id,delta){
 const fail=(reason,position=null)=>({valid:false,reason,position});
 if(![-90,90,180].includes(delta)||validate(project).length)return fail('INVALID_REQUEST');
 const source=project.pieces.find(p=>p.id===id);if(!source)return fail('MISSING_COMPONENT');
 const old=bounds(source),rotation=(source.rotation+delta+360)%360,rotated=bounds({...source,rotation});
 const x=(2*old.x+old.w-rotated.w)/2,z=(2*old.z+old.d-rotated.d)/2,position={x,z,rotation};
 if(!Number.isInteger(x)||!Number.isInteger(z))return fail('FRACTIONAL_CENTER',position);
 const next=structuredClone(project),piece=next.pieces.find(p=>p.id===id);Object.assign(piece,position);
 if(validate(next).length)return fail('PLACEMENT_BLOCKED',position);
 try{const before=estimate(project),after=estimate(next);return {valid:true,position,center:{x:old.x+old.w/2,z:old.z+old.d/2},oldBounds:old,newBounds:bounds(piece),nextProject:next,beforeJOD:before.total,afterJOD:after.total,deltaJOD:Math.round((after.total-before.total)*100)/100,quoteIncomplete:!!(hasUnquotedOptions(before)||hasUnquotedOptions(after)||before.excludedItems?.length||after.excludedItems?.length)};}catch{return fail('ESTIMATE_UNAVAILABLE',position);}
}
