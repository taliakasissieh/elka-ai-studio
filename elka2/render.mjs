import {interiorPlan, worktopPlan} from './model.mjs';
import {wallSegments} from './room-features.mjs';
// ELKA 2.0 native WebGL concept renderer. Model units mm; this is not a factory drawing.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const colors={walnut:'#795037',oak:'#bf9568','light oak':'#d5bb93',white:'#e6e2db',black:'#333433',charcoal:'#333433',sand:'#d6bd9b',cream:'#e3d5bd',sage:'#9ba696',grey:'#96999a',gray:'#96999a',ash:'#b3a894',marble:'#e7e6e1',quartz:'#e5e0d6',granite:'#79756c',laminate:'#b8a98c'};
const finish=v=>{v=String(v||'walnut').toLowerCase().replace(/^m-/,'').replace(/-/g,' ');return rgb(/^#[0-9a-f]{6}$/.test(v)?v:colors[v]||colors[Object.keys(colors).find(k=>v.includes(k))]||colors.walnut)};
const tint=(c,v)=>c.map(q=>clamp(q*v,0,1)), norm=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)}, dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
const faces=[[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]];
const normals=[[0,0,-1],[0,0,1],[-1,0,0],[1,0,0],[0,-1,0],[0,1,0]];
const floor=rgb('#d7c8b6'), wall=rgb('#f0ebe4'), steel=rgb('#a99c84'), dark=rgb('#393430'), top=rgb('#eee9df');
export function geometry(project,selected,az,options={}){
 const out=[],r=project.room, W=r.w,D=r.d,H=r.h;
 const box=(cx,cy,cz,w,h,d,c,id=null,theta=0,tx=0,tz=0,material=0,part=null)=>{
   if(![cx,cy,cz,w,h,d].every(Number.isFinite)||Math.min(w,h,d)<=0)return;
   const ca=Math.cos(theta),sa=Math.sin(theta),transform=([x,y,z])=>[tx+x*ca+z*sa,y,tz-x*sa+z*ca];
   const vs=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]].map(([x,y,z])=>transform([cx+x*w/2,cy+y*h/2,cz+z*d/2]));
   faces.forEach((f,i)=>{const [nx,ny,nz]=normals[i],n=[nx*ca+nz*sa,ny,-nx*sa+nz*ca];
    // Surface-only seam cue on the actual outward face of a model door/drawer. No extra mesh or dimensions.
    const edge=i===1&&material!==5&&/^(door-|drawer-front-)/.test(part||'')?[[0,0,w,h],[w,0,w,h],[w,h,w,h],[0,h,w,h]]:null;
    out.push({vs:f.map(j=>vs[j]),n,c,id,material,part,edge});});
 };
 // Actual model rail cylinder along local X, clip-free within the supplied diameter and span.
 const rail=(r,col,id,theta,tx,tz,Y)=>{
  if(![r.x,r.y,r.z,r.w,r.diameter].every(Number.isFinite)||r.w<=0||r.diameter<=0)return;
  const ca=Math.cos(theta),sa=Math.sin(theta),tr=([x,y,z])=>[tx+x*ca+z*sa,Y+y,tz-x*sa+z*ca],rn=([x,y,z])=>[x*ca+z*sa,y,-x*sa+z*ca],R=r.diameter/2,N=16;
  const pt=(sign,i)=>{const a=i*Math.PI*2/N;return tr([r.x+sign*r.w/2,r.y+R*Math.cos(a),r.z+R*Math.sin(a)])};
  for(let i=0;i<N;i++){const j=i+1,a=(i+.5)*Math.PI*2/N;out.push({vs:[pt(-1,i),pt(1,i),pt(1,j),pt(-1,j)],n:rn([0,Math.cos(a),Math.sin(a)]),c:col,id,material:6,part:r.part});
   for(const sign of [-1,1])out.push({vs:[tr([r.x+sign*r.w/2,r.y,r.z]),pt(sign,i),pt(sign,j),pt(sign,j)],n:rn([sign,0,0]),c:col,id,material:6,part:r.part});}
 };
 // Chamfered loft mesh for upholstered cushions and soft furniture silhouettes.
 // All vertices stay inside the exact supplied local box; shared projected face/picking path.
 const cushion=(cx,cy,cz,w,h,d,c,id,theta,tx,tz,edge)=>{
   const e=Math.min(edge,w*.20,h*.32,d*.20);if(!(e>0))return;
   const ca=Math.cos(theta),sa=Math.sin(theta),transform=([x,y,z])=>[tx+x*ca+z*sa,y,tz-x*sa+z*ca],rotate=([x,y,z])=>[x*ca+z*sa,y,-x*sa+z*ca],center=transform([cx,cy,cz]);
   // Four rounded corners, four arc samples each; inside exact given box. Smooth loft normals
   // improve upholstery under directional light without smoothing the manufacturing panel geometry.
   const ring=(y,inset,tilt)=>{const a=w/2-inset,b=d/2-inset,k=Math.min(e,a*.45,b*.45),vertices=[],normals=[];
    for(const [sx,sz,start] of [[1,1,0],[-1,1,Math.PI/2],[-1,-1,Math.PI],[1,-1,3*Math.PI/2]])for(let i=0;i<4;i++){
     const ang=start+i*Math.PI/6,nx=Math.cos(ang),nz=Math.sin(ang);vertices.push(transform([cx+sx*(a-k)+k*nx,cy+y,cz+sz*(b-k)+k*nz]));
     normals.push(rotate(norm([nx,tilt,nz])));
    }return {vertices,normals};};
   const rings=[ring(-h/2,e*.6,-1.2),ring(-h/2+e,0,-.08),ring(h/2-e,0,.08),ring(h/2,e*.6,1.2)];
   const push=(vs,vn)=>{const a=vs[1].map((x,i)=>x-vs[0][i]),b=vs[2].map((x,i)=>x-vs[0][i]);let n=norm([a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]);const mid=vs[0].map((x,i)=>vs.reduce((q,v)=>q+v[i],0)/vs.length-center[i]);if(dot(n,mid)<0)n=n.map(v=>-v);out.push({vs,n,vn,c,id,material:4});};
   const N=rings[0].vertices.length;
   for(let i=0;i<3;i++)for(let j=0;j<N;j++){const k=(j+1)%N,r=rings[i],q=rings[i+1];push([r.vertices[j],r.vertices[k],q.vertices[k],q.vertices[j]],[r.normals[j],r.normals[k],q.normals[k],q.normals[j]]);}
   for(const [r,sign] of [[rings[0],-1],[rings[3],1]])for(let j=1;j<N-1;j++)push([r.vertices[0],r.vertices[j],r.vertices[j+1],r.vertices[j+1]],Array(4).fill([0,sign,0]));
 };
 box(W/2,-45,D/2,W,85,D,floor,null,0,0,0,3);
 // Slim plank joints: subtle and non-interactive; floor shadows are dimension-derived contact approximations.
 for(let x=280;x<W;x+=280){box(x,-2,D/2,2,1,D,tint(floor,.91));for(let z=850+(x/280%3)*330;z<D;z+=1250)box(x-140,-2,z,278,1,2,tint(floor,.92));}
 const vertical=Math.cos(az)>0?'north':'south',horizontal=Math.sin(az)>0?'west':'east';
 const walls=options.fullWalls?['north','south','west','east']:[vertical,horizontal];
 for(const side of walls)for(const seg of wallSegments(r,side)){
   const {offsetMm,widthMm,yMm,heightMm}=seg,cy=yMm+heightMm/2,along=offsetMm+widthMm/2;
   if(side==='north'||side==='south')box(along,cy,side==='north'?-36:D+36,widthMm,heightMm,70,wall,null,0,0,0,0,'room-wall-'+side);
   else box(side==='west'?-36:W+36,cy,along,70,heightMm,widthMm,tint(wall,.98),null,0,0,0,0,'room-wall-'+side);
 }
 for(const p of project.pieces||[]){
  const {id}=p,w=+p.w,h=+p.h,d=+p.d,theta=(+p.rotation||0)*Math.PI/180,sw=Math.abs(Math.sin(theta))>.5;
  if(![w,d,h,p.x,p.z].every(Number.isFinite)||Math.min(w,d,h)<=0)continue;
  const tx=p.x+(sw?d:w)/2,tz=p.z+(sw?w:d)/2,Y=Number.isFinite(p.y)?p.y:(p.type==='wall'||p.type==='glass'||p.type==='hood'?1450:0);
  const wood=finish(p.finish),t=Math.min(18,w*.08,d*.08,h*.06),kind=String(p.type||'base').toLowerCase(),island=kind==='island',draw=kind==='drawer'||kind==='drawers',bed=kind==='bed'||kind==='bedframe',desk=kind==='desk'||kind==='table',upper=['wall','glass','hood'].includes(kind),seat=['chair','stool','sofa','lounge-chair'].includes(kind),table=['dining-table','coffee-table'].includes(kind);
  const soft=(x,y,z,W,H,D,C,e)=>cushion(x,Y+y,z,W,H,D,C,id,theta,tx,tz,e);
  const timber=/walnut|oak|ash/.test(String(p.finish));const b=(x,y,z,W,H,D,C,material=C===wood&&timber?1:C===top?2:0)=>box(x,Y+y,z,W,H,D,C,id,theta,tx,tz,material);
  if(Y===0){const fw=sw?d:w,fd=sw?w:d;for(let i=6;i>=1;i--){const off=i*12;box(tx,-1.5+(6-i)*.13,tz,fw+off, .10,fd+off,tint(floor,.80+i*.022));}}

  const plan=interiorPlan(p),worktop=worktopPlan(p);
  for(const t of worktop?.boxes||[]){const col=finish(t.finish),mat=t.material==='stone'?(t.finish==='granite'?8:2):9;box(t.x,Y+t.y,t.z,t.w,t.h,t.d,col,id,theta,tx,tz,mat,t.part);}
  if(plan){
   // Use the model's actual local BOM geometry, never a second inferred shelf/door count.
   const inspect=options.inspectId===id;
   for(const boxPlan of plan.boxes||[]){
    const {part,x,y,z,w:pw,h:ph,d:pd,material,finish:pf}=boxPlan;
    // View-only inspection removes fronts without changing the underlying config, price or BOM.
    if(inspect&&(/^door-/.test(part)||/^drawer-front-/.test(part)))continue;
    const glass=material==='glass',col=glass?rgb('#a5bdb7'):material==='drawer'?tint(finish(pf||p.finish),.88):finish(pf||p.finish);
    const code=glass?5:material==='stone'?2:/walnut|oak|ash/.test(String(pf||p.finish))?1:0;
    box(x,Y+y,z,pw,ph,pd,col,id,theta,tx,tz,code,part);
   }
   for(const r of plan.rails||[])rail(r,steel,id,theta,tx,tz,Y);
  }
  else if(bed){
 const leg=Math.min(120,h*.13),baseH=Math.min(250,h*.28),matt=Math.min(230,h*.25),headD=Math.min(105,d*.08),gap=Math.min(16,w*.025,d*.025),deckD=d-headD,mattD=deckD-2*gap,deckZ=headD/2,sleepTop=leg+baseH+matt;
 const cloth=wood.map(v=>clamp(v*.45+.48,0,1));
 for(const x of [-1,1])for(const z of [-1,1])b(x*(w/2-w*.12),leg/2,deckZ+z*(deckD/2-deckD*.12),Math.min(65,w*.12),leg,Math.min(65,deckD*.12),wood);
 b(0,leg+baseH/2,deckZ,w,baseH,deckD,wood);
 b(0,h/2,-d/2+headD*.2,w,h,headD*.4,wood);
 soft(0,h*.61,-d/2+headD*.68,w-2*gap,h*.76,headD*.64,cloth,Math.min(28,headD*.2));
 soft(0,leg+baseH+matt/2,deckZ,w-2*gap,matt,mattD,rgb('#ece7dc'),24);
 // Illustrative bedding, not a quoted product or manufacturing part.
 const ph=Math.min(70,h*.1),pd=Math.min(480,mattD*.25);
 for(const x of [-1,1])soft(x*w*.24,sleepTop+ph/2,-d/2+headD+gap+pd*.6,w*.36,ph,pd,rgb('#faf6ef'),18);
}
  else if(kind==='shelving'){
    b(-w/2+t/2,h/2,0,t,h,d,wood);b(w/2-t/2,h/2,0,t,h,d,wood);b(0,h/2,-d/2+t/2,w-2*t,h,t,tint(wood,.78));
    const n=Math.max(2,Math.min(7,Math.floor(h/350)));for(let i=0;i<=n;i++)b(0,t/2+i*(h-t)/n,0,w-2*t,t,d,wood);
  }
  else if(desk){const ct=Math.min(32,h*.08),cw=Math.min(w*.29,450),ih=h-ct; b(0,h-ct/2,0,w,ct,d,wood);b(w/2-t,ih/2,0,t*2,ih,d,wood);
    b(-w/2+cw/2,ih/2,0,cw,ih,d,wood);for(let j=0;j<3;j++){const fh=ih/3;b(-w/2+cw/2,fh*(j+.5),d/2-10,cw-4,fh-4,20,tint(wood,.88));} }
  else if(table){
    const ct=Math.min(kind==='coffee-table'?36:42,h*.12),legW=Math.min(kind==='coffee-table'?76:64,w*.09,d*.09);
    b(0,h-ct/2,0,w,ct,d,kind==='coffee-table'?top:wood,kind==='coffee-table'?2:1);
    const lh=h-ct;for(const x of [-1,1])for(const z of [-1,1])b(x*(w/2-legW*1.35),lh/2,z*(d/2-legW*1.35),legW,lh,legW,wood);
    if(kind==='dining-table')for(const z of [-1,1])b(0,lh-38,z*(d/2-legW*1.35),w-legW*2.7,76,legW*.55,wood);
  }
  else if(seat){
    const roomy=kind==='sofa'||kind==='lounge-chair',sh=h*(roomy?.49:.52),leg=Math.min(roomy?125:205,sh*.55),sw=roomy?Math.min(w*.13,170):Math.min(w*.08,38),sd=roomy?Math.min(d*.24,220):Math.min(d*.16,75),seatD=d-sd,cloth=wood.map(v=>clamp(v*.57+.35,0,1)),base=tint(cloth,.82),cush=tint(cloth,1.06),n=kind==='sofa'?Math.max(2,Math.min(4,Math.round(w/730))):1;
    const frameH=sh-leg,seatH=Math.min(roomy?135:75,frameH*.40),frameTop=sh-seatH;
    if(roomy)soft(0,leg+(frameTop-leg)/2,0,w,frameTop-leg,d,base,32);
    else b(0,frameTop-20,0,w-sw,40,d,wood);
    for(const x of [-1,1])for(const z of [-1,1])b(x*(w/2-Math.min(w*.09,110)),leg/2,z*(d/2-Math.min(d*.09,90)),Math.min(45,w*.08),leg,Math.min(45,d*.08),timber?wood:dark);
    const cw=(w-2*sw)/n;
    for(let i=0;i<n;i++)soft(-w/2+sw+cw*(i+.5),frameTop+seatH/2,sd/2,cw-6,seatH,seatD-10,cush,roomy?32:15);
    const backH=h-sh;
    if(kind!=='stool'){
      if(roomy){soft(0,sh+backH/2,-d/2+sd/2,w,backH,sd,base,35);for(let i=0;i<n;i++)soft(-w/2+sw+cw*(i+.5),sh+backH/2,-d/2+sd*.72,cw-8,backH-8,sd*.55,cush,30);}
      else soft(0,sh+backH/2,-d/2+sd/2,w-2*sw,backH,sd,cloth,15);
    }
    if(roomy){const ah=Math.min(backH*.66,220);for(const sign of [-1,1])soft(sign*(w-sw)/2,sh+ah/2,sd/2,sw,ah,seatD,cloth,28);}
  }
  else {
   const cap=worktop?.config?.thicknessMm??((!upper&&['hob','corner','dishwasher','dw'].includes(kind))?Math.min(h*.05,30):0),pl=upper?0:Math.min(80,h*.12),body=h-pl-cap;
   const recess=Math.min(14,d*.04),front=d/2-recess,faceT=Math.min(19,t),innerFront=front-faceT,insideD=innerFront+d/2;
   const carcass=tint(wood,.85),interior=tint(wood,.70);
   if(pl)b(0,pl/2,-recess,w-2*t,pl,d-2*recess-2*t,dark);
   // Individual dimensioned panel shells and dark reveals, not a solid placeholder cube.
   for(const sign of [-1,1])b(sign*(w-t)/2,pl+body/2,0,t,body,d,wood);
   b(0,pl+t/2,-recess/2,w-2*t,t,d-recess,carcass);
   b(0,pl+body-t/2,-recess/2,w-2*t,t,d-recess,carcass);
   b(0,pl+body/2,-d/2+t/2,w-2*t,body-2*t,t,carcass);
   if(cap&&worktop?.cutout&&kind==='sink'){
    // Illustrative basin rim inside canonical cutout; no verified appliance or drilling dimensions.
    const {w:sw,d:sd,x,z}=worktop.cutout;b(x,h-cap-2,z,sw,4,sd,dark);
    for(const sign of [-1,1]){b(x+sign*(sw-8)/2,h-cap/2,z,8,cap,sd,steel);b(x,h-cap/2,z+sign*(sd-8)/2,sw,cap,8,steel);}
   }else if(cap&&!worktop)b(0,h-cap/2,0,w,cap,d,top,2);
   const isFridge=kind==='fridge',isOven=kind==='oven'||kind==='hob'&&p.oven,glass=kind==='glass';
   const openBay=kind==='tv',cabDraw=draw||kind==='bedside',columns=island?Math.max(1,Math.ceil(w/900)):Math.max(1,Math.ceil((w-2*t)/620));
   const cw=(w-2*t)/columns,leafH=body-2*t;
   for(let i=1;i<columns;i++)b(-w/2+t+cw*i,pl+body/2,(innerFront-d/2)/2,t,body-2*t,insideD,carcass);
   for(let c=0;c<columns;c++){
     const X=-w/2+t+cw*(c+.5),fw=cw-5,open=openBay&&(columns===1||c===Math.floor(columns/2));
     if(open||glass){const n=kind==='tv'?2:Math.max(2,Math.min(6,Math.floor(leafH/320)));for(let j=1;j<n;j++)b(X,pl+t+leafH*j/n,(innerFront-d/2)/2,cw-t,t,insideD,wood);}
     if(open)continue;
     const weights=cabDraw?[.25,.35,.40]:isOven?[.25,.45,.30]:isFridge?[.36,.64]:kind==='tall'&&leafH>1800?[.77,.23]:[1];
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
export function createRenderer(canvas,onSelect=()=>{},options={}){
 let project=null,selected=null,viewOptions={inspectId:options.inspectId},az=options.az??.58,el=options.el??.47,zoom=1,pan=[0,0],disposed=false,gl=null,ctx=null,prog,buf,pos,col,matAttr,edgeAttr,frame=0,projected=[],listeners=[];
 const listen=(el,k,fn,opt)=>{el.addEventListener(k,fn,opt);listeners.push(()=>el.removeEventListener(k,fn,opt))};
 try{gl=canvas.getContext('webgl',{antialias:true,alpha:false,preserveDrawingBuffer:!!options.preview});if(gl){
  const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
  prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,'attribute vec3 aPos; attribute vec3 aCol; attribute vec4 aMat; attribute vec4 aEdge; varying vec3 vCol; varying vec4 vMat; varying vec4 vEdge;void main(){gl_Position=vec4(aPos,1.);vCol=aCol;vMat=aMat;vEdge=aEdge;}'));
  gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,`precision mediump float;varying vec3 vCol;varying vec4 vMat;varying vec4 vEdge;
   float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*4375.8545);}
   void main(){vec3 q=vMat.xyz;float shade=1.;
   if(vMat.w>.5&&vMat.w<1.5){float g=sin(q.x*37.+q.z*39.+sin(q.y*2.7)*1.8)+.45*sin(q.x*103.+q.z*97.+sin(q.y*11.));shade=.995+g*.023;}
   if(vMat.w>1.5&&vMat.w<2.5){float v=sin(q.x*8.+q.z*11.+sin(q.x*5.-q.z*7.)*1.1);shade=.994-.018*pow(abs(v),17.);}
   if(vMat.w>2.5&&vMat.w<3.5){shade=.993+.008*sin(q.x*45.+sin(q.z*3.)*2.);}if(vMat.w>7.5&&vMat.w<8.5){shade=.96+.045*sin(q.x*123.+q.z*133.)*sin(q.z*97.+q.y*103.);}
   if(vMat.w>3.5&&vMat.w<4.5){shade=.99+.009*sin(q.x*85.+q.y*55.)*sin(q.z*80.+q.y*45.);}
   if(vEdge.z>0.){float border=min(min(vEdge.x,vEdge.y),min(vEdge.z-vEdge.x,vEdge.w-vEdge.y));shade*=.67+.33*smoothstep(0.,7.,border);}
   gl_FragColor=vec4(clamp(vCol*shade,0.,1.),vMat.w>4.5&&vMat.w<5.5?.30:1.);}`));
  gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));pos=gl.getAttribLocation(prog,'aPos');col=gl.getAttribLocation(prog,'aCol');matAttr=gl.getAttribLocation(prog,'aMat');edgeAttr=gl.getAttribLocation(prog,'aEdge');buf=gl.createBuffer();
 }}catch(e){gl=null;}
 if(!gl)ctx=canvas.getContext('2d');
 canvas.tabIndex=0;canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Interactive 3D design. Arrow keys orbit, plus/minus zoom, Home resets, Enter cycles furniture selection.');canvas.style.touchAction='none';
 const schedule=()=>{if(!frame&&!disposed)frame=requestAnimationFrame(()=>{frame=0;draw();})};
 function draw(){
  if(!project||disposed)return;
  const rect=canvas.getBoundingClientRect(),ratio=Math.min(options.pixelRatio??(devicePixelRatio||1),2,Math.sqrt(3200000/Math.max(1,rect.width*rect.height))),ww=Math.max(1,Math.round(rect.width*ratio)),hh=Math.max(1,Math.round(rect.height*ratio));
  if(canvas.width!==ww||canvas.height!==hh){canvas.width=ww;canvas.height=hh;}
  const r=project.room,center=[r.w/2,r.h*.39,r.d/2],cam=[Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)],right=[Math.cos(az),0,-Math.sin(az)],up=[-Math.sin(az)*Math.sin(el),Math.cos(el),-Math.cos(az)*Math.sin(el)],span=Math.hypot(r.w,r.d,r.h);
  const corners=[];for(const x of [0,r.w])for(const y of [0,r.h])for(const z of [0,r.d])corners.push([x,y,z].map((v,i)=>v-center[i]));
  // Actual perspective projection for rendered previews, bounded to keep the full measured room in view.
  // Editor remains orthographic for reliable pick/measure interactions.
  const cameraDistance=span*1.45, factor=a=>options.perspective?cameraDistance/Math.max(span*.35,cameraDistance-dot(a,cam)):1;
  const component=(a,v)=>dot(a,v)*factor(a);
  const extent=v=>Math.max(...corners.map(p=>component(p,v)))-Math.min(...corners.map(p=>component(p,v))),mid=v=>(Math.max(...corners.map(p=>component(p,v)))+Math.min(...corners.map(p=>component(p,v))))/2;
  const scale=Math.min(ww*.89/extent(right),hh*.89/extent(up))*zoom,rx=mid(right),uy=mid(up);
  const projectPoint=v=>{const a=v.map((x,i)=>x-center[i]);return [ww/2+(component(a,right)-rx)*scale+pan[0]*ratio,hh/2-(component(a,up)-uy)*scale+pan[1]*ratio,dot(a,cam)];};
  projected=geometry(project,selected,az,viewOptions).filter(f=>{if(!options.perspective)return dot(f.n,cam)>.00001;const mid=f.vs[0].map((_,i)=>f.vs.reduce((sum,v)=>sum+v[i],0)/f.vs.length);return dot(f.n,center.map((v,i)=>v+cam[i]*cameraDistance-mid[i]))>.00001}).map(f=>({...f,p:f.vs.map(projectPoint),color:tint(f.c,.70+.30*Math.max(0,dot(f.n,norm([.5,1,.6]))))}));
  if(gl){gl.viewport(0,0,ww,hh);gl.clearColor(.945,.934,.91,1);gl.clearDepth(1);gl.enable(gl.DEPTH_TEST);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(prog);
   const paint=polys=>{const verts=[];for(const f of polys)for(const i of [0,1,2,0,2,3]){const [x,y,z]=f.p[i];verts.push(x/ww*2-1,1-y/hh*2,-z/span,...(f.vn?.[i]?tint(f.c,.70+.30*Math.max(0,dot(f.vn[i],norm([.5,1,.6])))):f.color),...f.vs[i].map(q=>q/1000),f.material,...(f.edge?.[i]??[0,0,0,0]));}
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(col);gl.enableVertexAttribArray(matAttr);gl.enableVertexAttribArray(edgeAttr);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,56,0);gl.vertexAttribPointer(col,3,gl.FLOAT,false,56,12);gl.vertexAttribPointer(matAttr,4,gl.FLOAT,false,56,24);gl.vertexAttribPointer(edgeAttr,4,gl.FLOAT,false,56,40);gl.drawArrays(gl.TRIANGLES,0,verts.length/14);};
   gl.depthMask(true);gl.disable(gl.BLEND);paint(projected.filter(f=>f.material!==5));
   const transparent=projected.filter(f=>f.material===5).sort((a,b)=>a.p.reduce((n,v)=>n+v[2],0)-b.p.reduce((n,v)=>n+v[2],0));
   if(transparent.length){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);paint(transparent);gl.depthMask(true);gl.disable(gl.BLEND);}

  } else if(ctx){ctx.fillStyle='#f1eee8';ctx.fillRect(0,0,ww,hh);let sorted=projected.slice().sort((a,b)=>a.p.reduce((n,v)=>n+v[2],0)-b.p.reduce((n,v)=>n+v[2],0));for(const f of sorted){ctx.beginPath();f.p.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle='rgb('+f.color.map(v=>Math.round(v*255)).join(',')+')';ctx.globalAlpha=f.material===5?.30:1;ctx.fill();ctx.globalAlpha=1;}}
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
 function reset(){az=options.az??.58;el=options.el??.47;zoom=1;pan=[0,0];schedule();}
 listen(canvas,'keydown',e=>{if(!project)return;const k=e.key;if(k==='Home')reset();else if(k==='Enter'){const ps=project.pieces||[];if(ps.length)onSelect(ps[(ps.findIndex(p=>p.id===selected)+1)%ps.length].id);}else if(k==='+'||k==='=')zoom=clamp(zoom*1.15,.45,4);else if(k==='-')zoom=clamp(zoom/1.15,.45,4);else if(k==='ArrowLeft')az-=.16;else if(k==='ArrowRight')az+=.16;else if(k==='ArrowUp')el=clamp(el+.12,.14,1.49);else if(k==='ArrowDown')el=clamp(el-.12,.14,1.49);else return;e.preventDefault();schedule();});
 const ro=typeof ResizeObserver!=='undefined'?new ResizeObserver(schedule):null;ro?.observe(canvas);if(!ro)listen(window,'resize',schedule);
 return {render(p,s,opts={}){project=p;selected=s;viewOptions={inspectId:opts.inspectId??options.inspectId};draw();},reset,backend:gl?'webgl':ctx?'2d':'unavailable',dispose(){if(disposed)return;disposed=true;if(frame)cancelAnimationFrame(frame);ro?.disconnect();listeners.forEach(f=>f());if(gl){gl.deleteBuffer(buf);for(const sh of gl.getAttachedShaders(prog)||[])gl.deleteShader(sh);gl.deleteProgram(prog);if(options.preview)gl.getExtension('WEBGL_lose_context')?.loseContext();}project=null;projected=[];}};
}

