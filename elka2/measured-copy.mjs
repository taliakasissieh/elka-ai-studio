// Exact, detached alongside copy. No automatic search, snap, relocation or
// model mutation before explicit commit by the studio host.
import {bounds,estimate,validate,hasUnquotedOptions} from './model.mjs';
import {unquotedFurnishingNote} from './voice.mjs';
export function proposeMeasuredCopy(project,sourceId,newId,{direction,gapMm}={}){
 const fail=(reason,position=null)=>({valid:false,reason,position});
 if(!['north','south','east','west'].includes(direction)||!Number.isInteger(gapMm)||gapMm<0||gapMm>1000||typeof newId!=='string'||!newId||validate(project).length)return fail('INVALID_REQUEST');
 const source=project.pieces.find(p=>p.id===sourceId);if(!source)return fail('MISSING_SOURCE');
 if(project.pieces.length>=250)return fail('COMPONENT_LIMIT');
 if([...(project.pieces??[]),...(project.room.features??[]),...(project.room.columns??[]),...(project.room.utilities??[])].some(p=>p.id===newId))return fail('DUPLICATE_ID');
 const b=bounds(source),position={x:b.x,z:b.z};
 switch(direction){case 'north':position.z-=b.d+gapMm;break;case 'south':position.z+=b.d+gapMm;break;case 'west':position.x-=b.w+gapMm;break;case 'east':position.x+=b.w+gapMm;break;}
 const copy={...structuredClone(source),...position,id:newId},next=structuredClone(project);next.pieces.push(copy);
 const errors=validate(next);if(errors.length)return fail('PLACEMENT_BLOCKED',position);
 try{const before=estimate(project),after=estimate(next);return {valid:true,position,copy,nextProject:next,beforeJOD:before.total,afterJOD:after.total,deltaJOD:Math.round((after.total-before.total)*100)/100,quoteIncomplete:!!(unquotedFurnishingNote(project,'en')||unquotedFurnishingNote(next,'en')||hasUnquotedOptions(before)||hasUnquotedOptions(after)||before.excludedItems?.length||after.excludedItems?.length)};}catch{return fail('ESTIMATE_UNAVAILABLE',position);}
}
