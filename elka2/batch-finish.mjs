// Local, validated batch base-finish transaction. Never alter geometry,
// unselected pieces, hardware or custom material profiles. Preview is detached.
import {FINISHES,applyEdit,validate,estimate,hasUnquotedOptions} from './model.mjs';
import {unquotedFurnishingNote} from './voice.mjs';
export function proposeBatchFinish(project,ids,finish){
 if(!Array.isArray(ids)||ids.length<2||ids.length>20||new Set(ids).size!==ids.length||!Object.hasOwn(FINISHES,finish)||validate(project).length)return {valid:false,changed:false,reason:'INVALID_SELECTION'};
 const ordered=project.pieces.filter(p=>ids.includes(p.id));if(ordered.length!==ids.length)return {valid:false,changed:false,reason:'MISSING_COMPONENT'};
 const changes=ordered.filter(p=>String(p.finish).replace(/^m-/,'')!==finish).map(p=>({id:p.id,before:p.finish,after:finish}));
 try{
  let next=project;for(const change of changes)next=applyEdit(next,{op:'update',id:change.id,patch:{finish}});
  const q=estimate(project),after=estimate(next),incomplete=!!(unquotedFurnishingNote(project,'en')||unquotedFurnishingNote(next,'en')||hasUnquotedOptions(q)||hasUnquotedOptions(after)||q.excludedItems?.length||after.excludedItems?.length);
  return {valid:true,changed:changes.length>0,changes,nextProject:changes.length?next:structuredClone(project),beforeJOD:q.total,afterJOD:after.total,deltaJOD:Math.round((after.total-q.total)*100)/100,quoteIncomplete:incomplete};
 }catch{return {valid:false,changed:false,reason:'INVALID_EDIT'};}
}