// The proposed-design preview draws the identical editable object, not an AI-generated image.
// Synchronous PNG capture is await-compatible. A fresh canvas and bounded context are released every time.
export function renderPreview(project,{width=640,height=420,az=.58,el=.47,perspective=true,inspectId}={}){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<80||height<80||width>1600||height>1600||width*height>2000000)throw new RangeError('Preview size out of range');
 if(!project?.room||!Array.isArray(project.pieces))throw new TypeError('Valid editable project required');
 let canvas,renderer;
 const make=()=>{const el=document.createElement('canvas');el.width=width;el.height=height;Object.assign(el.style,{position:'fixed',left:'-20000px',top:'0',width:width+'px',height:height+'px',maxWidth:'none',maxHeight:'none',display:'block',visibility:'hidden',pointerEvents:'none'});el.setAttribute('aria-hidden','true');(document.body||document.documentElement).appendChild(el);return el;};
 try{
  canvas=make();renderer=createRenderer(canvas,()=>{},{preview:true,pixelRatio:1,az,el,perspective,inspectId});
  if(renderer.backend==='unavailable'){renderer.dispose();canvas.remove();canvas=make();const original=canvas.getContext.bind(canvas);canvas.getContext=(kind,...args)=>kind==='webgl'?null:original(kind,...args);renderer=createRenderer(canvas,()=>{},{preview:true,pixelRatio:1,az,el,perspective,inspectId});}
  if(renderer.backend==='unavailable')throw new Error('Design preview unavailable');
  renderer.render(project,null,{inspectId});const data=canvas.toDataURL('image/png');if(!data.startsWith('data:image/png;base64,'))throw new Error('Design preview capture unavailable');return data;
 }finally{renderer?.dispose();canvas?.remove();}
}
