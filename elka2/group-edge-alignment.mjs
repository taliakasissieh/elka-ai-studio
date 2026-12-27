// Exact common physical edge of selected components. Reference is anchored;
// move only the necessary axis in one detached canonical validation.
import {bounds,validate} from './model.mjs';
export function proposeGroupEdgeAlignment(project,ids,referenceId,edge){
 const fail=(reason,moves=[])=>({valid:false,changed:false,reason,moves,nextProject:null,edge,referenceId});
 if(!Array.isArray(ids)||ids.length<2||ids.length>20||new Set(ids).size!==ids.length||!ids.includes(referenceId)||!['west','east','north','south'].includes(edge)||validate(project).length)return fail('INVALID_SELECTION');
 const rows=project.pieces.filter(p=>ids.includes(p.id));if(rows.length!==ids.length)return fail('UNKNOWN_COMPONENT');
 const ref=rows.find(p=>p.id===referenceId),r=bounds(ref),moves=rows.map(p=>{const b=bounds(p),m={id:p.id,oldX:p.x,oldZ:p.z,x:b.x,z:b.z};if(p.id!==referenceId){if(edge==='west')m.x=r.x;if(edge==='east')m.x=r.x+r.w-b.w;if(edge==='north')m.z=r.z;if(edge==='south')m.z=r.z+r.d-b.d;}return m;});
 const next=structuredClone(project),byId=new Map(moves.map(m=>[m.id,m]));
 for(const p of next.pieces){const m=byId.get(p.id);if(m){p.x=m.x;p.z=m.z;}}
 if(validate(next).length)return fail('PLACEMENT_BLOCKED',moves);
 return {valid:true,changed:moves.some(m=>m.x!==m.oldX||m.z!==m.oldZ),reason:null,moves,nextProject:next,edge,referenceId,coordinate:edge==='west'?r.x:edge==='east'?r.x+r.w:edge==='north'?r.z:r.z+r.d};
}
