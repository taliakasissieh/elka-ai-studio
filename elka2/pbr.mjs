// ELKA 2.0 PBR concept visualization. Every piece mesh comes from the editable model geometry.
// Vendored Three.js r180 (MIT); no network calls, photo substitutions, or manufacturing claims.
import * as THREE from './vendor/three.module.min.js';
import {geometry} from './render.mjs';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const TAU=Math.PI*2;
function texture(kind){
 const n=256,cv=document.createElement('canvas');cv.width=cv.height=n;const ctx=cv.getContext('2d'),img=ctx.createImageData(n,n);
 let seed=98231;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const grain=Array.from({length:64},()=>rand()*2-1);const gr=x=>{const k=Math.floor(x),f=x-k,q=f*f*(3-2*f);return grain[(k%64+64)%64]*(1-q)+grain[((k+1)%64+64)%64]*q;};
 for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){
  const u=x/n,v=y/n,noise=(rand()-.5)*9;
  const wave=(a,b)=>Math.sin(TAU*(a*u+b*v));
  let val=248;
  if(kind===1){const g=gr(u*64+.55*Math.sin(TAU*v)+.22*Math.sin(TAU*3*v));val=244+g*5+noise*.5;}
  if(kind===2){const vein=Math.abs(Math.sin(TAU*(u+v)+.85*wave(2,-1)));val=248-18*Math.pow(vein,30)-4*wave(4,3)+noise*.4;}
  if(kind===3){const grain=.8*wave(35,0)+.3*wave(64,1),plank=Math.floor(u*4),joint=(u*4%1)<.016||((v+plank*.28)%1)<.008;val=(joint?207:243+grain*5+plank%3*2)+noise*.42;}
  if(kind===4){val=239+(wave(64,0)*wave(0,64))*5+noise;}
  const q=clamp(Math.round(val),0,255);img.data[i]=img.data[i+1]=img.data[i+2]=q;img.data[i+3]=255;
 }
 ctx.putImageData(img,0,0);const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;t.needsUpdate=true;return t;
}
function cameraFor(project,aspect,az,el,view){
 const r=project.room,room=new THREE.Vector3(r.w/1000,r.h/1000,r.d/1000);
 // Human-scale interior: use a clear standing location near the requested open edge, 1.55m eye height.
 // Aim toward the actual furniture cluster, not a generic empty-room image. A full model view remains available.
 if(view==='room'){
  const bb=new THREE.Box3(),obstacles=[];
  for(const p of project.pieces){const swap=p.rotation===90||p.rotation===270,y=(p.y??(p.type==='wall'?1450:0))/1000;
   const lo=new THREE.Vector3(p.x/1000,y,p.z/1000),hi=new THREE.Vector3((p.x+(swap?p.d:p.w))/1000,y+p.h/1000,(p.z+(swap?p.w:p.d))/1000);bb.expandByPoint(lo);bb.expandByPoint(hi);obstacles.push({lo,hi});
  }
  const target=bb.isEmpty()?new THREE.Vector3(room.x*.5,1.2,room.z*.5):bb.getCenter(new THREE.Vector3());
  target.y=clamp(target.y,.8,Math.min(1.45,room.y*.60));
  const eyeY=Math.min(1.55,room.y*.76),dir=new THREE.Vector3(Math.sin(az),0,Math.cos(az)),edge=.16;
  const candidates=[];
  for(const x of [edge,room.x*.20,room.x*.50,room.x*.80,room.x-edge])for(const z of [edge,room.z*.20,room.z*.50,room.z*.80,room.z-edge]){
   if(Math.min(x,room.x-x,z,room.z-z)>.24)continue;
   if(obstacles.some(({lo,hi})=>x>lo.x-.20&&x<hi.x+.20&&z>lo.z-.20&&z<hi.z+.20&&eyeY>lo.y-.1&&eyeY<hi.y+.1))continue;
   const pos=new THREE.Vector3(x,eyeY,z),delta=pos.clone().sub(target),horizontal=Math.hypot(delta.x,delta.z),heading=horizontal>0?(delta.x*dir.x+delta.z*dir.z)/horizontal:0;
   let score=horizontal+heading*1.6;
   // Prefer a camera which sees the actual front of the major wall run, not its side.
   if(horizontal<1.3)score-=2;
   candidates.push({pos,score});
  }
  candidates.sort((a,b)=>b.score-a.score);
  let pos=candidates[0]?.pos||new THREE.Vector3(dir.x>=0?room.x+.10:-.10,eyeY,dir.z>=0?room.z+.10:-.10);
  const angle=Math.atan2(pos.x-target.x,pos.z-target.z),cam=new THREE.PerspectiveCamera(65,aspect,.035,Math.max(30,room.length()*3));
  cam.position.copy(pos);cam.lookAt(target);return {cam,angle,room};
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
function addMeshes(scene,project,angle,resources,inspectId){
 const groups=new Map(),tex=new Map(),materialFor=(f,key)=>{
  let map=null;if(f.material>0&&f.material<5){if(!tex.has(f.material)){const t=texture(f.material);tex.set(f.material,t);resources.push(t);}map=tex.get(f.material);}
  const c=new THREE.Color().setRGB(...f.c,THREE.SRGBColorSpace),roughness=({1:.49,2:.30,3:.63,4:.93})[f.material]??.70;
  // Geometry only encodes concept colors, not hardware SKUs. Never infer a physical material specification.
  const m=new THREE.MeshStandardMaterial({color:c,map,roughness:f.material===5?.12:f.material===6?.28:roughness,metalness:f.material===6?.7:0,transparent:f.material===5,opacity:f.material===5?.30:1,depthWrite:f.material!==5,bumpMap:map,bumpScale:f.material===4?.0008:f.material===1?.0015:0});
  resources.push(m);return m;
 };
 for(const f of geometry(project,null,angle,{inspectId})){
  if(!f.vs?.every(v=>v.every(Number.isFinite)))continue;
  const fixture=f.id!==null&&f.id!==undefined;
  // Replace the native renderer's illustrative contact-shadow rectangles and plank seams with
  // actual light shadows and a procedural floor surface; retain every editable furniture face.
  if(!fixture&&f.material===0&&f.vs.every(v=>v[1]<=0&&v[1]>-20))continue;
  const key=(fixture?'f':'r')+'|'+f.material+'|'+f.c.join(',');
  let g=groups.get(key);if(!g){g={pos:[],norm:[],uv:[],fixture:fixture&&f.material!==5,mat:materialFor(f,key)};groups.set(key,g);}
  const n=new THREE.Vector3(...f.n).normalize(),a=new THREE.Vector3(...f.vs[0]),b=new THREE.Vector3(...f.vs[1]),c=new THREE.Vector3(...f.vs[2]),cross=b.sub(a).cross(c.sub(a));
  const indices=cross.dot(n)>=0?[0,1,2,0,2,3]:[0,2,1,0,3,2];
  for(const i of indices){
    const v=f.vs[i];if(!v)continue;const [x,y,z]=v.map(q=>q/1000);g.pos.push(x,y,z);g.norm.push(n.x,n.y,n.z);
    // World-meter coordinates keep texture density constant when dimensions change.
    if(Math.abs(n.y)>.6)g.uv.push(x*(f.material===3?.95:1.2),z*(f.material===3?.65:1.2));else if(Math.abs(n.x)>Math.abs(n.z))g.uv.push(z*1.25,y*.62);else g.uv.push(x*1.25,y*.62);
  }
 }
 for(const g of groups.values()){
  if(!g.pos.length)continue;const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(g.pos,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(g.norm,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(g.uv,2));resources.push(geo);
  const mesh=new THREE.Mesh(geo,g.mat);mesh.castShadow=g.fixture;mesh.receiveShadow=true;scene.add(mesh);
 }
}
export function renderPhotographicPreview(project,{width=640,height=440,az=.58,el=.47,view='room',inspectId}={}){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<80||height<80||width>1600||height>1600||width*height>2000000)throw new RangeError('Preview size out of range');
 if(!project?.room||!Array.isArray(project.pieces)||![project.room.w,project.room.d,project.room.h].every(v=>Number.isFinite(v)&&v>0))throw new TypeError('Editable project required');
 if(!['room','perspective','front','overhead'].includes(view)||!Number.isFinite(az)||!Number.isFinite(el))throw new TypeError('Invalid preview view');
 const resources=[];let renderer,canvas,shadow;
 try{
  canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;canvas.setAttribute('aria-hidden','true');Object.assign(canvas.style,{position:'fixed',left:'-20000px',top:'0',width:width+'px',height:height+'px',visibility:'hidden',pointerEvents:'none'});(document.body||document.documentElement).appendChild(canvas);
  // Three r180 requires WebGL2; a browser without it should use the native model renderer.
  const context=canvas.getContext('webgl2',{antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'low-power'});
  if(!context)throw new Error('PBR WebGL2 unavailable');
  renderer=new THREE.WebGLRenderer({canvas,context,antialias:true,preserveDrawingBuffer:true});
  renderer.setPixelRatio(1);renderer.setSize(width,height,false);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.10;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const scene=new THREE.Scene();scene.background=new THREE.Color('#eeeae3');
  const {cam,angle,room}=cameraFor(project,width/height,az,el,view);
  addMeshes(scene,project,angle,resources,inspectId);
  // In the eye-level interior, show the actual room ceiling at its canonical height; cutaway views remain open.
  if(view==='room'){
   const cg=new THREE.PlaneGeometry(room.x,room.z),cm=new THREE.MeshStandardMaterial({color:0xf5f0e8,roughness:.95,emissive:0xfff8ec,emissiveIntensity:.28});
   resources.push(cg,cm);const ceiling=new THREE.Mesh(cg,cm);ceiling.rotation.x=Math.PI/2;ceiling.position.set(room.x/2,room.y,room.z/2);scene.add(ceiling);
  }
  scene.add(new THREE.HemisphereLight(0xfff0da,0x9daab6,1.35));
  const sun=new THREE.DirectionalLight(0xffedcf,2.6),span=Math.hypot(room.x,room.z)*.72+room.y*.35,target=new THREE.Vector3(room.x/2,room.y*.25,room.z/2);
  sun.position.copy(target).add(new THREE.Vector3(Math.sin(angle+.55)*span,span*1.35,Math.cos(angle+.55)*span));
  sun.target.position.copy(target);scene.add(sun,sun.target);sun.castShadow=true;
  shadow=sun.shadow;const shadowSize=width>=1000?2048:1024;shadow.mapSize.set(shadowSize,shadowSize);shadow.camera.left=shadow.camera.bottom=-span;shadow.camera.right=shadow.camera.top=span;shadow.camera.near=.1;shadow.camera.far=span*4;shadow.bias=-.00015;shadow.normalBias=.014;shadow.radius=4;
  const fill=new THREE.DirectionalLight(0xe9f1ff,.55);fill.position.copy(target).add(new THREE.Vector3(-span,span*.65,span*.5));scene.add(fill);
  renderer.render(scene,cam);
  const data=canvas.toDataURL('image/png');if(!data.startsWith('data:image/png;base64,'))throw new Error('PBR capture failed');return data;
 } finally{
  for(const r of resources)r.dispose?.();shadow?.map?.dispose();
  if(renderer){renderer.dispose();renderer.forceContextLoss();}
  else if(canvas){canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();}
  canvas?.remove();
 }
}
