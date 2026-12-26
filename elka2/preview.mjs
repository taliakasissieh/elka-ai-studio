// Shared local model-render pipeline. Higher quality if WebGL2 is available; never use a substitute image.
import { renderPreview as renderConceptPreview,validatedWalkCapture,validLightingMode } from './render.mjs';
import { validate } from './model.mjs';
let modulePromise, renderQueue=Promise.resolve();
const cameras={walk:{perspective:true,styled:false},detail:{perspective:false},room:{az:.58,el:.47,perspective:true},perspective:{az:.58,el:.47,perspective:true},front:{az:0,el:.2,perspective:false},overhead:{az:.58,el:1.47,perspective:false}};
const good=v=>typeof v==='string'&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.test(v);
export function renderDesignPreview(project,options={}){
 const snapshot=structuredClone(project),settings=structuredClone(options);
 const job=renderQueue.catch(()=>{}).then(()=>new Promise(resolve=>setTimeout(resolve,0))).then(()=>renderNow(snapshot,settings));
 renderQueue=job.catch(()=>{});return job;
}
async function renderNow(project,options={}){
 if(validate(project).length)throw Error('Valid editable project required');
 const view=Object.hasOwn(cameras,options.view)?options.view:'room';
 const opts={...cameras[view],...options,view};
 if(opts.lightingMode!==undefined&&!validLightingMode(opts.lightingMode))throw Error('Invalid concept lighting mode');
 const lighting=opts.lightingMode===undefined?{}:{lightingMode:opts.lightingMode};
 if(view==='walk'){opts.walkPose=validatedWalkCapture(project,opts.walkPose,{operations:opts.operations});opts.styled=false;}
 if(view==='detail'&&!project.pieces.some(p=>p.id===opts.focusId))throw Error('Selected furniture required for detail preview');
 const mobileQuick=options.quality==='thumbnail'&&(Number(globalThis.navigator?.maxTouchPoints)>0||globalThis.matchMedia?.('(pointer: coarse)')?.matches||globalThis.matchMedia?.('(any-pointer: coarse)')?.matches||(Number(globalThis.innerWidth)>0&&Number(globalThis.innerWidth)<=900)||(Number(globalThis.navigator?.deviceMemory)>0&&Number(globalThis.navigator?.deviceMemory)<4));
 if(mobileQuick){const dataURL=renderConceptPreview(project,opts);if(!good(dataURL))throw Error('Model preview unavailable');return {dataURL,...lighting,quality:'concept',reason:'mobile-quick',view,actualView:view==='room'?'perspective':view,...(view==='walk'?{walkPose:{...opts.walkPose}}:{})};}
 try{
   if(project.pieces.length>120)throw Error('Large model requires simplified preview');
   modulePromise??=import('./pbr.mjs');
   const {renderPhotographicPreview,preloadMaterialMaps,photographicViewInfo,lastPhotographicRenderInfo}=await modulePromise;
   const loadedMaps=typeof preloadMaterialMaps==='function'?await preloadMaterialMaps():[];
   const raw=await renderPhotographicPreview(project,opts);
   const dataURL=typeof raw==='string'?raw:raw?.dataURL;
   if(!good(dataURL))throw Error('Enhanced rendering unavailable');
   const viewInfo=typeof photographicViewInfo==='function'?photographicViewInfo(project,opts):{actualView:view};
   const actualView=viewInfo.actualView,diningFocus=actualView==='room'&&viewInfo.inside===true&&!!viewInfo.diningFocus;
   const info=typeof lastPhotographicRenderInfo==='function'?lastPhotographicRenderInfo():{};
   if(opts.lightingMode!==undefined&&info.lightingMode!==opts.lightingMode)throw Error('Requested concept lighting unavailable');
   if(view==='walk'&&(actualView!=='walk'||viewInfo.inside!==true||JSON.stringify(viewInfo.walkPose)!==JSON.stringify(opts.walkPose)||JSON.stringify(info.walkPose)!==JSON.stringify(opts.walkPose)))throw Error('Exact walkthrough capture unavailable');
   const seatingFocus=opts.seatingFocus===true&&view==='room'&&actualView==='room'&&viewInfo.inside===true&&!!viewInfo.seatingFocus&&!!info.seatingFocus&&viewInfo.seatingFocus.pieceId===info.seatingFocus.pieceId;
   const optics=info.optics==='scene-reflection'?'scene-reflection':info.optics==='studio'?'studio':'standard';
   const storageStyling=Number.isInteger(info.wardrobeStyling?.pieces)&&info.wardrobeStyling.pieces>0;
   const displayStyling=Number.isInteger(info.displayStyling?.pieces)&&info.displayStyling.pieces>0;
   const tableStyling=Number.isInteger(info.tableStyling?.pieces)&&info.tableStyling.pieces>0;
   const columnStylingOmitted=view==='room'&&opts.styled!==false&&!opts.inspectId&&info.columnStylingOmitted===true&&!!project.room.columns?.length;
   const notchStylingOmitted=view==='room'&&opts.styled!==false&&!opts.inspectId&&info.notchStylingOmitted===true&&!!project.room.notch;
   return {dataURL,...lighting,quality:'enhanced',view,actualView,...(view==='walk'?{walkPose:{...opts.walkPose}}:{}),diningFocus,seatingFocus,optics,storageStyling,displayStyling,tableStyling,columnStylingOmitted,...(notchStylingOmitted?{notchStylingOmitted:true}:{}),materialMaps:Array.isArray(loadedMaps)?loadedMaps.length:0,styled:!columnStylingOmitted&&!notchStylingOmitted&&view==='room'&&opts.styled!==false&&!opts.inspectId&&!Object.values(opts.operations||{}).some(o=>o?.door>0||o?.drawer>0)&&project.pieces.length>0};
 }catch{
   // Always fall back to the model itself. The fallback is a cutaway preview,
   // not a photograph or an eye-level camera, and the UI labels it accordingly.
   const dataURL=renderConceptPreview(project,opts);
   if(!good(dataURL))throw Error('Model preview unavailable');
   return {dataURL,...lighting,quality:'concept',reason:'enhanced-unavailable',view,actualView:view==='room'?'perspective':view,...(view==='walk'?{walkPose:{...opts.walkPose}}:{})};
 }
}
