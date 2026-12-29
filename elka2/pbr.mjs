// ELKA 2.0 PBR concept visualization. Every piece mesh comes from the editable model geometry.
// Vendored Three.js r180 (MIT); no network calls, photo substitutions, or manufacturing claims.
import * as THREE from './vendor/three.module.min.js';
import {geometry,detailGeometry,validatedWalkCapture,validLightingMode} from './render.mjs';
import {lightingPlan,interiorPlan,worktopPlan} from './model.mjs';
import {cabinetOperationPlan} from './cabinet-operation.mjs';
import {roomColumnZones,featureWorldSpan} from './room-features.mjs';
import {roomNotchRect,roomFloorRectangles,roomWallRuns} from './room-footprint.mjs';
import {addArchitecturalStyling} from './architectural-scene.mjs';
import {materialMapKey,materialMapImage} from './pbr-materials.mjs';
export {preloadMaterialMaps,loadedMaterialMaps} from './pbr-materials.mjs';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const TAU=Math.PI*2;
// Keep the immutable CPU-generated texture images across preview captures. GPU textures belong
// to a single WebGL context and are disposed every time (especially important on Safari/iPad).
const textureImages=new Map();
function surfaceImage(kind){
 if(textureImages.has(kind))return textureImages.get(kind);
 const n=256,cv=document.createElement('canvas');cv.width=cv.height=n;const ctx=cv.getContext('2d'),img=ctx.createImageData(n,n);
 let seed=98231;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const smooth=t=>t*t*(3-2*t);
 const randomGrid=Array.from({length:64*64},()=>rand()*2-1);
 const noiseAt=(u,v,fx,fy)=>{
  const x=u*fx,y=v*fy,ix=Math.floor(x),iy=Math.floor(y),tx=smooth(x-ix),ty=smooth(y-iy);
  const q=(a,b)=>randomGrid[((b%fy+fy)%fy)*64+(a%fx+fx)%fx],a=q(ix,iy)*(1-tx)+q(ix+1,iy)*tx,b=q(ix,iy+1)*(1-tx)+q(ix+1,iy+1)*tx;return a*(1-ty)+b*ty;
 };
 for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){
  const u=x/n,v=y/n,grainNoise=(rand()-.5)*5;let val=248;
  if(kind===1){
   // Irregular elongated fibers with gentle curl and broad tonal variation, no periodic bands.
   const warp=u+.009*noiseAt(u,v,4,3)+.004*noiseAt(u,v,8,5);
   val=235+noiseAt(warp,v,48,3)*9+noiseAt(warp,v,64,7)*5+noiseAt(warp,v,11,2)*5+grainNoise*.6;
  }else if(kind===2){
   // Restrained mineral pattern: two differently scaled warped ridge fields rather than literal waves.
   const q=noiseAt(u,v,6,6)+.35*noiseAt(u,v,15,15),ridge=Math.pow(Math.max(0,1-Math.abs(q-.13)*12),3);
   val=247-ridge*18+noiseAt(u,v,12,9)*4+grainNoise*.4;
  }else if(kind===3){
   const plank=Math.floor(u*4),local=u*4-plank,joint=local<.010||((v+plank*.28)%1)<.007;
   val=joint?205:237+noiseAt(u,v,48,3)*8+noiseAt(u,v,16,2)*4+plank%3*2+grainNoise*.35;
  }else if(kind===4){val=239+Math.sin(TAU*48*u)*Math.sin(TAU*48*v)*4+noiseAt(u,v,16,16)*3+grainNoise;}
  else if(kind===7){val=247+noiseAt(u,v,32,30)*3+noiseAt(u,v,9,7)*2+grainNoise*.7;}
  else if(kind===8){val=225+noiseAt(u,v,64,64)*15+noiseAt(u,v,29,23)*8+grainNoise*2;}
  else if(kind===9){val=246+noiseAt(u,v,24,24)*2+grainNoise*.4;}
  else if(kind===11){val=237+noiseAt(u,v,4,64)*8+grainNoise*.4;}
  const q=clamp(Math.round(val),0,255);img.data[i]=img.data[i+1]=img.data[i+2]=q;img.data[i+3]=255;
 }
 ctx.putImageData(img,0,0);textureImages.set(kind,cv);return cv;
}
// The V15 material source is a local concept texture. Soften overly regular stripes,
// bend wood grain slightly, and preserve plank joints without adding new finishes.
function materialSurface(kind,key){
 const source=materialMapImage(key);if(!source)return surfaceImage(kind);
 if(![1,3].includes(kind))return source;const id='surface-'+key;if(textureImages.has(id))return textureImages.get(id);
 const cv=document.createElement('canvas');cv.width=source.naturalWidth||source.width;cv.height=source.naturalHeight||source.height;const c=cv.getContext('2d');c.drawImage(source,0,0);
 const w=cv.width,h=cv.height,input=c.getImageData(0,0,w,h),out=c.createImageData(w,h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,u=x/w,v=y/h,warp=kind===1?Math.round(6*Math.sin(TAU*v)+4*Math.sin(TAU*(v*2+u*2))+2*Math.sin(TAU*(v*3-u))):0,ix=((x+warp)%w+w)%w,src=(y*w+ix)*4,q=input.data[src];
  const variation=kind===1?3.4*Math.sin(TAU*(u*2+Math.sin(TAU*v)*.13))+1.6*Math.sin(TAU*(u*5-v*.3)):((Math.floor(u*6)%3)-1)*3.8;
  const luminance=clamp(Math.round((kind===1?244:240)+(q-235)*(kind===1?.76:.65)+variation),0,255);
  out.data[i]=out.data[i+1]=out.data[i+2]=luminance;out.data[i+3]=255;
 }c.putImageData(out,0,0);textureImages.set(id,cv);return cv;
}
// Illustrative polished quartz surface. Fine existing local mineral noise
// stays underneath restrained warm-neutral, continuously flowing veins.
// This is a visual material approximation, never a supplier/grade claim.
export function quartzVeinSample(u,v,luma=239){
 const t=TAU,warp=.100*Math.sin(t*(v*2-u))+.034*Math.sin(t*(u*3+v*5))+.013*Math.sin(t*(u*11-v*7));
 const ridge=Math.abs(Math.sin(t*(u+v+warp))),fine=Math.exp(-Math.pow(ridge/.063,2)),halo=Math.pow(Math.max(0,1-ridge/.26),2);
 const branchRidge=Math.abs(Math.sin(t*(u+v+warp+.065*Math.sin(t*(u-v))+.025*Math.sin(t*(u*5-v*3))))),branch=Math.exp(-Math.pow(branchRidge/.046,2))*(.5+.5*Math.sin(t*(u*2+v)))*.7;
 const mineral=clamp(244+(luma-239)*.56-fine*23-halo*5-branch*12,188,255),warm=clamp(fine+halo*.22+branch*.55,0,1);
 return {rgb:[clamp(mineral+2*warm,0,255),clamp(mineral-.8*warm,0,255),clamp(mineral-4*warm,0,255)],roughness:clamp(218+(luma-239)*.48-warm*13,188,235)};
}
// Continuous local slab UV mapping across the canonical sink/hob cutout boxes.
// Use a 2.2m repeat span in each local direction and the actual component
// centre/rotation. Edges wrap from the exact top surface, not world coordinates.
export function quartzSlabUV(piece,face,vertex){
 const theta=(piece.rotation||0)*Math.PI/180,ca=Math.cos(theta),sa=Math.sin(theta),turned=piece.rotation===90||piece.rotation===270,tx=piece.x+(turned?piece.d:piece.w)/2,tz=piece.z+(turned?piece.w:piece.d)/2;
 let x=(vertex[0]-tx)*ca-(vertex[2]-tz)*sa,z=(vertex[0]-tx)*sa+(vertex[2]-tz)*ca;
 const nx=face.n[0]*ca-face.n[2]*sa,nz=face.n[0]*sa+face.n[2]*ca,drop=(piece.y??0)+piece.h-vertex[1];
 if(Math.abs(face.n[1])<.5){x+=nx*drop;z+=nz*drop;}
 let seed=2166136261;for(const ch of String(piece.id)){seed=Math.imul(seed^ch.charCodeAt(0),16777619);}
 return [x/2200+(seed>>>0)/4294967296,z/2200+(Math.imul(seed,2048144789)>>>0)/4294967296];
}
export function quartzSlabParts(project){
 const parts=new Map();for(const piece of project.pieces||[]){const wp=worktopPlan(piece);if(wp?.config?.material==='quartz')parts.set(piece.id,new Set(wp.boxes.filter(b=>b.material==='stone'&&b.finish==='quartz').map(b=>b.part)));}return parts;
}
function veinedQuartzSurface(){
 const key='quartz-veined-concept-v1';if(textureImages.has(key))return textureImages.get(key);
 const size=512,albedo=document.createElement('canvas'),rough=document.createElement('canvas');albedo.width=albedo.height=rough.width=rough.height=size;
 const c=albedo.getContext('2d'),r=rough.getContext('2d'),source=materialMapImage('quartz')||surfaceImage(2);c.drawImage(source,0,0,size,size);
 const data=c.getImageData(0,0,size,size),roughData=r.createImageData(size,size);
 for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i+=4){
  const out=quartzVeinSample(x/size,y/size,data.data[i]);data.data[i]=out.rgb[0];data.data[i+1]=out.rgb[1];data.data[i+2]=out.rgb[2];
  roughData.data[i]=roughData.data[i+1]=roughData.data[i+2]=out.roughness;roughData.data[i+3]=255;
 }
 c.putImageData(data,0,0);r.putImageData(roughData,0,0);const pair={albedo,rough};textureImages.set(key,pair);return pair;
}
function quartzTexture(role){
 const pair=veinedQuartzSurface(),t=new THREE.CanvasTexture(pair[role]);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=role==='albedo'?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=role==='albedo'?8:4;t.needsUpdate=true;return t;
}

function roughnessTexture(kind,key){
 const cache='roughness-'+kind+'-'+(key||'procedural');let cv=textureImages.get(cache);
 if(!cv){cv=document.createElement('canvas');cv.width=cv.height=256;const c=cv.getContext('2d');c.drawImage(materialSurface(kind,key),0,0,256,256);const im=c.getImageData(0,0,256,256);
  for(let i=0;i<im.data.length;i+=4){const q=im.data[i],v=clamp(Math.round((kind===1?194:211)+(q-235)*(kind===1?1.65:1.2)),95,248);im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255;}
  c.putImageData(im,0,0);textureImages.set(cache,cv);
 }
 const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.NoColorSpace;t.anisotropy=4;return t;
}
function texture(kind,key){const source=materialSurface(kind,key);const t=new THREE.CanvasTexture(source);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.needsUpdate=true;return t;}
// Small procedural studio environment for reflective concept surfaces. No image source or remote asset.
// This is broad reflected illumination, not a ray-traced reflection of specific furniture.
function studioEnvironment(renderer,resources){
 let cv=textureImages.get('studio-env');
 if(!cv){cv=document.createElement('canvas');cv.width=128;cv.height=64;const c=cv.getContext('2d'),im=c.createImageData(cv.width,cv.height);
  for(let y=0,i=0;y<cv.height;y++)for(let x=0;x<cv.width;x++,i+=4){
   const u=x/cv.width,v=y/cv.height,sky=1-v,dx=Math.min(Math.abs(u-.20),1-Math.abs(u-.20)),panel=Math.exp(-((dx/.115)**4+((v-.40)/.16)**4)),fill=Math.exp(-(((u-.72)/.16)**2+((v-.30)/.22)**2));
   const l=clamp(100+sky*75+panel*95+fill*45,0,255);im.data[i]=l;im.data[i+1]=l*.96;im.data[i+2]=l*.90;im.data[i+3]=255;
  }c.putImageData(im,0,0);textureImages.set('studio-env',cv);
 }
 const source=new THREE.CanvasTexture(cv);source.mapping=THREE.EquirectangularReflectionMapping;source.colorSpace=THREE.SRGBColorSpace;
 const generator=new THREE.PMREMGenerator(renderer);let target;
 try{target=generator.fromEquirectangular(source);resources.push(target);return target.texture;}
 finally{source.dispose();generator.dispose();}
}
// A dedicated procedural studio-light panorama gives full-height mirror concepts
// recognizable reflected light variation. It reflects this synthetic light rig,
// not the actual room or an invented window. Only the sliding mirror material uses it.
function mirrorEnvironment(renderer,resources){
 let cv=textureImages.get('mirror-studio-env');
 if(!cv){cv=document.createElement('canvas');cv.width=256;cv.height=128;const c=cv.getContext('2d'),im=c.createImageData(cv.width,cv.height);
  for(let y=0,i=0;y<cv.height;y++)for(let x=0;x<cv.width;x++,i+=4){
   const u=x/cv.width,v=y/cv.height,phase=(u*8)%1,dist=Math.min(phase,1-phase),box=1-clamp((dist-.14)/.08,0,1),height=1-clamp((Math.abs(v-.39)-.17)/.045,0,1),base=80+85*(1-clamp((v-.47)/.07,0,1));
   const light=clamp(base+box*height*105,0,255);
   im.data[i]=light*.98;im.data[i+1]=light;im.data[i+2]=light;im.data[i+3]=255;
  }c.putImageData(im,0,0);textureImages.set('mirror-studio-env',cv);
 }
 const source=new THREE.CanvasTexture(cv);source.mapping=THREE.EquirectangularReflectionMapping;source.colorSpace=THREE.SRGBColorSpace;
 const generator=new THREE.PMREMGenerator(renderer);try{const target=generator.fromEquirectangular(source);resources.push(target);return target.texture;}finally{source.dispose();generator.dispose();}
}
// Measured inner-return aperture position and inward normal, from the
// canonical local wall run; never map an unknown return onto exterior east.
export function returnOpeningFrame(room,f,u=.5){
 if(typeof f?.wall!=='string'||!f.wall.startsWith('notch-')||!Number.isFinite(u)||u<0||u>1)return null;
 const span=featureWorldSpan(room,f);if(!span)return null;const {run,start}=span;
 return {position:[(start.x+run.dx*f.widthMm*u)/1000,(f.sillMm+f.heightMm*.5)/1000,(start.z+run.dz*f.widthMm*u)/1000],normal:[run.nx,0,run.nz]};
}
export function returnDoorCameraCandidate(room,f,u,edge){
 if(f?.type!=='door')return null;const span=returnOpeningFrame(room,f,u);if(!span)return null;
 const reserve=Math.max(.24,edge);return [span.position[0]+span.normal[0]*reserve,span.position[2]+span.normal[2]*reserve];
}
// Inward conceptual beam, not a solar/date-specific simulation. If the
// overall room center lands beyond a deep missing corner, the beam still
// enters the actual room rather than lighting the removed outside region.
export function returnWindowLightFrame(room,f,target){
 if(f?.type!=='window')return null;const frame=returnOpeningFrame(room,f);if(!frame)return null;
 const aperture=new THREE.Vector3(frame.position[0],(f.sillMm+f.heightMm*.62)/1000,frame.position[2]),normal=new THREE.Vector3(...frame.normal),ray=new THREE.Vector3(...target).sub(aperture),inward=ray.dot(normal);
 if(inward<.6)ray.addScaledVector(normal,.6-inward);
 return {aperture:aperture.toArray(),normal:frame.normal,direction:ray.normalize().toArray()};
}

