// ELKA 2.0 native WebGL concept renderer. Model units mm; this is not a factory drawing.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const colors={walnut:'#795037',oak:'#bf9568','light oak':'#d5bb93',white:'#e6e2db',black:'#333433',charcoal:'#333433',sand:'#d6bd9b',cream:'#e3d5bd',sage:'#9ba696',grey:'#96999a',gray:'#96999a',ash:'#b3a894',marble:'#e7e6e1',quartz:'#e2d8c8'};
const finish=v=>{v=String(v||'walnut').toLowerCase().replace(/^m-/,'').replace(/-/g,' ');return rgb(/^#[0-9a-f]{6}$/.test(v)?v:colors[v]||colors[Object.keys(colors).find(k=>v.includes(k))]||colors.walnut)};
const tint=(c,v)=>c.map(q=>clamp(q*v,0,1)), norm=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)}, dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
const faces=[[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]];
const normals=[[0,0,-1],[0,0,1],[-1,0,0],[1,0,0],[0,-1,0],[0,1,0]];
const floor=rgb('#d9c9b4'), wall=rgb('#eee8df'), steel=rgb('#aaa69c'), dark=rgb('#393430'), top=rgb('#ddd5cb');
function geometry(project,selected,az){
 const out=[],r=project.room, W=r.w,D=r.d,H=r.h;
 const box=(cx,cy,cz,w,h,d,c,id=null,theta=0,tx=0,tz=0)=>{
   if(![cx,cy,cz,w,h,d].every(Number.isFinite)||Math.min(w,h,d)<=0)return;
   const ca=Math.cos(theta),sa=Math.sin(theta),transform=([x,y,z])=>[tx+x*ca+z*sa,y,tz-x*sa+z*ca];
   const vs=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]].map(([x,y,z])=>transform([cx+x*w/2,cy+y*h/2,cz+z*d/2]));
   faces.forEach((f,i)=>{const [nx,ny,nz]=normals[i],n=[nx*ca+nz*sa,ny,-nx*sa+nz*ca];out.push({vs:f.map(j=>vs[j]),n,c,id});});
 };
 box(W/2,-45,D/2,W,85,D,floor);
 // Slim plank joints: subtle and non-interactive; floor shadows are dimension-derived contact approximations.
 for(let x=350;x<W;x+=350)box(x,-1,D/2,2,2,D,tint(floor,.91));
 if(Math.cos(az)>0)box(W/2,H/2,-36,W,H,70,wall);else box(W/2,H/2,D+36,W,H,70,wall);
 if(Math.sin(az)>0)box(-36,H/2,D/2,70,H,D,tint(wall,.98));else box(W+36,H/2,D/2,70,H,D,tint(wall,.98));
 for(const p of project.pieces||[]){
  const {id}=p,w=+p.w,h=+p.h,d=+p.d,theta=(+p.rotation||0)*Math.PI/180,sw=Math.abs(Math.sin(theta))>.5;
  if(![w,d,h,p.x,p.z].every(Number.isFinite)||Math.min(w,d,h)<=0)continue;
  const tx=p.x+(sw?d:w)/2,tz=p.z+(sw?w:d)/2,Y=Number.isFinite(p.y)?p.y:(p.type==='wall'||p.type==='glass'||p.type==='hood'?1450:0);
  const wood=finish(p.finish),t=Math.min(18,w*.08,d*.08,h*.06),kind=String(p.type||'base').toLowerCase(),island=kind==='island',draw=kind==='drawer'||kind==='drawers',bed=kind==='bed'||kind==='bedframe',desk=kind==='desk'||kind==='table',upper=['wall','glass','hood'].includes(kind),seat=['chair','stool','sofa'].includes(kind);
  const b=(x,y,z,W,H,D,C)=>box(x,Y+y,z,W,H,D,C,id,theta,tx,tz);
  if(Y===0)box(tx,0,tz,(sw?d:w)+34,1,(sw?w:d)+34,tint(floor,.78));
  if(bed){const leg=Math.min(h*.18,120),matt=Math.min(220,h*.33);b(0,leg+(h-leg-matt)*.5,0,w,h-leg-matt,d,wood);b(0,h-matt/2,0,w-t*2,matt,d-t*2,rgb('#ece7dc'));b(0,h*.5,-d/2+t,w,h,t*2,wood);for(const x of [-1,1])b(x*w*.24,h-25,-d*.28,w*.38,50,d*.22,rgb('#faf6ef'));}
  else if(kind==='shelving'){
    b(-w/2+t/2,h/2,0,t,h,d,wood);b(w/2-t/2,h/2,0,t,h,d,wood);b(0,h/2,-d/2+t/2,w-2*t,h,t,tint(wood,.78));
    const n=Math.max(2,Math.min(7,Math.floor(h/350)));for(let i=0;i<=n;i++)b(0,t/2+i*(h-t)/n,0,w-2*t,t,d,wood);
  }
  else if(desk){b(0,h-t,0,w,t*2,d,wood);for(const x of [-1,1])for(const z of [-1,1])b(x*(w/2-t*1.5),(h-t*2)/2,z*(d/2-t*1.5),t*2,h-t*2,t*2,wood);}
  else if(seat){const sh=h*.48;b(0,sh,0,w,Math.min(110,h*.16),d,wood);b(0,sh+(h-sh)/2,-d*.43,w,h-sh,d*.14,wood);for(const x of [-1,1])for(const z of [-1,1])b(x*w*.39,sh/2,z*d*.39,t*2,sh,t*2,dark);}
  else {
   const cap=(!upper&&['base','drawer','drawers','sink','hob','corner','island','dishwasher','dw'].includes(kind))?Math.min(h*.06,30):0,pl=upper?0:Math.min(100,h*.14),body=h-pl-cap,front=d/2,inside=d-t;
   b(0,pl*.5,-t,w-t*2,pl,d-t*4,dark);
   b(0,pl+body/2,-t/2,w,body,inside,wood);
   if(cap)b(0,h-cap/2,0,w,cap,d,top);
   const isFridge=kind==='fridge',isOven=kind==='oven'||kind==='hob'&&p.oven,glass=kind==='glass';
   const columns=island?Math.max(1,Math.ceil(w/900)):Math.max(1,Math.ceil(w/650)),rows=draw?3:isOven?3:kind==='tall'||kind==='wardrobe'?1:isFridge?2:1;
   for(let c=0;c<columns;c++)for(let j=0;j<rows;j++){
     const fw=w/columns,fh=body/rows,X=-w/2+fw*(c+.5),Z=front-t/2,Y0=pl+fh*(j+.5);
     const panel=glass?rgb('#565f5d'):isFridge?steel:isOven&&j===1?dark:wood;
     b(X,Y0,Z,fw-3,fh-3,t,panel);
     if(glass){const e=Math.min(22,fw*.15,fh*.15);for(const s of [-1,1]){b(X+s*(fw-e)/2,Y0,Z+2,e,fh-3,t,wood);b(X,Y0+s*(fh-e)/2,Z+2,fw-e*2,e,t,wood);}}
     // subtle grain bands on timber fronts, bounded to the visible face, no textures/CDN.
     if(!glass&&!isFridge&&!(isOven&&j===1)&&wood[0]-wood[2]>.09)for(let k=1;k<6;k++){const xx=X-fw/2+fw*k/6;b(xx,Y0,front+.08,Math.min(1,fw*.006),fh-12,.16,tint(wood,.94+(k%2)*.08));}
     if(p.handle!=='push'&&p.handle!=='h-push'){const horizontal=draw||island||isOven||isFridge,bar=Math.min(horizontal?fw*.35:fh*.26,160);b(horizontal?X:X+fw*.35,horizontal?Y0+fh*.26:Y0,front+12,horizontal?bar:9,horizontal?9:bar,11,steel);}
   }
   if(kind==='sink'){b(0,h-1,d*.02,w*.62,2,d*.56,steel);b(0,h-.2,d*.02,w*.53,.4,d*.46,dark);}
   if(kind==='hob')b(0,h+3,0,w*.8,6,d*.76,dark);
  }
  // A small amber selection marker stays at the exact footprint edge, not in production geometry.
  if(id===selected){const amber=rgb('#c58a41');for(const s of [-1,1]){box(tx+s*(sw?d:w)/2,6,tz,8,10,sw?w:d,amber);box(tx,6,tz+s*(sw?w:d)/2,sw?d:w,10,8,amber);}}
 }
 return out;
}
export function createRenderer(canvas,onSelect=()=>{}){
 let project=null,selected=null,az=.67,el=.53,zoom=1,pan=[0,0],disposed=false,gl=null,ctx=null,prog,buf,pos,col,frame=0,projected=[],listeners=[];
 const listen=(el,k,fn,opt)=>{el.addEventListener(k,fn,opt);listeners.push(()=>el.removeEventListener(k,fn,opt))};
 try{gl=canvas.getContext('webgl',{antialias:true,alpha:false});if(gl){
  const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
  prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,'attribute vec3 aPos; attribute vec3 aCol; varying vec3 vCol;void main(){gl_Position=vec4(aPos,1.);vCol=aCol;}'));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,'precision mediump float;varying vec3 vCol;void main(){gl_FragColor=vec4(vCol,1.);}'));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));pos=gl.getAttribLocation(prog,'aPos');col=gl.getAttribLocation(prog,'aCol');buf=gl.createBuffer();
 }}catch(e){gl=null;}
 if(!gl)ctx=canvas.getContext('2d');
 canvas.tabIndex=0;canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Interactive 3D design. Arrow keys orbit, plus/minus zoom, Home resets, Enter cycles furniture selection.');canvas.style.touchAction='none';
 const schedule=()=>{if(!frame&&!disposed)frame=requestAnimationFrame(()=>{frame=0;draw();})};
 function draw(){
  if(!project||disposed)return;
  const rect=canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(3200000/Math.max(1,rect.width*rect.height))),ww=Math.max(1,Math.round(rect.width*ratio)),hh=Math.max(1,Math.round(rect.height*ratio));
  if(canvas.width!==ww||canvas.height!==hh){canvas.width=ww;canvas.height=hh;}
  const r=project.room,center=[r.w/2,r.h*.39,r.d/2],cam=[Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)],right=[Math.cos(az),0,-Math.sin(az)],up=[-Math.sin(az)*Math.sin(el),Math.cos(el),-Math.cos(az)*Math.sin(el)],span=Math.hypot(r.w,r.d,r.h),scale=Math.min(ww,hh)*.88*zoom/span;
  const projectPoint=v=>{const a=v.map((x,i)=>x-center[i]);return [ww/2+dot(a,right)*scale+pan[0]*ratio,hh/2-dot(a,up)*scale+pan[1]*ratio,dot(a,cam)];};
  projected=geometry(project,selected,az).filter(f=>dot(f.n,cam)>.00001).map(f=>({...f,p:f.vs.map(projectPoint),color:tint(f.c,.62+.38*Math.max(0,dot(f.n,norm([.5,1,.6]))))}));
  if(gl){gl.viewport(0,0,ww,hh);gl.clearColor(.945,.934,.91,1);gl.clearDepth(1);gl.enable(gl.DEPTH_TEST);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(prog);
   const verts=[];for(const f of projected)for(const i of [0,1,2,0,2,3]){const [x,y,z]=f.p[i];verts.push(x/ww*2-1,1-y/hh*2,-z/span,...f.color);}
   gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(col);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);gl.drawArrays(gl.TRIANGLES,0,verts.length/6);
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
 function reset(){az=.67;el=.53;zoom=1;pan=[0,0];schedule();}
 listen(canvas,'keydown',e=>{if(!project)return;const k=e.key;if(k==='Home')reset();else if(k==='Enter'){const ps=project.pieces||[];if(ps.length)onSelect(ps[(ps.findIndex(p=>p.id===selected)+1)%ps.length].id);}else if(k==='+'||k==='=')zoom=clamp(zoom*1.15,.45,4);else if(k==='-')zoom=clamp(zoom/1.15,.45,4);else if(k==='ArrowLeft')az-=.16;else if(k==='ArrowRight')az+=.16;else if(k==='ArrowUp')el=clamp(el+.12,.14,1.49);else if(k==='ArrowDown')el=clamp(el-.12,.14,1.49);else return;e.preventDefault();schedule();});
 const ro=typeof ResizeObserver!=='undefined'?new ResizeObserver(schedule):null;ro?.observe(canvas);if(!ro)listen(window,'resize',schedule);
 return {render(p,s){project=p;selected=s;draw();},reset,dispose(){disposed=true;if(frame)cancelAnimationFrame(frame);ro?.disconnect();listeners.forEach(f=>f());if(gl){gl.deleteBuffer(buf);gl.deleteProgram(prog);}project=null;projected=[];}};
}
