// ELKA 2.0 native WebGL concept renderer. Model units mm; this is not a factory drawing.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const colors={walnut:'#795037',oak:'#bf9568','light oak':'#d5bb93',white:'#e6e2db',black:'#333433',charcoal:'#333433',sand:'#d6bd9b',cream:'#e3d5bd',sage:'#9ba696',grey:'#96999a',gray:'#96999a',ash:'#b3a894',marble:'#e7e6e1',quartz:'#e2d8c8'};
const finish=v=>{v=String(v||'walnut').toLowerCase().replace(/^m-/,'').replace(/-/g,' ');return rgb(/^#[0-9a-f]{6}$/.test(v)?v:colors[v]||colors[Object.keys(colors).find(k=>v.includes(k))]||colors.walnut)};
const tint=(c,v)=>c.map(q=>clamp(q*v,0,1)), norm=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)}, dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
const faces=[[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]];
const normals=[[0,0,-1],[0,0,1],[-1,0,0],[1,0,0],[0,-1,0],[0,1,0]];
const floor=rgb('#d7c8b6'), wall=rgb('#f0ebe4'), steel=rgb('#a99c84'), dark=rgb('#393430'), top=rgb('#eee9df');
function geometry(project,selected,az){
 const out=[],r=project.room, W=r.w,D=r.d,H=r.h;
 const box=(cx,cy,cz,w,h,d,c,id=null,theta=0,tx=0,tz=0,material=0)=>{
   if(![cx,cy,cz,w,h,d].every(Number.isFinite)||Math.min(w,h,d)<=0)return;
   const ca=Math.cos(theta),sa=Math.sin(theta),transform=([x,y,z])=>[tx+x*ca+z*sa,y,tz-x*sa+z*ca];
   const vs=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]].map(([x,y,z])=>transform([cx+x*w/2,cy+y*h/2,cz+z*d/2]));
   faces.forEach((f,i)=>{const [nx,ny,nz]=normals[i],n=[nx*ca+nz*sa,ny,-nx*sa+nz*ca];out.push({vs:f.map(j=>vs[j]),n,c,id,material});});
 };
 box(W/2,-45,D/2,W,85,D,floor,null,0,0,0,3);
 // Slim plank joints: subtle and non-interactive; floor shadows are dimension-derived contact approximations.
 for(let x=280;x<W;x+=280){box(x,-2,D/2,2,1,D,tint(floor,.91));for(let z=850+(x/280%3)*330;z<D;z+=1250)box(x-140,-2,z,278,1,2,tint(floor,.92));}
 if(Math.cos(az)>0)box(W/2,H/2,-36,W,H,70,wall);else box(W/2,H/2,D+36,W,H,70,wall);
 if(Math.sin(az)>0)box(-36,H/2,D/2,70,H,D,tint(wall,.98));else box(W+36,H/2,D/2,70,H,D,tint(wall,.98));
 for(const p of project.pieces||[]){
  const {id}=p,w=+p.w,h=+p.h,d=+p.d,theta=(+p.rotation||0)*Math.PI/180,sw=Math.abs(Math.sin(theta))>.5;
  if(![w,d,h,p.x,p.z].every(Number.isFinite)||Math.min(w,d,h)<=0)continue;
  const tx=p.x+(sw?d:w)/2,tz=p.z+(sw?w:d)/2,Y=Number.isFinite(p.y)?p.y:(p.type==='wall'||p.type==='glass'||p.type==='hood'?1450:0);
  const wood=finish(p.finish),t=Math.min(18,w*.08,d*.08,h*.06),kind=String(p.type||'base').toLowerCase(),island=kind==='island',draw=kind==='drawer'||kind==='drawers',bed=kind==='bed'||kind==='bedframe',desk=kind==='desk'||kind==='table',upper=['wall','glass','hood'].includes(kind),seat=['chair','stool','sofa'].includes(kind);
  const timber=/walnut|oak|ash/.test(String(p.finish));const b=(x,y,z,W,H,D,C,material=C===wood&&timber?1:C===top?2:0)=>box(x,Y+y,z,W,H,D,C,id,theta,tx,tz,material);
  if(Y===0){const fw=sw?d:w,fd=sw?w:d;for(let i=6;i>=1;i--){const off=i*12;box(tx,-1.5+(6-i)*.13,tz,fw+off, .10,fd+off,tint(floor,.80+i*.022));}}

  if(bed){const leg=Math.min(h*.18,120),matt=Math.min(220,h*.33);b(0,leg+(h-leg-matt)*.5,0,w,h-leg-matt,d,wood);b(0,h-matt/2,0,w-t*2,matt,d-t*2,rgb('#ece7dc'));b(0,h*.5,-d/2+t,w,h,t*2,wood);for(const x of [-1,1])b(x*w*.24,h-25,-d*.28,w*.38,50,d*.22,rgb('#faf6ef'));}
  else if(kind==='shelving'){
    b(-w/2+t/2,h/2,0,t,h,d,wood);b(w/2-t/2,h/2,0,t,h,d,wood);b(0,h/2,-d/2+t/2,w-2*t,h,t,tint(wood,.78));
    const n=Math.max(2,Math.min(7,Math.floor(h/350)));for(let i=0;i<=n;i++)b(0,t/2+i*(h-t)/n,0,w-2*t,t,d,wood);
  }
  else if(desk){const ct=Math.min(32,h*.08),cw=Math.min(w*.29,450),ih=h-ct; b(0,h-ct/2,0,w,ct,d,wood);b(w/2-t,ih/2,0,t*2,ih,d,wood);
    b(-w/2+cw/2,ih/2,0,cw,ih,d,wood);for(let j=0;j<3;j++){const fh=ih/3;b(-w/2+cw/2,fh*(j+.5),d/2-10,cw-4,fh-4,20,tint(wood,.88));} }
  else if(seat){const sh=h*.48;b(0,sh,0,w,Math.min(110,h*.16),d,wood);b(0,sh+(h-sh)/2,-d*.43,w,h-sh,d*.14,wood);for(const x of [-1,1])for(const z of [-1,1])b(x*w*.39,sh/2,z*d*.39,t*2,sh,t*2,dark);}
  else {
   const cap=(!upper&&['base','drawer','drawers','sink','hob','corner','island','dishwasher','dw'].includes(kind))?Math.min(h*.05,30):0,pl=upper?0:Math.min(80,h*.12),body=h-pl-cap;
   const recess=Math.min(14,d*.04),front=d/2-recess,faceT=Math.min(19,t),innerFront=front-faceT,insideD=innerFront+d/2;
   const carcass=tint(wood,.85),interior=tint(wood,.70);
   if(pl)b(0,pl/2,-recess,w-2*t,pl,d-2*recess-2*t,dark);
   // Individual dimensioned panel shells and dark reveals, not a solid placeholder cube.
   for(const sign of [-1,1])b(sign*(w-t)/2,pl+body/2,0,t,body,d,wood);
   b(0,pl+t/2,-recess/2,w-2*t,t,d-recess,carcass);
   b(0,pl+body-t/2,-recess/2,w-2*t,t,d-recess,carcass);
   b(0,pl+body/2,-d/2+t/2,w-2*t,body-2*t,t,carcass);
   if(cap){
    if(kind==='sink'){const sw=w*.60,sd=d*.54;for(const sign of [-1,1]){b(sign*(w+sw)/4,h-cap/2,0,(w-sw)/2,cap,d,top,2);b(0,h-cap/2,sign*(d+sd)/4,sw,cap,(d-sd)/2,top,2);}b(0,h-cap-2,0,sw,4,sd,dark);for(const sign of [-1,1]){b(sign*(sw-8)/2,h-cap/2,0,8,cap,sd,steel);b(0,h-cap/2,sign*(sd-8)/2,sw,cap,8,steel);}}
    else b(0,h-cap/2,0,w,cap,d,top,2);
   }
   const isFridge=kind==='fridge',isOven=kind==='oven'||kind==='hob'&&p.oven,glass=kind==='glass';
   const openBay=kind==='tv',cabDraw=draw||kind==='bedside',columns=island?Math.max(1,Math.ceil(w/900)):Math.max(1,Math.ceil((w-2*t)/620));
   const cw=(w-2*t)/columns,leafH=body-2*t;
   for(let i=1;i<columns;i++)b(-w/2+t+cw*i,pl+body/2,(innerFront-d/2)/2,t,body-2*t,insideD,carcass);
   for(let c=0;c<columns;c++){
     const X=-w/2+t+cw*(c+.5),fw=cw-5,open=openBay&&(columns===1||c===Math.floor(columns/2));
     if(open||glass){const n=kind==='tv'?2:Math.max(2,Math.min(6,Math.floor(leafH/320)));for(let j=1;j<n;j++)b(X,pl+t+leafH*j/n,(innerFront-d/2)/2,cw-t,t,insideD,wood);}
     if(open)continue;
     const weights=cabDraw?[.25,.35,.40]:isOven?[.25,.45,.30]:isFridge?[.36,.64]:(kind==='tall'||kind==='wardrobe')&&leafH>1800?[.77,.23]:[1];
     let bottom=pl+t;
     for(let j=0;j<weights.length;j++){
       const fh=leafH*weights[j],Y0=bottom+fh/2,Z=front-faceT/2;bottom+=fh;
       const panel=isFridge?steel:isOven&&j===1?dark:wood;
       b(X,Y0,Z,fw,fh-4,faceT,panel);
       if(glass){const e=Math.min(22,fw*.15,fh*.15);b(X,Y0,Z+.5,fw-2*e,fh-2*e,faceT*.8,rgb('#626b66'));for(const sign of [-1,1]){b(X+sign*(fw-e)/2,Y0,Z,e,fh-4,faceT,wood);b(X,Y0+sign*(fh-e-4)/2,Z,fw-e*2,e,faceT,wood);}}
       // Hardware remains illustrative and within the editable footprint, no unverified SKU.
       if(p.handle!=='push'&&p.handle!=='h-push'){const hor=cabDraw||island||isOven||isFridge,bar=Math.min(hor?fw*.56:(fh-8)*.32,kind==='wardrobe'?390:180),hx=hor?X:X+(c%2===0?1:-1)*fw*.36,hy=hor?Y0+fh*.22:Y0,bz=front+recess*.56,dep=Math.min(recess*.40,7),th=Math.min(9,bar*.18);
         b(hx,hy,bz,hor?bar:th,hor?th:bar,dep,steel);for(const sign of [-1,1])b(hx+(hor?sign*bar*.36:0),hy+(hor?0:sign*bar*.36),front+recess*.22,th,th,recess*.44,steel);
       }
     }
   }

   if(kind==='hob')b(0,h-.5,0,w*.8,1,d*.76,dark);
  }
  // A small amber selection marker stays at the exact footprint edge, not in production geometry.
  if(id===selected){const amber=rgb('#c58a41');for(const s of [-1,1]){box(tx+s*(sw?d:w)/2,6,tz,8,10,sw?w:d,amber);box(tx,6,tz+s*(sw?w:d)/2,sw?d:w,10,8,amber);}}
 }
 return out;
}
export function createRenderer(canvas,onSelect=()=>{}){
 let project=null,selected=null,az=.58,el=.47,zoom=1,pan=[0,0],disposed=false,gl=null,ctx=null,prog,buf,pos,col,matAttr,frame=0,projected=[],listeners=[];
 const listen=(el,k,fn,opt)=>{el.addEventListener(k,fn,opt);listeners.push(()=>el.removeEventListener(k,fn,opt))};
 try{gl=canvas.getContext('webgl',{antialias:true,alpha:false});if(gl){
  const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
  prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,'attribute vec3 aPos; attribute vec3 aCol; attribute vec4 aMat; varying vec3 vCol; varying vec4 vMat;void main(){gl_Position=vec4(aPos,1.);vCol=aCol;vMat=aMat;}'));
  gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,`precision mediump float;varying vec3 vCol;varying vec4 vMat;
   float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*4375.8545);}
   void main(){vec3 q=vMat.xyz;float shade=1.;
   if(vMat.w>.5&&vMat.w<1.5){float g=sin(q.x*37.+q.z*39.+sin(q.y*2.7)*1.8)+.45*sin(q.x*103.+q.z*97.+sin(q.y*11.));shade=.995+g*.023;}
   if(vMat.w>1.5&&vMat.w<2.5){float v=sin(q.x*8.+q.z*11.+sin(q.x*5.-q.z*7.)*1.1);shade=.994-.018*pow(abs(v),17.);}
   if(vMat.w>2.5){shade=.993+.008*sin(q.x*45.+sin(q.z*3.)*2.);}
   gl_FragColor=vec4(clamp(vCol*shade,0.,1.),1.);}`));
  gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));pos=gl.getAttribLocation(prog,'aPos');col=gl.getAttribLocation(prog,'aCol');matAttr=gl.getAttribLocation(prog,'aMat');buf=gl.createBuffer();
 }}catch(e){gl=null;}
 if(!gl)ctx=canvas.getContext('2d');
 canvas.tabIndex=0;canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Interactive 3D design. Arrow keys orbit, plus/minus zoom, Home resets, Enter cycles furniture selection.');canvas.style.touchAction='none';
 const schedule=()=>{if(!frame&&!disposed)frame=requestAnimationFrame(()=>{frame=0;draw();})};
 function draw(){
  if(!project||disposed)return;
  const rect=canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(3200000/Math.max(1,rect.width*rect.height))),ww=Math.max(1,Math.round(rect.width*ratio)),hh=Math.max(1,Math.round(rect.height*ratio));
  if(canvas.width!==ww||canvas.height!==hh){canvas.width=ww;canvas.height=hh;}
  const r=project.room,center=[r.w/2,r.h*.39,r.d/2],cam=[Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)],right=[Math.cos(az),0,-Math.sin(az)],up=[-Math.sin(az)*Math.sin(el),Math.cos(el),-Math.cos(az)*Math.sin(el)],span=Math.hypot(r.w,r.d,r.h);
  const corners=[];for(const x of [0,r.w])for(const y of [0,r.h])for(const z of [0,r.d])corners.push([x,y,z].map((v,i)=>v-center[i]));
  const extent=v=>Math.max(...corners.map(p=>dot(p,v)))-Math.min(...corners.map(p=>dot(p,v))),mid=v=>(Math.max(...corners.map(p=>dot(p,v)))+Math.min(...corners.map(p=>dot(p,v))))/2;
  const scale=Math.min(ww*.89/extent(right),hh*.89/extent(up))*zoom,rx=mid(right),uy=mid(up);
  const projectPoint=v=>{const a=v.map((x,i)=>x-center[i]);return [ww/2+(dot(a,right)-rx)*scale+pan[0]*ratio,hh/2-(dot(a,up)-uy)*scale+pan[1]*ratio,dot(a,cam)];};
  projected=geometry(project,selected,az).filter(f=>dot(f.n,cam)>.00001).map(f=>({...f,p:f.vs.map(projectPoint),color:tint(f.c,.70+.30*Math.max(0,dot(f.n,norm([.5,1,.6]))))}));
  if(gl){gl.viewport(0,0,ww,hh);gl.clearColor(.945,.934,.91,1);gl.clearDepth(1);gl.enable(gl.DEPTH_TEST);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(prog);
   const verts=[];for(const f of projected)for(const i of [0,1,2,0,2,3]){const [x,y,z]=f.p[i];verts.push(x/ww*2-1,1-y/hh*2,-z/span,...f.color,...f.vs[i].map(q=>q/1000),f.material);}
   gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(col);gl.enableVertexAttribArray(matAttr);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,40,0);gl.vertexAttribPointer(col,3,gl.FLOAT,false,40,12);gl.vertexAttribPointer(matAttr,4,gl.FLOAT,false,40,24);gl.drawArrays(gl.TRIANGLES,0,verts.length/10);
  } else if(ctx){ctx.fillStyle='#f1eee8';ctx.fillRect(0,0,ww,hh);let sorted=projected.slice().sort((a,b)=>a.p.reduce((n,v)=>n+v[2],0)-b.p.reduce((n,v)=>n+v[2],0));for(const f of sorted){ctx.beginPath();f.p.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle='rgb('+f.color.map(v=>Math.round(v*255)).join(',')+')';ctx.fill();}}
 }
 const choose=(x,y)=>{const rect=canvas.getBoundingClientRect();x=(x-rect.left)*canvas.width/rect.width;y=(y-rect.top)*canvas.height/rect.height;let best=null,zbest=-Infinity;for(const f of projected){for(const ind of [[0,1,2],[0,2,3]]){const [a,b,c]=ind.map(i=>f.p[i]);const den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(den)<1e-8)continue;const u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/den,v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/den;if(u>=0&&v>=0&&u+v<=1){const z=u*a[2]+v*b[2]+(1-u-v)*c[2];if(z>zbest){zbest=z;best=f.id;}}}}if(best!==null)onSelect(best);};
 const points=new Map();let moved=false,origin=null,lastPinch=0;
 const coords=e=>[e.clientX,e.clientY];
 listen(canvas,'pointerdown',e=>{if(e.button!==0&&e.button!==1&&e.button!==2)return;canvas.setPointerCapture?.(e.pointerId);points.set(e.pointerId,coords(e));if(points.size===1){moved=false;origin=coords(e);}else{moved=true;const [a,b]=[...points.values()];lastPinch=Math.hypot(a[0]-b[0],a[1]-b[1]);}});
 listen(canvas,'pointermove',e=>{if(!points.has(e.pointerId))return;const old=points.get(e.pointerId),now=coords(e),dx=now[0]-old[0],dy=now[1]-old[1];points.set(e.pointerId,now);if(origin&&Math.hypot(now[0]-origin[0],now[1]-origin[1])>4)moved=true;if(!moved)return;
  if(points.size>=2){const [a,b]=[...points.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(lastPinch>0&&d>0)zoom=clamp(zoom*d/lastPinch,.45,4);lastPinch=d;pan[0]+=dx/2;pan[1]+=dy/2;}else if(e.shiftKey||e.buttons===2||e.buttons===4){pan[0]+=dx;pan[1]+=dy;}else{az+=dx*.008;el=clamp(el+dy*.006,.14,1.49);}schedule();
 });
 const end=e=>{if(!points.has(e.pointerId))return;if(e.type==='pointerup'&&!moved&&points.size===1)choose(e.clientX,e.clientY);points.delete(e.pointerId);if(points.size===0){lastPinch=0;origin=null;}};
 listen(canvas,'pointerup',end);listen(canvas,'pointercancel',end);listen(canvas,'lostpointercapture',end);listen(canvas,'contextmenu',e=>e.preventDefault());
 listen(canvas,'wheel',e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.0015),.45,4);schedule();},{passive:false});
 function reset(){az=.58;el=.47;zoom=1;pan=[0,0];schedule();}
 listen(canvas,'keydown',e=>{if(!project)return;const k=e.key;if(k==='Home')reset();else if(k==='Enter'){const ps=project.pieces||[];if(ps.length)onSelect(ps[(ps.findIndex(p=>p.id===selected)+1)%ps.length].id);}else if(k==='+'||k==='=')zoom=clamp(zoom*1.15,.45,4);else if(k==='-')zoom=clamp(zoom/1.15,.45,4);else if(k==='ArrowLeft')az-=.16;else if(k==='ArrowRight')az+=.16;else if(k==='ArrowUp')el=clamp(el+.12,.14,1.49);else if(k==='ArrowDown')el=clamp(el-.12,.14,1.49);else return;e.preventDefault();schedule();});
 const ro=typeof ResizeObserver!=='undefined'?new ResizeObserver(schedule):null;ro?.observe(canvas);if(!ro)listen(window,'resize',schedule);
 return {render(p,s){project=p;selected=s;draw();},reset,dispose(){disposed=true;if(frame)cancelAnimationFrame(frame);ro?.disconnect();listeners.forEach(f=>f());if(gl){gl.deleteBuffer(buf);gl.deleteProgram(prog);}project=null;projected=[];}};
}