function cameraFor(project,aspect,az,el,view,options={}){
 const r=project.room,room=new THREE.Vector3(r.w/1000,r.h/1000,r.d/1000);
 if(view==='walk'){
  const walkPose=validatedWalkCapture(project,options.walkPose,{operations:options.operations});
  const {x,y,z,yaw,pitch}=walkPose,forward=new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
  const cam=new THREE.PerspectiveCamera(62,aspect,.045,Math.max(50,Math.hypot(room.x,room.y,room.z)*3));
  cam.position.set(x/1000,y/1000,z/1000);cam.lookAt(cam.position.clone().add(forward));
  return {cam,angle:yaw+Math.PI,room,inside:true,walkPose};
 }
 if(view==='detail'){
  const detail=detailGeometry(project,options),angle=detail.az,elevation=detail.el,bb=new THREE.Box3(new THREE.Vector3(...detail.min.map(v=>v/1000)),new THREE.Vector3(...detail.max.map(v=>v/1000)));
  const target=bb.getCenter(new THREE.Vector3()),direction=new THREE.Vector3(Math.sin(angle)*Math.cos(elevation),Math.sin(elevation),Math.cos(angle)*Math.cos(elevation)),right=new THREE.Vector3(Math.cos(angle),0,-Math.sin(angle)),up=new THREE.Vector3().crossVectors(direction,right).normalize();
  const fov=37,halfY=Math.tan(THREE.MathUtils.degToRad(fov/2)),halfX=halfY*aspect;let distance=.3;
  // Include all actual vertices, including swung door corners and extended drawer boxes.
  for(const f of detail.faces)for(const v of f.vs){const q=new THREE.Vector3(...v.map(x=>x/1000)).sub(target);distance=Math.max(distance,q.dot(direction)+Math.max(Math.abs(q.dot(right))/halfX,Math.abs(q.dot(up))/halfY));}
  distance*=1.16;const cam=new THREE.PerspectiveCamera(fov,aspect,.015,Math.max(30,distance*4));cam.position.copy(target).addScaledVector(direction,distance);cam.lookAt(target);
  return {cam,angle,room,detail,target,span:bb.getSize(new THREE.Vector3()).length()*.85+.3};
 }
 // Human-scale interior: use a clear standing location near the requested open edge, 1.55m eye height.
 // Aim toward the actual furniture cluster, not a generic empty-room image. A full model view remains available.
 if(view==='room'){
  const bb=new THREE.Box3(),obstacles=[];
  for(const p of project.pieces){const swap=p.rotation===90||p.rotation===270,y=(p.y??(p.type==='wall'?1450:0))/1000;
   const lo=new THREE.Vector3(p.x/1000,y,p.z/1000),hi=new THREE.Vector3((p.x+(swap?p.d:p.w))/1000,y+p.h/1000,(p.z+(swap?p.w:p.d))/1000);bb.expandByPoint(lo);bb.expandByPoint(hi);obstacles.push({lo,hi,p});
  }
  const furniture=obstacles.slice();
  // Full-height columns obstruct the camera and sight rays, but are never
  // targets, furniture context, seating, or priced pieces.
  for(const c of roomColumnZones(r))obstacles.push({site:true,p:{type:'site-column',id:c.id,w:c.w,d:c.d,h:c.h},lo:new THREE.Vector3(c.x/1000,0,c.z/1000),hi:new THREE.Vector3((c.x+c.w)/1000,c.h/1000,(c.z+c.d)/1000)});
  // Missing volume is an exclusion for camera placement and sight rays,
  // never a rendered/quoted obstruction. Actual boundary walls are the mesh.
  const notch=roomNotchRect(r);
  if(notch)obstacles.push({site:true,p:{type:'site-notch',id:null,w:notch.w,d:notch.d,h:r.h},lo:new THREE.Vector3(notch.x/1000,0,notch.z/1000),hi:new THREE.Vector3((notch.x+notch.w)/1000,room.y,(notch.z+notch.d)/1000)});
  const target=bb.isEmpty()?new THREE.Vector3(room.x*.5,1.2,room.z*.5):bb.getCenter(new THREE.Vector3());
  target.y=clamp(target.y,.8,Math.min(1.45,room.y*.60));
  if(project.kind==='kitchen'&&room.x>=3.8&&room.z>=3.6)target.y=Math.max(.95,target.y-.12);
  const hero=project.kind==='bedroom'?obstacles.find(o=>o.p.type==='bed'):project.kind==='living'?obstacles.find(o=>['sofa','sectional'].includes(o.p.type)):null;
  const media=project.kind==='living'?(obstacles.find(o=>['media-wall','tv'].includes(o.p.type))??obstacles.find(o=>o.p.type==='floating-media')):null;
  const centerOf=o=>o.lo.clone().add(o.hi).multiplyScalar(.5);
  if(hero&&project.kind==='bedroom'){const c=centerOf(hero);target.x=target.x*.68+c.x*.32;target.z=target.z*.68+c.z*.32;}
  if(hero&&media){const c=centerOf(hero).multiplyScalar(.78).addScaledVector(centerOf(media),.22);target.x=target.x*.42+c.x*.58;target.z=target.z*.42+c.z*.58;}

  if(notch&&target.x*1000>=notch.x&&target.x*1000<=notch.x+notch.w&&target.z*1000>=notch.z&&target.z*1000<=notch.z+notch.d){const a=roomFloorRectangles(r).sort((a,b)=>b.w*b.d-a.w*a.d)[0];target.x=(a.x+a.w/2)/1000;target.z=(a.z+a.d/2)/1000;}
  const eyeY=Math.min(1.55,room.y*.76),dir=new THREE.Vector3(Math.sin(az),0,Math.cos(az)),edge=.16;
  // Rank clear camera locations by visibility of model surfaces, not only distance from their centre.
  // Front-face and occlusion checks use the current bounding envelopes and rotations.
  const frontTypes=new Set(['wardrobe','tall','base','blind-corner-base','drawer','wall','shelving','sideboard','bedside','dresser','display','dressing-island','shoe-storage','vanity','media-wall','tv','floating-media','fridge','oven-tower','hob-base','dishwasher','sink','console','bed','sectional','sofa','lounge-chair','chair']);
  const blocks=(from,to,o)=>{
   let near=0,far=1;for(const axis of ['x','y','z']){const d=to[axis]-from[axis],lo=o.lo[axis]+(o.site?0:.012),hi=o.hi[axis]-(o.site?0:.012);if(Math.abs(d)<1e-6){if(from[axis]<lo||from[axis]>hi)return false;continue;}const a=(lo-from[axis])/d,b=(hi-from[axis])/d;near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));if(near>far)return false;}return o.site?near>0&&near<.99999&&far>0:near>.008&&near<.96&&far>.008;
  };
  // Actual low, headboard-free bed and independent measured wall panels.
  // Frame the mattress/platform, fluted architecture and actual bedside
  // pieces together from a genuinely clear human-height standing pose.
  if(project.kind==='bedroom'&&options.platformBedroomContext!==false&&!options.inspectId&&!Object.values(options.operations||{}).some(o=>o?.door>0||o?.drawer>0)&&obstacles.length<=48){
   const bed=furniture.find(o=>o.p.type==='platform-bed');
   if(bed){
    const normal=o=>new THREE.Vector3(Math.sin(o.p.rotation*Math.PI/180),0,Math.cos(o.p.rotation*Math.PI/180)),n=normal(bed),lat=new THREE.Vector3(n.z,0,-n.x),bc=centerOf(bed),same=o=>normal(o).dot(n)>.999&&Math.abs(centerOf(o).clone().sub(bc).dot(lat))<(bed.p.w+o.p.w)*.0005+.18;
    const panels=furniture.filter(o=>o.p.type==='wall-cladding'&&same(o)&&centerOf(o).clone().sub(bc).dot(n)<0),side=furniture.filter(o=>o.p.type==='bedside'&&normal(o).dot(n)>.999&&Math.abs(centerOf(o).clone().sub(bc).dot(lat))<(bed.p.w+o.p.w)*.0005+.6&&centerOf(o).clone().sub(bc).dot(n)<-.3).slice(0,2),principal=[bed,...panels,...side],program=furniture.filter(o=>['vanity','dresser','wardrobe','desk','bench'].includes(o.p.type));
    const boxCorners=o=>{const v=[];for(const x of [o.lo.x,o.hi.x])for(const y of [o.lo.y,o.hi.y])for(const z of [o.lo.z,o.hi.z])v.push(new THREE.Vector3(x,y,z));return v;},all=principal.flatMap(boxCorners),aim=new THREE.Box3().setFromPoints(all).getCenter(new THREE.Vector3()),grid=q=>[.22,...Array.from({length:17},(_,i)=>q*(i+1)/18),q-.22],candidates=[];
    const surfacesFor=o=>geometry(project,null,az,{focusId:o.p.id,styledFurniture:false}).filter(f=>f.id===o.p.id).map(f=>({part:f.part,n:new THREE.Vector3(...f.n),v:f.vs.map(v=>new THREE.Vector3(...v.map(x=>x/1000)))}));
    const surfaceGroups=principal.map(o=>{const surface=surfacesFor(o),samples=[],tags=o===bed?/^platform-(base|mattress)$/:o.p.type==='wall-cladding'?/^cladding-slat-/:/^(door-|drawer-front-|top$)/;
     const parts=[...new Set(surface.filter(s=>tags.test(s.part||'')).map(s=>s.part))],sampled=parts.length>10?parts.filter((p,i)=>i%Math.ceil(parts.length/8)===0):parts;
     for(const part of sampled)for(const dir of [normal(o),new THREE.Vector3(0,1,0)]){
      const f=surface.filter(s=>s.part===part&&s.n.dot(dir)>.85).map(s=>({s,area:s.v[1].clone().sub(s.v[0]).cross(s.v[2].clone().sub(s.v[0])).length()})).sort((a,b)=>b.area-a.area)[0]?.s;
      if(f)samples.push({point:f.v.reduce((a,b)=>a.add(b),new THREE.Vector3()).multiplyScalar(.25),normal:f.n});
     }return {o,surface,samples};});
    const seen=(pos,s,g)=>s.normal.dot(pos.clone().sub(s.point))>.004&&!obstacles.some(o=>o!==g.o&&blocks(pos,s.point,o));
    for(const x of grid(room.x))for(const z of grid(room.z)){
     if(obstacles.some(o=>(o.lo.y<.35||eyeY>o.lo.y-.12&&eyeY<o.hi.y+.12)&&x>o.lo.x-.22&&x<o.hi.x+.22&&z>o.lo.z-.22&&z<o.hi.z+.22))continue;
     const pos=new THREE.Vector3(x,eyeY,z),rel=pos.clone().sub(bc);rel.y=0;const facing=rel.clone().normalize().dot(n);if(facing<.45||rel.length()<1.6)continue;
     const bearing=Math.atan2(aim.x-x,aim.z-z),angles=all.map(v=>Math.atan2(Math.sin(Math.atan2(v.x-x,v.z-z)-bearing),Math.cos(Math.atan2(v.x-x,v.z-z)-bearing))),heading=bearing+(Math.min(...angles)+Math.max(...angles))/2;
     const focal=pos.clone().add(new THREE.Vector3(Math.sin(heading)*3,Math.min(1.18,Math.max(.72,aim.y))-eyeY,Math.cos(heading)*3)),forward=focal.clone().sub(pos).normalize(),right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize(),up=new THREE.Vector3().crossVectors(right,forward).normalize(),q=v=>{const d=v.clone().sub(pos),depth=d.dot(forward);return [d.dot(right)/Math.max(.05,depth),d.dot(up)/Math.max(.05,depth),depth];};
     const pp=principal.map(o=>boxCorners(o).map(q)),required=pp.flat().reduce((m,v)=>v[2]>.22?Math.max(m,Math.abs(v[0])/aspect,Math.abs(v[1])):2,0);if(required>.86)continue;
     for(const half of [.56,.66,.76,.86,.90]){
      if(required>half*.96)continue;
      const fit=v=>v[2]>.22&&Math.abs(v[0])<half*aspect*.96&&Math.abs(v[1])<half*.96,framed=s=>fit(q(s.point));
      const visible=surfaceGroups.map(g=>g.samples.filter(s=>framed(s)&&seen(pos,s,g)).length);if(visible[0]<2||visible.slice(1,1+panels.length).some(v=>v<Math.min(3,surfaceGroups[1].samples.length)))continue;
      const bw=(Math.max(...pp[0].map(v=>v[0]))-Math.min(...pp[0].map(v=>v[0])))/(2*half*aspect);if(bw<.28)continue;
      const nearDepth=q(bc)[2];let foreground=0,context=0;
      for(const o of obstacles){if(principal.includes(o))continue;const v=boxCorners(o).map(q),mid=q(centerOf(o));if(program.includes(o)&&fit(mid)&&!obstacles.some(other=>other!==o&&blocks(pos,centerOf(o),other)))context+=.40;if(v.every(p=>p[2]<.08)||Math.min(...v.map(p=>p[2]))>nearDepth*.72)continue;foreground+=(clamp(Math.max(...v.map(p=>p[0]))/(half*aspect),-1,1)-clamp(Math.min(...v.map(p=>p[0]))/(half*aspect),-1,1))*(clamp(Math.max(...v.map(p=>p[1]))/half,-1,1)-clamp(Math.min(...v.map(p=>p[1]))/half,-1,1))*.25;}
      if(foreground>.25)continue;
      candidates.push({pos,focal,half,visible,foreground,bw,framed,score:Math.min(.65,bw)*5+facing*1.3+Math.min(10,visible.reduce((a,b)=>a+b,0))*.23+context*2-foreground*10-half*2.8});
     }
    }
    candidates.sort((a,b)=>b.score-a.score);const ray=new THREE.Ray(),hit=new THREE.Vector3();
    for(const best of candidates.slice(0,24)){
     const selfVisible=surfaceGroups.map(g=>g.samples.filter(s=>{if(!best.framed(s)||!seen(best.pos,s,g))return false;const d=s.point.clone().sub(best.pos),limit=d.length()-.012;ray.set(best.pos,d.normalize());return !g.surface.some(({v})=>[[v[0],v[1],v[2]],[v[0],v[2],v[3]]].some(([a,b,c])=>ray.intersectTriangle(a,b,c,false,hit)&&hit.distanceTo(best.pos)<limit));}).length);
     if(selfVisible[0]<2||selfVisible.slice(1,1+panels.length).some(v=>v<3))continue;
     const {pos,focal,half}=best,angle=Math.atan2(pos.x-focal.x,pos.z-focal.z),cam=new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2*Math.atan(half)),aspect,.035,Math.max(30,room.length()*3));cam.position.copy(pos);cam.lookAt(focal);return {cam,angle,room,inside:true,platformBedroomContext:{mode:'inside',bedId:bed.p.id,cladding:panels.map(o=>o.p.id),bedside:side.map(o=>o.p.id),visible:selfVisible,bedWidth:best.bw,foreground:best.foreground}};
    }
    const result=cameraFor(project,aspect,az,el,'perspective',options);return {...result,inside:false,platformBedroomContext:{mode:'full-model-cutaway',bedId:bed.p.id,cladding:panels.map(o=>o.p.id),bedside:side.map(o=>o.p.id)}};
   }
  }
  // Actual laundry utility composition: washer/dryer and real folding
  // worktops must be visible from a clear standing position. Larger rooms
  // can show their measured opposing/perpendicular runs in one frame.
  if(project.kind==='laundry'&&options.laundryContext!==false&&Math.min(room.x,room.z)>=3.3&&Math.max(room.x,room.z)>=4.7&&!options.inspectId&&!Object.values(options.operations||{}).some(o=>o?.door>0||o?.drawer>0)&&obstacles.length<=48){
   const appliances=furniture.filter(o=>['washer-space','dryer-space'].includes(o.p.type)),fold=furniture.filter(o=>['base','drawer'].includes(o.p.type)&&worktopPlan(o.p)),sinks=furniture.filter(o=>o.p.type==='sink');
   if(appliances.some(o=>o.p.type==='washer-space')&&appliances.some(o=>o.p.type==='dryer-space')&&fold.length){
    const principal=appliances.slice(0,4),normal=o=>new THREE.Vector3(Math.sin(o.p.rotation*Math.PI/180),0,Math.cos(o.p.rotation*Math.PI/180)),corners=o=>{const v=[];for(const x of [o.lo.x,o.hi.x])for(const y of [o.lo.y,o.hi.y])for(const z of [o.lo.z,o.hi.z])v.push(new THREE.Vector3(x,y,z));return v;};
    const mesh=geometry(project,null,az,{styledFurniture:false}),samples=(o,pattern,n)=>{const eligible=mesh.filter(f=>f.id===o.p.id&&pattern.test(f.part||'')&&new THREE.Vector3(...f.n).dot(n)>.80).map(f=>{const v=f.vs.map(v=>new THREE.Vector3(...v.map(x=>x/1000)));return {point:v.reduce((p,s)=>p.add(s),new THREE.Vector3()).multiplyScalar(1/v.length),area:v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).length(),normal:new THREE.Vector3(...f.n)};}).sort((a,b)=>b.area-a.area);return eligible[0]??null;};
    const up=new THREE.Vector3(0,1,0),applianceSamples=principal.map(o=>({o,front:samples(o,/^laundry-(?:drum|door)-illustration$/,normal(o))})),foldSamples=fold.map(o=>({o,front:samples(o,/^(?:drawer-front-|door-)/,normal(o)),top:samples(o,/^worktop/,up)})),sinkSamples=sinks.map(o=>({o,top:samples(o,/^worktop/,up)})),allOrientations=[...new Set(fold.map(o=>o.p.rotation))],otherOrientations=allOrientations.filter(r=>!principal.some(o=>o.p.rotation===r)),orientations=otherOrientations.length?otherOrientations:allOrientations;
    const all=principal.concat(fold,sinks),bounds=new THREE.Box3().setFromPoints(all.flatMap(corners)),center=bounds.getCenter(new THREE.Vector3());
    const grid=q=>[.22,...Array.from({length:15},(_,i)=>q*(i+1)/16),q-.22],candidates=[],seen=(pos,s,o)=>s&&s.normal.dot(pos.clone().sub(s.point))>.005&&!obstacles.some(other=>other!==o&&blocks(pos,s.point,other));
    const add=(x,z)=>{
     if(x<.22||z<.22||x>room.x-.22||z>room.z-.22||obstacles.some(o=>(o.lo.y<.35||eyeY>o.lo.y-.12&&eyeY<o.hi.y+.12)&&x>o.lo.x-.22&&x<o.hi.x+.22&&z>o.lo.z-.22&&z<o.hi.z+.22))return;
     const pos=new THREE.Vector3(x,eyeY,z);if(Math.hypot(pos.x-center.x,pos.z-center.z)<1.6||applianceSamples.some(s=>!seen(pos,s.front,s.o)))return;
     const available=foldSamples.filter(s=>seen(pos,s.front,s.o)&&seen(pos,s.top,s.o));if(orientations.some(r=>!available.some(s=>s.o.p.rotation===r)))return;
     // Aim between angular extremes of real visible principal appliance and
     // useful worktop fronts, not an empty room centre or the ceiling.
     const points=principal.flatMap(corners).concat(available.flatMap(s=>corners(s.o))),bearing=Math.atan2(center.x-x,center.z-z),angles=points.map(v=>Math.atan2(Math.sin(Math.atan2(v.x-x,v.z-z)-bearing),Math.cos(Math.atan2(v.x-x,v.z-z)-bearing))),heading=bearing+(Math.min(...angles)+Math.max(...angles))/2;
     for(const aimY of [1.10,1.26]){
      const focal=pos.clone().add(new THREE.Vector3(Math.sin(heading)*3,aimY-eyeY,Math.cos(heading)*3)),forward=focal.clone().sub(pos).normalize(),right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize(),vertical=new THREE.Vector3().crossVectors(right,forward).normalize(),q=v=>{const r=v.clone().sub(pos),d=r.dot(forward);return[r.dot(right)/Math.max(.05,d),r.dot(vertical)/Math.max(.05,d),d];};
      for(const half of [.52,.60,.70,.80,.90]){
       const fit=v=>v[2]>.20&&Math.abs(v[0])<half*aspect*.97&&Math.abs(v[1])<half*.97,applianceFit=principal.every(o=>corners(o).map(q).every(fit));
       if(!applianceFit||applianceSamples.some(s=>!fit(q(s.front.point))))continue;
       const useful=available.filter(s=>fit(q(s.front.point))&&fit(q(s.top.point))&&corners(s.o).map(q).filter(fit).length>=6);if(orientations.some(r=>!useful.some(s=>s.o.p.rotation===r)))continue;
       const sinkVisible=sinkSamples.filter(s=>seen(pos,s.top,s.o)&&fit(q(s.top.point))).length,context=furniture.filter(o=>!all.includes(o)),contextFit=context.reduce((a,o)=>a+corners(o).map(q).filter(fit).length/8,0);
       let foreground=0;const nearDepth=Math.min(...principal.concat(useful.map(s=>s.o)).map(o=>q(centerOf(o))[2]));
       for(const o of obstacles){if(principal.includes(o)||useful.some(s=>s.o===o))continue;const a=corners(o).map(q);if(a.every(v=>v[2]<.08)||Math.min(...a.map(v=>v[2]))>nearDepth*.65)continue;const xmin=clamp(Math.min(...a.map(v=>v[0]))/(half*aspect),-1,1),xmax=clamp(Math.max(...a.map(v=>v[0]))/(half*aspect),-1,1),ymin=clamp(Math.min(...a.map(v=>v[1]))/half,-1,1),ymax=clamp(Math.max(...a.map(v=>v[1]))/half,-1,1);foreground+=Math.max(0,xmax-xmin)*Math.max(0,ymax-ymin)*.25*(o.hi.y>1.4?1:.55);}
       if(foreground>.22)continue;
       const score=useful.length*2.3+sinkVisible*2.7+contextFit*.38-foreground*12-half*2.8;
       candidates.push({pos,focal,half,score,foreground,foldIds:useful.map(s=>s.o.p.id),sinkVisible,contextFit});
      }
     }
    };
    for(const x of grid(room.x))for(const z of grid(room.z))add(x,z);
    candidates.sort((a,b)=>b.score-a.score);const best=candidates[0];
    if(best){const {pos,focal,half}=best,angle=Math.atan2(pos.x-focal.x,pos.z-focal.z),cam=new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2*Math.atan(half)),aspect,.035,Math.max(30,room.length()*3));cam.position.copy(pos);cam.lookAt(focal);return {cam,angle,room,inside:true,laundryContext:{mode:'inside',appliances:principal.map(o=>o.p.id),folding:best.foldIds,sinkVisible:best.sinkVisible,foreground:best.foreground,contextFit:best.contextFit}};}
    const result=cameraFor(project,aspect,az,el,'perspective',options);return {...result,inside:false,laundryContext:{mode:'full-model-cutaway',appliances:principal.map(o=>o.p.id),folding:fold.map(o=>o.p.id)}};
   }
  }
  // Real central dressing island: frame the actual drawer bank and a
  // visible wardrobe front from an unobstructed standing position. Older
  // dressing rooms without this new canonical furniture type are unchanged.
  if(['dressing','wardrobe'].includes(project.kind)&&options.dressingContext!==false&&!options.inspectId&&!Object.values(options.operations||{}).some(o=>o?.door>0||o?.drawer>0)&&obstacles.length<=48){
   const island=furniture.find(o=>o.p.type==='dressing-island'),robes=furniture.filter(o=>o.p.type==='wardrobe'),vanities=furniture.filter(o=>o.p.type==='vanity');
   if(island&&robes.length){
    const normal=o=>new THREE.Vector3(Math.sin(o.p.rotation*Math.PI/180),0,Math.cos(o.p.rotation*Math.PI/180)),corners=o=>{const v=[];for(const x of [o.lo.x,o.hi.x])for(const y of [o.lo.y,o.hi.y])for(const z of [o.lo.z,o.hi.z])v.push(new THREE.Vector3(x,y,z));return v;};
    const mesh=geometry(project,null,az,{styledFurniture:false}),samples=(o,pattern,n)=>{const eligible=mesh.filter(f=>f.id===o.p.id&&pattern.test(f.part||'')&&new THREE.Vector3(...f.n).dot(n)>.80).map(f=>{const v=f.vs.map(v=>new THREE.Vector3(...v.map(x=>x/1000)));return {point:v.reduce((p,s)=>p.add(s),new THREE.Vector3()).multiplyScalar(1/v.length),area:v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).length(),normal:new THREE.Vector3(...f.n),part:f.part};}).sort((a,b)=>b.area-a.area);return eligible[0]??null;};
    const up=new THREE.Vector3(0,1,0),top=samples(island,/^top$/,up),front=samples(island,/^drawer-front-/,normal(island)),robeSamples=robes.map(o=>({o,front:samples(o,/^(door-|back$|drawer-front-)/,normal(o))})),vanitySamples=vanities.map(o=>({o,front:samples(o,/^vanity-mirror$/,normal(o))??samples(o,/^vanity-drawer-/,normal(o)),top:samples(o,/^vanity-top$/,up)}));
    const c=centerOf(island),all=[island,...robes,...vanities],center=new THREE.Box3().setFromPoints(all.flatMap(corners)).getCenter(new THREE.Vector3()),grid=q=>[.22,...Array.from({length:15},(_,i)=>q*(i+1)/16),q-.22],seen=(pos,s,o)=>s&&s.normal.dot(pos.clone().sub(s.point))>.005&&!obstacles.some(other=>other!==o&&blocks(pos,s.point,other)),candidates=[];
    const fronts=o=>corners(o).filter(v=>v.clone().sub(centerOf(o)).dot(normal(o))>.001);
    const add=(x,z)=>{
     if(x<.22||z<.22||x>room.x-.22||z>room.z-.22||obstacles.some(o=>(o.lo.y<.35||eyeY>o.lo.y-.12&&eyeY<o.hi.y+.12)&&x>o.lo.x-.22&&x<o.hi.x+.22&&z>o.lo.z-.22&&z<o.hi.z+.22))return;
     const pos=new THREE.Vector3(x,eyeY,z);if(Math.hypot(pos.x-c.x,pos.z-c.z)<1.25||!seen(pos,top,island)||!seen(pos,front,island))return;
     const available=robeSamples.filter(s=>seen(pos,s.front,s.o));if(!available.length)return;
     // Evaluate the actual island and each visible wardrobe front as the
     // principal composition, then reward meaningful other bank/vanity.
     for(const anchor of available)for(const extra of [null,...vanitySamples.filter(s=>seen(pos,s.front,s.o))]){
      const points=corners(island).concat(fronts(anchor.o),extra?fronts(extra.o):[]),bearing=Math.atan2(center.x-x,center.z-z),angles=points.map(v=>Math.atan2(Math.sin(Math.atan2(v.x-x,v.z-z)-bearing),Math.cos(Math.atan2(v.x-x,v.z-z)-bearing))),heading=bearing+(Math.min(...angles)+Math.max(...angles))/2;
      for(const aimY of [1.10,1.30]){
       const focal=pos.clone().add(new THREE.Vector3(Math.sin(heading)*3,aimY-eyeY,Math.cos(heading)*3)),forward=focal.clone().sub(pos).normalize(),right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize(),vertical=new THREE.Vector3().crossVectors(right,forward).normalize(),q=v=>{const r=v.clone().sub(pos),d=r.dot(forward);return[r.dot(right)/Math.max(.05,d),r.dot(vertical)/Math.max(.05,d),d];};
       for(const half of [.52,.60,.70,.80,.90]){
        const fit=v=>v[2]>.20&&Math.abs(v[0])<half*aspect*.97&&Math.abs(v[1])<half*.97;if(!corners(island).map(q).every(fit)||!fit(q(top.point))||!fit(q(front.point))||!fit(q(anchor.front.point)))continue;
        const wardrobeVisible=available.filter(s=>fit(q(s.front.point))&&fronts(s.o).map(q).filter(fit).length>=3);if(!wardrobeVisible.length)continue;
        const vanityVisible=vanitySamples.filter(s=>seen(pos,s.front,s.o)&&fit(q(s.front.point))&&corners(s.o).map(q).filter(fit).length>=6);
        let foreground=0;const nearDepth=q(c)[2];
        for(const o of obstacles){if(o===island)continue;const a=corners(o).map(q);if(a.every(v=>v[2]<.08)||Math.min(...a.map(v=>v[2]))>nearDepth*.65)continue;const xmin=clamp(Math.min(...a.map(v=>v[0]))/(half*aspect),-1,1),xmax=clamp(Math.max(...a.map(v=>v[0]))/(half*aspect),-1,1),ymin=clamp(Math.min(...a.map(v=>v[1]))/half,-1,1),ymax=clamp(Math.max(...a.map(v=>v[1]))/half,-1,1);foreground+=Math.max(0,xmax-xmin)*Math.max(0,ymax-ymin)*.25*(o.hi.y>1.4?1:.55);}
        if(foreground>.18)continue;
        const islandProjection=corners(island).map(q),iw=(Math.max(...islandProjection.map(v=>v[0]))-Math.min(...islandProjection.map(v=>v[0])))/(2*half*aspect);if(iw<.20)continue;
        const score=wardrobeVisible.length*2.2+vanityVisible.length*1.9+Math.min(.6,iw)*2.5-foreground*14-half*2.4;
        candidates.push({pos,focal,half,score,foreground,wardrobes:wardrobeVisible.map(s=>s.o.p.id),vanities:vanityVisible.map(s=>s.o.p.id),islandWidth:iw});
       }
      }
     }
    };
    if(top&&front){for(const x of grid(room.x))for(const z of grid(room.z))add(x,z);}
    candidates.sort((a,b)=>b.score-a.score);const best=candidates[0];
    if(best){const {pos,focal,half}=best,angle=Math.atan2(pos.x-focal.x,pos.z-focal.z),cam=new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2*Math.atan(half)),aspect,.035,Math.max(30,room.length()*3));cam.position.copy(pos);cam.lookAt(focal);return {cam,angle,room,inside:true,dressingContext:{mode:'inside',islandId:island.p.id,wardrobes:best.wardrobes,vanities:best.vanities,foreground:best.foreground,islandWidth:best.islandWidth}};}
    const result=cameraFor(project,aspect,az,el,'perspective',options);return {...result,inside:false,dressingContext:{mode:'full-model-cutaway',islandId:island.p.id,wardrobes:robes.map(o=>o.p.id),vanities:vanities.map(o=>o.p.id)}};
   }
  }
  // Bedroom photography gives priority to the actual bed and its headboard,
  // not to the bounding box of storage behind the photographer. Keep all
  // model geometry and measured walls; Full model still frames everything.
  if(hero&&project.kind==='bedroom'){
   const c=centerOf(hero),rad=(hero.p.rotation||0)*Math.PI/180,n=new THREE.Vector3(Math.sin(rad),0,Math.cos(rad)),l=new THREE.Vector3(Math.cos(rad),0,-Math.sin(rad)),h=hero.hi.y-hero.lo.y,w=hero.p.w/1000,d=hero.p.d/1000;
   const focal=c.clone().addScaledVector(n,-d*.12);focal.y=clamp(hero.lo.y+h*.88,.8,Math.min(1.26,room.y*.58));
   const companion=obstacles.filter(o=>o!==hero&&o.p.type==='bedside'&&Math.abs(centerOf(o).sub(c).dot(n)+d*.40)<.56&&Math.abs(centerOf(o).sub(c).dot(l))<w*.5+1.0);
   const boxCorners=o=>{const v=[];for(const x of [o.lo.x,o.hi.x])for(const y of [o.lo.y,o.hi.y])for(const z of [o.lo.z,o.hi.z])v.push(new THREE.Vector3(x,y,z));return v;};
   const headSamples=[-.42,-.22,0,.22,.42].map(u=>{const q=c.clone().addScaledVector(l,w*u).addScaledVector(n,-d*.5+Math.min(.125,d*.085)*.88);q.y=hero.lo.y+h*(Math.abs(u)>.4?.81:.88);return q;});
   const footSamples=[-.43,0,.43].map(u=>{const q=c.clone().addScaledVector(l,w*u).addScaledVector(n,d*.49);q.y=hero.lo.y+h*.48;return q;});
   // Large bedrooms often contain a second real program beyond sleep.
   // Consider an actual in-room contextual composition before the classic
   // headboard portrait. Every required sample and full bounding envelope
   // must be visible/framed without removing any actual furniture or wall.
   if(options.bedroomContext!==false&&Math.min(room.x,room.z)>=4.5&&Math.max(room.x,room.z)>=5.5&&!notch&&!options.inspectId&&!Object.values(options.operations||{}).some(o=>o?.door>0||o?.drawer>0)&&obstacles.length<=48){
    const desks=furniture.filter(o=>o.p.type==='desk'),robes=furniture.filter(o=>o.p.type==='wardrobe'),vanities=furniture.filter(o=>o.p.type==='vanity'),dressers=furniture.filter(o=>o.p.type==='dresser');
    const programs=desks.length?[desks.slice(0,1)]:robes.length>=2?[robes.slice(0,2),robes.slice(0,1),robes.slice(1,2),dressers.slice(0,1),vanities.slice(0,1)]:[vanities.slice(0,1),robes.slice(0,1),dressers.slice(0,1)];
    const mesh=geometry(project,null,az,{styledFurniture:false}),samplesFor=o=>{
     const theta=o.p.rotation*Math.PI/180,normal=new THREE.Vector3(Math.sin(theta),0,Math.cos(theta)),tag=o.p.type==='desk'?/^desk-(?:top|drawer-front-)/:o.p.type==='vanity'?/^vanity-(?:top|mirror|drawer-\d+$)/:o.p.type==='wardrobe'?/^door-/ : /^drawer-front-/;
     const groups=new Map();
     for(const f of mesh)if(f.id===o.p.id&&tag.test(f.part||'')){
      const fn=new THREE.Vector3(...f.n);if(fn.dot(normal)<.8&&fn.y<.95)continue;
      const pts=f.vs.map(v=>new THREE.Vector3(...v.map(a=>a/1000))),center=pts.reduce((q,v)=>q.add(v),new THREE.Vector3()).multiplyScalar(1/pts.length),area=pts[1].clone().sub(pts[0]).cross(pts[2].clone().sub(pts[0])).length();
      const old=groups.get(f.part);if(!old||old.area<area)groups.set(f.part,{point:center,normal:fn,area});
     }
     return [...groups.values()].sort((a,b)=>b.area-a.area).slice(0,6);
    };
    const grid=q=>[.22,...Array.from({length:15},(_,i)=>q*(i+1)/16),q-.22];
    for(const program of programs.filter(a=>a.length)){
     const required=program.map(o=>({o,samples:samplesFor(o)}));if(required.some(a=>!a.samples.length))continue;
     const boxes=[hero,...program,...companion],all=boxes.flatMap(boxCorners),focusPoints=[...boxCorners(hero),...program.flatMap(o=>{if(o.p.type!=='wardrobe')return boxCorners(o);const c=centerOf(o),rad=o.p.rotation*Math.PI/180,n=new THREE.Vector3(Math.sin(rad),0,Math.cos(rad));return boxCorners(o).filter(v=>v.clone().sub(c).dot(n)>0);})],bounds=new THREE.Box3().setFromPoints(focusPoints),aim=bounds.getCenter(new THREE.Vector3()),fits=[];
     aim.y=clamp(aim.y,.92,Math.min(1.35,room.y*.55));
     for(const x of grid(room.x))for(const z of grid(room.z)){
      if(obstacles.some(o=>o.lo.y<.35&&x>o.lo.x-.22&&x<o.hi.x+.22&&z>o.lo.z-.22&&z<o.hi.z+.22||eyeY>o.lo.y-.12&&eyeY<o.hi.y+.12&&x>o.lo.x-.16&&x<o.hi.x+.16&&z>o.lo.z-.16&&z<o.hi.z+.16))continue;
      const pos=new THREE.Vector3(x,eyeY,z),relative=pos.clone().sub(c);relative.y=0;const dist=relative.length(),facing=relative.normalize().dot(n);
      if(facing<.22||dist<1.65||headSamples.filter(q=>!obstacles.some(o=>o!==hero&&blocks(pos,q,o))).length<4||footSamples.filter(q=>!obstacles.some(o=>o!==hero&&blocks(pos,q,o))).length<2)continue;
      const visibility=required.map(({o,samples})=>samples.filter(s=>s.normal.dot(pos.clone().sub(s.point))>.008&&!obstacles.some(other=>other!==o&&blocks(pos,s.point,other))).length);
      if(visibility.some((v,i)=>v<Math.min(2,required[i].samples.length)))continue;
      // Unwrap the horizontal corner bearings about the combined bounding
      // centre, then aim between the extremes rather than at one object.
      const bearing=Math.atan2(aim.x-x,aim.z-z),angles=focusPoints.map(v=>Math.atan2(Math.sin(Math.atan2(v.x-x,v.z-z)-bearing),Math.cos(Math.atan2(v.x-x,v.z-z)-bearing))),heading=bearing+(Math.min(...angles)+Math.max(...angles))/2;
      const focus=pos.clone().add(new THREE.Vector3(Math.sin(heading)*3,aim.y-eyeY,Math.cos(heading)*3)),forward=focus.clone().sub(pos).normalize(),right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize(),up=new THREE.Vector3().crossVectors(right,forward).normalize();
      const q=v=>{const offset=v.clone().sub(pos),d=offset.dot(forward);return [offset.dot(right)/Math.max(.05,d),offset.dot(up)/Math.max(.05,d),d];};
      const projected=focusPoints.map(q);if(projected.some(v=>v[2]<.30))continue;const req=Math.max(...projected.map(v=>Math.max(Math.abs(v[0])/aspect,Math.abs(v[1])))),sideReq=all.map(q).reduce((m,v)=>v[2]>.3?Math.max(m,Math.abs(v[0])/aspect,Math.abs(v[1])):m,req);
      if(req>.82)continue;const half=clamp(Math.max(req*1.12,Math.min(sideReq*1.04,req*1.23),.52),.52,.88);
      if(req>half*.94)continue;
      let foreground=0;const nearDepth=Math.min(...boxes.map(o=>q(centerOf(o))[2]));
      for(const o of obstacles){if(boxes.includes(o))continue;const a=boxCorners(o).map(q);if(a.every(v=>v[2]<.08)||Math.min(...a.map(v=>v[2]))>nearDepth*.70)continue;
       const xmin=clamp(Math.min(...a.map(v=>v[0]))/(half*aspect),-1,1),xmax=clamp(Math.max(...a.map(v=>v[0]))/(half*aspect),-1,1),ymin=clamp(Math.min(...a.map(v=>v[1]))/half,-1,1),ymax=clamp(Math.max(...a.map(v=>v[1]))/half,-1,1);
       foreground+=Math.max(0,xmax-xmin)*Math.max(0,ymax-ymin)*.25*(o.hi.y>1.4?1:.60);
      }
      if(foreground>.28)continue;
      const bedProj=boxCorners(hero).map(q),bedWidth=(Math.max(...bedProj.map(v=>v[0]))-Math.min(...bedProj.map(v=>v[0])))/(2*half*aspect);
      if(bedWidth<.28)continue;
      const score=facing*2.3+Math.min(.65,bedWidth)*2.0+visibility.reduce((a,b)=>a+b,0)*.13-foreground*9-half*1.4-Math.abs(dist-3.4)*.17;
      fits.push({pos,focus,half,foreground,facing,visibility,bedWidth,score});
     }
     fits.sort((a,b)=>b.score-a.score);const best=fits[0];if(best){const {pos,focus,half}=best,angle=Math.atan2(pos.x-focus.x,pos.z-focus.z),cam=new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2*Math.atan(half)),aspect,.035,Math.max(30,room.length()*3));cam.position.copy(pos);cam.lookAt(focus);return {cam,angle,room,inside:true,bedroomContext:{program:program.map(o=>({id:o.p.id,type:o.p.type})),visibleSamples:best.visibility,facing:best.facing,foreground:best.foreground,bedWidth:best.bedWidth}};}
    }
   }
   const candidates=[],seen=(pos,q)=>!obstacles.some(o=>o!==hero&&blocks(pos,q,o));
   const add=(x,z,portal=0)=>{
    if(x<edge||x>room.x-edge||z<edge||z>room.z-edge)return;
    // A genuine standing location: even low furniture occupies the floor.
    if(obstacles.some(o=>o.lo.y<.35&&x>o.lo.x-.22&&x<o.hi.x+.22&&z>o.lo.z-.22&&z<o.hi.z+.22||eyeY>o.lo.y-.12&&eyeY<o.hi.y+.12&&x>o.lo.x-.16&&x<o.hi.x+.16&&z>o.lo.z-.16&&z<o.hi.z+.16))return;
    const pos=new THREE.Vector3(x,eyeY,z),relative=pos.clone().sub(c);relative.y=0;const dist=relative.length(),facing=relative.normalize().dot(n);
    if(facing<.43||dist<1.65||!headSamples.every(q=>seen(pos,q))||footSamples.filter(q=>seen(pos,q)).length<2)return;
    const forward=focal.clone().sub(pos).normalize(),right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize(),up=new THREE.Vector3().crossVectors(right,forward).normalize();
    const q=v=>{const r=v.clone().sub(pos),z=r.dot(forward);return [r.dot(right)/Math.max(.05,z),r.dot(up)/Math.max(.05,z),z];};
    const projected=boxCorners(hero).map(q);if(projected.some(v=>v[2]<.20))return;
    const req=Math.max(...projected.map(v=>Math.max(Math.abs(v[0])/aspect,Math.abs(v[1]))));
    if(req>.78)return;
    // Bedside pieces matter but must not force an extreme wide-angle image.
    const sideReq=companion.flatMap(boxCorners).map(q).reduce((r,v)=>v[2]>.2?Math.max(r,Math.abs(v[0])/aspect,Math.abs(v[1])):r,req);
    const half=clamp(Math.max(req*1.22,Math.min(sideReq*1.10,req*1.55),.49),.49,.84);
    let context=0,foreground=0;
    const heroDepth=q(c)[2];
    for(const o of obstacles){if(o===hero)continue;const a=boxCorners(o).map(q),mid=q(centerOf(o));
      if(!o.site&&mid[2]>0&&Math.abs(mid[0])<half*aspect&&Math.abs(mid[1])<half&&!obstacles.some(other=>other!==o&&blocks(pos,centerOf(o),other)))context+=companion.includes(o)?.35:.14;
      if(a.every(v=>v[2]<.08))continue;
      // Large near silhouettes at the edge make a cramped image. Penalize
      // their projected occupied area, especially tall wardrobes and walls.
      if(Math.min(...a.map(v=>v[2]))<heroDepth*.65&&o.hi.y-o.lo.y>.65){
       const xmin=clamp(Math.min(...a.map(v=>v[0]))/(half*aspect),-1,1),xmax=clamp(Math.max(...a.map(v=>v[0]))/(half*aspect),-1,1),ymin=clamp(Math.min(...a.map(v=>v[1]))/half,-1,1),ymax=clamp(Math.max(...a.map(v=>v[1]))/half,-1,1);
       foreground+=Math.max(0,xmax-xmin)*Math.max(0,ymax-ymin)*.25*(o.hi.y>1.4?1:.55);
      }
    }
    const balance=1-Math.min(1,Math.abs(relative.dot(l))/.85),score=facing*4+balance*.7+Math.min(.6,context*.4)-foreground*9-Math.abs(dist-2.85)*.45-Math.max(0,req-.55)*2+portal;
    candidates.push({pos,score,half,foreground,facing});
   };
   // Deterministic bounded grid, including clear near-wall corridors and
   // true measured door positions; no outside or through-wall locations.
   const grid=(length)=>[edge,...Array.from({length:13},(_,i)=>length*(i+1)/14),length-edge];
   for(const x of grid(room.x))for(const z of grid(room.z))add(x,z);
   for(const f of project.room.features||[])if(f.type==='door')for(const u of [.28,.5,.72]){
    const along=(f.offsetMm+f.widthMm*u)/1000,bonus=u===.5?.38:.25;
    if(f.wall==='north')add(along,edge,bonus);if(f.wall==='south')add(along,room.z-edge,bonus);
    if(f.wall==='west')add(edge,along,bonus);if(f.wall==='east')add(room.x-edge,along,bonus);const inner=returnDoorCameraCandidate(r,f,u,edge);if(inner)add(...inner,bonus);
   }
   candidates.sort((a,b)=>b.score-a.score);
   const best=candidates.find(candidate=>candidate.foreground<.34);
   if(best&&best.foreground<.34){
    const pos=best.pos,angle=Math.atan2(pos.x-focal.x,pos.z-focal.z),fov=THREE.MathUtils.radToDeg(2*Math.atan(best.half)),cam=new THREE.PerspectiveCamera(fov,aspect,.035,Math.max(30,room.length()*3));cam.position.copy(pos);cam.lookAt(focal);
    return {cam,angle,room,inside:true,bedroomFocus:{headboardVisible:true,foreground:best.foreground,facing:best.facing}};
   }
  }
  // Optional seating presentation: frame the actual primary sofa/sectional
  // from its front, not a media-wall composition that shows the back or edge.
  // The default living view remains unchanged. Tight plans retain that honest
  // fallback rather than moving the camera outside or hiding furniture.
  if(hero&&project.kind==='living'&&options.seatingFocus===true&&!options.inspectId&&!Object.values(options.operations||{}).some(o=>o?.door>0||o?.drawer>0)&&obstacles.length<=64){
   const c=centerOf(hero),rad=(hero.p.rotation||0)*Math.PI/180,n=new THREE.Vector3(Math.sin(rad),0,Math.cos(rad)),l=new THREE.Vector3(Math.cos(rad),0,-Math.sin(rad)),w=hero.p.w/1000,d=hero.p.d/1000,h=hero.p.h/1000;
   const corners=o=>{const a=[];for(const x of [o.lo.x,o.hi.x])for(const y of [o.lo.y,o.hi.y])for(const z of [o.lo.z,o.hi.z])a.push(new THREE.Vector3(x,y,z));return a;};
   const mesh=geometry(project,null,az,{focusId:hero.p.id,styledFurniture:false}),surface=mesh.map(f=>({f,v:f.vs.map(p=>new THREE.Vector3(...p.map(a=>a/1000))),normal:new THREE.Vector3(...f.n)}));
   // Sample actual upholstery triangles, not empty parts of the L-shaped
   // sectional bounding rectangle. One visible front and upper sample per cushion.
   const sampleType=(pattern,normal,relY)=>[...new Set(surface.filter(s=>pattern.test(s.f.part||'')).map(s=>s.f.part))].flatMap(part=>{
    const group=surface.filter(s=>s.f.part===part),bound=new THREE.Box3();for(const s of group)for(const v of s.v)bound.expandByPoint(v);
    const target=bound.getCenter(new THREE.Vector3());target.y=bound.min.y+(bound.max.y-bound.min.y)*relY;
    const possible=group.filter(s=>s.normal.dot(normal)>.62).map(s=>({point:s.v[0].clone().add(s.v[1]).add(s.v[2]).multiplyScalar(1/3),normal:s.normal})).sort((a,b)=>a.point.distanceToSquared(target)-b.point.distanceToSquared(target));
    return possible.slice(0,1);
   });
   const fronts=sampleType(/^(sofa|sectional)-back-(?:cushion-)?\d+$/,n,.60),tops=sampleType(/^(sofa|sectional)-seat-(?:chaise|\d+)$/,new THREE.Vector3(0,1,0),.99);
   const table=obstacles.find(o=>o.p.type==='coffee-table'),related=obstacles.filter(o=>o!==hero&&['coffee-table','lounge-chair','side-table','console','sideboard'].includes(o.p.type)&&centerOf(o).distanceTo(c)<3.4),steps=obstacles.length>32?7:13,grid=q=>[edge,...Array.from({length:steps},(_,i)=>q*(i+1)/(steps+1)),q-edge],candidates=[];
   const seen=(pos,p,o)=>!obstacles.some(other=>other!==o&&blocks(pos,p,other)),sampleSeen=(pos,s)=>s.normal.dot(pos.clone().sub(s.point))>.004&&seen(pos,s.point,hero);
   const focus=c.clone().addScaledVector(n,-d*.12);focus.y=clamp(hero.lo.y+h*.85,.62,Math.min(1.12,room.y*.60));
   const focusContext=focus.clone();if(table){const offset=centerOf(table).sub(c);focusContext.addScaledVector(l,clamp(offset.dot(l)*.22,-.35,.35));focusContext.addScaledVector(n,clamp(offset.dot(n)*.17,0,.32));focusContext.y=Math.min(1.12,focus.y+.09);}
   const add=(x,z,portal=0)=>{
    if(x<edge||x>room.x-edge||z<edge||z>room.z-edge)return;
    if(obstacles.some(o=>(o.lo.y<.35||eyeY>o.lo.y-.12&&eyeY<o.hi.y+.12)&&x>o.lo.x-.22&&x<o.hi.x+.22&&z>o.lo.z-.22&&z<o.hi.z+.22))return;
    const pos=new THREE.Vector3(x,eyeY,z),delta=pos.clone().sub(c);delta.y=0;const dist=delta.length(),facing=delta.normalize().dot(n);if(dist<1.5||facing<.64)return;
    const seenFront=fronts.filter(s=>sampleSeen(pos,s)).length,seenTop=tops.filter(s=>sampleSeen(pos,s)).length;if(seenFront<Math.ceil(fronts.length*.66)||seenTop<Math.ceil(tops.length*.66))return;
    for(const focal of [focus,focusContext]){
     const forward=focal.clone().sub(pos).normalize(),right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize(),up=new THREE.Vector3().crossVectors(right,forward).normalize(),q=v=>{const r=v.clone().sub(pos),z=r.dot(forward);return[r.dot(right)/Math.max(.05,z),r.dot(up)/Math.max(.05,z),z];};
     const principal=corners(hero).map(q);if(principal.some(v=>v[2]<.2))continue;
     const req=Math.max(...principal.map(v=>Math.max(Math.abs(v[0])/aspect,Math.abs(v[1]))));if(req>.85)continue;
     const contextReq=related.flatMap(corners).map(q).reduce((r,v)=>v[2]>.2?Math.max(r,Math.abs(v[0])/aspect,Math.abs(v[1])):r,req),half=clamp(Math.max(req*1.10,Math.min(contextReq*1.02,req*1.5),.51),.51,.925);
     const fits=v=>v[2]>.2&&Math.abs(v[0])<half*aspect&&Math.abs(v[1])<half;if(!principal.every(fits))continue;
     let foreground=0,contextFit=0;const zd=q(c)[2];
     for(const o of obstacles){if(o===hero)continue;const aa=corners(o).map(q),mid=centerOf(o),fit=aa.filter(fits).length/8;
      if(related.includes(o)&&fits(q(mid))&&seen(pos,mid,o))contextFit+=fit*(o===table?1.35:.6);
      if(aa.every(v=>v[2]<.08)||Math.min(...aa.map(v=>v[2]))>zd*.74)continue;
      const xmin=clamp(Math.min(...aa.map(v=>v[0]))/(half*aspect),-1,1),xmax=clamp(Math.max(...aa.map(v=>v[0]))/(half*aspect),-1,1),ymin=clamp(Math.min(...aa.map(v=>v[1]))/half,-1,1),ymax=clamp(Math.max(...aa.map(v=>v[1]))/half,-1,1);foreground+=Math.max(0,xmax-xmin)*Math.max(0,ymax-ymin)*.25*(o===table?.40:o.hi.y>1.4?1:.68);
     }
     if(foreground>.32)continue;
     const score=4.1*facing+seenFront*.48+seenTop*.35+Math.min(contextFit,2.4)*.95+Math.min(.54,Math.abs(delta.dot(l)))*.65-foreground*11-Math.abs(dist-2.65)*.32-Math.max(0,half-.68)*2+portal;
     candidates.push({pos,focal,half,score,foreground,facing,contextFit});
    }
   };
   if(fronts.length&&tops.length){for(const x of grid(room.x))for(const z of grid(room.z))add(x,z);
    for(const f of project.room.features||[])if(f.type==='door')for(const u of [.28,.5,.72]){const along=(f.offsetMm+f.widthMm*u)/1000,bonus=u===.5?.25:.12;if(f.wall==='north')add(along,edge,bonus);if(f.wall==='south')add(along,room.z-edge,bonus);if(f.wall==='west')add(edge,along,bonus);if(f.wall==='east')add(room.x-edge,along,bonus);const inner=returnDoorCameraCandidate(r,f,u,edge);if(inner)add(...inner,bonus);}
   }
   // Check actual self-occlusion against selected upholstery mesh for only
   // the top few candidates (bounded), beyond conservative other-piece rays.
   const hit=new THREE.Vector3(),ray=new THREE.Ray(),selfSeen=(pos,s)=>{
    if(!sampleSeen(pos,s))return false;const dir=s.point.clone().sub(pos),limit=dir.length()-.018;ray.set(pos,dir.normalize());
    for(const {v} of surface){for(const [a,b,c] of [[v[0],v[1],v[2]],[v[0],v[2],v[3]]])if(ray.intersectTriangle(a,b,c,false,hit)&&hit.distanceTo(pos)<limit)return false;}
    return true;
   };
   candidates.sort((a,b)=>b.score-a.score);
   for(const best of candidates.slice(0,16)){const {pos,focal}=best,frontSamplesVisible=fronts.filter(s=>selfSeen(pos,s)).length,topSamplesVisible=tops.filter(s=>selfSeen(pos,s)).length;if(frontSamplesVisible<Math.ceil(fronts.length*.66)||topSamplesVisible<Math.ceil(tops.length*.66))continue;
    const angle=Math.atan2(pos.x-focal.x,pos.z-focal.z),cam=new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2*Math.atan(best.half)),aspect,.035,Math.max(30,room.length()*3));cam.position.copy(pos);cam.lookAt(focal);
    return {cam,angle,room,inside:true,seatingFocus:{pieceId:hero.p.id,frontSamplesVisible,totalFrontSamples:fronts.length,topSamplesVisible,totalTopSamples:tops.length,foreground:best.foreground,facing:best.facing,seatFit:1,contextFit:best.contextFit}};
   }
  }
  // A genuine no-media conversation salon needs its two opposing seats
  // and real coffee table in one coherent image, not an overhead look from
  // above the coffee table. Only larger opposing-sofa plans enter this branch.
  if(project.kind==='living'&&!media&&options.seatingFocus!==true&&options.conversationFocus!==false&&Math.min(room.x,room.z)>=4.8&&Math.max(room.x,room.z)>=5.6&&!options.inspectId&&!Object.values(options.operations||{}).some(o=>o?.door>0||o?.drawer>0)&&obstacles.length<=48){
   const seats=furniture.filter(o=>o.p.type==='sofa'),tables=furniture.filter(o=>o.p.type==='coffee-table');
   const normal=o=>new THREE.Vector3(Math.sin(o.p.rotation*Math.PI/180),0,Math.cos(o.p.rotation*Math.PI/180));
   const pairs=[];for(let i=0;i<seats.length;i++)for(let j=i+1;j<seats.length;j++){const a=seats[i],b=seats[j],ac=centerOf(a),bc=centerOf(b),n=normal(a),m=normal(b),delta=bc.clone().sub(ac),gap=delta.dot(n);
    if(n.dot(m)>-.999||gap<1.9||Math.abs(delta.dot(new THREE.Vector3(n.z,0,-n.x)))>Math.min(a.p.w,b.p.w)*.00035)continue;
    for(const table of tables){const t=centerOf(table),offset=t.clone().sub(ac),along=offset.dot(n);if(along>0&&along<gap&&Math.abs(offset.dot(new THREE.Vector3(n.z,0,-n.x)))<a.p.w*.00060)pairs.push({a,b,table,ac,bc,n,m,gap});}
   }
   if(pairs.length){
    const {a,b,table,ac,bc,n,m,gap}=pairs.sort((a,b)=>b.a.p.w+b.b.p.w-a.a.p.w-a.b.p.w)[0],principal=[a,b,table],corners=o=>{const v=[];for(const x of [o.lo.x,o.hi.x])for(const y of [o.lo.y,o.hi.y])for(const z of [o.lo.z,o.hi.z])v.push(new THREE.Vector3(x,y,z));return v;};
    const all=principal.flatMap(corners),tc=centerOf(table),center=ac.clone().add(bc).multiplyScalar(.5),surfaceFor=o=>geometry(project,null,az,{focusId:o.p.id,styledFurniture:false}).filter(f=>f.id===o.p.id).map(f=>({f,v:f.vs.map(v=>new THREE.Vector3(...v.map(x=>x/1000))),normal:new THREE.Vector3(...f.n)}));
    const profiles=[a,b].map(o=>{const surface=surfaceFor(o),sample=(pattern,n)=>[...new Set(surface.filter(s=>pattern.test(s.f.part||'')).map(s=>s.f.part))].flatMap(part=>{const group=surface.filter(s=>s.f.part===part),bounds=new THREE.Box3();for(const s of group)for(const v of s.v)bounds.expandByPoint(v);const target=bounds.getCenter(new THREE.Vector3()),possible=group.filter(s=>s.normal.dot(n)>.72).map(s=>({point:s.v[0].clone().add(s.v[1]).add(s.v[2]).multiplyScalar(1/3),normal:s.normal})).sort((a,b)=>a.point.distanceToSquared(target)-b.point.distanceToSquared(target));return possible.slice(0,1);});
     return {o,surface,front:sample(/^sofa-back-(?:cushion-)?\d+$/,normal(o)),top:sample(/^sofa-seat-\d+$/,new THREE.Vector3(0,1,0))};});
    const grid=q=>[.22,...Array.from({length:17},(_,i)=>q*(i+1)/18),q-.22],candidates=[],seen=(pos,q,o)=>!obstacles.some(other=>other!==o&&blocks(pos,q,other)),sampleSeen=(pos,s,o)=>s.normal.dot(pos.clone().sub(s.point))>.004&&seen(pos,s.point,o);
    const add=(x,z)=>{
     if(x<.22||z<.22||x>room.x-.22||z>room.z-.22||obstacles.some(o=>(o.lo.y<.35||eyeY>o.lo.y-.12&&eyeY<o.hi.y+.12)&&x>o.lo.x-.22&&x<o.hi.x+.22&&z>o.lo.z-.22&&z<o.hi.z+.22))return;
     const pos=new THREE.Vector3(x,eyeY,z),delta=pos.clone().sub(center);delta.y=0;if(delta.length()<1.85)return;
     const faces=[pos.clone().sub(ac),pos.clone().sub(bc)].map((v,i)=>{v.y=0;return v.normalize().dot(i?m:n);});if(faces.some(v=>v<.12))return;
     if(profiles.some(p=>!p.front.length||!p.top.length||p.front.filter(s=>sampleSeen(pos,s,p.o)).length<Math.ceil(p.front.length*.66)||p.top.filter(s=>sampleSeen(pos,s,p.o)).length<Math.ceil(p.top.length*.66)))return;
     const bearing=Math.atan2(center.x-x,center.z-z),angles=all.map(v=>Math.atan2(Math.sin(Math.atan2(v.x-x,v.z-z)-bearing),Math.cos(Math.atan2(v.x-x,v.z-z)-bearing))),heading=bearing+(Math.min(...angles)+Math.max(...angles))/2;
     const focal=pos.clone().add(new THREE.Vector3(Math.sin(heading)*3,.87-eyeY,Math.cos(heading)*3)),forward=focal.clone().sub(pos).normalize(),right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize(),up=new THREE.Vector3().crossVectors(right,forward).normalize(),q=v=>{const r=v.clone().sub(pos),d=r.dot(forward);return[r.dot(right)/Math.max(.05,d),r.dot(up)/Math.max(.05,d),d];};
     for(const half of [.66,.73,.80,.90]){
      const fit=v=>v[2]>.2&&Math.abs(v[0])<half*aspect*.98&&Math.abs(v[1])<half*.98;
      const seatFit=[a,b].map(o=>corners(o).map(q).filter(fit).length/8),tableFit=corners(table).map(q).every(fit);
      if(seatFit.some(v=>v<.50)||!tableFit||!seen(pos,new THREE.Vector3(tc.x,table.hi.y,tc.z),table))continue;
      const visible=profiles.map(p=>({front:p.front.filter(s=>fit(q(s.point))&&sampleSeen(pos,s,p.o)).length,top:p.top.filter(s=>fit(q(s.point))&&sampleSeen(pos,s,p.o)).length}));
      if(visible.some((v,i)=>v.front<Math.ceil(profiles[i].front.length*.66)||v.top<Math.ceil(profiles[i].top.length*.66)))continue;
      let foreground=0;const nearDepth=Math.min(...principal.map(o=>q(centerOf(o))[2]));
      for(const o of obstacles){if(principal.includes(o))continue;const aa=corners(o).map(q);if(aa.every(v=>v[2]<.08)||Math.min(...aa.map(v=>v[2]))>nearDepth*.72)continue;const xmin=clamp(Math.min(...aa.map(v=>v[0]))/(half*aspect),-1,1),xmax=clamp(Math.max(...aa.map(v=>v[0]))/(half*aspect),-1,1),ymin=clamp(Math.min(...aa.map(v=>v[1]))/half,-1,1),ymax=clamp(Math.max(...aa.map(v=>v[1]))/half,-1,1);foreground+=Math.max(0,xmax-xmin)*Math.max(0,ymax-ymin)*.25*(o.hi.y>1.4?1:.60);}
      if(foreground>.27)continue;
      const score=seatFit.reduce((a,b)=>a+b,0)*3+Math.min(...faces)*3+visible.reduce((s,v)=>s+v.front+v.top,0)*.40-foreground*11-half*2.5-Math.abs(delta.dot(n))*.40;
      candidates.push({pos,focal,half,foreground,seatFit,visible,score});
     }
    };
    for(const x of grid(room.x))for(const z of grid(room.z))add(x,z);
    candidates.sort((a,b)=>b.score-a.score);const hit=new THREE.Vector3(),ray=new THREE.Ray();
    const selfSeen=(pos,s,profile)=>{if(!sampleSeen(pos,s,profile.o))return false;const d=s.point.clone().sub(pos),limit=d.length()-.018;ray.set(pos,d.normalize());return !profile.surface.some(({v})=>[[v[0],v[1],v[2]],[v[0],v[2],v[3]]].some(([a,b,c])=>ray.intersectTriangle(a,b,c,false,hit)&&hit.distanceTo(pos)<limit));};
    for(const best of candidates.slice(0,12)){
     const forward=best.focal.clone().sub(best.pos).normalize(),right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize(),up=new THREE.Vector3().crossVectors(right,forward).normalize(),framed=s=>{const d=s.point.clone().sub(best.pos),z=d.dot(forward);return z>.20&&Math.abs(d.dot(right))<z*best.half*aspect*.98&&Math.abs(d.dot(up))<z*best.half*.98;};
     const visible=profiles.map(p=>({front:p.front.filter(s=>framed(s)&&selfSeen(best.pos,s,p)).length,top:p.top.filter(s=>framed(s)&&selfSeen(best.pos,s,p)).length}));
     if(visible.some((v,i)=>v.front<Math.ceil(profiles[i].front.length*.66)||v.top<Math.ceil(profiles[i].top.length*.66)))continue;
     const {pos,focal,half}=best,angle=Math.atan2(pos.x-focal.x,pos.z-focal.z),cam=new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2*Math.atan(half)),aspect,.035,Math.max(30,room.length()*3));cam.position.copy(pos);cam.lookAt(focal);
     return {cam,angle,room,inside:true,conversationFocus:{mode:'inside',seats:[a.p.id,b.p.id],tableId:table.p.id,seatFit:best.seatFit,visible,foreground:best.foreground}};
    }
    // No verified standing view fits this real opposing layout. The actual
    // full-model perspective is an honest cutaway, never a fake room photo.
    const result=cameraFor(project,aspect,az,el,'perspective',options);
    return {...result,inside:false,conversationFocus:{mode:'full-model-cutaway',seats:[a.p.id,b.p.id],tableId:table.p.id}};
   }
  }
  // Genuine architectural media composition: an actual floating cabinet,
  // separate measured cladding panels and actual display cabinets on one
  // wall. Do not substitute a television or pretend a mounted screen exists.
  // Only this new composite furniture arrangement activates the camera.
  if(project.kind==='living'&&options.architectureMediaContext!==false&&options.seatingFocus!==true&&!options.inspectId&&!Object.values(options.operations||{}).some(o=>o?.door>0||o?.drawer>0)&&obstacles.length<=48){
   const floats=furniture.filter(o=>o.p.type==='floating-media'),cladding=furniture.filter(o=>o.p.type==='wall-cladding'),displays=furniture.filter(o=>o.p.type==='display'),table=furniture.find(o=>o.p.type==='coffee-table'),sofa=furniture.find(o=>['sofa','sectional'].includes(o.p.type));
   const normal=o=>new THREE.Vector3(Math.sin(o.p.rotation*Math.PI/180),0,Math.cos(o.p.rotation*Math.PI/180)),rear=o=>centerOf(o).addScaledVector(normal(o),-o.p.d/2000);
   for(const float of floats){
    const n=normal(float),r=rear(float),same=o=>normal(o).dot(n)>.999&&Math.abs(rear(o).sub(r).dot(n))<.05,panels=cladding.filter(same),towers=displays.filter(same);
    if(!panels.length||!towers.length||!table||!sofa)continue;
    const feature=[float,...panels,...towers],corners=o=>{const v=[];for(const x of [o.lo.x,o.hi.x])for(const y of [o.lo.y,o.hi.y])for(const z of [o.lo.z,o.hi.z])v.push(new THREE.Vector3(x,y,z));return v;},fronts=o=>corners(o).filter(v=>v.clone().sub(centerOf(o)).dot(normal(o))>.001),up=new THREE.Vector3(0,1,0),mesh=geometry(project,null,az,{styledFurniture:false});
    const surface=o=>mesh.filter(f=>f.id===o.p.id).map(f=>({part:f.part,v:f.vs.map(v=>new THREE.Vector3(...v.map(a=>a/1000))),n:new THREE.Vector3(...f.n)}));
    const sample=(surf,pattern,n)=>{const groups=new Map();for(const f of surf)if(pattern.test(f.part||'')&&f.n.dot(n)>.75){const s={point:f.v.reduce((q,v)=>q.add(v),new THREE.Vector3()).multiplyScalar(1/f.v.length),normal:f.n,area:f.v[1].clone().sub(f.v[0]).cross(f.v[2].clone().sub(f.v[0])).length(),part:f.part};if(!groups.has(f.part)||groups.get(f.part).area<s.area)groups.set(f.part,s);}return [...groups.values()];};
    const featureSamples=feature.map(o=>{const surf=surface(o),pattern=o.p.type==='wall-cladding'?/^cladding-slat-/:/^door-/,front=sample(surf,pattern,normal(o));return {o,surf,samples:front.length?front:sample(surf,/^(back|drawer-front-)/,normal(o))};});
    const sofaSurf=surface(sofa),sofaFront=sample(sofaSurf,/^(sofa|sectional)-back-(?:cushion-)?\d+$/,normal(sofa)),sofaTop=sample(sofaSurf,/^(sofa|sectional)-seat-(?:chaise|\d+)$/,up),tableSamples=sample(surface(table),/^coffee-table-top$/,up);
    const points=feature.flatMap(fronts).concat(corners(table)),center=new THREE.Box3().setFromPoints(points).getCenter(new THREE.Vector3()),grid=q=>[.22,...Array.from({length:17},(_,i)=>q*(i+1)/18),q-.22],seen=(pos,s,o)=>s.normal.dot(pos.clone().sub(s.point))>.005&&!obstacles.some(other=>other!==o&&blocks(pos,s.point,other)),candidates=[];
    const add=(x,z)=>{
     if(x<.22||z<.22||x>room.x-.22||z>room.z-.22||obstacles.some(o=>(o.lo.y<.35||eyeY>o.lo.y-.12&&eyeY<o.hi.y+.12)&&x>o.lo.x-.22&&x<o.hi.x+.22&&z>o.lo.z-.22&&z<o.hi.z+.22))return;
     const pos=new THREE.Vector3(x,eyeY,z);if(Math.hypot(pos.x-center.x,pos.z-center.z)<2.0||featureSamples.some(s=>!s.samples.some(x=>seen(pos,x,s.o)))||!tableSamples.some(s=>seen(pos,s,table)))return;
     const bearing=Math.atan2(center.x-x,center.z-z),angles=points.map(v=>Math.atan2(Math.sin(Math.atan2(v.x-x,v.z-z)-bearing),Math.cos(Math.atan2(v.x-x,v.z-z)-bearing))),heading=bearing+(Math.min(...angles)+Math.max(...angles))/2;
     for(const aimY of [1.08,1.28]){
      const focal=pos.clone().add(new THREE.Vector3(Math.sin(heading)*3,aimY-eyeY,Math.cos(heading)*3)),forward=focal.clone().sub(pos).normalize(),right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize(),vertical=new THREE.Vector3().crossVectors(right,forward).normalize(),q=v=>{const r=v.clone().sub(pos),d=r.dot(forward);return[r.dot(right)/Math.max(.05,d),r.dot(vertical)/Math.max(.05,d),d];};
      for(const half of [.52,.60,.70,.80,.90]){
       const fit=v=>v[2]>.20&&Math.abs(v[0])<half*aspect*.97&&Math.abs(v[1])<half*.97;
       if(feature.some(o=>fronts(o).map(q).filter(fit).length<3)||featureSamples.some(s=>!s.samples.some(x=>seen(pos,x,s.o)&&fit(q(x.point))))||corners(table).map(q).filter(fit).length<6||!tableSamples.some(s=>seen(pos,s,table)&&fit(q(s.point))))continue;
       const wallFit=feature.map(o=>fronts(o).map(q).filter(fit).length/4),sofaFit=corners(sofa).map(q).filter(fit).length/8,sofaVisible=sofaFront.concat(sofaTop).filter(s=>seen(pos,s,sofa)&&fit(q(s.point))).length;
       if(sofaFit<.25||sofaVisible<1)continue;
       let foreground=0;const nearDepth=Math.min(...feature.map(o=>q(centerOf(o))[2]),q(centerOf(table))[2]);
       for(const o of obstacles){if(feature.includes(o)||o===table||o===sofa)continue;const a=corners(o).map(q);if(a.every(v=>v[2]<.08)||Math.min(...a.map(v=>v[2]))>nearDepth*.72)continue;const xmin=clamp(Math.min(...a.map(v=>v[0]))/(half*aspect),-1,1),xmax=clamp(Math.max(...a.map(v=>v[0]))/(half*aspect),-1,1),ymin=clamp(Math.min(...a.map(v=>v[1]))/half,-1,1),ymax=clamp(Math.max(...a.map(v=>v[1]))/half,-1,1);foreground+=Math.max(0,xmax-xmin)*Math.max(0,ymax-ymin)*.25*(o.hi.y>1.4?1:.60);}
       if(foreground>.25)continue;
       const wallProj=feature.flatMap(fronts).map(q),wallWidth=(Math.max(...wallProj.map(v=>v[0]))-Math.min(...wallProj.map(v=>v[0])))/(2*half*aspect);
       const score=wallFit.reduce((a,b)=>a+b,0)*3+Math.min(.75,wallWidth)*7+sofaFit*2.0+Math.min(6,sofaVisible)*.22-foreground*12-half*2.5;
       candidates.push({pos,focal,half,score,foreground,wallFit,wallWidth,sofaFit,sofaVisible});
      }
     }
    };
    for(const x of grid(room.x))for(const z of grid(room.z))add(x,z);
    candidates.sort((a,b)=>b.score-a.score);const hit=new THREE.Vector3(),ray=new THREE.Ray();
    for(const best of candidates.slice(0,18)){
     const forward=best.focal.clone().sub(best.pos).normalize(),right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize(),vertical=new THREE.Vector3().crossVectors(right,forward).normalize(),actual=(s,o,surf)=>{if(!seen(best.pos,s,o))return false;const d=s.point.clone().sub(best.pos),depth=d.dot(forward);if(depth<=.2||Math.abs(d.dot(right))>=depth*best.half*aspect*.97||Math.abs(d.dot(vertical))>=depth*best.half*.97)return false;const limit=d.length()-.012;ray.set(best.pos,d.normalize());return !surf.some(({v})=>[[v[0],v[1],v[2]],[v[0],v[2],v[3]]].some(([a,b,c])=>ray.intersectTriangle(a,b,c,false,hit)&&hit.distanceTo(best.pos)<limit));};
     if(featureSamples.some(s=>!s.samples.some(v=>actual(v,s.o,s.surf))))continue;
     const sofaVisible=sofaFront.concat(sofaTop).filter(s=>actual(s,sofa,sofaSurf)).length;if(sofaVisible<1)continue;
     const {pos,focal,half}=best,angle=Math.atan2(pos.x-focal.x,pos.z-focal.z),cam=new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2*Math.atan(half)),aspect,.035,Math.max(30,room.length()*3));cam.position.copy(pos);cam.lookAt(focal);return {cam,angle,room,inside:true,architectureMediaContext:{mode:'inside',floatingId:float.p.id,cladding:panels.map(o=>o.p.id),displays:towers.map(o=>o.p.id),tableId:table.p.id,sofaId:sofa.p.id,wallFit:best.wallFit,wallWidth:best.wallWidth,sofaFit:best.sofaFit,sofaVisible,foreground:best.foreground}};
    }
    const result=cameraFor(project,aspect,az,el,'perspective',options);return {...result,inside:false,architectureMediaContext:{mode:'full-model-cutaway',floatingId:float.p.id,cladding:panels.map(o=>o.p.id),displays:towers.map(o=>o.p.id),tableId:table.p.id,sofaId:sofa.p.id}};
   }
  }
  // Media lounge composition includes both the actual feature wall and the
  // seating group. A clear floor position and unoccluded feature-wall rays
  // are required, with the ordinary room view retained if no such angle fits.
  if(hero&&media&&['media-wall','floating-media'].includes(media.p.type)&&project.kind==='living'){
   const mc=centerOf(media),sc=centerOf(hero),mr=(media.p.rotation||0)*Math.PI/180,sr=(hero.p.rotation||0)*Math.PI/180,mn=new THREE.Vector3(Math.sin(mr),0,Math.cos(mr)),ml=new THREE.Vector3(Math.cos(mr),0,-Math.sin(mr)),sn=new THREE.Vector3(Math.sin(sr),0,Math.cos(sr)),sl=new THREE.Vector3(Math.cos(sr),0,-Math.sin(sr));
   const table=obstacles.find(o=>o.p.type==='coffee-table'),corners=o=>{const a=[];for(const x of [o.lo.x,o.hi.x])for(const y of [o.lo.y,o.hi.y])for(const z of [o.lo.z,o.hi.z])a.push(new THREE.Vector3(x,y,z));return a;};
   const samples=(o,c,n,l,relY)=>[-.38,0,.38].map(u=>{const q=c.clone().addScaledVector(l,o.p.w/1000*u).addScaledVector(n,o.p.d/2000-.008);q.y=o.lo.y+(o.hi.y-o.lo.y)*relY;return q;});
   const wallSamples=[...samples(media,mc,mn,ml,.65),...samples(media,mc,mn,ml,.22)],seatSamples=samples(hero,sc,sn,sl,.62),seen=(pos,q,o)=>!obstacles.some(other=>other!==o&&blocks(pos,q,other)),candidates=[];
   const add=(x,z,portal=0)=>{
    if(x<edge||x>room.x-edge||z<edge||z>room.z-edge)return;
    if(obstacles.some(o=>(o.lo.y<.35||eyeY>o.lo.y-.12&&eyeY<o.hi.y+.12)&&x>o.lo.x-.22&&x<o.hi.x+.22&&z>o.lo.z-.22&&z<o.hi.z+.22))return;
    const pos=new THREE.Vector3(x,eyeY,z),mv=pos.clone().sub(mc),sv=pos.clone().sub(sc);mv.y=sv.y=0;const md=mv.length(),sd=sv.length(),mf=mv.normalize().dot(mn),sf=sv.normalize().dot(sn);
    if(mf<.40||sf<.05||md<1.9||sd<1.25||!wallSamples.every(q=>seen(pos,q,media)))return;
    for(const weight of [.48,.58,.68]){
     const focal=mc.clone().multiplyScalar(weight).addScaledVector(sc,1-weight);focal.y=clamp((media.hi.y+hero.hi.y)*.36,.95,1.22);
     const forward=focal.clone().sub(pos).normalize(),right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize(),up=new THREE.Vector3().crossVectors(right,forward).normalize(),q=v=>{const r=v.clone().sub(pos),z=r.dot(forward);return[r.dot(right)/Math.max(.05,z),r.dot(up)/Math.max(.05,z),z];};
     const mediaProjected=corners(media).map(q),coffeeProjected=table?corners(table).map(q):[],principal=[...mediaProjected,...coffeeProjected];if(principal.some(v=>v[2]<.20))continue;
     const req=Math.max(...principal.map(v=>Math.max(Math.abs(v[0])/aspect,Math.abs(v[1]))));if(req>.78)continue;
     const seatProjected=corners(hero).map(q),seatReq=seatProjected.reduce((r,v)=>v[2]>.20?Math.max(r,Math.abs(v[0])/aspect,Math.abs(v[1])):2,0),half=clamp(Math.max(req*1.10,Math.min(seatReq*1.04,.84),.52),.52,.84);
     const fits=v=>v[2]>.2&&Math.abs(v[0])<half*aspect&&Math.abs(v[1])<half;
     const seatVisible=seatSamples.filter(v=>fits(q(v))&&seen(pos,v,hero)).length;
     if(seatVisible<2)continue;
     const seatFit=seatProjected.filter(fits).length/8;
     let foreground=0,visibleContext=0;
     for(const o of obstacles){if(o===hero||o===media||o===table)continue;const mid=q(centerOf(o)),a=corners(o).map(q);if(!o.site&&fits(mid)&&seen(pos,centerOf(o),o))visibleContext+=o.p.type==='display'?.28:.12;
      if(a.every(v=>v[2]<.08)||Math.min(...a.map(v=>v[2]))>Math.min(md,sd)*.65||o.hi.y<=.8)continue;
      const xmin=clamp(Math.min(...a.map(v=>v[0]))/(half*aspect),-1,1),xmax=clamp(Math.max(...a.map(v=>v[0]))/(half*aspect),-1,1),ymin=clamp(Math.min(...a.map(v=>v[1]))/half,-1,1),ymax=clamp(Math.max(...a.map(v=>v[1]))/half,-1,1);
      foreground+=Math.max(0,xmax-xmin)*Math.max(0,ymax-ymin)*.25*(o.hi.y>1.4?1:.55);
     }
     if(foreground>.27)continue;
     const score=mf*2+sf*1.1+seatFit*3+seatVisible*.5+Math.min(.65,visibleContext)-foreground*8-Math.abs(md-3.2)*.28-Math.max(0,req-.62)*2+portal;
     candidates.push({pos,focal,half,score,foreground,mediaFacing:mf,seatFacing:sf,seatFit,seatVisible});
    }
   };
   const grid=length=>[edge,...Array.from({length:13},(_,i)=>length*(i+1)/14),length-edge];
   for(const x of grid(room.x))for(const z of grid(room.z))add(x,z);
   for(const f of project.room.features||[])if(f.type==='door')for(const u of [.28,.5,.72]){
    const along=(f.offsetMm+f.widthMm*u)/1000,bonus=u===.5?.3:.2;
    if(f.wall==='north')add(along,edge,bonus);if(f.wall==='south')add(along,room.z-edge,bonus);if(f.wall==='west')add(edge,along,bonus);if(f.wall==='east')add(room.x-edge,along,bonus);const inner=returnDoorCameraCandidate(r,f,u,edge);if(inner)add(...inner,bonus);
   }
   candidates.sort((a,b)=>b.score-a.score);const best=candidates[0];
   if(best){
    const {pos,focal}=best,angle=Math.atan2(pos.x-focal.x,pos.z-focal.z),cam=new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2*Math.atan(best.half)),aspect,.035,Math.max(30,room.length()*3));cam.position.copy(pos);cam.lookAt(focal);
    return {cam,angle,room,inside:true,livingFocus:{mediaVisible:true,foreground:best.foreground,mediaFacing:best.mediaFacing,seatFacing:best.seatFacing,seatFit:best.seatFit,seatVisible:best.seatVisible}};
   }
  }
  // A genuinely open room divider separates two real office programs.
  // The divider's board triangles (not its reserved bounding box) obstruct
  // sightlines; the full physical envelope still blocks standing positions.
  if(project.kind==='office'&&options.partitionedOfficeContext!==false&&!options.inspectId&&!Object.values(options.operations||{}).some(o=>o?.door>0||o?.drawer>0)&&obstacles.length<=48){
   const divider=furniture.find(o=>o.p.type==='room-divider'),desk=furniture.find(o=>o.p.type==='desk'),sofa=furniture.find(o=>o.p.type==='sofa'),table=furniture.find(o=>o.p.type==='coffee-table');
   if(divider&&desk&&sofa&&table){
    const principal=[divider,desk,sofa,table],boxCorners=o=>{const v=[];for(const x of [o.lo.x,o.hi.x])for(const y of [o.lo.y,o.hi.y])for(const z of [o.lo.z,o.hi.z])v.push(new THREE.Vector3(x,y,z));return v;};
    const group=principal.map(o=>{const surfaces=geometry(project,null,az,{focusId:o.p.id,styledFurniture:false}).filter(f=>f.id===o.p.id).map(f=>({part:f.part,n:new THREE.Vector3(...f.n),v:f.vs.map(v=>new THREE.Vector3(...v.map(x=>x/1000)))}));const normal=new THREE.Vector3(Math.sin(o.p.rotation*Math.PI/180),0,Math.cos(o.p.rotation*Math.PI/180)),samples=[];
     const tags=o===divider?/^(shelf-\d+-|partition-vertical|side-)/:o===desk?/^desk-(top|drawer)/:o===sofa?/^sofa-(seat|back)/:/^coffee-table-top/;
     for(const part of new Set(surfaces.filter(f=>tags.test(f.part||'')).map(f=>f.part))){
      const fs=surfaces.filter(f=>f.part===part);
      for(const n of (o===divider?[normal,normal.clone().negate()]:[normal,new THREE.Vector3(0,1,0)])){
       const poss=fs.filter(f=>f.n.dot(n)>.85).map(f=>({f,area:f.v[1].clone().sub(f.v[0]).cross(f.v[2].clone().sub(f.v[0])).length()})).sort((a,b)=>b.area-a.area);
       if(poss.length){const f=poss[0].f;samples.push({point:f.v.reduce((a,b)=>a.add(b),new THREE.Vector3()).multiplyScalar(.25),normal:f.n});}
      }
     }return {o,surfaces,samples:samples.slice(0,32)};});
    const dividerSurface=group[0].surfaces,ray=new THREE.Ray(),hit=new THREE.Vector3();
    const meshBlocks=(from,to,surfaces)=>{const d=to.clone().sub(from),limit=d.length()-.012;ray.set(from,d.normalize());return surfaces.some(({v})=>[[v[0],v[1],v[2]],[v[0],v[2],v[3]]].some(([a,b,c])=>ray.intersectTriangle(a,b,c,false,hit)&&hit.distanceTo(from)<limit));};
    const seen=(pos,s,g,self=false)=>s.normal.dot(pos.clone().sub(s.point))>.002&&!obstacles.some(o=>o!==g.o&&(o===divider?blocks(pos,s.point,o)&&meshBlocks(pos,s.point,dividerSurface):blocks(pos,s.point,o)))&&(!self||!meshBlocks(pos,s.point,g.surfaces));
    const grid=q=>[.22,...Array.from({length:15},(_,i)=>q*(i+1)/16),q-.22],all=principal.flatMap(boxCorners),aim=new THREE.Box3().setFromPoints(all).getCenter(new THREE.Vector3()),candidates=[];
    for(const x of grid(room.x))for(const z of grid(room.z)){
     if(obstacles.some(o=>(o.lo.y<.35||eyeY>o.lo.y-.12&&eyeY<o.hi.y+.12)&&x>o.lo.x-.22&&x<o.hi.x+.22&&z>o.lo.z-.22&&z<o.hi.z+.22))continue;
     const pos=new THREE.Vector3(x,eyeY,z),bearing=Math.atan2(aim.x-x,aim.z-z),angles=all.map(v=>Math.atan2(Math.sin(Math.atan2(v.x-x,v.z-z)-bearing),Math.cos(Math.atan2(v.x-x,v.z-z)-bearing))),heading=bearing+(Math.min(...angles)+Math.max(...angles))/2;
     const focal=pos.clone().add(new THREE.Vector3(Math.sin(heading)*3,1.10-eyeY,Math.cos(heading)*3)),forward=focal.clone().sub(pos).normalize(),right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize(),up=new THREE.Vector3().crossVectors(right,forward).normalize(),project=v=>{const d=v.clone().sub(pos),depth=d.dot(forward);return [d.dot(right)/Math.max(.05,depth),d.dot(up)/Math.max(.05,depth),depth];};
     const projected=principal.map(o=>boxCorners(o).map(project));
     for(const half of [.56,.66,.76,.90]){
      const fit=v=>v[2]>.22&&Math.abs(v[0])<half*aspect*.97&&Math.abs(v[1])<half*.97;
      const fits=projected.map(v=>v.filter(fit).length/8);if(fits[0]<.75||fits[1]<.50||fits[2]<.50||fits[3]<.75)continue;
      const visible=group.map(g=>g.samples.filter(s=>fit(project(s.point))&&seen(pos,s,g)).length);if(visible[0]<3||visible[1]<1||visible[2]<2||visible[3]<1)continue;
      const foreground=obstacles.filter(o=>!principal.includes(o)).reduce((a,o)=>{const v=boxCorners(o).map(project);if(v.every(p=>p[2]<.08)||Math.min(...v.map(p=>p[2]))>Math.min(...principal.map(p=>project(centerOf(p))[2]))*.72)return a;return a+(clamp(Math.max(...v.map(p=>p[0]))/(half*aspect),-1,1)-clamp(Math.min(...v.map(p=>p[0]))/(half*aspect),-1,1))*(clamp(Math.max(...v.map(p=>p[1]))/half,-1,1)-clamp(Math.min(...v.map(p=>p[1]))/half,-1,1))*.25;},0);if(foreground>.30)continue;
      candidates.push({pos,focal,half,fits,foreground,score:fits.reduce((a,b)=>a+b,0)*4+Math.min(visible[0],8)*.18+Math.min(visible[1],4)*.5+Math.min(visible[2],4)*.5-foreground*9-half*3,framed:s=>fit(project(s.point))});
     }
    }
    candidates.sort((a,b)=>b.score-a.score);
    for(const best of candidates.slice(0,24)){
     const visible=group.map(g=>g.samples.filter(s=>best.framed(s)&&seen(best.pos,s,g,true)).length);if(visible[0]<3||visible[1]<1||visible[2]<2||visible[3]<1)continue;
     const {pos,focal,half}=best,angle=Math.atan2(pos.x-focal.x,pos.z-focal.z),cam=new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2*Math.atan(half)),aspect,.035,Math.max(30,room.length()*3));cam.position.copy(pos);cam.lookAt(focal);return {cam,angle,room,inside:true,partitionedOfficeContext:{mode:'inside',ids:principal.map(o=>o.p.id),fits:best.fits,visible,foreground:best.foreground}};
    }
    const result=cameraFor(project,aspect,az,el,'perspective',options);return {...result,inside:false,partitionedOfficeContext:{mode:'full-model-cutaway',ids:principal.map(o=>o.p.id)}};
   }
  }
  // Roomy shared office: the two real opposing workstations are the
  // composition, not one desk portrait with the other behind the camera.
  if(project.kind==='office'&&options.sharedOfficeContext!==false&&Math.min(room.x,room.z)>=3.8&&Math.max(room.x,room.z)>=4.5&&!options.inspectId&&!Object.values(options.operations||{}).some(o=>o?.door>0||o?.drawer>0)&&obstacles.length<=48){
   const desks=furniture.filter(o=>o.p.type==='desk'),chairs=furniture.filter(o=>o.p.type==='chair'),normal=o=>new THREE.Vector3(Math.sin(o.p.rotation*Math.PI/180),0,Math.cos(o.p.rotation*Math.PI/180));
   const associated=o=>{const c=centerOf(o),n=normal(o),l=new THREE.Vector3(n.z,0,-n.x),d=o.p.d/1000,w=o.p.w/1000;return chairs.map(ch=>({ch,v:centerOf(ch).sub(c)})).filter(a=>normal(a.ch).dot(n)<-.999&&a.v.dot(n)>d*.45&&a.v.dot(n)<d*.5+1.3&&Math.abs(a.v.dot(l))<w*.62).sort((a,b)=>a.v.lengthSq()-b.v.lengthSq())[0]?.ch;};
   const pairs=[];for(let i=0;i<desks.length;i++)for(let j=i+1;j<desks.length;j++){const a=desks[i],b=desks[j],ac=centerOf(a),bc=centerOf(b),n=normal(a),delta=bc.clone().sub(ac),ca=associated(a),cb=associated(b);if(normal(b).dot(n)<-.999&&delta.dot(n)>1.8&&ca&&cb&&ca!==cb)pairs.push({a,b,ca,cb});}
   if(pairs.length){
    const {a,b,ca,cb}=pairs[0],group=[a,b,ca,cb],corners=o=>{const v=[];for(const x of [o.lo.x,o.hi.x])for(const y of [o.lo.y,o.hi.y])for(const z of [o.lo.z,o.hi.z])v.push(new THREE.Vector3(x,y,z));return v;},mesh=geometry(project,null,az,{styledFurniture:false});
    const surface=o=>mesh.filter(f=>f.id===o.p.id).map(f=>({part:f.part,v:f.vs.map(v=>new THREE.Vector3(...v.map(x=>x/1000))),n:new THREE.Vector3(...f.n)}));
    const sample=(surf,pattern,n)=>surf.filter(f=>pattern.test(f.part||'')&&(!n||f.n.dot(n)>.78)).map(f=>({point:f.v.reduce((p,s)=>p.add(s),new THREE.Vector3()).multiplyScalar(1/f.v.length),normal:f.n,area:f.v[1].clone().sub(f.v[0]).cross(f.v[2].clone().sub(f.v[0])).length(),part:f.part})).sort((a,b)=>b.area-a.area);
    const stations=[[a,ca],[b,cb]].map(([desk,chair])=>{const ds=surface(desk),cs=surface(chair),up=new THREE.Vector3(0,1,0),top=sample(ds,/^desk-top$/,up).slice(0,5),front=sample(ds,/^desk-drawer-front-/,normal(desk)).slice(0,6),seat=sample(cs,/^chair-(seat$|back$)/,null).slice(0,32);return {desk,chair,ds,cs,top,front,seat};});
    const points=group.flatMap(corners),center=new THREE.Box3().setFromPoints(points).getCenter(new THREE.Vector3()),grid=q=>[.22,...Array.from({length:17},(_,i)=>q*(i+1)/18),q-.22],seen=(pos,s,o)=>s.normal.dot(pos.clone().sub(s.point))>.004&&!obstacles.some(other=>other!==o&&blocks(pos,s.point,other)),candidates=[];
    const add=(x,z)=>{
     if(x<.22||z<.22||x>room.x-.22||z>room.z-.22||obstacles.some(o=>(o.lo.y<.35||eyeY>o.lo.y-.12&&eyeY<o.hi.y+.12)&&x>o.lo.x-.22&&x<o.hi.x+.22&&z>o.lo.z-.22&&z<o.hi.z+.22))return;
     const pos=new THREE.Vector3(x,eyeY,z),dist=Math.hypot(pos.x-center.x,pos.z-center.z);if(dist<1.55)return;
     if(stations.some(s=>!s.top.some(v=>seen(pos,v,s.desk))||!s.front.some(v=>seen(pos,v,s.desk))||!s.seat.some(v=>seen(pos,v,s.chair))))return;
     const bearing=Math.atan2(center.x-x,center.z-z),angles=points.map(v=>Math.atan2(Math.sin(Math.atan2(v.x-x,v.z-z)-bearing),Math.cos(Math.atan2(v.x-x,v.z-z)-bearing))),heading=bearing+(Math.min(...angles)+Math.max(...angles))/2;
     for(const aimY of [.92,1.10]){
      const focal=pos.clone().add(new THREE.Vector3(Math.sin(heading)*3,aimY-eyeY,Math.cos(heading)*3)),forward=focal.clone().sub(pos).normalize(),right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize(),up=new THREE.Vector3().crossVectors(right,forward).normalize(),q=v=>{const r=v.clone().sub(pos),d=r.dot(forward);return[r.dot(right)/Math.max(.05,d),r.dot(up)/Math.max(.05,d),d];};
      for(const half of [.52,.60,.70,.80,.90]){
       const fit=v=>v[2]>.20&&Math.abs(v[0])<half*aspect*.97&&Math.abs(v[1])<half*.97,deskFit=[a,b].map(o=>corners(o).map(q).filter(fit).length/8),chairFit=[ca,cb].map(o=>corners(o).map(q).filter(fit).length/8);
       if(deskFit.some(v=>v<.75)||chairFit.some(v=>v<.75))continue;
       if(stations.some(s=>!s.top.some(v=>seen(pos,v,s.desk)&&fit(q(v.point)))||!s.front.some(v=>seen(pos,v,s.desk)&&fit(q(v.point)))||!s.seat.some(v=>seen(pos,v,s.chair)&&fit(q(v.point)))))continue;
       let foreground=0;const nearDepth=Math.min(...group.map(o=>q(centerOf(o))[2])),storage=furniture.filter(o=>!group.includes(o)),contextFit=storage.reduce((s,o)=>s+corners(o).map(q).filter(fit).length/8,0);
       for(const o of obstacles){if(group.includes(o))continue;const a=corners(o).map(q);if(a.every(v=>v[2]<.08)||Math.min(...a.map(v=>v[2]))>nearDepth*.72)continue;const xmin=clamp(Math.min(...a.map(v=>v[0]))/(half*aspect),-1,1),xmax=clamp(Math.max(...a.map(v=>v[0]))/(half*aspect),-1,1),ymin=clamp(Math.min(...a.map(v=>v[1]))/half,-1,1),ymax=clamp(Math.max(...a.map(v=>v[1]))/half,-1,1);foreground+=Math.max(0,xmax-xmin)*Math.max(0,ymax-ymin)*.25*(o.hi.y>1.4?1:.60);}
       if(foreground>.22)continue;const score=deskFit.reduce((a,b)=>a+b,0)*3+chairFit.reduce((a,b)=>a+b,0)*2+contextFit*.9-foreground*12-half*2.8; candidates.push({pos,focal,half,score,foreground,deskFit,chairFit});
      }
     }
    };
    for(const x of grid(room.x))for(const z of grid(room.z))add(x,z);
    candidates.sort((a,b)=>b.score-a.score);const hit=new THREE.Vector3(),ray=new THREE.Ray();
    for(const best of candidates.slice(0,16)){
     const forward=best.focal.clone().sub(best.pos).normalize(),right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize(),up=new THREE.Vector3().crossVectors(right,forward).normalize();
     const actual=(s,o,surf)=>{if(!seen(best.pos,s,o))return false;const d=s.point.clone().sub(best.pos),depth=d.dot(forward);if(depth<=.2||Math.abs(d.dot(right))>=depth*best.half*aspect*.97||Math.abs(d.dot(up))>=depth*best.half*.97)return false;const limit=d.length()-.012;ray.set(best.pos,d.normalize());return !surf.some(({v})=>[[v[0],v[1],v[2]],[v[0],v[2],v[3]]].some(([a,b,c])=>ray.intersectTriangle(a,b,c,false,hit)&&hit.distanceTo(best.pos)<limit));};
     const visible=stations.map(s=>({deskId:s.desk.p.id,chairId:s.chair.p.id,top:s.top.some(v=>actual(v,s.desk,s.ds)),front:s.front.some(v=>actual(v,s.desk,s.ds)),chair:s.seat.some(v=>actual(v,s.chair,s.cs))}));if(visible.some(a=>!a.top||!a.front||!a.chair))continue;
     const {pos,focal,half}=best,angle=Math.atan2(pos.x-focal.x,pos.z-focal.z),cam=new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2*Math.atan(half)),aspect,.035,Math.max(30,room.length()*3));cam.position.copy(pos);cam.lookAt(focal);
     return {cam,angle,room,inside:true,sharedOfficeContext:{mode:'inside',workstations:visible,deskFit:best.deskFit,chairFit:best.chairFit,foreground:best.foreground}};
    }
    const result=cameraFor(project,aspect,az,el,'perspective',options);return {...result,inside:false,sharedOfficeContext:{mode:'full-model-cutaway',workstations:stations.map(s=>({deskId:s.desk.p.id,chairId:s.chair.p.id}))}};
   }
  }
  // Office photography focuses a real workstation rather than choosing
  // a tall shelving corner. Physical standing space, desk front and top
  // visibility, and the associated chair's full projected bounds are checked.
  if(project.kind==='office'&&obstacles.length<=64){
   const desks=obstacles.filter(o=>o.p.type==='desk'),storage=obstacles.filter(o=>['shelving','display','console','sideboard','dresser','tall'].includes(o.p.type));
   const corners=o=>{const a=[];for(const x of [o.lo.x,o.hi.x])for(const y of [o.lo.y,o.hi.y])for(const z of [o.lo.z,o.hi.z])a.push(new THREE.Vector3(x,y,z));return a;},seen=(pos,q,o)=>!obstacles.some(other=>other!==o&&blocks(pos,q,other));
   const steps=obstacles.length>32?7:11,candidates=[],grid=length=>[edge,...Array.from({length:steps},(_,i)=>length*(i+1)/(steps+1)),length-edge];
   // Limit evaluation to two primary workstations, maintaining bounded CPU
   // cost even when a manually edited room contains many pieces.
   for(const desk of desks.slice(0,2)){
    const c=centerOf(desk),a=(desk.p.rotation||0)*Math.PI/180,n=new THREE.Vector3(Math.sin(a),0,Math.cos(a)),l=new THREE.Vector3(Math.cos(a),0,-Math.sin(a)),w=desk.p.w/1000,d=desk.p.d/1000,h=desk.p.h/1000,cw=Math.min(w*.29,.45);
    const chair=obstacles.filter(o=>o.p.type==='chair').map(o=>({o,delta:centerOf(o).sub(c)})).filter(r=>r.delta.dot(n)>d*.45&&r.delta.dot(n)<d*.5+1.3&&Math.abs(r.delta.dot(l))<w*.62).sort((a,b)=>a.delta.lengthSq()-b.delta.lengthSq())[0]?.o;
    const drawer=c.clone().addScaledVector(l,-w/2+cw/2).addScaledVector(n,d/2-.008);drawer.y=desk.lo.y+h*.57;
    const topSamples=[-.40,0,.40].map(u=>{const q=c.clone().addScaledVector(l,w*u).addScaledVector(n,d*.18);q.y=desk.hi.y-.004;return q;});
    const localStorage=storage.filter(o=>centerOf(o).distanceTo(c)<3.3);
    const target1=c.clone().addScaledVector(n,.10);target1.y=.97;
    const target2=target1.clone();if(localStorage.length){const mean=localStorage.reduce((q,o)=>q.add(centerOf(o)),new THREE.Vector3()).divideScalar(localStorage.length),offset=mean.sub(c);target2.addScaledVector(l,clamp(offset.dot(l)*.28,-w*.55,w*.55));target2.addScaledVector(n,clamp(offset.dot(n)*.16,-.22,.22));target2.y=clamp(Math.max(.98,...localStorage.map(o=>o.hi.y*.58)),.98,Math.min(1.38,room.y*.65));}
    const add=(x,z,portal=0)=>{
     if(x<edge||x>room.x-edge||z<edge||z>room.z-edge)return;
     if(obstacles.some(o=>(o.lo.y<.35||eyeY>o.lo.y-.12&&eyeY<o.hi.y+.12)&&x>o.lo.x-.22&&x<o.hi.x+.22&&z>o.lo.z-.22&&z<o.hi.z+.22))return;
     const pos=new THREE.Vector3(x,eyeY,z),delta=pos.clone().sub(c);delta.y=0;const dist=delta.length(),facing=delta.normalize().dot(n);
     if(dist<1.4||facing<.48||!seen(pos,drawer,desk)||topSamples.filter(q=>seen(pos,q,desk)).length<2)return;
     for(const focal of [target1,target2]){
      const forward=focal.clone().sub(pos).normalize(),right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize(),up=new THREE.Vector3().crossVectors(right,forward).normalize(),q=v=>{const r=v.clone().sub(pos),z=r.dot(forward);return[r.dot(right)/Math.max(.05,z),r.dot(up)/Math.max(.05,z),z];};
      const principal=[...corners(desk),...(chair?corners(chair):[])].map(q);if(principal.some(v=>v[2]<.20))continue;
      const req=Math.max(...principal.map(v=>Math.max(Math.abs(v[0])/aspect,Math.abs(v[1]))));if(req>.76)continue;
      const contextual=[...localStorage,...desks.filter(o=>o!==desk)].flatMap(corners).map(q),contextReq=contextual.reduce((r,v)=>v[2]>.2?Math.max(r,Math.abs(v[0])/aspect,Math.abs(v[1])):r,req);
      const half=clamp(Math.max(req*1.15,Math.min(contextReq*1.03,req*1.72),.49),.49,.84),fits=v=>v[2]>.2&&Math.abs(v[0])<half*aspect&&Math.abs(v[1])<half,zd=q(c)[2];
      let context=0,foreground=0;
      for(const o of obstacles){if(o===desk||o===chair)continue;const a=corners(o).map(q),mid=q(centerOf(o));
       if(!o.site&&fits(mid)&&seen(pos,centerOf(o),o))context+=a.filter(fits).length/8*(storage.includes(o)?1:.6);
       if(a.every(v=>v[2]<.08)||Math.min(...a.map(v=>v[2]))>zd*.67||o.hi.y<=.8)continue;
       const xmin=clamp(Math.min(...a.map(v=>v[0]))/(half*aspect),-1,1),xmax=clamp(Math.max(...a.map(v=>v[0]))/(half*aspect),-1,1),ymin=clamp(Math.min(...a.map(v=>v[1]))/half,-1,1),ymax=clamp(Math.max(...a.map(v=>v[1]))/half,-1,1);
       foreground+=Math.max(0,xmax-xmin)*Math.max(0,ymax-ymin)*.25*(o.hi.y>1.4?1:.55);
      }
      if(foreground>.28)continue;
      // Prefer a modest three-quarter view of the actual top and storage
      // pedestal rather than a flat frontal silhouette behind the chair.
      const score=3.1*facing+Math.min(2,context)*1.25+Math.min(.7,Math.abs(delta.dot(l)))*.65-foreground*9-Math.abs(dist-2.45)*.45-Math.max(0,req-.56)*2+portal;
      candidates.push({pos,focal,half,score,foreground,deskId:desk.p.id,chairId:chair?.p.id??null,facing});
     }
    };
    for(const x of grid(room.x))for(const z of grid(room.z))add(x,z);
    for(const f of project.room.features||[])if(f.type==='door')for(const u of [.28,.5,.72]){const along=(f.offsetMm+f.widthMm*u)/1000,bonus=u===.5?.3:.2;if(f.wall==='north')add(along,edge,bonus);if(f.wall==='south')add(along,room.z-edge,bonus);if(f.wall==='west')add(edge,along,bonus);if(f.wall==='east')add(room.x-edge,along,bonus);const inner=returnDoorCameraCandidate(r,f,u,edge);if(inner)add(...inner,bonus);}
   }
   candidates.sort((a,b)=>b.score-a.score);const best=candidates[0];
   if(best){const {pos,focal}=best,angle=Math.atan2(pos.x-focal.x,pos.z-focal.z),cam=new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2*Math.atan(best.half)),aspect,.035,Math.max(30,room.length()*3));cam.position.copy(pos);cam.lookAt(focal);return {cam,angle,room,inside:true,officeFocus:{deskId:best.deskId,chairId:best.chairId,deskVisible:true,foreground:best.foreground,facing:best.facing}};}
  }
  // Actual shoe cabinet in a richer foyer: show its measured level
  // shelves/hinged fronts and real console/bench from a clear floor viewpoint.
  // Only the new shoe-storage family activates this camera.
  if(project.kind==='entryway'&&options.entryStorageContext!==false&&!options.inspectId&&!Object.values(options.operations||{}).some(o=>o?.door>0||o?.drawer>0)&&obstacles.length<=48){
   const shoes=furniture.filter(o=>o.p.type==='shoe-storage'),consoles=furniture.filter(o=>o.p.type==='console'),benches=furniture.filter(o=>o.p.type==='bench');
   if(shoes.length){
    const normal=o=>new THREE.Vector3(Math.sin(o.p.rotation*Math.PI/180),0,Math.cos(o.p.rotation*Math.PI/180)),corners=o=>{const v=[];for(const x of [o.lo.x,o.hi.x])for(const y of [o.lo.y,o.hi.y])for(const z of [o.lo.z,o.hi.z])v.push(new THREE.Vector3(x,y,z));return v;};
    const up=new THREE.Vector3(0,1,0),mesh=geometry(project,null,az,{styledFurniture:false}),samples=(o,pattern,n)=>{const groups=new Map();for(const f of mesh)if(f.id===o.p.id&&pattern.test(f.part||'')&&new THREE.Vector3(...f.n).dot(n)>.80){const v=f.vs.map(v=>new THREE.Vector3(...v.map(x=>x/1000))),s={point:v.reduce((p,s)=>p.add(s),new THREE.Vector3()).multiplyScalar(1/v.length),area:v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).length(),normal:new THREE.Vector3(...f.n),part:f.part};if(!groups.has(f.part)||groups.get(f.part).area<s.area)groups.set(f.part,s);}return [...groups.values()].sort((a,b)=>b.area-a.area);};
    const shoeData=shoes.map(o=>{const door=samples(o,/^door-/,normal(o)),shelf=samples(o,/^shelf-/,up),back=samples(o,/^back$/,normal(o));return {o,samples:door.length?door:back.concat(shelf),needed:door.length?1:Math.min(2,shelf.length+back.length),surface:mesh.filter(f=>f.id===o.p.id).map(f=>f.vs.map(v=>new THREE.Vector3(...v.map(x=>x/1000))))};});
    const related=[...consoles.map(o=>({o,s:samples(o,/^console-drawer-\d+$/,normal(o))[0]??samples(o,/^console-top$/,up)[0]})),...benches.map(o=>({o,s:samples(o,/^bench-top$/,up)[0]}))].filter(a=>a.s);
    const grid=q=>[.22,...Array.from({length:15},(_,i)=>q*(i+1)/16),q-.22],seen=(pos,s,o)=>s&&s.normal.dot(pos.clone().sub(s.point))>.005&&!obstacles.some(other=>other!==o&&blocks(pos,s.point,other)),candidates=[];
    const add=(x,z)=>{
     if(x<.22||z<.22||x>room.x-.22||z>room.z-.22||obstacles.some(o=>(o.lo.y<.35||eyeY>o.lo.y-.12&&eyeY<o.hi.y+.12)&&x>o.lo.x-.22&&x<o.hi.x+.22&&z>o.lo.z-.22&&z<o.hi.z+.22))return;
     const pos=new THREE.Vector3(x,eyeY,z),available=shoeData.filter(a=>a.samples.filter(s=>seen(pos,s,a.o)).length>=a.needed&&a.needed>0);if(!available.length)return;
     const context=related.filter(a=>seen(pos,a.s,a.o));
     if(related.length&&!context.length)return;
     for(const primary of available)for(const companion of (related.length?context:[null])){
      const boxes=[primary.o,...(companion?[companion.o]:[])],all=boxes.flatMap(corners),center=new THREE.Box3().setFromPoints(all).getCenter(new THREE.Vector3()),bearing=Math.atan2(center.x-x,center.z-z),angles=all.map(v=>Math.atan2(Math.sin(Math.atan2(v.x-x,v.z-z)-bearing),Math.cos(Math.atan2(v.x-x,v.z-z)-bearing))),heading=bearing+(Math.min(...angles)+Math.max(...angles))/2;
      if(Math.hypot(pos.x-center.x,pos.z-center.z)<1.35)continue;
      for(const aimY of [.95,1.13]){
       const focal=pos.clone().add(new THREE.Vector3(Math.sin(heading)*3,aimY-eyeY,Math.cos(heading)*3)),forward=focal.clone().sub(pos).normalize(),right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize(),vertical=new THREE.Vector3().crossVectors(right,forward).normalize(),q=v=>{const r=v.clone().sub(pos),d=r.dot(forward);return[r.dot(right)/Math.max(.05,d),r.dot(vertical)/Math.max(.05,d),d];};
       for(const half of [.52,.60,.70,.80,.90]){
        const fit=v=>v[2]>.20&&Math.abs(v[0])<half*aspect*.97&&Math.abs(v[1])<half*.97;
        if(!corners(primary.o).map(q).every(fit)||primary.samples.filter(s=>seen(pos,s,primary.o)&&fit(q(s.point))).length<primary.needed)continue;
        if(companion&&(!fit(q(companion.s.point))||corners(companion.o).map(q).filter(fit).length<6))continue;
        const others=available.filter(a=>a.samples.filter(s=>seen(pos,s,a.o)&&fit(q(s.point))).length>=a.needed&&corners(a.o).map(q).filter(fit).length>=6),contextVisible=context.filter(a=>fit(q(a.s.point))&&corners(a.o).map(q).filter(fit).length>=6);
        let foreground=0;const nearDepth=Math.min(...boxes.map(o=>q(centerOf(o))[2]));
        for(const o of obstacles){if(boxes.includes(o))continue;const a=corners(o).map(q);if(a.every(v=>v[2]<.08)||Math.min(...a.map(v=>v[2]))>nearDepth*.72)continue;const xmin=clamp(Math.min(...a.map(v=>v[0]))/(half*aspect),-1,1),xmax=clamp(Math.max(...a.map(v=>v[0]))/(half*aspect),-1,1),ymin=clamp(Math.min(...a.map(v=>v[1]))/half,-1,1),ymax=clamp(Math.max(...a.map(v=>v[1]))/half,-1,1);foreground+=Math.max(0,xmax-xmin)*Math.max(0,ymax-ymin)*.25*(o.hi.y>1.4?1:.60);}
        if(foreground>.22)continue;
        const pp=corners(primary.o).map(q),shoeWidth=(Math.max(...pp.map(v=>v[0]))-Math.min(...pp.map(v=>v[0])))/(2*half*aspect);if(shoeWidth<.18)continue;
        const extraFit=furniture.filter(o=>!shoes.includes(o)&&!related.some(a=>a.o===o)).reduce((s,o)=>s+corners(o).map(q).filter(fit).length/8,0);
        const score=others.length*2.1+contextVisible.reduce((s,a)=>s+(a.o.p.type==='console'?2.1:.45),0)+Math.min(.27,shoeWidth)*7+extraFit*1.3-foreground*12-half*2.5;
        candidates.push({pos,focal,half,score,foreground,primary,others,contextVisible,shoeWidth});
       }
      }
     }
    };
    for(const x of grid(room.x))for(const z of grid(room.z))add(x,z);
    candidates.sort((a,b)=>b.score-a.score);const hit=new THREE.Vector3(),ray=new THREE.Ray();
    for(const best of candidates.slice(0,18)){
     const forward=best.focal.clone().sub(best.pos).normalize(),right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize(),vertical=new THREE.Vector3().crossVectors(right,forward).normalize();
     const actual=(a,s)=>{if(!seen(best.pos,s,a.o))return false;const d=s.point.clone().sub(best.pos),depth=d.dot(forward);if(depth<=.2||Math.abs(d.dot(right))>=depth*best.half*aspect*.97||Math.abs(d.dot(vertical))>=depth*best.half*.97)return false;const limit=d.length()-.012;ray.set(best.pos,d.normalize());return !a.surface.some(v=>[[v[0],v[1],v[2]],[v[0],v[2],v[3]]].some(([a,b,c])=>ray.intersectTriangle(a,b,c,false,hit)&&hit.distanceTo(best.pos)<limit));};
     const visible=best.others.map(a=>({id:a.o.p.id,count:a.samples.filter(s=>actual(a,s)).length,needed:a.needed})).filter(a=>a.count>=a.needed);
     if(!visible.some(a=>a.id===best.primary.o.p.id))continue;
     const {pos,focal,half}=best,angle=Math.atan2(pos.x-focal.x,pos.z-focal.z),cam=new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2*Math.atan(half)),aspect,.035,Math.max(30,room.length()*3));cam.position.copy(pos);cam.lookAt(focal);
     return {cam,angle,room,inside:true,entryStorageContext:{mode:'inside',shoeStorage:visible,consoleIds:best.contextVisible.filter(a=>a.o.p.type==='console').map(a=>a.o.p.id),benchIds:best.contextVisible.filter(a=>a.o.p.type==='bench').map(a=>a.o.p.id),foreground:best.foreground,shoeWidth:best.shoeWidth}};
    }
    const result=cameraFor(project,aspect,az,el,'perspective',options);return {...result,inside:false,entryStorageContext:{mode:'full-model-cutaway',shoeStorage:shoes.map(o=>({id:o.p.id})),consoleIds:consoles.map(o=>o.p.id),benchIds:benches.map(o=>o.p.id)}};
   }
  }
  // A narrow foyer is best shown from a true standing position, facing
  // the actual console and associated storage, rather than a distant cutaway.
  // Every piece remains present. The full-model view covers both opposing walls.
  if(project.kind==='entryway'&&obstacles.length<=64){
   const consolePiece=obstacles.find(o=>o.p.type==='console'),benchPiece=obstacles.find(o=>o.p.type==='bench');
   const principal=consolePiece??obstacles.find(o=>['dresser','sideboard','wardrobe','display'].includes(o.p.type))??benchPiece;
   if(principal){
    const c=centerOf(principal),a=(principal.p.rotation||0)*Math.PI/180,n=new THREE.Vector3(Math.sin(a),0,Math.cos(a)),l=new THREE.Vector3(Math.cos(a),0,-Math.sin(a)),w=principal.p.w/1000,d=principal.p.d/1000,h=principal.p.h/1000;
    const candidates=[],corners=o=>{const a=[];for(const x of [o.lo.x,o.hi.x])for(const y of [o.lo.y,o.hi.y])for(const z of [o.lo.z,o.hi.z])a.push(new THREE.Vector3(x,y,z));return a;},seen=(pos,q,o)=>!obstacles.some(other=>other!==o&&blocks(pos,q,other));
    const fronts=[-.36,0,.36].map(u=>{const q=c.clone().addScaledVector(l,w*u).addScaledVector(n,d/2-.008);q.y=principal.lo.y+h*.73;return q;});
    const adjacent=obstacles.filter(o=>o!==principal&&['dresser','wardrobe','display','shelving','sideboard'].includes(o.p.type)&&Math.abs(centerOf(o).sub(c).dot(n))<.7);
    const target=c.clone();target.y=clamp(principal.hi.y+.18,.9,Math.min(1.35,room.y*.56));
    const group=target.clone();if(adjacent.length){const mean=adjacent.reduce((q,o)=>q.add(centerOf(o)),new THREE.Vector3()).divideScalar(adjacent.length),offset=mean.sub(c);group.addScaledVector(l,clamp(offset.dot(l)*.26,-w*.50,w*.50));group.y=clamp(Math.max(target.y,...adjacent.map(o=>o.hi.y*.55)),.9,Math.min(1.35,room.y*.56));}
    const seating=benchPiece&&benchPiece!==principal?target.clone().multiplyScalar(.68).addScaledVector(centerOf(benchPiece),.32):target;seating.y=target.y;
    const add=(x,z,portal=0)=>{
     if(x<edge||x>room.x-edge||z<edge||z>room.z-edge)return;
     if(obstacles.some(o=>(o.lo.y<.35||eyeY>o.lo.y-.12&&eyeY<o.hi.y+.12)&&x>o.lo.x-.22&&x<o.hi.x+.22&&z>o.lo.z-.22&&z<o.hi.z+.22))return;
     const pos=new THREE.Vector3(x,eyeY,z),v=pos.clone().sub(c);v.y=0;const dist=v.length(),facing=v.normalize().dot(n);
     if(dist<1.25||facing<.43||fronts.filter(q=>seen(pos,q,principal)).length<2)return;
     for(const focal of [target,group,seating]){
      const forward=focal.clone().sub(pos).normalize(),right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize(),up=new THREE.Vector3().crossVectors(right,forward).normalize(),q=v=>{const r=v.clone().sub(pos),z=r.dot(forward);return[r.dot(right)/Math.max(.05,z),r.dot(up)/Math.max(.05,z),z];};
      const pp=corners(principal).map(q);if(pp.some(v=>v[2]<.20))continue;
      const req=Math.max(...pp.map(v=>Math.max(Math.abs(v[0])/aspect,Math.abs(v[1]))));if(req>.76)continue;
      const adjReq=adjacent.flatMap(corners).map(q).reduce((r,v)=>v[2]>.2?Math.max(r,Math.abs(v[0])/aspect,Math.abs(v[1])):r,req);
      const benchReq=benchPiece&&benchPiece!==principal?corners(benchPiece).map(q).reduce((r,v)=>v[2]>.20?Math.max(r,Math.abs(v[0])/aspect,Math.abs(v[1])):r,req):req;
      const half=clamp(Math.max(req*1.17,Math.min(adjReq*1.035,req*1.72),focal===seating?Math.min(benchReq*1.03,.84):0,.52),.52,.84),fits=v=>v[2]>.2&&Math.abs(v[0])<half*aspect&&Math.abs(v[1])<half,depth=q(c)[2];let context=0,foreground=0,benchFit=0;
      for(const o of obstacles){if(o===principal)continue;const aa=corners(o).map(q),mid=q(centerOf(o)),fit=aa.filter(fits).length/8;
       if(o===benchPiece)benchFit=fit;if(!o.site&&fits(mid)&&seen(pos,centerOf(o),o))context+=fit*(adjacent.includes(o)?1.1:o===benchPiece?.9:.55);
       if(o===benchPiece||aa.every(v=>v[2]<.08)||Math.min(...aa.map(v=>v[2]))>depth*.65||o.hi.y<=.8)continue;
       const xmin=clamp(Math.min(...aa.map(v=>v[0]))/(half*aspect),-1,1),xmax=clamp(Math.max(...aa.map(v=>v[0]))/(half*aspect),-1,1),ymin=clamp(Math.min(...aa.map(v=>v[1]))/half,-1,1),ymax=clamp(Math.max(...aa.map(v=>v[1]))/half,-1,1);foreground+=Math.max(0,xmax-xmin)*Math.max(0,ymax-ymin)*.25*(o.hi.y>1.4?1:.55);
      }
      if(foreground>.30)continue;
      const score=facing*3+Math.min(2.5,context)*1.7+benchFit*2.15-foreground*9-Math.abs(dist-2.2)*.45-Math.max(0,req-.58)*2+portal;
      candidates.push({pos,focal,half,score,foreground,facing,benchFit});
     }
    };
    const steps=obstacles.length>32?7:13,grid=length=>[edge,...Array.from({length:steps},(_,i)=>length*(i+1)/(steps+1)),length-edge];
    for(const x of grid(room.x))for(const z of grid(room.z))add(x,z);
    for(const f of project.room.features||[])if(f.type==='door')for(const u of [.28,.5,.72]){const along=(f.offsetMm+f.widthMm*u)/1000,bonus=u===.5?.3:.2;if(f.wall==='north')add(along,edge,bonus);if(f.wall==='south')add(along,room.z-edge,bonus);if(f.wall==='west')add(edge,along,bonus);if(f.wall==='east')add(room.x-edge,along,bonus);const inner=returnDoorCameraCandidate(r,f,u,edge);if(inner)add(...inner,bonus);}
    candidates.sort((a,b)=>b.score-a.score);const best=candidates[0];
    if(best){const {pos,focal}=best,angle=Math.atan2(pos.x-focal.x,pos.z-focal.z),cam=new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2*Math.atan(best.half)),aspect,.035,Math.max(30,room.length()*3));cam.position.copy(pos);cam.lookAt(focal);return {cam,angle,room,inside:true,entrywayFocus:{pieceId:principal.p.id,consoleVisible:!!consolePiece,principalVisible:true,foreground:best.foreground,facing:best.facing,benchFit:best.benchFit}};}
   }
  }
  // A dining presentation should frame the actual table and its associated
  // chairs from a physically clear standing position, not retreat through a wall
  // merely to include every cabinet. Full model remains the uncropped alternative.
  if(project.kind==='dining'&&options.diningFocus!==false&&!options.inspectId&&!Object.values(options.operations||{}).some(o=>o?.door>0||o?.drawer>0)&&obstacles.length<=64){
   const tables=obstacles.filter(o=>o.p.type==='dining-table').sort((a,b)=>b.p.w*b.p.d-a.p.w*a.p.d).slice(0,2);
   const corners=o=>{const a=[];for(const x of [o.lo.x,o.hi.x])for(const y of [o.lo.y,o.hi.y])for(const z of [o.lo.z,o.hi.z])a.push(new THREE.Vector3(x,y,z));return a;};
   const visible=(pos,p,o)=>!obstacles.some(other=>other!==o&&blocks(pos,p,other));
   const candidates=[],steps=obstacles.length>32?7:13,grid=v=>[edge,...Array.from({length:steps},(_,i)=>v*(i+1)/(steps+1)),v-edge];
   for(const table of tables){
    const c=centerOf(table),a=(table.p.rotation||0)*Math.PI/180,n=new THREE.Vector3(Math.sin(a),0,Math.cos(a)),l=new THREE.Vector3(Math.cos(a),0,-Math.sin(a)),w=table.p.w/1000,d=table.p.d/1000;
    const seats=obstacles.filter(o=>{
     if(o.p.type!=='chair'||Math.abs(o.lo.y-table.lo.y)>.05)return false;
     const r=(o.p.rotation||0)*Math.PI/180,f=new THREE.Vector3(Math.sin(r),0,Math.cos(r)),v=centerOf(o).sub(c),x=v.dot(l),z=v.dot(n),alongX=Math.abs(f.dot(l))>.99,dist=alongX?Math.abs(x)-w/2-o.p.d/2000:Math.abs(z)-d/2-o.p.d/2000;
     return dist>=-.012&&dist<=.30&&f.dot(v)<0&&(alongX?Math.abs(z)<d/2:Math.abs(x)<w/2);
    });
    if(seats.length<2||seats.length>12)continue;
    const storage=obstacles.filter(o=>['display','sideboard','shelving','console'].includes(o.p.type)&&centerOf(o).distanceTo(c)<4.5);
    const topSamples=[[-.36,-.30],[-.36,.30],[0,0],[.36,-.30],[.36,.30]].map(([u,v])=>{const p=c.clone().addScaledVector(l,w*u).addScaledVector(n,d*v);p.y=table.hi.y-.003;return p;});
    const main=c.clone();main.y=clamp(table.hi.y+.20,.65,Math.min(1.32,room.y*.60));
    const context=main.clone();if(storage.length){const mean=storage.reduce((q,o)=>q.add(centerOf(o)),new THREE.Vector3()).divideScalar(storage.length),offset=mean.sub(c);context.addScaledVector(l,clamp(offset.dot(l)*.22,-.45,.45));context.addScaledVector(n,clamp(offset.dot(n)*.25,-.55,.55));context.y=clamp(Math.max(main.y,...storage.map(o=>o.hi.y*.53)),main.y,Math.min(1.32,room.y*.60));}
    const add=(x,z,portal=0)=>{
     if(x<edge||x>room.x-edge||z<edge||z>room.z-edge)return;
     if(obstacles.some(o=>(o.lo.y<.35||eyeY>o.lo.y-.12&&eyeY<o.hi.y+.12)&&x>o.lo.x-.22&&x<o.hi.x+.22&&z>o.lo.z-.22&&z<o.hi.z+.22))return;
     const pos=new THREE.Vector3(x,eyeY,z),delta=pos.clone().sub(c);delta.y=0;const dist=delta.length();if(dist<1.45)return;
     const seen=topSamples.filter(p=>visible(pos,p,table)).length;if(seen<4)return;
     const heading=delta.normalize(),side=Math.abs(heading.dot(n)),diagonal=1-Math.abs(side-.70);
     for(const focal of [main,context]){
      const forward=focal.clone().sub(pos).normalize(),right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize(),up=new THREE.Vector3().crossVectors(right,forward).normalize(),q=v=>{const r=v.clone().sub(pos),depth=r.dot(forward);return[r.dot(right)/Math.max(.05,depth),r.dot(up)/Math.max(.05,depth),depth];};
      const principal=corners(table).map(q);if(principal.some(v=>v[2]<.2))continue;
      const req=Math.max(...principal.map(v=>Math.max(Math.abs(v[0])/aspect,Math.abs(v[1]))));if(req>.69)continue;
      const contextual=[...seats,...storage].flatMap(corners).map(q),contextReq=contextual.reduce((r,v)=>v[2]>.2?Math.max(r,Math.abs(v[0])/aspect,Math.abs(v[1])):r,req);
      const half=clamp(Math.max(req*1.18,Math.min(contextReq*1.04,req*1.95),.54),.54,.82),fits=v=>v[2]>.2&&Math.abs(v[0])<half*aspect&&Math.abs(v[1])<half,zd=q(c)[2];
      let seatFit=0,seatVisible=0,contextFit=0,foreground=0;
      for(const o of obstacles){if(o===table)continue;const aa=corners(o).map(q),mid=centerOf(o),fit=aa.filter(fits).length/8;
       if(seats.includes(o)){seatFit+=fit;const sample=mid.clone();sample.y=o.hi.y-.025;if(fits(q(sample))&&visible(pos,sample,o))seatVisible++;}
       else if(storage.includes(o)){const sample=mid.clone();sample.y=o.lo.y+(o.hi.y-o.lo.y)*.68;if(fits(q(sample))&&visible(pos,sample,o))contextFit+=fit;}
       if(aa.every(v=>v[2]<.08)||Math.min(...aa.map(v=>v[2]))>zd*.72)continue;
       const xmin=clamp(Math.min(...aa.map(v=>v[0]))/(half*aspect),-1,1),xmax=clamp(Math.max(...aa.map(v=>v[0]))/(half*aspect),-1,1),ymin=clamp(Math.min(...aa.map(v=>v[1]))/half,-1,1),ymax=clamp(Math.max(...aa.map(v=>v[1]))/half,-1,1);
       foreground+=Math.max(0,xmax-xmin)*Math.max(0,ymax-ymin)*.25*(seats.includes(o)?.42:o.hi.y>1.4?1:.65);
      }
      if(seatFit<seats.length*.80||seatVisible<Math.ceil(seats.length*.60)||foreground>.31)continue;
      const score=seen*.50+seatFit/seats.length*4+seatVisible/seats.length*2+Math.min(3,contextFit)*1.65+diagonal*.9-foreground*11-Math.abs(dist-2.9)*.30-Math.max(0,half-.69)*2+portal;
      candidates.push({pos,focal,half,score,foreground,tableId:table.p.id,seatCount:seats.length,seatFit:seatFit/seats.length,seatVisible,topSamplesVisible:seen,contextFit});
     }
    };
    for(const x of grid(room.x))for(const z of grid(room.z))add(x,z);
    for(const f of project.room.features||[])if(f.type==='door')for(const u of [.28,.5,.72]){const along=(f.offsetMm+f.widthMm*u)/1000,bonus=u===.5?.25:.12;if(f.wall==='north')add(along,edge,bonus);if(f.wall==='south')add(along,room.z-edge,bonus);if(f.wall==='west')add(edge,along,bonus);if(f.wall==='east')add(room.x-edge,along,bonus);const inner=returnDoorCameraCandidate(r,f,u,edge);if(inner)add(...inner,bonus);}
   }
   candidates.sort((a,b)=>b.score-a.score);const best=candidates[0];
   if(best){const {pos,focal}=best,angle=Math.atan2(pos.x-focal.x,pos.z-focal.z),cam=new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2*Math.atan(best.half)),aspect,.035,Math.max(30,room.length()*3));cam.position.copy(pos);cam.lookAt(focal);return {cam,angle,room,inside:true,diningFocus:{tableId:best.tableId,seatCount:best.seatCount,seatFit:best.seatFit,seatVisible:best.seatVisible,topSamplesVisible:best.topSamplesVisible,foreground:best.foreground,contextFit:best.contextFit}};}
  }
  const qualityAt=pos=>{
   let visible=0,frontScore=0,total=0,nearby=0;
   for(const o of furniture){const {p,lo,hi}=o,center=lo.clone().add(hi).multiplyScalar(.5),rad=(p.rotation||0)*Math.PI/180,n=new THREE.Vector3(Math.sin(rad),0,Math.cos(rad)),depth=p.d/2000;
    const surface=center.clone().addScaledVector(n,depth-.005),front=frontTypes.has(p.type),weight=clamp(Math.sqrt((hi.x-lo.x)*(hi.z-lo.z))+(hi.y-lo.y)*.22,.4,2.1)*(['bed','sectional','sofa','media-wall','wardrobe','vanity'].includes(p.type)?1.22:1);
    const targetPoint=front?surface:center.clone();targetPoint.y=lo.y+(hi.y-lo.y)*.63;
    const topPoint=center.clone();topPoint.y=hi.y-.015;
    const seen1=!obstacles.some(other=>other!==o&&blocks(pos,targetPoint,other)),seen2=!obstacles.some(other=>other!==o&&blocks(pos,topPoint,other));
    visible+=weight*(seen1?.68:0)+(seen2?weight*.32:0);
    if(front){const toward=pos.clone().sub(surface);toward.y=0;toward.normalize();frontScore+=weight*Math.max(-.5,toward.dot(n))*(seen1?1:.2);}
    total+=weight;
    const dx=Math.max(lo.x-pos.x,0,pos.x-hi.x),dz=Math.max(lo.z-pos.z,0,pos.z-hi.z);nearby=Math.max(nearby,Math.max(0,(['bedroom','living','dressing','wardrobe'].includes(project.kind)?.85:.48)-Math.hypot(dx,dz)));
   }
   return total?visible/total*5+frontScore/total*2-nearby*5:0;
  };
  const focusAt=pos=>{
   if(!hero)return 0;
   const view=o=>{const c=centerOf(o),a=(o.p.rotation||0)*Math.PI/180,n=new THREE.Vector3(Math.sin(a),0,Math.cos(a)),v=pos.clone().sub(c);v.y=0;const length=v.length();v.normalize();const front=c.clone().addScaledVector(n,o.p.d/2000-.01);front.y=o.lo.y+(o.hi.y-o.lo.y)*.65;
    const seen=!obstacles.some(other=>other!==o&&blocks(pos,front,other));return {facing:v.dot(n),seen,length};};
   const a=view(hero);
   if(project.kind==='bedroom')return 3.0*Math.max(-.6,a.facing)+(a.seen?1.7:0)-Math.max(0,1.45-a.length)*2;
   if(media){const b=view(media);return 3.2*Math.max(0,a.facing)+.35*Math.max(0,b.facing)+(a.seen?2.3:0)+(b.seen?.30:0)-Math.max(0,1.65-a.length)*3-Math.max(0,a.length-3.0)*1.4;}
   return 2.2*Math.max(0,a.facing)+(a.seen?1:0);
  };
  const framed=project.kind==='living'&&hero?furniture.filter(o=>['sofa','sectional','lounge-chair','coffee-table','side-table','chair'].includes(o.p.type)):furniture;
  const framingAt=pos=>{
   const forward=target.clone().sub(pos).normalize(),right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize(),up=new THREE.Vector3().crossVectors(right,forward).normalize();let required=.38;
   for(const o of framed)for(const x of [o.lo.x,o.hi.x])for(const y of [o.lo.y,o.hi.y])for(const z of [o.lo.z,o.hi.z]){
    const q=new THREE.Vector3(x,y,z).sub(pos),depth=q.dot(forward);if(depth<=.08){required=Math.max(required,3);continue;}required=Math.max(required,Math.abs(q.dot(up))/depth,Math.abs(q.dot(right))/depth/aspect);
   }return required;
  };
  const candidates=[];
  const addCandidate=(x,z,outside=0,portal=0)=>{
   if(obstacles.some(({lo,hi})=>x>lo.x-.20&&x<hi.x+.20&&z>lo.z-.20&&z<hi.z+.20&&eyeY>lo.y-.1&&eyeY<hi.y+.1))return;
   const pos=new THREE.Vector3(x,eyeY,z),delta=pos.clone().sub(target),horizontal=Math.hypot(delta.x,delta.z),heading=horizontal>0?(delta.x*dir.x+delta.z*dir.z)/horizontal:0,required=framingAt(pos);
   // If an in-room eye view crops the actual furniture, step behind one cutaway wall at
   // the same eye level. This is an explicitly model-derived camera, not a photograph.
   let score=horizontal*.40+heading*.65+qualityAt(pos)+focusAt(pos)-Math.max(0,required-.58)*9-(outside?1.05+outside*.65:0)+portal;
   if(horizontal<1.3)score-=2;candidates.push({pos,score,required,outside,portal,heading});
  };
  for(const x of [edge,room.x*.20,room.x*.50,room.x*.80,room.x-edge])for(const z of [edge,room.z*.20,room.z*.50,room.z*.80,room.z-edge]){
   if(Math.min(x,room.x-x,z,room.z-z)<=.24)addCandidate(x,z);
  }
  if(notch)for(const run of roomWallRuns(r).filter(a=>a.id.startsWith('notch-')))for(const u of [.25,.5,.75]){
   addCandidate((run.x+run.dx*run.widthMm*u)/1000+run.nx*.24,(run.z+run.dz*run.widthMm*u)/1000+run.nz*.24);
  }
  // A measured doorway is a naturally useful standing position for the actual room.
  // Sample the middle and shoulders, still rejecting furniture collisions and severe crop.
  if(project.kind==='living'&&hero)for(const x of [.28,.5,.72])for(const z of [.28,.5,.72])addCandidate(room.x*x,room.z*z,0,.10);
  for(const f of project.room.features||[])if(f.type==='door'){
   for(const u of [.28,.50,.72]){
    const along=(f.offsetMm+f.widthMm*u)/1000,bonus=u===.50?2.35:1.9;
    if(f.wall==='north')addCandidate(along,edge,0,bonus);
    else if(f.wall==='south')addCandidate(along,room.z-edge,0,bonus);
    else if(f.wall==='west')addCandidate(edge,along,0,bonus);
    else if(f.wall==='east')addCandidate(room.x-edge,along,0,bonus);
    else {const inner=returnDoorCameraCandidate(r,f,u,edge);if(inner)addCandidate(...inner,0,bonus);}
   }
  }
  // Only add outside camera options if all valid inside views clip principal furniture.
  if(!candidates.some(c=>c.required<=.66))for(const step of [.55,1.05,1.45]){
   for(const pos of [.18,.50,.82]){addCandidate(-step,room.z*pos,step);addCandidate(room.x+step,room.z*pos,step);addCandidate(room.x*pos,-step,step);addCandidate(room.x*pos,room.z+step,step);}
  }
  // Architectural two-point kitchen composition: frame the actual island and
  // visible working fronts with a level camera, then shift the lens rather than
  // pointing down (converging cabinet verticals). Keep the existing camera when
  // the measured space cannot provide a useful composition. No faux geometry.
  if(project.kind==='kitchen'&&options.kitchenComposition!==false&&aspect>=1.22&&furniture.length<=48&&!options.inspectId&&!Object.values(options.operations||{}).some(o=>o?.door>0||o?.drawer>0)&&!notch){
   const islands=furniture.filter(o=>o.p.type==='island');
   if(islands.length===1){
    const island=islands[0],islandCenter=centerOf(island),islandNormal=new THREE.Vector3(Math.sin(island.p.rotation*Math.PI/180),0,Math.cos(island.p.rotation*Math.PI/180));
    const corners=o=>[o.lo.x,o.hi.x].flatMap(x=>[o.lo.y,o.hi.y].flatMap(y=>[o.lo.z,o.hi.z].map(z=>new THREE.Vector3(x,y,z))));
    const islandCorners=corners(island),bank=furniture.filter(o=>o!==island&&frontTypes.has(o.p.type));
    const seen=(pos,point,o)=>!obstacles.some(other=>other!==o&&blocks(pos,point,other));
    let composition=null;
    for(const c of candidates.filter(c=>!c.outside)){
     const pos=c.pos;
     // An eye-level camera also needs standing floor area, not merely an eye
     // clear of a low island or cabinet.
     if(obstacles.some(o=>o.lo.y<.35&&Math.hypot(Math.max(o.lo.x-pos.x,0,pos.x-o.hi.x),Math.max(o.lo.z-pos.z,0,pos.z-o.hi.z))<.22))continue;
     const side=pos.clone().sub(islandCenter);side.y=0;const heroDistance=side.length();if(heroDistance<1.25||side.normalize().dot(islandNormal)<.10)continue;
     const islandTop=islandCenter.clone();islandTop.y=island.hi.y-.005;
     if(!seen(pos,islandTop,island))continue;
     const samples=[];
     for(const o of bank){
      const n=new THREE.Vector3(Math.sin(o.p.rotation*Math.PI/180),0,Math.cos(o.p.rotation*Math.PI/180));
      const center=centerOf(o).addScaledVector(n,o.p.d/2000-.008),toward=pos.clone().sub(center);toward.y=0;
      if(toward.length()<.3||toward.normalize().dot(n)<.24||!seen(pos,center,o))continue;
      // Include the middle of the real working face and top/bottom bands;
      // larger room edges may be cropped just as in an interior photograph.
      const low=center.clone(),high=center.clone();
      low.y=o.lo.y+(o.hi.y-o.lo.y)*.16;high.y=o.lo.y+(o.hi.y-o.lo.y)*.84;
      samples.push({o,points:[center,low,high]});
     }
     if(samples.length<Math.max(3,Math.ceil(bank.length*.45)))continue;
     const base=islandCenter.clone().sub(pos);base.y=0;base.normalize();
     const baseRight=new THREE.Vector3().crossVectors(base,new THREE.Vector3(0,1,0)).normalize();
     const hasWorkZone=bank.some(o=>['sink','hob-base','fridge'].includes(o.p.type));
     // Scan a small, deterministic set of level optical axes and moderate
     // lenses. Frame the entire island, then rank real visible working faces
     // that fit the narrower lens rather than demanding all room edges fit.
     for(const yaw of [-.36,-.24,-.12,0,.12,.24,.36]){
      const forward=base.clone().multiplyScalar(Math.cos(yaw)).addScaledVector(baseRight,Math.sin(yaw)),right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize();
      const slope=point=>{const ray=point.clone().sub(pos),depth=ray.dot(forward);return depth>.25?[ray.dot(right)/depth,ray.y/depth]:null;};
      const hero=islandCorners.map(slope);if(hero.some(p=>!p))continue;
      const yMin=Math.min(...hero.map(p=>p[1])),yMax=Math.max(...hero.map(p=>p[1]));
      const bankPoints=samples.map(s=>({o:s.o,points:s.points.map(slope)}));
      for(const fov of [55,60,65,70,74,78]){
       const half=Math.tan(THREE.MathUtils.degToRad(fov/2));
       if(hero.some(p=>Math.abs(p[0])>half*aspect*.92))continue;
       const lo=Math.max(yMax-half*.92,-half*.65),hi=Math.min(yMin+half*.92,half*.65);if(lo>hi)continue;
       const centers=[lo,hi,...[-.60,-.36,-.18,0,.18].map(y=>clamp(y*half,lo,hi))];
       for(const centerY of centers){
        const framedBank=bankPoints.filter(s=>s.points.every(p=>p&&Math.abs(p[0])<half*aspect*.96&&Math.abs(p[1]-centerY)<half*.96));
        if(framedBank.length<Math.max(3,Math.ceil(bank.length*.34)))continue;
        if(hasWorkZone&&!framedBank.some(s=>['sink','hob-base','fridge'].includes(s.o.p.type)))continue;
        if(!framedBank.some(s=>['wall','tall','base','drawer','sink','hob-base'].includes(s.o.p.type)))continue;
        const shift=-centerY/(2*half),score=framedBank.length/bank.length*8-fov*.062+heroDistance*.10+c.heading*.28+c.portal*.08-Math.abs(centerY/half+.08)*2.8;
        if(!composition||score>composition.score)composition={pos,forward,shift,fov,score,bankFronts:framedBank.length,totalBankFronts:bank.length,islandId:island.p.id,frontIds:framedBank.map(s=>s.o.p.id)};
       }
      }
     }
    }
    if(composition){
     const {pos,forward,shift,fov,bankFronts,totalBankFronts,islandId,frontIds}=composition,angle=Math.atan2(-forward.x,-forward.z),cam=new THREE.PerspectiveCamera(fov,aspect,.035,Math.max(30,room.length()*3));
     cam.position.copy(pos);cam.lookAt(pos.clone().add(forward));
     // Full sensor dimensions; a vertical offset changes composition while
     // preserving the level optical axis and real vertical panel edges.
     cam.setViewOffset(aspect*1000,1000,0,shift*1000,aspect*1000,1000);
     return {cam,angle,room,inside:true,kitchenComposition:{mode:'level-shifted-island-context',islandId,bankFronts,totalBankFronts,frontIds,verticalShift:shift,view:{...cam.view}}};
    }
   }
  }
  // Non-island parallel or U-shaped working runs: the generic room orbit can
  // stand behind a tall cabinet and show its back instead of the kitchen.
  // Select a clear aisle viewpoint and level lens by visible working faces,
  // actual orientation diversity, field of view and foreground occlusion.
  if(project.kind==='kitchen'&&options.kitchenComposition!==false&&aspect>=1.22&&!notch&&furniture.length<=48&&!options.inspectId&&!Object.values(options.operations||{}).some(o=>o?.door>0||o?.drawer>0)&&!furniture.some(o=>o.p.type==='island')){
   const bank=furniture.filter(o=>frontTypes.has(o.p.type)),rotations=[...new Set(bank.map(o=>o.p.rotation))];
   const opposing=rotations.some(a=>rotations.includes((a+180)%360));
   if(opposing&&bank.length>=6){
    const up=new THREE.Vector3(0,1,0),grid=q=>[.24,...Array.from({length:9},(_,i)=>q*(i+1)/10),q-.24],points=[];
    const clearance=(x,z,o)=>Math.hypot(Math.max(o.lo.x-x,0,x-o.hi.x),Math.max(o.lo.z-z,0,z-o.hi.z));
    const corners=o=>[o.lo.x,o.hi.x].flatMap(x=>[o.lo.y,o.hi.y].flatMap(y=>[o.lo.z,o.hi.z].map(z=>new THREE.Vector3(x,y,z))));
    const work=new Set(['sink','hob-base','fridge','oven-tower']);
    const samples=bank.map(o=>{const n=new THREE.Vector3(Math.sin(o.p.rotation*Math.PI/180),0,Math.cos(o.p.rotation*Math.PI/180)),mid=centerOf(o).addScaledVector(n,o.p.d/2000-.008),lo=mid.clone(),hi=mid.clone();lo.y=o.lo.y+(o.hi.y-o.lo.y)*.18;hi.y=o.lo.y+(o.hi.y-o.lo.y)*.82;return {o,n,mid,lo,hi};});
    for(const x of grid(room.x))for(const z of grid(room.z)){
     if(obstacles.some(o=>(o.lo.y<.35||eyeY>o.lo.y-.12&&eyeY<o.hi.y+.12)&&clearance(x,z,o)<.32))continue;
     const pos=new THREE.Vector3(x,eyeY,z),seen=samples.filter(t=>{
      const v=pos.clone().sub(t.mid);v.y=0;if(v.length()<.75||v.normalize().dot(t.n)<.22)return false;
      return [t.mid,t.lo,t.hi].every(p=>!obstacles.some(o=>o!==t.o&&blocks(pos,p,o)));
     });
     if(seen.length<Math.max(4,Math.ceil(bank.length*.35)))continue;
     const yaw0=Math.atan2(target.x-x,target.z-z),headings=[yaw0,...Array.from({length:16},(_,i)=>i*Math.PI/8)];
     for(const yaw of headings){
      const forward=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw)),right=new THREE.Vector3().crossVectors(forward,up).normalize();
      const slope=p=>{const v=p.clone().sub(pos),depth=v.dot(forward);return depth>.20?[v.dot(right)/depth,v.y/depth,depth]:null;};
      const inView=seen.map(t=>({t,p:[t.mid,t.lo,t.hi].map(slope)}));
      // Keep a substantial close obstruction out of the composition, even
      // when many distant fronts are technically visible behind the camera.
      const near=obstacles.filter(o=>o.hi.y>1.3&&clearance(x,z,o)<1.05).map(o=>corners(o).map(slope).filter(Boolean));
      for(const fov of [60,66,72,78]){
       const half=Math.tan(THREE.MathUtils.degToRad(fov/2));
       for(const cy of [-.28,-.12,0,.12].map(a=>a*half)){
        const visible=inView.filter(s=>s.p.every(v=>v&&Math.abs(v[0])<half*aspect*.95&&Math.abs(v[1]-cy)<half*.95)),dirs=new Set(visible.map(v=>v.t.o.p.rotation));
        if(visible.length<Math.max(4,Math.ceil(bank.length*.35))||dirs.size<2)continue;
        const workCount=visible.filter(v=>work.has(v.t.o.p.type)).length;if(!workCount)continue;
        let occ=0;
        for(const vs of near){if(!vs.length||vs.every(v=>v[2]>1.2))continue;
         const xs=vs.map(v=>v[0]/(half*aspect)),ys=vs.map(v=>(v[1]-cy)/half);
         occ+=Math.max(0,clamp(Math.max(...xs),-1,1)-clamp(Math.min(...xs),-1,1))*Math.max(0,clamp(Math.max(...ys),-1,1)-clamp(Math.min(...ys),-1,1))*.25;
        }
        if(occ>.28)continue;
        const score=visible.length/bank.length*9+dirs.size*1.15+workCount*.65-occ*12-fov*.062-Math.abs(cy/half+.08)*.7;
        points.push({pos,forward,fov,shift:-cy/(2*half),score,fronts:visible.map(v=>v.t.o.p.id),dirs:[...dirs],occ,workCount});
       }
      }
     }
    }
    const best=points.sort((a,b)=>b.score-a.score)[0];
    if(best){
     const {pos,forward,fov,shift,fronts,dirs,occ,workCount}=best,angle=Math.atan2(-forward.x,-forward.z),cam=new THREE.PerspectiveCamera(fov,aspect,.035,Math.max(30,room.length()*3));
     cam.position.copy(pos);cam.lookAt(pos.clone().add(forward));cam.setViewOffset(aspect*1000,1000,0,shift*1000,aspect*1000,1000);
     return {cam,angle,room,inside:true,kitchenComposition:{mode:'level-shifted-working-runs',bankFronts:fronts.length,totalBankFronts:bank.length,frontIds:fronts,orientations:dirs,foreground:occ,workZones:workCount,verticalShift:shift,view:{...cam.view}}};
    }
   }
  }
  // Prioritize an immersive eye-level composition over a distant cutaway; the
  // separate Full model camera is available when all furniture must be framed.
  const measured=(project.room.features||[]).length>0;
  if(measured){
   // Choose a genuine inner-room camera when it can include the major furniture. In narrow plans
   // only fall back to the cutaway retreat if all clear inner views are too constrained.
   candidates.sort((a,b)=>(Number(!b.outside&&b.required<=.87)-Number(!a.outside&&a.required<=.87))||b.score-a.score);
  }else candidates.sort((a,b)=>b.score-a.score);
  // In a genuinely roomy kitchen use a physically in-room viewpoint if available.
  // The Full model camera is the explicit alternative for an uncropped cutaway.
  const roomyKitchen=project.kind==='kitchen'&&room.x>=3.8&&room.z>=3.6;
  const immersive=['bedroom','living','dressing','wardrobe'].includes(project.kind);
  const doorway=measured&&(project.kind==='kitchen'||immersive)?candidates.find(c=>c.portal>=2&&c.heading>.18&&!c.outside&&c.required<1.45):null;
  const best=doorway||(roomyKitchen?(candidates.find(c=>!c.outside)||candidates[0]):immersive?(candidates.find(c=>!c.outside)||candidates[0]):candidates[0]);
  let pos=best?.pos||new THREE.Vector3(dir.x>=0?room.x+.10:-.10,eyeY,dir.z>=0?room.z+.10:-.10);
  const angle=Math.atan2(pos.x-target.x,pos.z-target.z),forward=target.clone().sub(pos).normalize(),right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize(),up=new THREE.Vector3().crossVectors(right,forward).normalize();
  let required=.42;for(const o of framed)for(const x of [o.lo.x,o.hi.x])for(const y of [o.lo.y,o.hi.y])for(const z of [o.lo.z,o.hi.z]){
   const q=new THREE.Vector3(x,y,z).sub(pos),depth=q.dot(forward);if(depth>.25)required=Math.max(required,Math.abs(q.dot(up))/depth,Math.abs(q.dot(right))/depth/aspect);
  }
  const fov=clamp(THREE.MathUtils.radToDeg(2*Math.atan(required*1.11)),49,measured||immersive||roomyKitchen?82:76),cam=new THREE.PerspectiveCamera(fov,aspect,.035,Math.max(30,room.length()*3));
  cam.position.copy(pos);cam.lookAt(target);return {cam,angle,room,inside:pos.x>=0&&pos.x<=room.x&&pos.z>=0&&pos.z<=room.z&&(!notch||pos.x*1000<notch.x||pos.x*1000>notch.x+notch.w||pos.z*1000<notch.z||pos.z*1000>notch.z+notch.d)};
 }
 let elevation=el,angle=az;
 if(view==='front'){angle=0;elevation=0;}
 if(view==='overhead')elevation=Math.PI/2;
 if(view==='perspective')elevation=.15;
 const direction=new THREE.Vector3(Math.sin(angle)*Math.cos(elevation),Math.sin(elevation),Math.cos(angle)*Math.cos(elevation));
 const right=new THREE.Vector3(Math.cos(angle),0,-Math.sin(angle)),up=new THREE.Vector3().crossVectors(direction,right).normalize();
 const bb=new THREE.Box3(new THREE.Vector3(0,0,0),room.clone());
 // The room preview includes the entire room; presentation closeup deliberately frames actual furniture.
 if(view==='perspective'||view==='front'){
  const boxes=new THREE.Box3();
  for(const p of project.pieces){
   const swap=p.rotation===90||p.rotation===270,y=(p.y??(p.type==='wall'?1450:0))/1000;
   boxes.expandByPoint(new THREE.Vector3(p.x/1000,y,p.z/1000));boxes.expandByPoint(new THREE.Vector3((p.x+(swap?p.d:p.w))/1000,y+p.h/1000,(p.z+(swap?p.w:p.d))/1000));
  }
  if(!boxes.isEmpty()){bb.copy(boxes);bb.min.y=0;bb.expandByScalar(.16);}
 }
 const target=bb.getCenter(new THREE.Vector3()),fov=view==='perspective'||view==='front'?43:40,halfY=Math.tan(THREE.MathUtils.degToRad(fov/2)),halfX=halfY*aspect;
 if(view==='front'||view==='overhead'){
  let ex=.1,ey=.1;for(const x of [bb.min.x,bb.max.x])for(const y of [bb.min.y,bb.max.y])for(const z of [bb.min.z,bb.max.z]){
   const q=new THREE.Vector3(x,y,z).sub(target);ex=Math.max(ex,Math.abs(q.dot(right)));ey=Math.max(ey,Math.abs(q.dot(up)));
  }
  const hh=Math.max(ey,ex/aspect)*1.12,hw=hh*aspect,dist=room.length()+2;
  const cam=new THREE.OrthographicCamera(-hw,hw,hh,-hh,.025,dist*3);cam.position.copy(target).addScaledVector(direction,dist);cam.up.copy(up);cam.lookAt(target);return {cam,angle,room};
 }
 let distance=.7;
 for(const x of [bb.min.x,bb.max.x])for(const y of [bb.min.y,bb.max.y])for(const z of [bb.min.z,bb.max.z]){
  const q=new THREE.Vector3(x,y,z).sub(target),required=q.dot(direction)+Math.max(Math.abs(q.dot(right))/halfX,Math.abs(q.dot(up))/halfY);
  distance=Math.max(distance,required);
 }
 distance*=view==='room'||view==='overhead'?1.08:1.12;
 const cam=new THREE.PerspectiveCamera(fov,aspect,.025,Math.max(50,distance*3));cam.position.copy(target).addScaledVector(direction,distance);cam.lookAt(target);
 return {cam,angle,room};
}
// Presentation metadata uses the very same deterministic camera selection as rendering.
// An eye-height cutaway retreat must not be described as an actual in-room viewpoint.
export function photographicViewInfo(project,{width=640,height=440,az=.58,el=.47,view='room',diningFocus=true,seatingFocus=false,bedroomContext=true,conversationFocus=true,laundryContext=true,dressingContext=true,entryStorageContext=true,sharedOfficeContext=true,architectureMediaContext=true,partitionedOfficeContext=true,platformBedroomContext=true,kitchenComposition=true,operations,inspectId,walkPose}={}){
 if(view==='walk'){const result=cameraFor(project,width/height,az,el,view,{walkPose,operations});return {actualView:'walk',inside:true,walkPose:result.walkPose};}
 if(view!=='room')return {actualView:view,inside:null};
 const {inside,architectureMediaContext:mediaFocus,partitionedOfficeContext:partitionFocus,platformBedroomContext:platformFocus,kitchenComposition:kitchenFocus,sharedOfficeContext:workFocus,entryStorageContext:shoeFocus,dressingContext:dressFocus,laundryContext:utilityFocus,conversationFocus:salonFocus,bedroomContext:contextFocus,diningFocus:focus,seatingFocus:seat}=cameraFor(project,width/height,az,el,view,{diningFocus,seatingFocus,bedroomContext,conversationFocus,laundryContext,dressingContext,entryStorageContext,sharedOfficeContext,architectureMediaContext,partitionedOfficeContext,platformBedroomContext,kitchenComposition,operations,inspectId});return {actualView:inside?'room':'room-cutaway',inside:!!inside,...(focus?{diningFocus:focus}:{}),...(seat?{seatingFocus:seat}:{}),...(contextFocus?{bedroomContext:contextFocus}:{}),...(salonFocus?{conversationFocus:salonFocus}:{}),...(utilityFocus?{laundryContext:utilityFocus}:{}),...(dressFocus?{dressingContext:dressFocus}:{}),...(shoeFocus?{entryStorageContext:shoeFocus}:{}),...(workFocus?{sharedOfficeContext:workFocus}:{}),...(mediaFocus?{architectureMediaContext:mediaFocus}:{}),...(partitionFocus?{partitionedOfficeContext:partitionFocus}:{}),...(platformFocus?{platformBedroomContext:platformFocus}:{}),...(kitchenFocus?{kitchenComposition:kitchenFocus}:{})};
}
// Deterministic actual pose for local composition verification; the render uses this same camera.
export function photographicCameraPose(project,{width=640,height=440,az=.58,el=.47,view='room',diningFocus=true,seatingFocus=false,bedroomContext=true,conversationFocus=true,laundryContext=true,dressingContext=true,entryStorageContext=true,sharedOfficeContext=true,architectureMediaContext=true,partitionedOfficeContext=true,platformBedroomContext=true,kitchenComposition=true,operations,inspectId,walkPose}={}){
 const {cam,inside,walkPose:actualWalkPose,architectureMediaContext:mediaFocus,partitionedOfficeContext:partitionFocus,platformBedroomContext:platformFocus,kitchenComposition:kitchenFocus,sharedOfficeContext:workFocus,entryStorageContext:shoeFocus,dressingContext:dressFocus,laundryContext:utilityFocus,conversationFocus:salonFocus,bedroomContext:contextFocus,bedroomFocus,livingFocus,officeFocus,entrywayFocus,diningFocus:focus,seatingFocus:seat}=cameraFor(project,width/height,az,el,view,{diningFocus,seatingFocus,bedroomContext,conversationFocus,laundryContext,dressingContext,entryStorageContext,sharedOfficeContext,architectureMediaContext,partitionedOfficeContext,platformBedroomContext,kitchenComposition,operations,inspectId,walkPose});
 return {position:cam.position.toArray(),quaternion:cam.quaternion.toArray(),fov:cam.fov??null,inside:!!inside,...(actualWalkPose?{walkPose:actualWalkPose,nearMm:cam.near*1000}:{}),bedroomFocus:bedroomFocus??null,bedroomContext:contextFocus??null,conversationFocus:salonFocus??null,laundryContext:utilityFocus??null,dressingContext:dressFocus??null,entryStorageContext:shoeFocus??null,sharedOfficeContext:workFocus??null,architectureMediaContext:mediaFocus??null,...(partitionFocus?{partitionedOfficeContext:partitionFocus}:{}),...(platformFocus?{platformBedroomContext:platformFocus}:{}),...(kitchenFocus?{kitchenComposition:kitchenFocus}:{}),livingFocus:livingFocus??null,officeFocus:officeFocus??null,entrywayFocus:entrywayFocus??null,diningFocus:focus??null,seatingFocus:seat??null};
}
// A bounded diffuse irradiance approximation. The real directional shadow
// still uses measured wall apertures. These wide sources supply soft sky or
// reflected studio light, not placed fixtures, a new window, or measured lux.
export function roomIrradianceSources(project,room,camera,lightingMode='day'){
 const evening=lightingMode==='evening';
 const windows=(project.room.features||[]).filter(f=>f.type==='window').sort((a,b)=>b.widthMm*b.heightMm-a.widthMm*a.heightMm).slice(0,2);
 const sources=[];
 const add=(position,normal,area,strength,tint,kind,id=null)=>sources.push({position,normal:normal.normalize(),area:Math.max(.05,area),strength,tint:new THREE.Color(tint),kind,id});
 for(const f of windows){
  const along=(f.offsetMm+f.widthMm/2)/1000,y=(f.sillMm+f.heightMm/2)/1000,area=f.widthMm*f.heightMm/1000000;
  const inner=returnOpeningFrame(project.room,f),direction=inner?new THREE.Vector3(...inner.normal):f.wall==='north'?new THREE.Vector3(0,0,1):f.wall==='south'?new THREE.Vector3(0,0,-1):f.wall==='west'?new THREE.Vector3(1,0,0):new THREE.Vector3(-1,0,0);
  const position=inner?new THREE.Vector3(...inner.position):f.wall==='north'?new THREE.Vector3(along,y,0):f.wall==='south'?new THREE.Vector3(along,y,room.z):f.wall==='west'?new THREE.Vector3(0,y,along):new THREE.Vector3(room.x,y,along);
  // Keep the sampling center just outside the aperture so it cannot illuminate
  // its own wall plane. The normal is always directed into the measured room.
  position.addScaledVector(direction,-.025);add(position,direction,area,evening?.22:1.5,evening?0xb1c5df:0xe8f3ff,'measured-window',f.id);
 }
 // The ceiling contributes a broad warm reflected-light field in every room.
 // This is not a virtual opening and doesn't add a priced lamp or any geometry.
 const notch=roomNotchRect(project.room),floorRects=notch?roomFloorRectangles(project.room):null,ceilingRect=floorRects?.slice().sort((a,b)=>b.w*b.d-a.w*a.d)[0];
 add(new THREE.Vector3(ceilingRect?(ceilingRect.x+ceilingRect.w*.52)/1000:room.x*.52,room.y-.015,ceilingRect?(ceilingRect.z+ceilingRect.d*.48)/1000:room.z*.48),new THREE.Vector3(0,-1,0),ceilingRect?floorRects.reduce((a,r)=>a+r.w*r.d,0)*.60/1e6:room.x*room.z*.60,evening?.72:windows.length?.34:.63,evening?0xffd7aa:0xfff1df,'ceiling-bounce');
 if(!windows.length){
  // For an unmeasured room the concept is lit like a studio, with gentle
  // wall bounce from the viewing side. No false daylight direction asserted.
  const px=camera.position.x,pz=camera.position.z,distances=[px,room.x-px,pz,room.z-pz],side=distances.indexOf(Math.min(...distances));
  const normal=[new THREE.Vector3(1,0,0),new THREE.Vector3(-1,0,0),new THREE.Vector3(0,0,1),new THREE.Vector3(0,0,-1)][side],position=[new THREE.Vector3(.02,room.y*.58,room.z*.50),new THREE.Vector3(room.x-.02,room.y*.58,room.z*.50),new THREE.Vector3(room.x*.50,room.y*.58,.02),new THREE.Vector3(room.x*.50,room.y*.58,room.z-.02)][side];
  if(notch){const run=roomWallRuns(project.room).map(r=>{const x=(r.x+r.dx*r.widthMm/2)/1000,z=(r.z+r.dz*r.widthMm/2)/1000;return {r,x,z,distance:Math.hypot(px-x,pz-z)};}).sort((a,b)=>a.distance-b.distance)[0];add(new THREE.Vector3(run.x+run.r.nx*.02,room.y*.58,run.z+run.r.nz*.02),new THREE.Vector3(run.r.nx,0,run.r.nz),room.y*run.r.widthMm*.55/1000,evening?.43:.40,evening?0xffdbb6:0xf3f1eb,'wall-bounce');}
  else add(position,normal,room.y*(side<2?room.z:room.x)*.55,evening?.43:.40,evening?0xffdbb6:0xf3f1eb,'wall-bounce');
 }
 return sources;
}
// A diffuse inspection studio source in FRONT of the actual selected cabinet,
// not an installed strip, measured daylight or new piece of hardware.
export function cabinetInspectionSources(project,focusId,operations,inspectId){
 const p=project.pieces.find(p=>p.id===focusId);if(!p)return [];
 const state=operations?.[focusId],front=p.interior?.front,inspect=inspectId===focusId||state?.door>0||state?.drawer>0||front==='glass'||front==='open';
 if(!inspect||!['wardrobe','tall','base','blind-corner-base','drawer','wall','shelving','sideboard','bedside','dresser','display','dressing-island','shoe-storage'].includes(p.type))return [];
 const swapped=(p.rotation||0)%180!==0,angle=(p.rotation||0)*Math.PI/180,normal=new THREE.Vector3(Math.sin(angle),0,Math.cos(angle)),baseY=(p.y??(p.type==='wall'?1450:0))/1000;
 const position=new THREE.Vector3((p.x+(swapped?p.d:p.w)/2)/1000,baseY+p.h*.58/1000,(p.z+(swapped?p.w:p.d)/2)/1000).addScaledVector(normal,p.d/2000+.65);
 return [{position,normal:normal.clone().negate(),area:Math.max(.05,p.w*p.h/1e6*.70),strength:.80,tint:new THREE.Color(0xfff2df),kind:'inspection-studio-fill',id:p.id}];
}
function installRoomIrradiance(scene,sources){
 const ps=[],ns=[],colors=[];for(let i=0;i<3;i++){const a=sources[i];ps.push(a?new THREE.Vector4(a.position.x,a.position.y,a.position.z,a.area):new THREE.Vector4(0,0,0,1));ns.push(a?new THREE.Vector4(a.normal.x,a.normal.y,a.normal.z,a.strength):new THREE.Vector4(0,1,0,0));colors.push(a?a.tint:new THREE.Color(0));}
 const materials=new Set(),restore=[];scene.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])if(m?.isMeshStandardMaterial)materials.add(m);});
 for(const m of materials){
  const previous=m.onBeforeCompile,previousKey=m.customProgramCacheKey,key=previousKey.call(m);restore.push(()=>{m.onBeforeCompile=previous;m.customProgramCacheKey=previousKey;m.needsUpdate=true;});
  m.onBeforeCompile=(shader,renderer)=>{
   previous.call(m,shader,renderer);
   shader.uniforms.elkaBouncePosition={value:ps};shader.uniforms.elkaBounceDirection={value:ns};shader.uniforms.elkaBounceColor={value:colors};
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vElkaRoomPosition;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvElkaRoomPosition=(modelMatrix*vec4(transformed,1.0)).xyz;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
    varying vec3 vElkaRoomPosition;uniform vec4 elkaBouncePosition[3],elkaBounceDirection[3];uniform vec3 elkaBounceColor[3];
    vec3 elkaDiffuseRoomLight(vec3 p,vec3 n){
     vec3 result=vec3(0.);for(int i=0;i<3;i++){
      vec3 delta=elkaBouncePosition[i].xyz-p;float d2=max(dot(delta,delta),.035);vec3 l=delta*inversesqrt(d2);float area=elkaBouncePosition[i].w;
      float sourceFacing=max(0.,dot(-l,elkaBounceDirection[i].xyz));
      // Area/distance falloff and softened Lambert response approximate
      // irradiance integrated over a broad emitter, not a sharp point source.
      float receiver=max(0.,(dot(n,l)+.16)/1.16);
      float power=min(1.35,elkaBounceDirection[i].w*receiver*sourceFacing*area/(d2+area*.31831));
      result+=elkaBounceColor[i]*power;
     }return result;
    }`).replace('#include <lights_fragment_end>','irradiance+=elkaDiffuseRoomLight(vElkaRoomPosition,inverseTransformDirection(geometryNormal,viewMatrix));\n#include <lights_fragment_end>');
  };
  m.customProgramCacheKey=()=>key+'|elka-room-irradiance-v1';m.needsUpdate=true;
 }
 return ()=>restore.forEach(fn=>fn());
}
// The actual canonical requested LED surface is always in the model geometry.
// For diffuse appearance only illuminate interior-facing surfaces when the
// opening is visible. Opaque stationary doors/drawers never emit faux light.
export function cabinetLightingVisible(piece,operations,inspectId){
 const plan=lightingPlan(piece);if(!plan?.segments.length)return false;const ip=interiorPlan(piece);if(!ip)return false;
 if(ip.config.front==='open'||ip.config.front==='glass')return true;
 const state=operations&&Object.hasOwn(operations,piece.id)?operations[piece.id]:null;
 if(inspectId===piece.id&&!state)return true;
 if(!state)return false;
 const motion=cabinetOperationPlan(piece,state).transforms;
 return Object.entries(motion).some(([part,t])=>/^door-/.test(part)&&((t.kind==='rotate'&&Math.abs(t.angleRadians)>.025)||(t.kind==='slide'&&Math.abs(t.dx)>8)));
}
// Aggregate each side's exact canonical segments into a bounded vertical diffuse
// line field. Segment gaps reduce the field strength; no extra physical mesh.
export function cabinetLedSources(piece){
 const plan=lightingPlan(piece);if(!plan?.segments.length)return [];
 const angle=(piece.rotation||0)*Math.PI/180,ca=Math.cos(angle),sa=Math.sin(angle),swap=piece.rotation%180!==0,tx=(piece.x+(swap?piece.d:piece.w)/2)/1000,tz=(piece.z+(swap?piece.w:piece.d)/2)/1000,Y=(piece.y??0)/1000;
 return ['left','right'].flatMap(side=>{const parts=plan.segments.filter(s=>s.side===side);if(!parts.length)return [];
  const first=parts[0],sign=side==='left'?1:-1,lo=Math.min(...parts.map(s=>s.y0)),hi=Math.max(...parts.map(s=>s.y1)),x=(first.x+sign*.08)/1000,z=first.z/1000,coverage=parts.reduce((n,s)=>n+s.y1-s.y0,0)/Math.max(1,hi-lo);
  return [{position:new THREE.Vector3(tx+x*ca+z*sa,Y+lo/1000,tz-x*sa+z*ca),normal:new THREE.Vector3(sign*ca,0,-sign*sa),y1:Y+hi/1000,coverage}];
 });
}
function interiorLedFace(face,piece){
 if(!face.part||!piece)return false;
 const a=(piece.rotation||0)*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),nx=face.n[0]*ca-face.n[2]*sa,nz=face.n[0]*sa+face.n[2]*ca,ny=face.n[1];
 if(face.part==='side-left')return nx>.9;
 if(face.part==='side-right')return nx<-.9;
 if(face.part==='top')return ny<-.9;
 if(face.part==='bottom')return ny>.9;
 if(face.part==='back')return nz>.9;
 if(face.part==='partition-vertical')return Math.abs(nx)>.9;
 return /^shelf-\d+(?:-left|-right)?$/.test(face.part);
}
function installCabinetLed(material,sources){
 const previous=material.onBeforeCompile,previousKey=material.customProgramCacheKey,key=previousKey.call(material),positions=[],directions=[];
 for(let i=0;i<2;i++){const s=sources[i];positions.push(s?new THREE.Vector4(s.position.x,s.position.y,s.position.z,s.y1):new THREE.Vector4(0,0,0,0));directions.push(s?new THREE.Vector4(s.normal.x,s.normal.y,s.normal.z,s.coverage):new THREE.Vector4(0,1,0,0));}
 material.onBeforeCompile=(shader,renderer)=>{
  previous.call(material,shader,renderer);shader.uniforms.elkaLedPosition={value:positions};shader.uniforms.elkaLedDirection={value:directions};shader.uniforms.elkaLedTint={value:new THREE.Color(0xffd49a)};
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vElkaLedPosition;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvElkaLedPosition=(modelMatrix*vec4(transformed,1.0)).xyz;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
   varying vec3 vElkaLedPosition;uniform vec4 elkaLedPosition[2],elkaLedDirection[2];uniform vec3 elkaLedTint;
   vec3 elkaCabinetDiffuse(vec3 p,vec3 n){float power=0.;for(int i=0;i<2;i++){
    vec3 source=elkaLedPosition[i].xyz;source.y=clamp(p.y,source.y,elkaLedPosition[i].w);
    vec3 delta=source-p;float d2=max(dot(delta,delta),.006);vec3 direction=delta*inversesqrt(d2);
    float inward=max(0.,dot(-direction,elkaLedDirection[i].xyz));float receiver=max(0.,dot(n,direction));
    power+=min(1.3,elkaLedDirection[i].w*.54*inward*receiver/(.10+d2));
    // The diffuser also scatters a soft warm reflection along its OWN gable.
    // This is a surface irradiance gradient, never a wider strip or extra part.
    float planeDistance=abs(dot(p-source,elkaLedDirection[i].xyz));
    float gableFacing=max(0.,dot(n,elkaLedDirection[i].xyz));
    float halo=(1.-smoothstep(.006,.070,length(delta)))*(1.-smoothstep(.002,.012,planeDistance));
    power+=elkaLedDirection[i].w*.95*gableFacing*halo;
   }return elkaLedTint*power;}
   `).replace('#include <lights_fragment_end>','irradiance+=elkaCabinetDiffuse(vElkaLedPosition,inverseTransformDirection(geometryNormal,viewMatrix));\n#include <lights_fragment_end>');
 };
 material.customProgramCacheKey=()=>key+'|elka-cabinet-led-v1';material.needsUpdate=true;
 return ()=>{material.onBeforeCompile=previous;material.customProgramCacheKey=previousKey;material.needsUpdate=true;};
}
// Grounding field derives from the actual downward-facing furniture mesh,
// not full rectangular catalogue footprints. No priced parts or lamps added.
export function groundingContactPlan(project,faces,operations={}){
 const grounded=new Set(),contacts=[],lowUndersides=[],pieces=new Map(project.pieces.map(p=>[p.id,p])),moved=new Map();
 for(const p of project.pieces)if(operations[p.id])moved.set(p.id,new Set(Object.keys(cabinetOperationPlan(p,operations[p.id]).transforms)));
 for(const f of faces){
  const p=pieces.get(f.id);if(!p||(p.y??(p.type==='wall'?1450:0))!==0||f.n?.[1]>=-.85||f.part?.startsWith('wardrobe-style-')||moved.get(f.id)?.has(f.part))continue;
  const ys=f.vs.map(v=>v[1]),lo=Math.min(...ys),hi=Math.max(...ys);
  if(lo<-.1||hi>420||hi-lo>18)continue;
  // Project actual polygon (triangles may repeat their final vertex).
  const polygon=f.vs.map(v=>[v[0],v[2]]).filter((v,i,a)=>!i||Math.hypot(v[0]-a[i-1][0],v[1]-a[i-1][1])>1e-6);
  if(polygon.length<3||polygon.some(([x,z])=>x<-.1||z<-.1||x>project.room.w+.1||z>project.room.d+.1))continue;
  let area=0;for(let i=0;i<polygon.length;i++){const a=polygon[i],b=polygon[(i+1)%polygon.length];area+=a[0]*b[1]-b[0]*a[1];}
  if(Math.abs(area)<32)continue;
  // Same winding allows overlapping cap triangles to union in a single
  // canvas path, avoiding dark accumulation per tessellation triangle.
  if(area<0)polygon.reverse();
  const item={id:f.id,part:f.part??null,heightMm:hi,polygon};
  if(hi<=40){contacts.push(item);grounded.add(f.id);}else lowUndersides.push(item);
 }
 return {contacts,underbody:lowUndersides.filter(f=>grounded.has(f.id)),groundedPieces:grounded.size};
}
function groundingMap(project,room,faces,operations){
 const plan=groundingContactPlan(project,faces,operations),pxPerM=Math.min(160,768/Math.max(room.x,room.z)),width=Math.max(32,Math.round(room.x*pxPerM)),height=Math.max(32,Math.round(room.z*pxPerM));
 if(!plan.contacts.length)return {canvas:null,plan,width,height};
 const cv=document.createElement('canvas');cv.width=width;cv.height=height;const c=cv.getContext('2d');
 if(!c)return {canvas:null,plan,width,height};
 c.fillStyle='black';c.fillRect(0,0,width,height);c.fillStyle='white';
 const layer=(items,blurMm,alpha)=>{
  if(!items.length)return;
  c.save();c.globalAlpha=alpha;c.shadowColor='white';c.shadowBlur=Math.max(1,blurMm*pxPerM/1000);c.beginPath();
  for(const item of items){const poly=item.polygon;c.moveTo(poly[0][0]/project.room.w*width,poly[0][1]/project.room.d*height);for(const [x,z] of poly.slice(1))c.lineTo(x/project.room.w*width,z/project.room.d*height);c.closePath();}
  c.fill();c.restore();
 };
 // A soft low-body envelope on the actual floor beneath supported furniture,
 // then broad and near contact from real feet/plinths. All radii are world mm.
 layer(plan.underbody.filter(f=>f.heightMm>180),150,.22);
 layer(plan.underbody.filter(f=>f.heightMm<=180),115,.34);
 layer(plan.contacts,95,.38);layer(plan.contacts,28,.68);
 const notch=roomNotchRect(project.room);if(notch){c.fillStyle='black';c.fillRect(notch.x/project.room.w*width,notch.z/project.room.d*height,notch.w/project.room.w*width,notch.d/project.room.d*height);}
 return {canvas:cv,plan,width,height};
}

