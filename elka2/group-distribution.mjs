// Read-only exact equal projected gaps, anchored first/last occupied edges.
import {bounds,validate} from './model.mjs';
export function proposeGroupDistribution(project,ids,axis){
 const fail=(reason,moves=[],gaps=[])=>({valid:false,changed:false,reason,moves,gaps,nextProject:null,axis});
 if(!['x','z'].includes(axis)||!Array.isArray(ids)||ids.length<3||ids.length>20||new Set(ids).size!==ids.length||validate(project).length)return fail('INVALID_SELECTION');
 const footprint=axis==='x'?'w':'d',rows=project.pieces.filter(p=>ids.includes(p.id)).map(p=>({p,b:bounds(p)})).sort((a,b)=>a.b[axis]-b.b[axis]);
 if(rows.length!==ids.length)return fail('UNKNOWN_COMPONENT');
 if(rows.some((r,i)=>i&&r.b[axis]===rows[i-1].b[axis]))return fail('AMBIGUOUS_ORDER');
 const first=rows[0].b,last=rows.at(-1).b,span=last[axis]+last[footprint]-first[axis],available=span-rows.reduce((sum,r)=>sum+r.b[footprint],0);
 if(!Number.isInteger(available)||available<0)return fail('INSUFFICIENT_SPAN');
 const count=rows.length-1,base=Math.floor(available/count),remainder=available%count,gaps=Array.from({length:count},(_,i)=>base+(i<remainder?1:0));
 let cursor=first[axis];const moves=rows.map(({p,b},i)=>{const next={id:p.id,oldX:p.x,oldZ:p.z,x:axis==='x'?cursor:p.x,z:axis==='z'?cursor:p.z};cursor+=b[footprint]+(gaps[i]??0);return next;});
 if(moves.at(-1)[axis]!==last[axis])return fail('INVALID_SPAN',moves,gaps);
 const next=structuredClone(project),byId=new Map(moves.map(m=>[m.id,m]));
 for(const p of next.pieces){const move=byId.get(p.id);if(move){p.x=move.x;p.z=move.z;}}
 if(validate(next).length)return fail('PLACEMENT_BLOCKED',moves,gaps);
 return {valid:true,changed:moves.some(m=>m.x!==m.oldX||m.z!==m.oldZ),reason:null,moves,gaps,nextProject:next,axis};
}
