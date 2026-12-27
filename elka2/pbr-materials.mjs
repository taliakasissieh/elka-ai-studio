// Optional same-origin visual material maps adapted from existing ELKA V15 texture assets.
// The editable finish color, geometry, estimate and BOM remain the source of truth.
// See assets/finishes/PROVENANCE.md for original paths, hashes and normalization.
import {upholsteryProfilePlan} from './model.mjs';
const files=Object.freeze({
 walnut:'walnut.jpg',oak:'oak.jpg',floor:'floor.jpg',plaster:'plaster.jpg',
 linen:'linen.jpg',boucle:'boucle.jpg',quartz:'quartz.jpg',granite:'granite.jpg'
});
const images=new Map();
let pending;
function loadOne(key){
 return new Promise(resolve=>{
  try{
   const url=new URL('./assets/finishes/'+files[key],import.meta.url);
   // Static allowlist only, and refuse an external or opaque origin.
   if(!['http:','https:'].includes(url.protocol)||url.origin!==globalThis.location?.origin||typeof Image==='undefined'){resolve(null);return;}
   const image=new Image();let done=false;
   const finish=ok=>{if(done)return;done=true;clearTimeout(timer);image.onload=image.onerror=null;if(ok&&image.naturalWidth>0){images.set(key,image);resolve(key);}else{image.removeAttribute('src');resolve(null);}};
   const timer=setTimeout(()=>finish(false),1800);
   image.decoding='async';image.onload=()=>finish(true);image.onerror=()=>finish(false);image.src=url.href;
  }catch{resolve(null);}
 });
}
// Resolve even if individual assets are unavailable. A single lazy attempt per page prevents
// repeated network/file work on a slow device; synchronous rendering remains available.
export function preloadMaterialMaps(){
 if(!pending)pending=Promise.all(Object.keys(files).map(loadOne)).then(values=>values.filter(Boolean));
 return pending;
}
export const loadedMaterialMaps=()=>[...images.keys()].sort();
export function materialMapKey(kind,piece,part){
 if(kind===1){const f=String(piece?.finish||'').toLowerCase();return f.includes('walnut')?'walnut':f.includes('oak')?'oak':null;}
 if(kind===2)return 'quartz';
 if(kind===3)return 'floor';
 // Actual editable textile profile affects fabric surfaces only. Presentation-only
 // sofa pillows keep their original linen/color, regardless of selected fabric.
 if(kind===4){if(piece?.type==='platform-bed'&&part==='platform-mattress')return 'linen';const profile=upholsteryProfilePlan(piece);if(profile?.texture&&!String(part||'').startsWith('sofa-styling-pillow-'))return profile.texture;return ['lounge-chair','sectional','bench'].includes(piece?.type)?'boucle':'linen';}
 if(kind===7)return 'plaster';
 if(kind===8)return 'granite';
 return null;
}
export function materialMapImage(key){return key?images.get(key)||null:null;}