// Render-only grain layout: derive an apparent material direction and phase
// from each real tagged timber part, not from global room coordinates. This
// is an illustrative finish appearance, never a veneer cutting/yield plan.
export function timberGrainLayout(project,faces){
 const pieces=new Map(project.pieces.map(p=>[p.id,p])),parts=new Map(),faceParts=new Map();
 const local=(v,ca,sa)=>[(v[0]*ca-v[2]*sa)/1000,v[1]/1000,(v[0]*sa+v[2]*ca)/1000];
 const phase=key=>{let n=2166136261;for(let i=0;i<key.length;i++)n=Math.imul(n^key.charCodeAt(i),16777619);return [(n>>>0)/4294967296,((Math.imul(n,2048144789)>>>0)/4294967296)];};
 for(const f of faces){
  const piece=pieces.get(f.id);if(f.material!==1||!piece||!f.part||f.part.startsWith('wardrobe-style-'))continue;
  const theta=f.theta??(piece.rotation||0)*Math.PI/180,key=f.id+'|'+f.part+'|'+theta;
  let data=parts.get(key);if(!data){data={ca:Math.cos(theta),sa:Math.sin(theta),min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity],phase:phase(f.id+'|'+f.part),part:f.part};parts.set(key,data);}
  for(const v of f.vs){const q=local(v,data.ca,data.sa);for(let k=0;k<3;k++){data.min[k]=Math.min(data.min[k],q[k]);data.max[k]=Math.max(data.max[k],q[k]);}}
  faceParts.set(f,data);
 }
 for(const d of parts.values()){
  const span=d.max.map((v,i)=>v-d.min[i]),name=d.part;
  // Grain follows actual cabinet door/gable height, elongated drawer/front
  // widths, and longest dimension of a horizontal shelf or tabletop. Posts
  // and legs retain vertical fibers. Other real pieces use their actual span.
  if(/^(door-\d+|blind-front|back|side-left|side-right|partition-vertical)$|^media-(panel|niche-back|niche-side-|slat-)|^cladding-(backing|slat-)|-(leg|post)-/.test(name))d.axis=1;
  else if(/^drawer-front-|^desk-drawer-front-|^console-drawer-\d+$|^vanity-drawer-\d+$|^media-base-\d+$/.test(name))d.axis=0;
  else if(/^(shelf-\d+(?:-left|-right)?|top|bottom)$|-(top|shelf)(-|$)/.test(name))d.axis=span[0]>=span[2]?0:2;
  else d.axis=span.indexOf(Math.max(...span));
 }
 const uv=(face,vertex)=>{
  const d=faceParts.get(face);if(!d)return null;
  const q=local(vertex,d.ca,d.sa).map((v,i)=>v-d.min[i]),n=local(face.n,d.ca,d.sa).map(Math.abs),normalAxis=n.indexOf(Math.max(...n)),plane=[0,1,2].filter(a=>a!==normalAxis),long=plane.includes(d.axis)?d.axis:plane[1],short=plane.find(a=>a!==long);
  // Texture's fibers run along V. A smaller V density and finer cross-grain
  // density create continuous long fibers, anchored to the moving part.
  // End faces receive a compact approximate texture, not claimed end grain.
  return [q[short]*2.1+d.phase[0],q[long]*(normalAxis===d.axis?2.1:.64)+d.phase[1]];
 };
 return {uv,parts:parts.size,faces:faceParts.size};
}

