// Copy the selected group by an exact signed measured translation. Source
// pieces remain untouched; one detached validated candidate or no change.
import {validate,estimate,hasUnquotedOptions} from './model.mjs';
export function proposeGroupCopy(project,ids,newIds,dx,dz){
 const fail=(reason,copies=[])=>({valid:false,changed:false,reason,copies,nextProject:null,dx,dz});
 if(!Array.isArray(ids)||ids.length<2||ids.length>20||!Array.isArray(newIds)||newIds.length!==ids.length||new Set(ids).size!==ids.length||new Set(newIds).size!==newIds.length||newIds.some(id=>typeof id!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(id))||!Number.isInteger(dx)||!Number.isInteger(dz)||Math.abs(dx)>20000||Math.abs(dz)>20000||dx===0&&dz===0||validate(project).length)return fail('INVALID_REQUEST');
 if(project.pieces.length+ids.length>250)return fail('COMPONENT_LIMIT');
 const occupied=new Set([...project.pieces,...(project.room.features??[]),...(project.room.columns??[]),...(project.room.utilities??[])].map(p=>p.id));if(newIds.some(id=>occupied.has(id)))return fail('DUPLICATE_ID');
 const source=ids.map(id=>project.pieces.find(p=>p.id===id));if(source.some(p=>!p))return fail('MISSING_SOURCE');
 const copies=source.map((p,i)=>({sourceId:p.id,piece:{...structuredClone(p),id:newIds[i],x:p.x+dx,z:p.z+dz}}));
 const next=structuredClone(project);next.pieces.push(...copies.map(c=>c.piece));if(validate(next).length)return fail('PLACEMENT_BLOCKED',copies);
 try{const before=estimate(project),after=estimate(next);return {valid:true,changed:true,reason:null,copies,nextProject:next,dx,dz,beforeJOD:before.total,afterJOD:after.total,deltaJOD:Math.round((after.total-before.total)*100)/100,quoteIncomplete:!!(hasUnquotedOptions(before)||hasUnquotedOptions(after)||before.excludedItems?.length||after.excludedItems?.length)};}catch{return fail('ESTIMATE_UNAVAILABLE',copies);}
}
