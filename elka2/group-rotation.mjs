// Exact rotation around measured group bounding-footprint center.
// All doubled coordinates are integer; fractional output is rejected, not rounded.
import {bounds,validate,estimate,hasUnquotedOptions} from './model.mjs';
export function proposeGroupRotation(project,ids,delta){
 const fail=(reason,moves=[],center=null)=>({valid:false,changed:false,reason,moves,center,nextProject:null,delta});
 if(!Array.isArray(ids)||ids.length<2||ids.length>20||new Set(ids).size!==ids.length||![-90,90,180].includes(delta)||validate(project).length)return fail('INVALID_REQUEST');
 const rows=project.pieces.filter(p=>ids.includes(p.id)).map(p=>({p,b:bounds(p)}));if(rows.length!==ids.length)return fail('UNKNOWN_COMPONENT');
 const minX=Math.min(...rows.map(r=>r.b.x)),maxX=Math.max(...rows.map(r=>r.b.x+r.b.w)),minZ=Math.min(...rows.map(r=>r.b.z)),maxZ=Math.max(...rows.map(r=>r.b.z+r.b.d)),cx2=minX+maxX,cz2=minZ+maxZ,center={x:cx2/2,z:cz2/2};
 const moves=rows.map(({p,b})=>{const dx=2*b.x+b.w-cx2,dz=2*b.z+b.d-cz2,rotation=(p.rotation+delta+360)%360,newB=bounds({...p,rotation});let rx,rz;
  if(delta===90){rx=dz;rz=-dx;}else if(delta===-90){rx=-dz;rz=dx;}else{rx=-dx;rz=-dz;}
  return {id:p.id,oldX:p.x,oldZ:p.z,oldRotation:p.rotation,x:(cx2+rx-newB.w)/2,z:(cz2+rz-newB.d)/2,rotation};
 });
 if(moves.some(m=>!Number.isInteger(m.x)||!Number.isInteger(m.z)))return fail('FRACTIONAL_CENTER',moves,center);
 const next=structuredClone(project),map=new Map(moves.map(m=>[m.id,m]));for(const p of next.pieces){const m=map.get(p.id);if(m)Object.assign(p,{x:m.x,z:m.z,rotation:m.rotation});}
 if(validate(next).length)return fail('PLACEMENT_BLOCKED',moves,center);
 try{const before=estimate(project),after=estimate(next);return {valid:true,changed:moves.some(m=>m.x!==m.oldX||m.z!==m.oldZ||m.rotation!==m.oldRotation),reason:null,moves,center,nextProject:next,delta,beforeJOD:before.total,afterJOD:after.total,deltaJOD:Math.round((after.total-before.total)*100)/100,quoteIncomplete:!!(hasUnquotedOptions(before)||hasUnquotedOptions(after)||before.excludedItems?.length||after.excludedItems?.length)};}catch{return fail('ESTIMATE_UNAVAILABLE',moves,center);}
}