// Visual material profile for existing actual upholstered surfaces only.
// Fine local V15 texture tiles and a bounded dielectric cloth sheen; no
// vendor textile scale, performance, installed material or SKU is certified.
export function fabricSurfacePlan(piece,face){
 if(!piece||face?.material!==4||!['bed','platform-bed','sofa','sectional','lounge-chair','chair','bench'].includes(piece.type))return null;
 const part=String(face.part||'');if(/^(bed-bedding-|bed-mattress$|platform-mattress$|sofa-styling-|wardrobe-style-)/.test(part))return null;
 const texture=materialMapKey(4,piece,face.part),boucle=texture==='boucle';
 return {texture,density:boucle?6.4:9.2,roughness:boucle?.92:.87,bumpScale:boucle?.00078:.00052,sheen:boucle?.72:.58,sheenRoughness:boucle?.86:.70};
}
export function fabricSurfaceUV(piece,face,vertex,density){
 const a=(face.theta??(piece.rotation||0)*Math.PI/180),ca=Math.cos(a),sa=Math.sin(a),turned=piece.rotation===90||piece.rotation===270,tx=piece.x+(turned?piece.d:piece.w)/2,tz=piece.z+(turned?piece.w:piece.d)/2;
 const x=((vertex[0]-tx)*ca-(vertex[2]-tz)*sa)/1000,z=((vertex[0]-tx)*sa+(vertex[2]-tz)*ca)/1000,y=(vertex[1]-(piece.y??0))/1000,nx=face.n[0]*ca-face.n[2]*sa,nz=face.n[0]*sa+face.n[2]*ca;
 if(Math.abs(face.n[1])>.6)return [x*density,z*density];
 return [Math.abs(nx)>Math.abs(nz)?z*density:x*density,y*density];
}

// Render-only shell finish. The authored model, native mesh, measured gross
// apertures and room footprint stay untouched. Seal tiny display-only wall
// gaps so a bright environment cannot leak through visual corner joins.
export function roomJunctionFaces(project,faces){
 const runs=new Map(roomWallRuns(project.room).map(r=>[r.id,r]));let count=0;
 const actual=faces.map(f=>{
  if(f.id!=null||!f.part?.startsWith('room-wall-'))return f;
  const run=runs.get(f.part.slice('room-wall-'.length));if(!run)return f;count++;
  return {...f,vs:f.vs.map(([x,y,z])=>[x+run.nx,y===0?-2.5:y,z+run.nz])};
 });
 return {faces:actual,wallFaces:count};
}
// Illustrative floor boards use the same actual world-space 280mm pitch and
// 1250mm stagger rhythm as the native floor seam cues. No floor product,
// installed board size, machining or measured finish specification is claimed.
export const ROOM_FLOOR_PATTERN=Object.freeze({boardWidthMm:280,boardLengthMm:1250,tileWidthMm:1680,tileDepthMm:3750,columns:6,rows:3});
export function roomFloorJointOffsetMm(column){return 850+((column+1)%3+3)%3*330;}
export function roomFloorUV(vertex){return [vertex[0]/ROOM_FLOOR_PATTERN.tileWidthMm,1-vertex[2]/ROOM_FLOOR_PATTERN.tileDepthMm];}
function calibratedFloorSurface(){
 const key='room-floor-calibrated-v1';if(textureImages.has(key))return textureImages.get(key);
 const spec=ROOM_FLOOR_PATTERN,size=1024,cv=document.createElement('canvas');cv.width=cv.height=size;const c=cv.getContext('2d'),source=materialMapImage('floor')||surfaceImage(3),sw=source.naturalWidth||source.width,sh=source.naturalHeight||source.height,pw=size/spec.columns,pl=size/spec.rows;
 c.fillStyle='#efeeeb';c.fillRect(0,0,size,size);
 const cropStarts=[.13,.12,.47,.32,.30,.15],tones=[-.026,.018,-.008,.025,-.017,.012,.034,-.030,.014,-.006,.023,-.020,.006,-.016,.027,-.011,.019,-.023];
 // Draw full board images even at the tile boundaries. The rows repeat with
 // identical grain/phase at either edge, and all floor rectangles share UVs.
 for(let col=0;col<spec.columns;col++){
  const phase=(roomFloorJointOffsetMm(col)%spec.boardLengthMm)*size/spec.tileDepthMm;
  for(let row=-1;row<=spec.rows;row++){
   const k=(row%spec.rows+spec.rows)%spec.rows,id=col*spec.rows+k,y=phase+row*pl,x=col*pw,sourceCol=(col+k*2)%6,sx=sourceCol*sw/6+sw*.012,sy=cropStarts[sourceCol]*sh,cw=sw/6-sw*.024,ch=sh*.20;
   c.drawImage(source,sx,sy,cw,ch,x,y,pw+.5,pl+.5);
   const tone=tones[id];c.fillStyle=tone<0?'rgba(115,111,105,'+Math.abs(tone)+')':'rgba(255,255,255,'+tone+')';c.fillRect(x,y,pw+.5,pl+.5);
   c.fillStyle='rgba(110,102,90,.26)';c.fillRect(x,y,pw,1.15);
  }
 }
 c.fillStyle='rgba(100,93,84,.26)';for(let col=0;col<spec.columns;col++)c.fillRect(col*pw,0,1.15,size);
 textureImages.set(key,cv);return cv;
}
function calibratedFloorTexture(){const t=new THREE.CanvasTexture(calibratedFloorSurface());t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.needsUpdate=true;return t;}

// Directional brushed-metal concept finish, restricted to actual existing
// appliance allowance fronts and sink bowl/rim mesh. No supplier optical or
// metallurgy claim; local surface treatment only, no additional geometry.
export function brushedMetalSurfacePlan(piece,face){
 if(!piece||!face)return null;
 const name=face.part||'';
 const appliance=face.material===11&&((piece.type==='fridge'&&/^fridge-door-/.test(name))||(piece.type==='dishwasher'&&/^dishwasher-(front|fascia)$/.test(name)));
 const sink=face.material===6&&piece.type==='sink'&&/^sink-(rim-|bowl-)/.test(name);
 return appliance||sink?{direction:appliance?'vertical':'local-length',roughness:appliance?.37:.35,anisotropy:appliance?.30:.24,repeatAcrossMm:180,repeatAlongMm:720}:null;
}
export function brushedMetalUV(piece,face,vertex){
 const theta=(piece.rotation||0)*Math.PI/180,ca=Math.cos(theta),sa=Math.sin(theta),turned=piece.rotation===90||piece.rotation===270;
 const dx=vertex[0]-piece.x-(turned?piece.d:piece.w)/2,dz=vertex[2]-piece.z-(turned?piece.w:piece.d)/2,x=dx*ca-dz*sa,z=dx*sa+dz*ca,y=vertex[1]-(piece.y??0);
 const nx=face.n[0]*ca-face.n[2]*sa,nz=face.n[0]*sa+face.n[2]*ca,plan=brushedMetalSurfacePlan(piece,face);if(!plan)return null;
 if(plan.direction==='vertical'&&Math.abs(face.n[1])>.6)return [x/180,z/720];
 if(plan.direction==='vertical')return [(Math.abs(nx)>Math.abs(nz)?z:x)/180,y/720];
 // Map a flat sink rim/bottom along its local length. Side faces flow
 // horizontally along the actual wall of the bowl, and down its depth.
 if(Math.abs(face.n[1])>.6)return [z/180,x/720];
 return [y/180,(Math.abs(nx)>Math.abs(nz)?z:x)/720];
}
export function brushedMetalSample(u,v){
 const a=TAU*u,b=TAU*v,warp=.002*Math.sin(b*2)+.001*Math.sin(b*5+a*3);
 const fiber=.52*Math.sin(TAU*(u+warp)*53+.53*Math.sin(b))+.29*Math.sin(TAU*(u+warp)*91+1.6)+.19*Math.sin(TAU*(u+warp)*119-.4);
 const broad=.5*Math.sin(7*a+b)+.3*Math.cos(19*a-b*2)+.2*Math.sin(3*a);
 return {albedo:clamp(244+fiber*3+broad*1.2,224,255),roughness:clamp(219+fiber*9+broad*3,185,250)};
}
function brushedMetalTexture(role){
 const key='brushed-metal-concept-'+role;let cv=textureImages.get(key);
 if(!cv){const n=256;cv=document.createElement('canvas');cv.width=cv.height=n;const c=cv.getContext('2d'),im=c.createImageData(n,n);
  for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){const q=brushedMetalSample(x/n,y/n)[role];im.data[i]=im.data[i+1]=im.data[i+2]=q;im.data[i+3]=255;}
  c.putImageData(im,0,0);textureImages.set(key,cv);
 }
 const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=role==='albedo'?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=4;return t;
}

function addMeshes(scene,project,angle,resources,inspectId,room,fullWalls,operations,styledFurniture,detail,mirrorMap,glassOptics,glassRestores,ledRestores,ledDiagnostics,ledIllumination,mirrorPlanes=null,wardrobeDiagnostics,wardrobeStyling=true,glazingDiagnostics,groundingShadows=true,groundingDiagnostics,materialGrain=true,grainDiagnostics,tailoredUpholstery=true,quartzVeining=true,quartzDiagnostics,fabricSheen=true,fabricDiagnostics,fabricRestores=[],roomSurfaceFinish=false,roomSurfaceDiagnostics,glassPlanes=null,brushedMetal=true,metalDiagnostics={},metalRestores=[]){
 const metalPieces=new Set();let metalFaces=0;
 const fabricPieces=new Set(),fabricKinds={linen:0,boucle:0};let fabricFaces=0;
 const styledPieceIds=new Set(),styledGarments=new Set(),styledStacks=new Set(),glazedPieces=new Set(),glazedPanes=new Map();
 const groups=new Map(),tex=new Map(),roughTex=new Map(),pieceById=new Map(project.pieces.map(p=>[p.id,p])),contacts=[],windowLight=fullWalls&&(project.room.features||[]).some(f=>f.type==='window');
 const requested=project.pieces.filter(p=>(!detail||detail.faces.some(f=>f.id===p.id))&&lightingPlan(p)?.segments.length),visible=requested.filter(p=>cabinetLightingVisible(p,operations,inspectId)),lit=new Map((ledIllumination?visible.slice(0,6):[]).map(p=>[p.id,cabinetLedSources(p)]));
  Object.assign(ledDiagnostics,{requested:requested.length,visible:visible.length,illuminated:lit.size,mode:lit.size?'surface-lines+local-diffuse':requested.length?'surface-lines-only':'not-requested'});
 const quartzParts=quartzVeining&&!detail?quartzSlabParts(project):new Map(),quartzPieces=new Set();let quartzFaces=0;
 const floorFor=()=>{const key='room-floor-calibrated';if(!tex.has(key)){const t=calibratedFloorTexture();tex.set(key,t);resources.push(t);}return tex.get(key);};
 const quartzFor=role=>{const cacheKey='quartz-veined-'+role;if(!tex.has(cacheKey)){const t=quartzTexture(role);tex.set(cacheKey,t);resources.push(t);}return tex.get(cacheKey);};
 const mapFor=(kind,key=materialMapKey(kind))=>{const cacheKey=kind+'|'+(key||'procedural');if(!tex.has(cacheKey)){const t=texture(kind,key);tex.set(cacheKey,t);resources.push(t);}return tex.get(cacheKey);};
 const roughFor=(kind,key)=>{const cacheKey=kind+'|'+(key||'procedural');if(!roughTex.has(cacheKey)){const t=roughnessTexture(kind,key);roughTex.set(cacheKey,t);resources.push(t);}return roughTex.get(cacheKey);};
 const metalFor=role=>{const key='metal-brush-'+role;if(!tex.has(key)){const t=brushedMetalTexture(role);tex.set(key,t);resources.push(t);}return tex.get(key);};
 const materialFor=(f,kind,edge,mapKey,grip,ledSources,veinedQuartz,cloth,calibratedFloor,metal)=>{
  if(kind===16){const lightMaterial=new THREE.MeshBasicMaterial({color:0xfff0c5,toneMapped:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});resources.push(lightMaterial);return lightMaterial;}
  const map=metal?metalFor('albedo'):calibratedFloor?floorFor():veinedQuartz?quartzFor('albedo'):kind>0&&kind!==5&&kind!==6&&kind!==10&&kind!==12&&kind!==13&&kind!==14&&kind!==15?mapFor(kind,mapKey):null;
  const baseColor=new THREE.Color().setRGB(...f.c,THREE.SRGBColorSpace),c=baseColor.clone(),roughness=({1:.43,2:.25,3:.68,4:.84,5:.15,6:.27,7:.95,8:.24,9:.52,10:.07,11:.28,12:.16,13:.10,14:.69,15:.045})[kind]??.68;
  const customPane=kind===5?f.glazing:null;let clearPane=kind===5&&glassOptics&&!customPane;if(clearPane)c.lerp(new THREE.Color('#e2eae7'),.42);
  // Visual surface properties only. No hardware/finish SKU or manufacturing specification inferred.
  const Material=cloth||metal?THREE.MeshPhysicalMaterial:THREE.MeshStandardMaterial;
  const m=new Material({color:c,map,roughness:metal?.roughness??cloth?.roughness??customPane?.roughness??(clearPane?.095:roughness),roughnessMap:metal?metalFor('roughness'):veinedQuartz?quartzFor('rough'):[1,2,8].includes(kind)?roughFor(kind,mapKey):null,metalness:kind===15?1:kind===10?.91:kind===11?.72:kind===6?.65:kind===12?.12:0,transparent:kind===5||kind===13,opacity:kind===13?.17:kind===5?(customPane?.opacity??(clearPane?.14:.31)):1,depthWrite:kind!==5&&kind!==13,envMap:kind===15||kind===10?(mirrorMap||scene.environment):null,envMapIntensity:kind===15?1.65:kind===10?1.45:kind===5?(customPane?(customPane.treatment==='frosted'?.41:.55):(clearPane?.82:.55)):kind===11?.85:kind===12?.82:kind===13?.68:.55,bumpMap:veinedQuartz?mapFor(kind,mapKey):map,bumpScale:cloth?.bumpScale??(veinedQuartz?.00006:kind===4?.0016:kind===1?.00055:kind===3?(calibratedFloor?.00025:.0004):kind===2?.00012:0),vertexColors:true});
  if(metal){m.envMapIntensity*=.78;m.anisotropy=metal.anisotropy;m.anisotropyRotation=Math.PI/2;}
  if(cloth){m.sheen=cloth.sheen;m.sheenRoughness=cloth.sheenRoughness;m.sheenColor.copy(baseColor).lerp(new THREE.Color('#e9e1d4'),.16).multiplyScalar(.72);}
  if(clearPane)glassRestores.push(()=>{clearPane=false;m.opacity=.31;m.roughness=.15;m.color.copy(baseColor);m.envMapIntensity=.55;m.needsUpdate=true;});
  if(edge){
   // Millimetre-scaled shading cue, not a manufactured bevel or hardware part.
   m.onBeforeCompile=shader=>{shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aPanelEdge; varying vec4 vPanelEdge;').replace('#include <begin_vertex>','#include <begin_vertex>\nvPanelEdge=aPanelEdge;');
    const cue=kind===5?'float pf=smoothstep(15.0,23.0,elkaEdge);diffuseColor.rgb=mix(vec3(.045,.035,.026),diffuseColor.rgb,pf);diffuseColor.a=mix(.92,'+(customPane?customPane.opacity.toFixed(3):'.30')+',pf);':'float seam=1.0-smoothstep(0.4,3.0,elkaEdge);float bevelLight=(1.0-smoothstep(3.0,5.5,elkaEdge))*smoothstep(0.5,2.5,elkaEdge);float topSide=step(vPanelEdge.w-vPanelEdge.y,min(vPanelEdge.x,vPanelEdge.z-vPanelEdge.x));diffuseColor.rgb*=1.0-.36*seam+.11*bevelLight*topSide;';
    const gripCue=grip===1?'float gx=abs(vPanelEdge.x-vPanelEdge.z*.5), gy=abs(vPanelEdge.y-(vPanelEdge.w-min(28.0,vPanelEdge.w*.15)));float sx=min(85.0,vPanelEdge.z*.27),sy=4.0;':grip===2||grip===3?'float gx=abs(vPanelEdge.x-'+(grip===2?'(vPanelEdge.z-min(34.0,vPanelEdge.z*.12))':'min(34.0,vPanelEdge.z*.12)')+'), gy=abs(vPanelEdge.y-vPanelEdge.w*.56);float sx=5.0,sy=min(86.0,vPanelEdge.w*.16);':'';
    const gripShade=gripCue?gripCue+' float gp=(1.0-smoothstep(sx-1.0,sx+1.0,gx))*(1.0-smoothstep(sy-1.0,sy+1.0,gy));float rim=(1.0-smoothstep(sx+1.0,sx+3.0,gx))*(1.0-smoothstep(sy+1.0,sy+3.0,gy));diffuseColor.rgb*=1.0-.59*gp+.16*max(0.0,rim-gp);':'';
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vPanelEdge;').replace('#include <color_fragment>','#include <color_fragment>\nfloat elkaEdge=min(min(vPanelEdge.x,vPanelEdge.y),min(vPanelEdge.z-vPanelEdge.x,vPanelEdge.w-vPanelEdge.y)); '+cue+gripShade);
    if(clearPane)shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>','float grazing=1.0-clamp(abs(dot(geometryNormal,geometryViewDir)),0.0,1.0);diffuseColor.a=mix(.94,.105+.255*grazing*grazing*grazing,pf);\n#include <lights_fragment_end>');
   };
   m.customProgramCacheKey=()=> kind===5?(customPane?'elka-glazing-'+customPane.profile:clearPane?'elka-clear-glass-v2':'elka-glass-frame-v1'):'elka-panel-edge-v3-'+(grip||0);
  }
  if(ledSources?.length)ledRestores.push(installCabinetLed(m,ledSources));
  resources.push(m);return m;
 };
 const rawFaces=detail?.faces??geometry(project,null,angle,{inspectId,fullWalls,operations,styledFurniture,wardrobeStyling,tailoredUpholstery}),junction=roomSurfaceFinish&&!detail?roomJunctionFaces(project,rawFaces):null,actualFaces=junction?.faces??rawFaces;let floorFaces=0;
 const grain=materialGrain&&!detail?timberGrainLayout(project,actualFaces):null;
 if(grainDiagnostics&&grain)Object.assign(grainDiagnostics,{mode:'part-local-fibers',parts:grain.parts,faces:grain.faces});
 for(const f of actualFaces){
  if(!f.vs?.every(v=>v.every(Number.isFinite)))continue;
  if(f.part?.startsWith('wardrobe-style-')){styledPieceIds.add(f.id);if(f.part.startsWith('wardrobe-style-garment-'))styledGarments.add(f.id+'|'+f.part);if(f.part.startsWith('wardrobe-style-folded-'))styledStacks.add(f.id+'|'+f.part);}
  if(f.material===5&&f.glazing){glazedPieces.add(f.id);glazedPanes.set(f.id+'|'+f.part,f.glazing.profile);}
  const fixture=f.id!==null&&f.id!==undefined;
  if(!fixture&&f.material===0&&f.vs.every(v=>v[1]<=0&&v[1]>-20))continue;
  const kind=!fixture&&f.material===0?7:f.material,calibratedFloor=!!junction&&!fixture&&kind===3&&f.n[1]>.99;if(calibratedFloor)floorFaces++;
  // Separate translucent pieces so Three can sort overlapping glass panels by their own bounds.
  const wallCast=/^site-column-/.test(f.part||'')||(windowLight&&kind!==13&&/^(room-wall-|site-window-|site-door-)/.test(f.part||'')),piece=pieceById.get(f.id),mapKey=materialMapKey(kind,piece,f.part);
  const metal=brushedMetal&&!detail?brushedMetalSurfacePlan(piece,f):null;if(metal){metalPieces.add(f.id);metalFaces++;}
  const cloth=fabricSheen&&!detail?fabricSurfacePlan(piece,f):null;if(cloth){fabricPieces.add(f.id);fabricFaces++;fabricKinds[cloth.texture]++;}
  const veinedQuartz=kind===2&&quartzParts.get(f.id)?.has(f.part);if(veinedQuartz){quartzPieces.add(f.id);quartzFaces++;}
  const loaded=!!materialMapImage(mapKey),ledSources=lit.has(f.id)&&interiorLedFace(f,piece)?lit.get(f.id):null;
  const mirrorTheta=f.theta??(piece?.rotation||0)*Math.PI/180,mirrorNormal=new THREE.Vector3(Math.sin(mirrorTheta),0,Math.cos(mirrorTheta)),mirrorFront=!!mirrorPlanes&&(kind===10||kind===15)&&new THREE.Vector3(...f.n).dot(mirrorNormal)>.999,glassFront=!!glassPlanes&&kind===5&&!f.glazing&&f.edge&&new THREE.Vector3(...f.n).dot(mirrorNormal)>.999;
  const key=(fixture?'f':'r')+'|'+kind+'|'+f.c.join(',')+((kind===5||kind===13)?'|'+f.id+'|'+(f.part||''):'')+(wallCast?'|aperture-wall':'')+(f.edge?'|panel-edge':'')+'|'+(mapKey||'procedural')+(veinedQuartz?'|veined-quartz':'')+(cloth?'|cloth-'+cloth.texture:'')+(metal?'|brushed-metal-'+metal.direction:'')+(calibratedFloor?'|room-floor-calibrated':'')+'|'+(f.grip||0)+(ledSources?'|led:'+f.id:'')+(mirrorFront?'|mirror-plane:'+f.id+'|'+f.part:'');
  let g=groups.get(key);if(!g){g={pos:[],norm:[],uv:[],shade:[],edges:f.edge?[]:null,cloth,metal,kind,mapKey,legacyUV:cloth||metal?[]:null,casts:(fixture&&kind!==5&&kind!==13&&kind!==16)||wallCast,mirror:mirrorFront?{normal:mirrorNormal,point:new THREE.Vector3(...f.vs[0].map(v=>v/1000)),id:f.id,part:f.part}:null,mat:materialFor(f,kind,!!f.edge,mapKey,f.grip||0,ledSources,veinedQuartz,cloth,calibratedFloor,metal)};groups.set(key,g);}
  if(glassFront)g.glass={normal:mirrorNormal,point:new THREE.Vector3(...f.vs[0].map(v=>v/1000)),corners:f.vs.map(v=>new THREE.Vector3(...v.map(x=>x/1000))),id:f.id,part:f.part};
  const n=new THREE.Vector3(...f.n).normalize(),a=new THREE.Vector3(...f.vs[0]),b=new THREE.Vector3(...f.vs[1]),c=new THREE.Vector3(...f.vs[2]),cross=b.sub(a).cross(c.sub(a));
  const indices=cross.dot(n)>=0?[0,1,2,0,2,3]:[0,2,1,0,3,2];
  for(const i of indices){
    const v=f.vs[i];if(!v)continue;const [x,y,z]=v.map(q=>q/1000);g.pos.push(x,y,z);g.norm.push(...(f.vn?.[i]??[n.x,n.y,n.z]));
    // Local cabinet orientation prevents grain running the wrong way after a 90° rotation.
    const theta=f.theta??(piece?.rotation||0)*Math.PI/180,ca=Math.cos(theta),sa=Math.sin(theta),lx=x*ca-z*sa,lz=x*sa+z*ca,lnx=n.x*ca-n.z*sa,lnz=n.x*sa+n.z*ca;
    const density=loaded&&kind===4?3.2:loaded&&kind===7?1.0:1.25,verticalDensity=loaded&&kind===4?3.2:loaded&&kind===7?1.0:.62;
    const grainUV=grain?.uv(f,v);
    if(calibratedFloor)g.uv.push(...roomFloorUV(v));
    else if(metal){g.uv.push(...brushedMetalUV(piece,f,v));if(Math.abs(n.y)>.6)g.legacyUV.push(lx*1.2,lz*1.2);else if(Math.abs(lnx)>Math.abs(lnz))g.legacyUV.push(lz*density,y*verticalDensity);else g.legacyUV.push(lx*density,y*verticalDensity);}
    else if(cloth){g.uv.push(...fabricSurfaceUV(piece,f,v,cloth.density));if(Math.abs(n.y)>.6)g.legacyUV.push(lx*density,lz*density);else if(Math.abs(lnx)>Math.abs(lnz))g.legacyUV.push(lz*density,y*verticalDensity);else g.legacyUV.push(lx*density,y*verticalDensity);}
    else if(veinedQuartz)g.uv.push(...quartzSlabUV(piece,f,v));
    else if(grainUV)g.uv.push(...grainUV);
    else if(Math.abs(n.y)>.6)g.uv.push(lx*(kind===3?.95:kind===4?density:1.2),lz*(kind===3?.40:kind===4?density:1.2));else if(Math.abs(lnx)>Math.abs(lnz))g.uv.push(lz*density,y*verticalDensity);else g.uv.push(lx*density,y*verticalDensity);
    // A restrained baked room-corner ambient gradient helps surfaces meet the room naturally.
    // All coordinates are from actual geometry; no additional physical parts.
    const floorAO=clamp(y/.30,0,1),wallAO=clamp(Math.min(x,room.x-x,z,room.z-z)/.32,0,1);
    let shade=fixture?(.92+.08*floorAO):kind===7?(.88+.07*floorAO+.05*wallAO):1;
    g.shade.push(shade,shade,shade);if(g.edges)g.edges.push(...f.edge[i]);
  }
  // Derive soft contact footprints from actual low downward-facing geometry (legs, plinths, cabinet bottoms).
  if(fixture&&n.y<-.85&&f.vs.every(v=>v[1]>=-.1&&v[1]<=40)){
   const xs=f.vs.map(v=>v[0]/1000),zs=f.vs.map(v=>v[2]/1000),minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
   if(maxX-minX>.012&&maxZ-minZ>.012)contacts.push({minX,maxX,minZ,maxZ});
  }
 }
 if(roomSurfaceDiagnostics&&junction)Object.assign(roomSurfaceDiagnostics,{mode:'measured-junctions+calibrated-floor',wallFaces:junction.wallFaces,floorFaces,boardWidthMm:ROOM_FLOOR_PATTERN.boardWidthMm,boardLengthMm:ROOM_FLOOR_PATTERN.boardLengthMm});
 if(metalDiagnostics)Object.assign(metalDiagnostics,{mode:metalFaces?'directional-brushed-metal':'not-applicable',pieces:metalPieces.size,faces:metalFaces});
 if(fabricDiagnostics)Object.assign(fabricDiagnostics,{mode:fabricFaces?'scaled-cloth-sheen':'not-applicable',pieces:fabricPieces.size,faces:fabricFaces,...fabricKinds});
 if(quartzDiagnostics)Object.assign(quartzDiagnostics,{mode:quartzPieces.size?'continuous-local-quartz':'not-applicable',pieces:quartzPieces.size,faces:quartzFaces});
 Object.assign(wardrobeDiagnostics,{pieces:styledPieceIds.size,garments:styledGarments.size,foldedStacks:styledStacks.size});
 if(glazingDiagnostics)Object.assign(glazingDiagnostics,{pieces:glazedPieces.size,panes:glazedPanes.size,bronzeSmoked:[...glazedPanes.values()].filter(p=>p==='bronze-smoked').length,softFrosted:[...glazedPanes.values()].filter(p=>p==='soft-frosted').length});
 for(const g of groups.values()){
  if(!g.pos.length)continue;const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(g.pos,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(g.norm,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(g.uv,2));geo.setAttribute('color',new THREE.Float32BufferAttribute(g.shade,3));if(g.edges)geo.setAttribute('aPanelEdge',new THREE.Float32BufferAttribute(g.edges,4));resources.push(geo);
  const mesh=new THREE.Mesh(geo,g.mat);mesh.castShadow=!!g.casts;mesh.receiveShadow=true;scene.add(mesh);
  if(g.metal)metalRestores.push(()=>{const map=g.kind===11?mapFor(11,g.mapKey):null,old=new THREE.MeshStandardMaterial({color:g.mat.color,map,bumpMap:map,bumpScale:0,roughness:g.kind===11?.28:.27,metalness:g.kind===11?.72:.65,vertexColors:true,envMapIntensity:g.kind===11?.85:.55});resources.push(old);mesh.material=old;geo.setAttribute('uv',new THREE.Float32BufferAttribute(g.legacyUV,2));});
  if(g.cloth)fabricRestores.push(()=>{const old=new THREE.MeshStandardMaterial({color:g.mat.color,map:g.mat.map,bumpMap:g.mat.bumpMap,bumpScale:.0016,roughness:.84,metalness:0,vertexColors:true,envMapIntensity:.55});resources.push(old);mesh.material=old;geo.setAttribute('uv',new THREE.Float32BufferAttribute(g.legacyUV,2));});
  if(g.mirror)mirrorPlanes.push({...g.mirror,mesh});if(g.glass)glassPlanes.push({...g.glass,mesh});
 }
 if(!detail&&groundingShadows){
  const result=groundingMap(project,room,actualFaces,operations||{});
  Object.assign(groundingDiagnostics??{},{mode:result.canvas?'geometry-polygons':'no-grounded-contacts',contactFaces:result.plan.contacts.length,underbodyFaces:result.plan.underbody.length,groundedPieces:result.plan.groundedPieces,mapWidth:result.width,mapHeight:result.height});
  if(result.canvas){const map=new THREE.CanvasTexture(result.canvas),mat=new THREE.MeshBasicMaterial({color:0x3c3027,alphaMap:map,transparent:true,opacity:.65,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});map.flipY=true;resources.push(map,mat);
   const notch=roomNotchRect(project.room);
   if(notch){for(const a of roomFloorRectangles(project.room)){const geo=new THREE.PlaneGeometry(a.w/1000,a.d/1000),uv=geo.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,(a.x+uv.getX(i)*a.w)/project.room.w,1-(a.z+(1-uv.getY(i))*a.d)/project.room.d);resources.push(geo);const ground=new THREE.Mesh(geo,mat);ground.rotation.x=-Math.PI/2;ground.position.set((a.x+a.w/2)/1000,.004,(a.z+a.d/2)/1000);ground.renderOrder=3;scene.add(ground);}}
   else{const geo=new THREE.PlaneGeometry(room.x,room.z);resources.push(geo);const ground=new THREE.Mesh(geo,mat);ground.rotation.x=-Math.PI/2;ground.position.set(room.x/2,.004,room.z/2);ground.renderOrder=3;scene.add(ground);}
  }
 }else if(contacts.length&&!detail&&!roomNotchRect(project.room)){
  // One room-space ambient contact map; shadows follow actual low mesh faces, not
  // a cabinet's broad bounding rectangle. This also receives layered rug styling.
  const cv=document.createElement('canvas');cv.width=512;cv.height=512;const c=cv.getContext('2d');
  c.fillStyle='black';c.fillRect(0,0,512,512);c.fillStyle='rgb(128,128,128)';c.shadowColor='white';c.shadowBlur=13;
  for(const q of contacts){const x=q.minX/room.x*512,z=q.minZ/room.z*512,w=(q.maxX-q.minX)/room.x*512,d=(q.maxZ-q.minZ)/room.z*512;c.fillRect(x,z,w,d);}
  const geo=new THREE.PlaneGeometry(room.x,room.z),map=new THREE.CanvasTexture(cv),mat=new THREE.MeshBasicMaterial({color:0x3c3027,alphaMap:map,transparent:true,opacity:.34,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  map.flipY=true;resources.push(geo,map,mat);const ground=new THREE.Mesh(geo,mat);ground.rotation.x=-Math.PI/2;ground.position.set(room.x/2,.004,room.z/2);ground.renderOrder=3;scene.add(ground);
 }
 return mapFor(7);
}
// One actual planar, oblique-clipped camera pass per visible mirror, limited
// to two targets. No recursive reflections, ray tracing or optical certification.
// Additional/hidden mirrors and any failed pass retain the studio example.
// Bounded true local planar reflection on one visible clear standard glass
// leaf. The actual pane remains translucent; no new mesh, fake room image,
// recursive bounce, supplier optical specification or exterior is invented.
export function clearGlassReflectionEligible(piece){
 const plan=piece?interiorPlan(piece):null;return !!plan&&!plan.issues?.length&&plan.config.front==='glass'&&(!piece.glazingProfile||piece.glazingProfile==='standard');
}
export function glassReflectionBlend(opacity,cosine,mask=1){
 const a=clamp(opacity,0,1),g=1-clamp(Math.abs(cosine),0,1),r=clamp(mask,0,1)*(.075+.205*g*g*g);
 return {reflection:r,opacity:a+r*(1-a)};
}
function installGlassReflection(material,target,matrix,normal){
 const previous=material.onBeforeCompile,key=material.customProgramCacheKey,keyValue=key.call(material);
 material.onBeforeCompile=shader=>{
  previous.call(material,shader);
  shader.uniforms.elkaGlassReflection={value:target.texture};shader.uniforms.elkaGlassReflectionMatrix={value:matrix};shader.uniforms.elkaGlassPlaneNormal={value:normal};
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform mat4 elkaGlassReflectionMatrix;varying vec4 vElkaGlassReflection;').replace('#include <begin_vertex>','#include <begin_vertex>\nvElkaGlassReflection=elkaGlassReflectionMatrix*modelMatrix*vec4(transformed,1.0);');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D elkaGlassReflection;uniform vec3 elkaGlassPlaneNormal;varying vec4 vElkaGlassReflection;').replace('#include <opaque_fragment>',`
   vec2 elkaReflectionUV=vElkaGlassReflection.xy/max(vElkaGlassReflection.w,.0001)*.5+.5;
   float elkaReflectionInside=step(0.0001,vElkaGlassReflection.w)*step(0.0,elkaReflectionUV.x)*step(elkaReflectionUV.x,1.0)*step(0.0,elkaReflectionUV.y)*step(elkaReflectionUV.y,1.0);
   float elkaFront=step(.995,dot(inverseTransformDirection(geometryNormal,viewMatrix),elkaGlassPlaneNormal));
   float elkaGrazing=1.0-clamp(abs(dot(geometryNormal,geometryViewDir)),0.0,1.0);
   float elkaReflectionWeight=elkaReflectionInside*elkaFront*pf*(.075+.205*elkaGrazing*elkaGrazing*elkaGrazing);
   vec3 elkaReflected=texture2D(elkaGlassReflection,clamp(elkaReflectionUV,vec2(.001),vec2(.999))).rgb;
   float elkaA=diffuseColor.a,elkaCombined=elkaA+elkaReflectionWeight*(1.0-elkaA);
   outgoingLight=(outgoingLight*elkaA*(1.0-elkaReflectionWeight)+elkaReflected*elkaReflectionWeight)/max(elkaCombined,.001);
   diffuseColor.a=elkaCombined;
   #include <opaque_fragment>`);
 };
 material.customProgramCacheKey=()=>keyValue+'|elka-actual-clear-glass-planar-v1';material.needsUpdate=true;
 return ()=>{material.onBeforeCompile=previous;material.customProgramCacheKey=key;material.needsUpdate=true;};
}
export function sameClearGlassPlane(a,b){
 const n=new THREE.Vector3(...a.normal).normalize(),q=new THREE.Vector3(...b.normal).normalize(),offset=new THREE.Vector3(...b.point).sub(new THREE.Vector3(...a.point));return n.dot(q)>1-1e-7&&Math.abs(offset.dot(n))<=.001;
}
function reflectClearCabinetGlass(renderer,scene,cam,planes,resources,width,height,restores,diagnostics){
 const gl=renderer.getContext();Object.assign(diagnostics,{visible:0,rendered:0,maxTargets:1,mode:'ordinary-clear'});
 if(!cam.isPerspectiveCamera||!planes.length||!gl.getExtension('EXT_color_buffer_float'))return;
 cam.updateMatrixWorld();scene.updateMatrixWorld(true);
 const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)),opaque=scene.children.filter(m=>m.isMesh&&m.visible&&!m.material?.transparent),ray=new THREE.Raycaster();
 const visible=planes.filter(p=>{p.mesh.geometry.computeBoundingSphere();return cam.position.clone().sub(p.point).dot(p.normal)>.04&&frustum.intersectsSphere(p.mesh.geometry.boundingSphere);}).map(p=>{const center=p.corners.reduce((s,v)=>s.add(v),new THREE.Vector3()).multiplyScalar(1/p.corners.length),dist=cam.position.distanceTo(center);return {...p,center,area:p.mesh.geometry.boundingSphere.radius**2/Math.max(.1,dist*dist)};}).filter(p=>p.area>.0004).sort((a,b)=>b.area-a.area).slice(0,6).filter(p=>{
  // Real visible samples from actual front face, no look-through opaque panel.
  const samples=[p.center,...p.corners.map(c=>p.center.clone().lerp(c,.55))];
  return samples.some(v=>{const delta=v.clone().sub(cam.position);ray.set(cam.position,delta.clone().normalize());ray.near=.015;ray.far=Math.max(.016,delta.length()-.012);return !ray.intersectObjects(opaque,false).length;});
 });
 diagnostics.visible=visible.length;if(!visible.length)return;
 const p=visible[0],planeInfo=v=>({normal:v.normal.toArray(),point:v.point.toArray()}),siblings=visible.filter(v=>sameClearGlassPlane(planeInfo(p),planeInfo(v))).slice(0,4),prior=renderer.getRenderTarget(),originalVisibility=new Map(siblings.map(v=>[v.mesh,v.mesh.visible]));
 try{
  const virtual=cam.clone(),normal=p.normal.clone().normalize(),point=p.point;
  virtual.position.copy(cam.position.clone().sub(point).reflect(normal).add(point));
  const direction=cam.getWorldDirection(new THREE.Vector3()).reflect(normal),up=new THREE.Vector3(0,1,0).applyQuaternion(cam.quaternion).reflect(normal);
  virtual.up.copy(up);virtual.lookAt(virtual.position.clone().add(direction));virtual.updateMatrixWorld();virtual.projectionMatrix.copy(cam.projectionMatrix);
  const clip=new THREE.Plane().setFromNormalAndCoplanarPoint(normal,point).applyMatrix4(virtual.matrixWorldInverse),cp=new THREE.Vector4(clip.normal.x,clip.normal.y,clip.normal.z,clip.constant),m=virtual.projectionMatrix.elements,q=new THREE.Vector4((Math.sign(cp.x)+m[8])/m[0],(Math.sign(cp.y)+m[9])/m[5],-1,(1+m[10])/m[14]),den=cp.dot(q);
  if(!Number.isFinite(den)||Math.abs(den)<1e-5)return;
  cp.multiplyScalar(2/den);m[2]=cp.x;m[6]=cp.y;m[10]=cp.z+1-.0015;m[14]=cp.w;virtual.projectionMatrixInverse.copy(virtual.projectionMatrix).invert();
  const tw=Math.min(width,width>=1000?480:384),th=Math.max(80,Math.round(tw*height/width)),target=new THREE.WebGLRenderTarget(tw,th,{type:THREE.HalfFloatType,depthBuffer:true,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});resources.push(target);
  const matrix=new THREE.Matrix4().multiplyMatrices(virtual.projectionMatrix,virtual.matrixWorldInverse);
  for(const v of siblings)v.mesh.visible=false;renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,virtual);
  if(gl.getError()!==gl.NO_ERROR)throw Error('Clear glass reflection framebuffer unavailable');
  for(const v of siblings)restores.push(installGlassReflection(v.mesh.material,target,matrix,normal));
  Object.assign(diagnostics,{rendered:1,mode:'scene-planar-clear',pieceId:p.id,part:p.part,paneCount:siblings.length,panes:siblings.map(v=>({pieceId:v.id,part:v.part})),targetWidth:tw,targetHeight:th});
 }catch{diagnostics.mode='ordinary-clear';}
 finally{for(const [mesh,visibility] of originalVisibility)mesh.visible=visibility;renderer.setRenderTarget(prior);}
}

function reflectPlanarMirrors(renderer,scene,cam,planes,resources,width,height,restores,diagnostics){
 const gl=renderer.getContext(),maxTargets=2;
 cam.updateMatrixWorld();const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
 scene.updateMatrixWorld(true);const potential=planes.filter(p=>{p.mesh.geometry.computeBoundingSphere();const sphere=p.mesh.geometry.boundingSphere;return cam.position.clone().sub(p.point).dot(p.normal)>.04&&frustum.intersectsSphere(sphere);}).map(p=>{const sphere=p.mesh.geometry.boundingSphere,dist=cam.position.distanceTo(sphere.center);return {...p,area:sphere.radius*sphere.radius/Math.max(.1,dist*dist)};}).filter(p=>p.area>.0004).sort((a,b)=>b.area-a.area).slice(0,6);
 // Verify at least one actual exposed mirror point, rather than claiming
 // reflection for a front plane fully hidden behind an opaque cabinet.
 const opaque=scene.children.filter(m=>m.isMesh&&m.visible&&!m.material?.transparent),ray=new THREE.Raycaster();
 const visible=potential.filter(p=>{
  const pos=p.mesh.geometry.attributes.position,center=p.mesh.geometry.boundingSphere.center,pts=[center];
  for(const i of [0,Math.floor(pos.count*.25),Math.floor(pos.count*.5),Math.floor(pos.count*.75)]){const v=new THREE.Vector3().fromBufferAttribute(pos,i);pts.push(center.clone().lerp(v,.55));}
  return pts.some(v=>{const delta=v.clone().sub(cam.position);ray.set(cam.position,delta.clone().normalize());ray.near=.015;ray.far=delta.length()+.015;return ray.intersectObjects(opaque,false)[0]?.object===p.mesh;});
 });
 Object.assign(diagnostics,{visible:visible.length,rendered:0,maxTargets,mode:'studio-example'});
 if(!cam.isPerspectiveCamera||!visible.length||!gl.getExtension('EXT_color_buffer_float'))return;
 const prior=renderer.getRenderTarget(),originals=new Map(planes.map(p=>[p.mesh,p.mesh.material])),applied=new Map(),auto=renderer.shadowMap.autoUpdate;
 try{
  for(const p of visible.slice(0,maxTargets)){
   let target=null,mat=null;
   try{
    for(const [m,original] of originals)m.material=original;
    const virtual=cam.clone(),normal=p.normal.clone().normalize(),point=p.point;
    virtual.position.copy(cam.position.clone().sub(point).reflect(normal).add(point));
    const direction=cam.getWorldDirection(new THREE.Vector3()).reflect(normal),up=new THREE.Vector3(0,1,0).applyQuaternion(cam.quaternion).reflect(normal);
    virtual.up.copy(up);virtual.lookAt(virtual.position.clone().add(direction));virtual.updateMatrixWorld();
    virtual.projectionMatrix.copy(cam.projectionMatrix);
    // Clip away surfaces behind the actual mirror plane. Thus a reflected
    // camera outside a wall is not a fictitious exterior room viewpoint.
    const clip=new THREE.Plane().setFromNormalAndCoplanarPoint(normal,point).applyMatrix4(virtual.matrixWorldInverse),cp=new THREE.Vector4(clip.normal.x,clip.normal.y,clip.normal.z,clip.constant),m=virtual.projectionMatrix.elements,q=new THREE.Vector4((Math.sign(cp.x)+m[8])/m[0],(Math.sign(cp.y)+m[9])/m[5],-1,(1+m[10])/m[14]),den=cp.dot(q);
    if(!Number.isFinite(den)||Math.abs(den)<1e-5)continue;
    cp.multiplyScalar(2/den);m[2]=cp.x;m[6]=cp.y;m[10]=cp.z+1-.0015;m[14]=cp.w;virtual.projectionMatrixInverse.copy(virtual.projectionMatrix).invert();
    const tw=Math.min(width,width>=1000?800:640),th=Math.max(80,Math.round(tw*height/width));
    diagnostics.targetWidth=tw;diagnostics.targetHeight=th;target=new THREE.WebGLRenderTarget(tw,th,{type:THREE.HalfFloatType,depthBuffer:true,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});resources.push(target);
    const matrix=new THREE.Matrix4().multiplyMatrices(virtual.projectionMatrix,virtual.matrixWorldInverse);
    p.mesh.visible=false;renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,virtual);
    if(gl.getError()!==gl.NO_ERROR)throw Error('Planar reflection framebuffer unavailable');
    mat=new THREE.ShaderMaterial({uniforms:{tReflection:{value:target.texture},reflectionMatrix:{value:matrix}},vertexShader:`uniform mat4 reflectionMatrix;varying vec4 mirrorUV;void main(){vec4 world=modelMatrix*vec4(position,1.);mirrorUV=reflectionMatrix*world;gl_Position=projectionMatrix*viewMatrix*world;}`,fragmentShader:`uniform sampler2D tReflection;varying vec4 mirrorUV;void main(){vec2 uv=mirrorUV.xy/mirrorUV.w*.5+.5;vec3 reflected=texture2D(tReflection,clamp(uv,vec2(.001),vec2(.999))).rgb;gl_FragColor=vec4(reflected*.91+vec3(.022),1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`});resources.push(mat);applied.set(p.mesh,mat);diagnostics.rendered++;
   }catch(e){/* A single failed target does not erase the normal enhanced image. */}
   finally{p.mesh.visible=true;renderer.setRenderTarget(prior);}
  }
 }finally{renderer.shadowMap.autoUpdate=auto;renderer.setRenderTarget(prior);for(const [mesh,original] of originals){mesh.material=applied.get(mesh)??original;if(applied.has(mesh))restores.push(()=>{mesh.material=original;});}}
 if(diagnostics.rendered)diagnostics.mode='scene-planar';
}
// Bounded screen-space ambient occlusion for requested large stills. This is a
// local geometric visibility approximation, not ray tracing or a photograph.
// The source is the actual rendered scene's depth; no extra furniture or fake
// contact decals are introduced. Half-float HDR preserves PBR exposure.
let lastRenderInfo={ambientOcclusion:'not-requested'};
export function lastPhotographicRenderInfo(){return {...lastRenderInfo};}
function renderWithGeometryAO(renderer,scene,cam,width,height,detail){
 if(!renderer.extensions.has('EXT_color_buffer_float'))return false;
 const resources=[];let target;const prior=renderer.getRenderTarget(),debug=renderer.debug.onShaderError;
 try{
  // A requested card still is often viewed on a Retina screen. Sample its actual
  // mesh at a denser internal resolution, still capped below 1.8M pixels.
  const scale=Math.max(1,Math.min(width<=1000?1.65:1.30,1600/width,1600/height,Math.sqrt(1800000/(width*height)))),w=Math.round(width*scale),h=Math.round(height*scale);
  target=new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:true,stencilBuffer:false,generateMipmaps:false});
  target.samples=Math.min(w*h>650000?2:4,renderer.capabilities.maxSamples||0);target.resolveDepthBuffer=true;target.texture.colorSpace=THREE.LinearSRGBColorSpace;target.depthTexture=new THREE.DepthTexture(w,h,THREE.UnsignedIntType);target.depthTexture.format=THREE.DepthFormat;target.depthTexture.minFilter=target.depthTexture.magFilter=THREE.NearestFilter;
  resources.push(target);renderer.setRenderTarget(target);const gl=renderer.getContext();if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return false;
  renderer.render(scene,cam);renderer.setRenderTarget(prior);
  const pass=new THREE.Scene(),screen=new THREE.OrthographicCamera(-1,1,1,-1,0,2);screen.position.z=1;
  const aoW=Math.max(1,Math.ceil(w/2)),aoH=Math.max(1,Math.ceil(h/2)),aoTarget=new THREE.WebGLRenderTarget(aoW,aoH,{type:THREE.UnsignedByteType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false,stencilBuffer:false});
  resources.push(aoTarget);
  const quad=new THREE.PlaneGeometry(2,2),vertexShader=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,mat=new THREE.ShaderMaterial({depthWrite:false,depthTest:false,toneMapped:false,
   uniforms:{tDepth:{value:target.depthTexture},invProjection:{value:cam.projectionMatrixInverse},projection:{value:cam.projectionMatrix},texel:{value:new THREE.Vector2(1/w,1/h)},radius:{value:detail?.13:.28}},
   vertexShader,
   fragmentShader:`uniform sampler2D tDepth;uniform mat4 invProjection,projection;uniform vec2 texel;uniform float radius;varying vec2 vUv;
    vec2 snapUV(vec2 uv){return (floor(clamp(uv,texel*.5,1.-texel*.5)/texel)+.5)*texel;}
    float depthAt(vec2 uv){return texture2D(tDepth,snapUV(uv)).r;}
    vec3 positionAt(vec2 uv,float d){vec4 p=invProjection*vec4(snapUV(uv)*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
    float visibility(vec2 uv){
     uv=snapUV(uv);float d=depthAt(uv);if(d>=.999999)return 1.;
     vec3 p=positionAt(uv,d);
     vec2 ex=vec2(texel.x,0.),ey=vec2(0.,texel.y);
     vec3 l=positionAt(uv-ex,depthAt(uv-ex)),r=positionAt(uv+ex,depthAt(uv+ex)),b=positionAt(uv-ey,depthAt(uv-ey)),t=positionAt(uv+ey,depthAt(uv+ey));
     vec3 dx=abs(l.z-p.z)<abs(r.z-p.z)?p-l:r-p,dy=abs(b.z-p.z)<abs(t.z-p.z)?p-b:t-p;
     vec3 normal=cross(dx,dy);float nl=length(normal);if(nl<.00000001)return 1.;normal/=nl;if(normal.z<0.)normal=-normal;
     float perspective=abs(projection[3][3])<.5?max(-p.z,.10):1.;
     vec2 offset=radius*vec2(projection[0][0],projection[1][1])/(2.*perspective);
     // Avoid sampling beyond the visible near corridor and reject distant silhouette edges.
     offset=min(offset,vec2(.09));float occ=0.;
     for(int i=0;i<12;i++){float fi=float(i),a=fi*2.39996323,dist=.18+.82*sqrt((fi+.5)/12.);
      vec2 qUv=uv+vec2(cos(a),sin(a))*offset*dist;
      if(any(lessThan(qUv,vec2(0.)))||any(greaterThan(qUv,vec2(1.))))continue;
      float qDepth=depthAt(qUv);if(qDepth>=.999999)continue;
      vec3 delta=positionAt(qUv,qDepth)-p;float len=length(delta);
      if(len>.003&&len<radius){float hemisphere=max(0.,dot(normal,delta/len)-.10);float falloff=1.-smoothstep(radius*.20,radius,len);occ+=hemisphere*falloff;}
     }
     return 1.-min(.36,occ*.17);
    }
    void main(){float ao=visibility(vUv);gl_FragColor=vec4(vec3(ao),1.);}`});
  const combine=new THREE.ShaderMaterial({depthWrite:false,depthTest:false,toneMapped:true,vertexShader,
   uniforms:{tColor:{value:target.texture},tDepth:{value:target.depthTexture},tAO:{value:aoTarget.texture},invProjection:{value:cam.projectionMatrixInverse},aoTexel:{value:new THREE.Vector2(1/aoW,1/aoH)},outputTexel:{value:new THREE.Vector2(1/width,1/height)},radius:{value:detail?.13:.28}},
   fragmentShader:`uniform sampler2D tColor,tDepth,tAO;uniform mat4 invProjection;uniform vec2 aoTexel,outputTexel;uniform float radius;varying vec2 vUv;
    float viewDepth(vec2 uv){float d=texture2D(tDepth,clamp(uv,vec2(0.),vec2(1.))).r;vec4 p=invProjection*vec4(uv*2.-1.,d*2.-1.,1.);return p.z/p.w;}
    void main(){
     // Resolve the actual supersampled HDR scene with a four-sample area
     // footprint, then restore a restrained amount of local detail. The
     // min/max bound prevents halos, artificial outlines and invented detail.
     vec2 p=outputTexel*.25;
     vec3 c0=texture2D(tColor,vUv+vec2(-p.x,-p.y)).rgb,c1=texture2D(tColor,vUv+vec2(p.x,-p.y)).rgb,c2=texture2D(tColor,vUv+vec2(-p.x,p.y)).rgb,c3=texture2D(tColor,vUv+p).rgb;
     vec3 color=(c0+c1+c2+c3)*.25;
     vec3 north=texture2D(tColor,vUv+vec2(0.,outputTexel.y)).rgb,south=texture2D(tColor,vUv-vec2(0.,outputTexel.y)).rgb,east=texture2D(tColor,vUv+vec2(outputTexel.x,0.)).rgb,west=texture2D(tColor,vUv-vec2(outputTexel.x,0.)).rgb;
     vec3 low=min(color,min(min(north,south),min(east,west))),high=max(color,max(max(north,south),max(east,west)));
     float contrast=dot(high-low,vec3(.2126,.7152,.0722))/max(.12,dot(high,vec3(.2126,.7152,.0722)));
     float sharpness=.22*(1.-smoothstep(.25,.85,contrast));color=clamp(color+(color-(north+south+east+west)*.25)*sharpness,low,high);
     float depth=viewDepth(vUv),sum=0.,weight=0.;
     // A small depth-aware bilateral reconstruction suppresses sampling bands and
     // avoids dark halos across unrelated silhouettes and antialiased edges.
     for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec2 offset=vec2(float(i),float(j))*aoTexel;vec2 uv=clamp(vUv+offset,vec2(0.),vec2(1.));float dz=abs(viewDepth(uv)-depth);float w=(1.-smoothstep(radius*.04,radius*.20,dz))/(1.+float(i*i+j*j));sum+=texture2D(tAO,uv).r*w;weight+=w;}
     float ao=weight>.001?sum/weight:1.;gl_FragColor=vec4(color*ao,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`});
  resources.push(quad,mat,combine);const mesh=new THREE.Mesh(quad,mat);pass.add(mesh);
  // Fail closed to the known PBR renderer if this device cannot compile the optional pass.
  renderer.debug.onShaderError=()=>{throw Error('Geometry AO shader unavailable');};
  renderer.setRenderTarget(aoTarget);renderer.render(pass,screen);renderer.setRenderTarget(prior);mesh.material=combine;
  renderer.render(pass,screen);if(gl.getError()!==gl.NO_ERROR)return false;
  lastRenderInfo={ambientOcclusion:'geometry-depth',sampleCount:12,targetWidth:w,targetHeight:h,aoWidth:aoW,aoHeight:aoH,msaaSamples:target.samples,detailResolve:'supersampled-area'};return true;
 }catch{return false;}finally{renderer.debug.onShaderError=debug;renderer.setRenderTarget(prior);for(const r of resources)r.dispose();}
}
// Broad warm studio illumination only, not a lighting installation or lux
// calculation. Real measured-window daylight is deliberately diminished.
// Measured-window daylight only: a small continuous tent filter over the
// actual directional shadow map. An illustrative penumbra, not a solar or
// lux study. The same shadow casters, camera and map are retained.
export function measuredWindowShadowPlan(window,span,mapSize){
 if(window?.type!=='window'||![window.widthMm,window.heightMm,span,mapSize].every(Number.isFinite)||Math.min(window.widthMm,window.heightMm,span,mapSize)<=0)return null;
 const texelMm=2*span*1000/mapSize,softnessMm=clamp(30+Math.min(window.widthMm,window.heightMm)*.025,35,65),radius=clamp(softnessMm/texelMm,2,8);
 return {radius,softnessMm,texelMm,stride:Math.max(1,Math.floor(radius*.42+.5)),samples:16};
}
export function cubicShadowWeights(t){
 t=clamp(t,0,1);const t2=t*t,t3=t2*t,q=1-t;
 return [q*q*q/6,(3*t3-6*t2+4)/6,(-3*t3+3*t2+3*t+1)/6,t3/6];
}
export function measuredWindowShadowChunk(source=THREE.ShaderChunk.shadowmap_pars_fragment){
 const marker='#if defined( SHADOWMAP_TYPE_PCF )',next='#elif defined( SHADOWMAP_TYPE_PCF_SOFT )',start=source.indexOf(marker),end=source.indexOf(next,start);
 if(start<0||end<start||!source.slice(start,end).includes('1.0 / 17.0'))return null;
 // Four cubic B-spline weights on each axis. Sampling a stable integer grid
 // means adjacent cells share three samples; weights vary continuously as
 // the receiver crosses the grid. 16 depth comparisons (prior filter: 17).
 const calls=[];for(let j=0;j<4;j++)for(let i=0;i<4;i++)calls.push(`texture2DCompare( shadowMap, (baseTexel + vec2(${i-1}.0,${j-1}.0)*stride + vec2(0.5)) / shadowMapSize, shadowCoord.z ) * wx[${i}] * wy[${j}]`);
 const filter=`${marker}
  float stride = max(1.0, floor(shadowRadius * 0.42 + 0.5));
  vec2 cell = (shadowCoord.xy * shadowMapSize - vec2(0.5)) / stride;
  vec2 f = fract(cell), baseTexel = floor(cell) * stride;
  vec2 f2=f*f, f3=f2*f, q=vec2(1.0)-f;
  vec4 wx=vec4(q.x*q.x*q.x,3.0*f3.x-6.0*f2.x+4.0,-3.0*f3.x+3.0*f2.x+3.0*f.x+1.0,f3.x)/6.0;
  vec4 wy=vec4(q.y*q.y*q.y,3.0*f3.y-6.0*f2.y+4.0,-3.0*f3.y+3.0*f2.y+3.0*f.y+1.0,f3.y)/6.0;
  shadow = ${calls.join(' +\n  ')};
  `;
 return source.slice(0,start)+filter+source.slice(end);
}
function installMeasuredWindowShadows(scene){
 const chunk=measuredWindowShadowChunk();if(!chunk)return null;
 const seen=new Set(),restores=[];
 scene.traverse(obj=>{for(const material of Array.isArray(obj.material)?obj.material:[obj.material]){
  if(!material?.isMeshStandardMaterial||seen.has(material)||!obj.receiveShadow)continue;seen.add(material);
  const previous=material.onBeforeCompile,key=material.customProgramCacheKey,keyValue=key.call(material);
  material.onBeforeCompile=shader=>{previous.call(material,shader);shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',chunk);};
  material.customProgramCacheKey=()=>keyValue+'|elka-measured-window-cubic16-v1';material.needsUpdate=true;
  restores.push(()=>{material.onBeforeCompile=previous;material.customProgramCacheKey=key;material.needsUpdate=true;});
 }});
 return restores.length?()=>restores.forEach(r=>r()):null;
}

export function eveningLightingProfile({measuredWindow=false,roomView=false,softInterior=false}={}){
 return {hemisphere:roomView?1.05:1.18,sun:measuredWindow&&roomView?.22:roomView?.82:1.0,fill:roomView?.68:.72,bounce:softInterior?.28:.23,environment:roomView?.37:.40,exposure:roomView?.95:1.01};
}

export function renderPhotographicPreview(project,{width=640,height=440,az=.58,el=.47,view='room',inspectId,styled=true,operations,focusId,ambientOcclusion,quality,roomIllumination=true,glassOptics=true,inspectionLighting=true,ledIllumination=true,sceneReflections=true,wardrobeStyling=true,displayStyling=true,tableStyling=true,diningFocus=true,seatingFocus=false,bedroomContext=true,conversationFocus=true,laundryContext=true,dressingContext=true,entryStorageContext=true,sharedOfficeContext=true,architectureMediaContext=true,partitionedOfficeContext=true,platformBedroomContext=true,kitchenComposition=true,walkPose,lightingMode:requestedLighting,groundingShadows=true,materialGrain=true,tailoredUpholstery=true,quartzVeining=true,fabricSheen=true,measuredWindowSoftShadows=true,roomSurfaceFinish=true,glassSceneReflections=true,brushedMetal=true}={}){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<80||height<80||width>1600||height>1600||width*height>2000000)throw new RangeError('Preview size out of range');
 if(!project?.room||!Array.isArray(project.pieces)||![project.room.w,project.room.d,project.room.h].every(v=>Number.isFinite(v)&&v>0))throw new TypeError('Editable project required');
 if(!['room','perspective','front','overhead','detail','walk'].includes(view)||!Number.isFinite(az)||!Number.isFinite(el))throw new TypeError('Invalid preview view');
 if(requestedLighting!==undefined&&!validLightingMode(requestedLighting))throw Error('Invalid concept lighting mode');
 const evening=requestedLighting==='evening';
 if(view==='walk')walkPose=validatedWalkCapture(project,walkPose,{operations});
 const resources=[];let renderer,canvas,shadow;
 try{
  canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;canvas.setAttribute('aria-hidden','true');Object.assign(canvas.style,{position:'fixed',left:'-20000px',top:'0',width:width+'px',height:height+'px',visibility:'hidden',pointerEvents:'none'});(document.body||document.documentElement).appendChild(canvas);
  // Three r180 requires WebGL2; a browser without it should use the native model renderer.
  const context=canvas.getContext('webgl2',{antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'low-power'});
  if(!context)throw new Error('PBR WebGL2 unavailable');
  renderer=new THREE.WebGLRenderer({canvas,context,antialias:true,preserveDrawingBuffer:true});
  renderer.setPixelRatio(1);renderer.setSize(width,height,false);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=(view==='room'||view==='walk')?.98:1.05;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
  const scene=new THREE.Scene();scene.background=new THREE.Color((view==='room'||view==='walk')&&(project.room.features||[]).some(f=>f.type==='window')?'#e5edf1':'#eeeae3');
  // Apply the inexpensive environment only when reflective actual furniture is present.
  const softInterior=['bedroom','living','dressing','wardrobe'].includes(project.kind),roomView=view==='room'||view==='walk';
 const hasMeasuredWindow=(project.room.features||[]).some(f=>f.type==='window'),ev=evening?eveningLightingProfile({measuredWindow:hasMeasuredWindow,roomView,softInterior}):null;
 if(ev){renderer.toneMappingExposure=ev.exposure;scene.background.set(roomView&&hasMeasuredWindow?'#74849a':'#b7aba0');}
  if(roomView||view==='detail'||softInterior||project.pieces.some(p=>['vanity','fridge','display','sink','hob-base','dishwasher'].includes(p.type)||p.interior?.front==='sliding-mirror')||(project.room.features||[]).some(f=>f.type==='window')){scene.environment=studioEnvironment(renderer,resources);scene.environmentIntensity=ev?ev.environment:roomView?.49:softInterior?.36:.48;}
  const {cam,angle,room,inside,walkPose:actualWalkPose,detail,target:detailTarget,span:detailSpan,architectureMediaContext:mediaFocus,partitionedOfficeContext:partitionFocus,platformBedroomContext:platformFocus,kitchenComposition:kitchenFocus,sharedOfficeContext:workFocus,entryStorageContext:shoeFocus,dressingContext:dressFocus,laundryContext:utilityFocus,conversationFocus:salonFocus,bedroomContext:contextFocus,diningFocus:focus,seatingFocus:seat}=cameraFor(project,width/height,az,el,view,{focusId,operations,inspectId,diningFocus,seatingFocus,bedroomContext,conversationFocus,laundryContext,dressingContext,entryStorageContext,sharedOfficeContext,architectureMediaContext,partitionedOfficeContext,platformBedroomContext,kitchenComposition,walkPose,tailoredUpholstery});
  const useRoomField=roomIllumination!==false&&roomView&&inside,measuredDaylight=useRoomField&&(project.room.features||[]).some(f=>f.type==='window');
  const requestedStyling=view==='room'&&styled!==false&&!inspectId&&!Object.values(operations||{}).some(o=>o?.door>0||o?.drawer>0),columnStylingOmitted=requestedStyling&&roomColumnZones(project.room).length>0,notchStylingOmitted=requestedStyling&&!!roomNotchRect(project.room),furnitureStyling=requestedStyling&&!columnStylingOmitted&&!notchStylingOmitted;
  const hasMirror=project.pieces.some(p=>(p.interior?.front==='sliding-mirror'||p.type==='vanity')&&(!detail||p.id===focusId));
  const mirrorMap=hasMirror?mirrorEnvironment(renderer,resources):null;
  // Share the existing room-reflection budget: no glass pass in a mirror
  // project, custom glazing, thumbnail/isolated detail, or unsupported GL.
  const glassPlanes=!hasMirror&&roomView&&inside&&!detail&&width>=800&&sceneReflections!==false&&glassOptics!==false&&glassSceneReflections!==false&&!!context.getExtension('EXT_color_buffer_float')&&project.pieces.some(clearGlassReflectionEligible)?[]:null,glassReflectionRestores=[],glassReflectionDiagnostics={};
  const metalDiagnostics={},metalRestores=[],roomSurfaceDiagnostics={},fabricDiagnostics={},fabricRestores=[],quartzDiagnostics={},grainDiagnostics={},groundingDiagnostics={},glazingDiagnostics={},glassRestores=[],ledRestores=[],ledDiagnostics={},mirrorRestores=[],mirrorDiagnostics={visible:0,rendered:0,maxTargets:2,mode:hasMirror?'studio-example':'standard'},mirrorPlanes=hasMirror&&roomView&&inside&&sceneReflections!==false?[]:null,wardrobeDiagnostics={pieces:0,garments:0,foldedStacks:0},inspectionSources=detail&&inspectionLighting!==false?cabinetInspectionSources(project,focusId,operations,inspectId):[];
  const plaster=addMeshes(scene,project,angle,resources,inspectId,room,roomView&&inside,operations,furnitureStyling,detail,mirrorMap,glassOptics!==false,glassRestores,ledRestores,ledDiagnostics,ledIllumination!==false,mirrorPlanes,wardrobeDiagnostics,wardrobeStyling!==false,glazingDiagnostics,groundingShadows!==false,groundingDiagnostics,materialGrain!==false,grainDiagnostics,tailoredUpholstery!==false,quartzVeining!==false,quartzDiagnostics,fabricSheen!==false,fabricDiagnostics,fabricRestores,roomSurfaceFinish!==false&&roomView&&inside,roomSurfaceDiagnostics,glassPlanes,brushedMetal!==false,metalDiagnostics,metalRestores);
  if(detail){
   // Neutral studio backdrop, not model furniture or a claim of actual room placement.
   scene.background=new THREE.Color(evening?0xb7aba0:0xebe5dd);const geo=new THREE.PlaneGeometry(70,70),mat=new THREE.MeshStandardMaterial({color:0xd8d1c7,roughness:.95});resources.push(geo,mat);const ground=new THREE.Mesh(geo,mat);ground.rotation.x=-Math.PI/2;ground.position.set(detailTarget.x,project.pieces.find(p=>p.id===focusId)?.type==='floating-media'?-.006:detail.min[1]/1000-.006,detailTarget.z);ground.receiveShadow=true;scene.add(ground);
  }
  // In the eye-level interior, show the actual room ceiling at its canonical height; cutaway views remain open.
  if(roomView){
   const cg=new THREE.PlaneGeometry(room.x,room.z),cm=new THREE.MeshStandardMaterial({color:0xf5f0e8,map:plaster,roughness:.95,emissive:0xfff8ec,emissiveIntensity:evening?.08:.15});
   resources.push(cg,cm);const notch=roomNotchRect(project.room);
   if(notch){for(const a of roomFloorRectangles(project.room)){const geo=new THREE.PlaneGeometry(a.w/1000,a.d/1000);resources.push(geo);const ceiling=new THREE.Mesh(geo,cm);ceiling.rotation.x=Math.PI/2;ceiling.position.set((a.x+a.w/2)/1000,room.y,(a.z+a.d/2)/1000);ceiling.castShadow=!!(inside&&(project.room.features||[]).some(f=>f.type==='window'));scene.add(ceiling);}}
   else{const ceiling=new THREE.Mesh(cg,cm);ceiling.rotation.x=Math.PI/2;ceiling.position.set(room.x/2,room.y,room.z/2);ceiling.castShadow=!!(inside&&(project.room.features||[]).some(f=>f.type==='window'));scene.add(ceiling);}

  }
  const hemisphere=new THREE.HemisphereLight(evening?0xffdfbc:0xfff7ec,evening?0xa29183:0xbeb5a7,useRoomField?(measuredDaylight?.72:softInterior?.74:.80):roomView?(softInterior?.92:1.08):inspectionSources.length?(softInterior?1.10:1.32):softInterior?1.28:1.54);scene.add(hemisphere);
  const sun=new THREE.DirectionalLight(evening?(hasMeasuredWindow&&roomView?0xb8c9e1:0xffd3a1):0xfff1df,useRoomField&&!measuredDaylight?(softInterior?1.62:1.78):roomView?(softInterior?1.82:2.02):softInterior?1.62:1.92),span=detailSpan??(Math.hypot(room.x,room.z)*.72+room.y*.35),target=detailTarget??new THREE.Vector3(room.x/2,room.y*.25,room.z/2);
  const windows=(project.room.features||[]).filter(f=>f.type==='window').sort((a,b)=>b.widthMm*b.heightMm-a.widthMm*a.heightMm),window=windows[0];
  if(window&&!detail){
   const along=(window.offsetMm+window.widthMm/2)/1000,y=(window.sillMm+window.heightMm*.62)*.001;
   const aperture=window.wall==='north'?new THREE.Vector3(along,y,0):window.wall==='south'?new THREE.Vector3(along,y,room.z):window.wall==='west'?new THREE.Vector3(0,y,along):new THREE.Vector3(room.x,y,along);
   // Aim the illustrative daylight beam through the actual measured opening,
   // rather than letting a distant directional source miss it through solid wall.
   // This is not a time/date-specific solar study.
   const inner=returnWindowLightFrame(project.room,window,target.toArray());
   if(inner)sun.position.copy(target).addScaledVector(new THREE.Vector3(...inner.direction),-span);
   else {const daylightDirection=target.clone().sub(aperture).normalize();sun.position.copy(aperture).addScaledVector(daylightDirection,-span);}
  }else sun.position.copy(target).add(new THREE.Vector3(Math.sin(angle+(roomView?.90:.55))*span,span*(roomView?1.0:1.35),Math.cos(angle+(roomView?.90:.55))*span));
  sun.target.position.copy(target);scene.add(sun,sun.target);sun.castShadow=true;
  shadow=sun.shadow;const shadowSize=width>=1000?2048:1024;shadow.mapSize.set(shadowSize,shadowSize);shadow.camera.left=shadow.camera.bottom=-span;shadow.camera.right=shadow.camera.top=span;shadow.camera.near=.1;shadow.camera.far=span*4;shadow.bias=-.00015;shadow.normalBias=detail?.003:.007;shadow.radius=roomView?7:3;
  const fill=new THREE.DirectionalLight(evening?0xffddba:0xe9f1ff,useRoomField?(measuredDaylight?.42:.50):roomView?.58:softInterior?.66:.72);fill.position.copy(target).add(roomView?new THREE.Vector3(Math.sin(angle-.70)*span,span*.65,Math.cos(angle-.70)*span):new THREE.Vector3(-span,span*.65,span*.5));scene.add(fill);
  if(ev){hemisphere.intensity=ev.hemisphere;sun.intensity=ev.sun;fill.intensity=ev.fill;}
  if(softInterior){const bounce=new THREE.DirectionalLight(0xffe6c8,ev?ev.bounce:.23);bounce.position.copy(target).add(new THREE.Vector3(span*.7,-span*.14,-span*.55));scene.add(bounce);}
  let displayDiagnostics={pieces:0,objects:0,books:0,ceramics:0,tableware:0},tableDiagnostics={pieces:0,objects:0,settings:0,coffeeTables:0};
  if(furnitureStyling){const context=addArchitecturalStyling(THREE,scene,project,{angle,room,fullWalls:view==='room'&&inside,siteOpenings:true,displayStyling:displayStyling!==false,tableStyling:tableStyling!==false},resources);displayDiagnostics=context?.displayStyling??displayDiagnostics;tableDiagnostics=context?.tableStyling??tableDiagnostics;}
  const restoreRoomField=useRoomField?installRoomIrradiance(scene,roomIrradianceSources(project,room,cam,requestedLighting)):inspectionSources.length?installRoomIrradiance(scene,inspectionSources):null;
  const shadowPlan=measuredWindowSoftShadows!==false&&measuredDaylight&&!evening&&!detail?measuredWindowShadowPlan(window,span,shadowSize):null;
  const restoreWindowShadows=shadowPlan?installMeasuredWindowShadows(scene):null;let windowShadowMode=restoreWindowShadows?'measured-cubic16':'standard';
  if(restoreWindowShadows)shadow.radius=shadowPlan.radius;
  const useAO=ambientOcclusion!==false&&(ambientOcclusion===true||width>=800||quality==='feature'||quality==='full')&&['room','perspective','detail','walk'].includes(view);lastRenderInfo={ambientOcclusion:useAO?'standard-fallback':'not-requested'};
  const shaderDebug=renderer.debug.onShaderError;let fieldFailed=false,lightingMode=useRoomField?(measuredDaylight?(evening?'evening-measured-window-bounce':'measured-window-bounce'):(evening?'evening-studio-bounce':'studio-bounce')):inspectionSources.length?'inspection-studio-bounce':'standard',glassMode=glassRestores.length?'clear-pane-concept':'standard';
  if(restoreWindowShadows||restoreRoomField||glassRestores.length||ledRestores.length||metalRestores.length||fabricRestores.length||mirrorPlanes?.length||glassPlanes?.length)renderer.debug.onShaderError=()=>{fieldFailed=true;throw Error('Room diffuse shader unavailable');};
  try{
   if(mirrorPlanes?.length)reflectPlanarMirrors(renderer,scene,cam,mirrorPlanes,resources,width,height,mirrorRestores,mirrorDiagnostics);
   if(glassPlanes?.length)reflectClearCabinetGlass(renderer,scene,cam,glassPlanes,resources,width,height,glassReflectionRestores,glassReflectionDiagnostics);
   const enhanced=useAO&&renderWithGeometryAO(renderer,scene,cam,width,height,!!detail);
   if(fieldFailed)throw Error('Room diffuse shader unavailable');
   if(!enhanced)renderer.render(scene,cam);
  }catch(e){
   if(!restoreWindowShadows&&!restoreRoomField&&!glassRestores.length&&!ledRestores.length&&!metalRestores.length&&!fabricRestores.length&&!mirrorPlanes?.length&&!glassPlanes?.length)throw e;
   // A failed optional lighting shader must not erase the existing enhanced
   // concept render. Restore original materials and conventional light levels.
   glassReflectionRestores.forEach(restore=>restore());if(glassReflectionDiagnostics.rendered){glassReflectionDiagnostics.rendered=0;glassReflectionDiagnostics.mode='ordinary-clear-fallback';}restoreWindowShadows?.();if(restoreWindowShadows){shadow.radius=roomView?7:3;windowShadowMode='standard-fallback';}restoreRoomField?.();metalRestores.forEach(restore=>restore());if(metalRestores.length)metalDiagnostics.mode='standard-fallback';fabricRestores.forEach(restore=>restore());if(fabricRestores.length)fabricDiagnostics.mode='standard-fallback';mirrorRestores.forEach(restore=>restore());if(mirrorDiagnostics.rendered){mirrorDiagnostics.rendered=0;mirrorDiagnostics.mode='studio-example';}ledRestores.forEach(restore=>restore());glassRestores.forEach(restore=>restore());if(ledDiagnostics.illuminated){ledDiagnostics.illuminated=0;ledDiagnostics.mode='surface-lines-only';}renderer.debug.onShaderError=shaderDebug;renderer.setRenderTarget(null);
   hemisphere.intensity=roomView?(softInterior?.92:1.08):softInterior?1.28:1.54;sun.intensity=roomView?(softInterior?1.82:2.02):softInterior?1.62:1.92;fill.intensity=roomView?.58:softInterior?.66:.72;
   if(ev){hemisphere.intensity=ev.hemisphere;sun.intensity=ev.sun;fill.intensity=ev.fill;}
   lightingMode=evening?'evening-standard-fallback':'standard-fallback';glassMode='standard-fallback';lastRenderInfo={ambientOcclusion:'standard-fallback'};renderer.render(scene,cam);
  }finally{renderer.debug.onShaderError=shaderDebug;}
  lastRenderInfo={...lastRenderInfo,...(!detail&&brushedMetal!==false?{brushedMetal:{...metalDiagnostics}}:{}),...(glassReflectionDiagnostics.mode?{glassReflection:{...glassReflectionDiagnostics}}:{}),...(roomSurfaceDiagnostics.mode?{roomSurface:{...roomSurfaceDiagnostics}}:{}),...(shadowPlan?{measuredWindowShadows:{mode:windowShadowMode,...shadowPlan}}:{}),...(!detail&&fabricSheen!==false?{fabricSurface:{...fabricDiagnostics}}:{}),...(!detail&&quartzVeining!==false?{quartzVeining:{...quartzDiagnostics}}:{}),...(!detail&&materialGrain!==false?{materialGrain:{...grainDiagnostics}}:{}),...(!detail&&groundingShadows!==false?{grounding:{...groundingDiagnostics}}:{}),...(requestedLighting!==undefined?{lightingMode:requestedLighting}:{}),roomIllumination:lightingMode,glassOptics:glassMode,columnStylingOmitted,...(notchStylingOmitted?{notchStylingOmitted:true}:{}),glazingProfiles:{...glazingDiagnostics},reflectionMode:mirrorDiagnostics.mode,optics:mirrorDiagnostics.rendered?'scene-reflection':hasMirror?'studio':'standard',mirrorReflection:{...mirrorDiagnostics},wardrobeStyling:{...wardrobeDiagnostics},displayStyling:{...displayDiagnostics},tableStyling:{...tableDiagnostics},cabinetLighting:{...ledDiagnostics},bedroomContext:contextFocus??null,conversationFocus:salonFocus??null,laundryContext:utilityFocus??null,dressingContext:dressFocus??null,entryStorageContext:shoeFocus??null,sharedOfficeContext:workFocus??null,architectureMediaContext:mediaFocus??null,...(partitionFocus?{partitionedOfficeContext:partitionFocus}:{}),...(platformFocus?{platformBedroomContext:platformFocus}:{}),...(kitchenFocus?{kitchenComposition:kitchenFocus}:{}),diningFocus:focus??null,seatingFocus:seat??null,...(actualWalkPose?{walkPose:actualWalkPose}: {})};
  const data=canvas.toDataURL('image/png');if(!data.startsWith('data:image/png;base64,'))throw new Error('PBR capture failed');return data;
 } finally{
  for(const r of resources)r.dispose?.();shadow?.map?.dispose();
  if(renderer){renderer.dispose();renderer.forceContextLoss();}
  else if(canvas){canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();}
  canvas?.remove();
 }
}
