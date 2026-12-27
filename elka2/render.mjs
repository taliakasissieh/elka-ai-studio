import {interiorPlan, worktopPlan, lightingPlan, deskConceptPlan, consoleConceptPlan, vanityConceptPlan, tableProfilePlan, sectionalPlan, upholsteryProfilePlan, glazingProfilePlan,doorHingeFor,handleSystemFor,claddingPlan,platformBedPlan,validate} from './model.mjs';
import {cabinetOperationPlan} from './cabinet-operation.mjs';
import {resolveOperablePart} from './part-operation.mjs';
import {wallSegments,roomColumnZones,featureWorldSpan} from './room-features.mjs';
import {roomNotchRect,roomFloorRectangles,roomWallRuns} from './room-footprint.mjs';
import {initialWalkPose,moveWalkPose,walkPoseValid} from './walk-camera.mjs';
// ELKA 2.0 native WebGL concept renderer. Model units mm; this is not a factory drawing.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const colors={walnut:'#795037',oak:'#bf9568','light oak':'#d5bb93',white:'#e6e2db',black:'#333433',charcoal:'#333433',sand:'#d6bd9b',cream:'#e3d5bd',sage:'#9ba696',grey:'#96999a',gray:'#96999a',ash:'#b3a894',marble:'#e7e6e1',quartz:'#e5e0d6',granite:'#79756c',laminate:'#b8a98c'};
const finish=v=>{v=String(v||'walnut').toLowerCase().replace(/^m-/,'').replace(/-/g,' ');return rgb(/^#[0-9a-f]{6}$/.test(v)?v:colors[v]||colors[Object.keys(colors).find(k=>v.includes(k))]||colors.walnut)};
const tint=(c,v)=>c.map(q=>clamp(q*v,0,1)), norm=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)}, dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
const faces=[[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]];
const normals=[[0,0,-1],[0,0,1],[-1,0,0],[1,0,0],[0,-1,0],[0,1,0]];
const floor=rgb('#d7c8b6'), wall=rgb('#f0ebe4'), steel=rgb('#a99c84'), dark=rgb('#393430'), top=rgb('#eee9df');
// Optional wardrobe display styling. Derive every prop from actual free
// interior cavities and the existing hanging rail, never from an assumed
// cabinet SKU, drawer opening, or external photograph. These props are not
// modeled stock, cut-list panels, hanger hardware, or installed/sold textiles.
export function wardrobeStylingPlan(piece){
 const ip=interiorPlan(piece);
 if(!ip||ip.issues?.length||ip.boxes.some(b=>b.part==='partition-vertical')||!['wardrobe','shelving','display'].includes(piece.type)||!['open','glass'].includes(ip.config.front))return {garments:[],stacks:[]};
 const boxes=ip.boxes,by=name=>boxes.find(b=>b.part===name),left=by('side-left'),right=by('side-right'),back=by('back'),bottom=by('bottom'),top=by('top');
 if(!left||!right||!back||!bottom||!top)return {garments:[],stacks:[]};
 const x0=left.x+left.w/2+18,x1=right.x-right.w/2-18,z0=back.z+back.d/2+18,z1=Math.min(left.z+left.d/2,...boxes.filter(b=>b.material==='front'||b.material==='glass').map(b=>b.z-b.d/2))-18;
 const floorY=bottom.y+bottom.h/2,ceilY=top.y-top.h/2,drawTop=Math.max(floorY,...boxes.filter(b=>/^drawer-/.test(b.part)).map(b=>b.y+b.h/2)),shelves=boxes.filter(b=>/^shelf-\d+$/.test(b.part)).sort((a,b)=>a.y-b.y);
 const palette=['#e4dac6','#b8a38e','#777b69','#c9b9a9','#555653','#e9e3d8'],garments=[],stacks=[];
 for(const rail of ip.rails||[]){
  const lo=Math.max(drawTop,...shelves.filter(s=>s.y+s.h/2<rail.y).map(s=>s.y+s.h/2)),hi=Math.min(ceilY,...shelves.filter(s=>s.y-s.h/2>rail.y).map(s=>s.y-s.h/2)),width=Math.min(rail.w-64,x1-x0-10),span=Math.min(410,(Math.min(rail.z-z0,z1-rail.z))*2-12),available=rail.y-lo-115;
  if(width<120||span<275||available<345||hi-rail.y<24)continue;
  const count=Math.min(7,Math.max(1,Math.floor(width/132))),spacing=Math.min(140,width/count),thickness=Math.min(48,spacing*.60);
  for(let i=0;i<count;i++){
   const x=rail.x+(i-(count-1)/2)*spacing;if(x-thickness/2<x0||x+thickness/2>x1)continue;
   const length=Math.min(available,ip.config.hanging==='long'?[1120,960,1240,1050,1160,1000,1220][i%7]:[670,570,735,610,690,630,720][i%7]);
   if(length<345)continue;
   const yaw=i%3===0?.12:i%3===1?-.08:.06,xExtent=thickness/2+span/2*Math.abs(Math.sin(yaw));if(x-xExtent<x0||x+xExtent>x1)continue;
   garments.push({x,z:rail.z,railY:rail.y,railDiameter:rail.diameter,span,thickness,length,yaw,xExtent,color:palette[i%palette.length],floorY:lo,ceilY:hi});
  }
 }
 const supports=[...(ip.rails?.length||drawTop>floorY+1?[]:[bottom]),...shelves];
 // Select a restrained number of real, separate shelf cavities. A stack
 // sits on the actual shelf top (not a fictional vertical grid).
 const cavities=[];
 for(const [si,s] of supports.entries()){
  const y=s.y+s.h/2,next=Math.min(ceilY,...shelves.filter(b=>b.y-b.h/2>y+.01).map(b=>b.y-b.h/2));
  if(y<drawTop-.01||next-y<132||ip.rails.some(r=>r.y>y&&r.y<next))continue;
  const ax0=Math.max(x0,s.x-s.w/2+25),ax1=Math.min(x1,s.x+s.w/2-25),az0=Math.max(z0,s.z-s.d/2+25),az1=Math.min(z1,s.z+s.d/2-25),availW=ax1-ax0,availD=az1-az0;
  if(availW<170||availD<135)continue;
  cavities.push({si,s,y,next,ax0,ax1,az0,az1,availW,availD});
 }
 // Spread a handful of stacks across lower/middle/upper actual shelves,
 // preserving negative space instead of filling every lowest opening.
 const chosen=cavities.length>5?Array.from({length:5},(_,i)=>cavities[Math.round(i*(cavities.length-1)/4)]):cavities;
 for(const {si,s,y,next,ax0,ax1,az0,az1,availW,availD} of chosen){
  const count=availW>630&&chosen.length<=3&&stacks.length<4?2:1,sw=Math.min(300,availW/(count===2?2.45:1.42)),sd=Math.min(310,availD*.77),lh=Math.min(43,(next-y-20)/3),layers=next-y>190?3:2;
  for(let i=0;i<count;i++){
   if(stacks.length>=5)break;const cx=(ax0+ax1)/2+(i-(count-1)/2)*(sw+30),cz=(az0+az1)/2+Math.min(18,(availD-sd)/3);
   if(cx-sw/2<ax0||cx+sw/2>ax1||cz-sd/2<az0||cz+sd/2>az1)continue;
   stacks.push({x:cx,z:cz,y,w:sw,d:sd,layerH:lh,layers,colors:Array.from({length:layers},(_,j)=>palette[(si+i+j+1)%palette.length]),shelfPart:s.part,ceilY:next});
  }
 }
 return {garments,stacks};
}
export function geometry(project,selected,az,options={}){
 const out=[],r=project.room, W=r.w,D=r.d,H=r.h;
 let stagedWardrobes=0;
 const box=(cx,cy,cz,w,h,d,c,id=null,theta=0,tx=0,tz=0,material=0,part=null,grip=0)=>{
   if(![cx,cy,cz,w,h,d].every(Number.isFinite)||Math.min(w,h,d)<=0)return;
   const ca=Math.cos(theta),sa=Math.sin(theta),transform=([x,y,z])=>[tx+x*ca+z*sa,y,tz-x*sa+z*ca];
   const vs=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]].map(([x,y,z])=>transform([cx+x*w/2,cy+y*h/2,cz+z*d/2]));
   faces.forEach((f,i)=>{const [nx,ny,nz]=normals[i],n=[nx*ca+nz*sa,ny,-nx*sa+nz*ca];
    // Surface-only seam cue on the actual outward face of a model door/drawer. No extra mesh or dimensions.
    const frontEdge=/^(blind-front$|door-|drawer-front-|desk-drawer-front-|dresser-|vanity-drawer-\d+$|console-drawer-\d+$|media-base-|fridge-door-|oven-door-|sink-door-|hob-front-)/.test(part||'');
    // The exposed front end of an existing canonical carcass panel gets the
    // same millimetre-scale surface edge cue, never new trims, grips or mesh.
    const carcassEdge=/^(side-left|side-right|top|bottom|partition-vertical|shelf-\d+(?:-left|-right)?)$/.test(part||'');
    const edge=(frontEdge||carcassEdge)&&i===1?[[0,0,w,h],[w,0,w,h],[w,h,w,h],[0,h,w,h]]:frontEdge&&i===0&&material===5?[[0,0,h,w],[h,0,h,w],[h,w,h,w],[0,w,h,w]]:null;
    out.push({vs:f.map(j=>vs[j]),n,c,id,material,part,edge,grip:i===1&&!carcassEdge?grip:0,theta});});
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
 const cushion=(cx,cy,cz,w,h,d,c,id,theta,tx,tz,edge,material=4,part=null)=>{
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
   const push=(vs,vn)=>{const a=vs[1].map((x,i)=>x-vs[0][i]),b=vs[2].map((x,i)=>x-vs[0][i]);let n=norm([a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]);const mid=vs[0].map((x,i)=>vs.reduce((q,v)=>q+v[i],0)/vs.length-center[i]);if(dot(n,mid)<0)n=n.map(v=>-v);out.push({vs,n,vn,c,id,material,part});};
   const N=rings[0].vertices.length;
   for(let i=0;i<3;i++)for(let j=0;j<N;j++){const k=(j+1)%N,r=rings[i],q=rings[i+1];push([r.vertices[j],r.vertices[k],q.vertices[k],q.vertices[j]],[r.normals[j],r.normals[k],q.normals[k],q.normals[j]]);}
   for(const [r,sign] of [[rings[0],-1],[rings[3],1]])for(let j=1;j<N-1;j++)push([r.vertices[0],r.vertices[j],r.vertices[j+1],r.vertices[j+1]],Array(4).fill([0,sign,0]));
 };
 // Crowned pillow/seat mesh, rounded perimeter and gently curved broad faces.
 // Actual upholstery silhouette remains inside the exact local part envelope.
 const pillow=(cx,cy,cz,w,h,d,c,id,theta,tx,tz,part,axis='y',flatBottom=false)=>{
   if(![w,h,d].every(v=>Number.isFinite(v)&&v>0))return;
   const H=axis==='z'?d:h,D=axis==='z'?h:d,ca=Math.cos(theta),sa=Math.sin(theta),decorative=/styling-pillow|bedding-pillow/.test(part||''),round=Math.min(w*(decorative?.36:.23),D*(decorative?.36:.23),H*(decorative?.65:.42)),bulge=Math.min(H*(decorative?.31:.19),Math.min(w,D)*(decorative?.14:.065));
   const local=([x,y,z])=>axis==='z'?[cx+x,cy+z,cz+y]:[cx+x,cy+y,cz+z],tr=v=>{const [x,y,z]=local(v);return[tx+x*ca+z*sa,y,tz-x*sa+z*ca];},rn=v=>{const [x,y,z]=axis==='z'?[v[0],v[2],v[1]]:v;return norm([x*ca+z*sa,y,-x*sa+z*ca]);};
   const outline=[];for(const [sx,sz,start]of [[1,1,0],[-1,1,Math.PI/2],[-1,-1,Math.PI],[1,-1,3*Math.PI/2]])for(let i=0;i<4;i++){const a=start+i*Math.PI/6,nx=Math.cos(a),nz=Math.sin(a);outline.push({x:sx*(w/2-round)+round*nx,z:sz*(D/2-round)+round*nz,nx,nz});}
   const N=outline.length,center=tr([0,0,0]);
   const face=(vs,vn,C)=>{const a=vs[1].map((v,i)=>v-vs[0][i]),b=vs[2].map((v,i)=>v-vs[0][i]);let n=norm([a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]);const mid=vs[0].map((_,i)=>vs.reduce((sum,v)=>sum+v[i],0)/vs.length);if(dot(n,mid.map((v,i)=>v-center[i]))<0)n=n.map(v=>-v);out.push({vs,n,vn,c:C,id,material:4,part});};
   const top=(sign,r,i)=>{const q=outline[i];return tr([q.x*r,flatBottom&&sign<0?-H/2:sign*(H/2-bulge*r*r),q.z*r]);};
   const normal=(sign,r,i)=>{const q=outline[i];return flatBottom&&sign<0?rn([0,-1,0]):rn([q.nx*r*Math.min(.5,bulge*4/w),sign,q.nz*r*Math.min(.5,bulge*4/D)]);};
   for(const sign of [-1,1])for(let i=0;i<N;i++){const j=(i+1)%N;
    for(const [lo,hi]of [[.30,.65],[.65,1]])face([top(sign,lo,i),top(sign,hi,i),top(sign,hi,j),top(sign,lo,j)],[normal(sign,lo,i),normal(sign,hi,i),normal(sign,hi,j),normal(sign,lo,j)],c);
    face([tr([0,sign*H/2,0]),top(sign,.30,i),top(sign,.30,j),top(sign,.30,j)],[rn([0,sign,0]),normal(sign,.30,i),normal(sign,.30,j),normal(sign,.30,j)],c);
   }
   // Narrow continuous piping/seam shading is part of the upholstered surface, not an added SKU.
   const side=(y,i)=>{const q=outline[i];return tr([q.x,y,q.z]);};
   const sideN=i=>rn([outline[i].nx,0,outline[i].nz]),yEdge=H/2-bulge,seam=Math.min(2.5,H*.04);
   for(let i=0;i<N;i++){const j=(i+1)%N;for(const [lo,hi,C] of [[flatBottom?-H/2:-yEdge,-seam,c],[-seam,seam,tint(c,flatBottom?.93:.81)],[seam,yEdge,c]])face([side(lo,i),side(lo,j),side(hi,j),side(hi,i)],[sideN(i),sideN(j),sideN(j),sideN(i)],C);}
 };
 // Tailored actual seating cushion: a closed, crowned loft with soft
 // waterfall shoulders and an integrated narrow seam return. Same part
 // envelope, same textile material and face budget as the prior cushion.
 // No separate piping mesh/SKU, foam specification or comfort claim.
 const tailoredCushion=(cx,cy,cz,w,h,d,c,id,theta,tx,tz,part,axis='y')=>{
   if(![w,h,d].every(v=>Number.isFinite(v)&&v>0))return;
   const H=axis==='z'?d:h,D=axis==='z'?h:d,ca=Math.cos(theta),sa=Math.sin(theta),round=Math.min(w*.23,D*.23,H*.42);
   const local=([x,y,z])=>axis==='z'?[cx+x,cy+z,cz+y]:[cx+x,cy+y,cz+z],tr=v=>{const [x,y,z]=local(v);return[tx+x*ca+z*sa,y,tz-x*sa+z*ca];},rn=v=>{const [x,y,z]=axis==='z'?[v[0],v[2],v[1]]:v;return norm([x*ca+z*sa,y,-x*sa+z*ca]);};
   const outline=[];for(const [sx,sz,start]of [[1,1,0],[-1,1,Math.PI/2],[-1,-1,Math.PI],[1,-1,3*Math.PI/2]])for(let i=0;i<4;i++){const a=start+i*Math.PI/6,nx=Math.cos(a),nz=Math.sin(a);outline.push({x:sx*(w/2-round)+round*nx,z:sz*(D/2-round)+round*nz,nx,nz});}
   const N=outline.length,center=tr([0,0,0]),shape=[[.86,-.5],[.96,-.43],[1,-.26],[1,.08],[.998,.15],[.990,.175],[.956,.31],[.80,.44]];
   const face=(vs,vn,C)=>{const a=vs[1].map((v,i)=>v-vs[0][i]),b=vs[2].map((v,i)=>v-vs[0][i]);let n=norm([a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]);const mid=vs[0].map((_,i)=>vs.reduce((sum,v)=>sum+v[i],0)/vs.length);if(dot(n,mid.map((v,i)=>v-center[i]))<0)n=n.map(v=>-v);out.push({vs,n,vn,c:C,id,material:4,part});};
   const point=(k,i)=>{const [r,y]=shape[k],q=outline[i];return tr([q.x*r,y*H,q.z*r]);};
   // Tangent-derived normals across the lofted shoulder; the bottom stays
   // flat on its existing support, the visible upper face crowns gently.
   const smooth=(k,i)=>{const q=outline[i],a=k===0?[.60,-.5]:shape[k-1],b=k===shape.length-1?[0,.5]:shape[k+1],dr=b[0]-a[0],dy=(b[1]-a[1])*H,span=q.x*q.nx+q.z*q.nz;return rn([q.nx*dy,-dr*span,q.nz*dy]);};
   for(let k=0;k<shape.length-1;k++)for(let i=0;i<N;i++){const j=(i+1)%N;face([point(k,i),point(k,j),point(k+1,j),point(k+1,i)],[smooth(k,i),smooth(k,j),smooth(k+1,j),smooth(k+1,i)],k===4?tint(c,.89):c);}
   for(let i=0;i<N;i++){const j=(i+1)%N,last=shape.length-1,base=rn([0,-1,0]),tip=rn([0,1,0]);
     face([tr([0,-H/2,0]),point(0,i),point(0,j),point(0,j)],[base,base,base,base],c);
     face([tr([0,H/2,0]),point(last,i),point(last,j),point(last,j)],[tip,smooth(last,i),smooth(last,j),smooth(last,j)],c);
   }
 };
 // Tailored vertical headboard upholstery: individually crowned rectangular
 // channels with a rounded shoulder, soft seam return and flat attachment plane.
 // All coordinates stay within the existing channel envelope, and there is no
 // separate piping mesh, hardware or manufacturing part.
 const headboardChannel=(cx,cy,cz,w,h,d,c,id,theta,tx,tz,part,contour=(_,y)=>y,backing=false)=>{
   if(![w,h,d].every(v=>Number.isFinite(v)&&v>0))return;
   const ca=Math.cos(theta),sa=Math.sin(theta),tr=([x,y,z])=>[tx+x*ca+z*sa,y,tz-x*sa+z*ca],rn=([x,y,z])=>norm([x*ca+z*sa,y,-x*sa+z*ca]);
   const radius=Math.min(w*(backing?.07:.14),h*.065,d*(backing?1.5:.43)),crown=backing?0:Math.min(d*.50,w*.13),X=[-1,-.97,-.88,-.65,-.35,0,.35,.65,.88,.97,1],Y=[-1,-.98,-.94,-.86,-.45,0,.45,.86,.94,.98,1];
   const point=(u,v,back=false)=>{
     const y=v*h/2,q=Math.max(0,Math.abs(y)-(h/2-radius)),width=w/2-radius+Math.sqrt(Math.max(0,radius*radius-q*q));
     const shoulder=Math.pow(Math.abs(v),14),edge=Math.pow(Math.abs(u),4.5);
     const z=back?cz-d/2:cz+d/2-crown*(.82*edge+.18*shoulder);
     const x=cx+u*width;return[x,contour(x,cy+y),z];
   };
   const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((q,i)=>q-b[i]);
   const smooth=(u,v)=>{const dx=sub(point(Math.min(1,u+.001),v),point(Math.max(-1,u-.001),v)),dy=sub(point(u,Math.min(1,v+.001)),point(u,Math.max(-1,v-.001)));return rn(norm(cross(dx,dy)));};
   const emit=(points,N,C)=>{const vs=points.map(tr),n=norm(cross(sub(vs[1],vs[0]),sub(vs[2],vs[0])));out.push({vs,n,vn:N,c:C,id,material:4,part});};
   for(let i=0;i<X.length-1;i++)for(let j=0;j<Y.length-1;j++){
     const a=X[i],b=X[i+1],v=Y[j],t=Y[j+1],profile=[[a,v],[b,v],[b,t],[a,t]],seam=i===0||i===X.length-2||j===0||j===Y.length-2;
     emit(profile.map(([u,z])=>point(u,z)),profile.map(([u,z])=>smooth(u,z)),seam?tint(c,.94):c);
   }
   // The padded face closes back to the existing solid headboard attachment.
   const edge=[...X.map(u=>[u,-1]),...Y.slice(1).map(v=>[1,v]),...X.slice(0,-1).reverse().map(u=>[u,1]),...Y.slice(1,-1).reverse().map(v=>[-1,v])];
   for(let i=0;i<edge.length;i++){
     const a=edge[i],b=edge[(i+1)%edge.length],af=point(...a),bf=point(...b),ab=point(...a,true),bb=point(...b,true),side=norm(cross(sub(ab,af),sub(bb,af)));
     emit([af,ab,bb,bf],Array(4).fill(rn(side)),tint(c,.95));
     const mid=[cx,contour(cx,cy),cz-d/2];emit([mid,bb,ab,ab],Array(4).fill(rn([0,0,-1])),c);
   }
 };
 // One sculpted upholstered arm surface within the existing concept box.
 // Narrower, gently lower front profile and a shaded sewn seam: no additional
 // hardware, physical trim, decorative object or manufacturing part.
 const armLoft=(cx,cy,cz,w,h,d,c,id,theta,tx,tz,part)=>{
   if(![w,h,d].every(v=>Number.isFinite(v)&&v>0))return;
   const ca=Math.cos(theta),sa=Math.sin(theta),tr=([x,y,z])=>[tx+x*ca+z*sa,y,tz-x*sa+z*ca],rn=([x,y,z])=>norm([x*ca+z*sa,y,-x*sa+z*ca]);
   const bottom=cy-h/2,seamU=.89,seamHalf=Math.min(.009,1.5/d),samples=[0,.08,.30,.50,.76,seamU-seamHalf,seamU+seamHalf,1],rings=[];
   for(const u of samples){
    const ww=w*(.88+.12*Math.sin(Math.PI*u)),hh=h*(1-.16*u*u),k=Math.min(ww*.29,hh*.22),centerY=bottom+hh/2,z=cz+(u-.5)*d,points=[];
    // Rounded rectangular XY cross-section, with smooth transition along Z.
    for(const [sx,sy,start] of [[1,1,0],[-1,1,Math.PI/2],[-1,-1,Math.PI],[1,-1,Math.PI*1.5]])for(let j=0;j<4;j++){
      const a=start+j*Math.PI/6;
      points.push([cx+sx*(ww/2-k)+k*Math.cos(a),centerY+sy*(hh/2-k)+k*Math.sin(a),z]);
    }
    rings.push({points,center:[cx,centerY,z]});
   }
   const N=rings[0].points.length,cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((v,i)=>v-b[i]);
   const normals=rings.map((r,i)=>r.points.map((p,j)=>{
    const tangent=sub(r.points[(j+1)%N],r.points[(j+N-1)%N]),along=sub(rings[Math.min(i+1,rings.length-1)].points[j],rings[Math.max(0,i-1)].points[j]);
    let n=norm(cross(tangent,along));if(dot(n,sub(p,r.center))<0)n=n.map(x=>-x);return rn(n);
   }));
   const push=(local,vn,color,reference)=>{
    const vs=local.map(tr),a=sub(vs[1],vs[0]),b=sub(vs[2],vs[0]);let n=norm(cross(a,b));
    const center=vs[0].map((_,i)=>vs.reduce((sum,v)=>sum+v[i],0)/vs.length),ref=tr(reference);
    if(dot(n,sub(center,ref))<0)n=n.map(x=>-x);
    out.push({vs,n,vn,c:color,id,material:4,part});
   };
   for(let i=0;i<rings.length-1;i++)for(let j=0;j<N;j++){
    const k=(j+1)%N,a=rings[i],b=rings[i+1],ref=a.center.map((v,m)=>(v+b.center[m])/2),seam=i===5;
    push([a.points[j],a.points[k],b.points[k],b.points[j]],[normals[i][j],normals[i][k],normals[i+1][k],normals[i+1][j]],seam?tint(c,.87):c,ref);
   }
   for(const [i,sign] of [[0,-1],[rings.length-1,1]]){
    const r=rings[i],n=rn([0,0,sign]),ref=[cx,r.center[1],r.center[2]-sign];
    for(let j=0;j<N;j++)push([r.center,r.points[j],r.points[(j+1)%N],r.points[(j+1)%N]],Array(4).fill(n),c,ref);
   }
 };
 // Rounded horizontal tabletop profile independent of slab thickness. The
 // underside is the full rounded support surface from the shared model plan;
 // the upper surface has a restrained rolled edge, still reaching exact H.
 const roundedTableTop=(cx,cy,cz,w,h,d,radius,c,id,theta,tx,tz,material,part)=>{
  if(![w,h,d,radius].every(v=>Number.isFinite(v)&&v>0)||radius>Math.min(w,d)/2)return;
  const ca=Math.cos(theta),sa=Math.sin(theta),tr=([x,y,z])=>[tx+x*ca+z*sa,y,tz-x*sa+z*ca],rn=([x,y,z])=>norm([x*ca+z*sa,y,-x*sa+z*ca]);
  const edge=Math.min(6,h*.16,radius*.12),N=8;
  const ring=(y,inset,a)=>{const points=[],normals=[],rr=radius-inset;
   for(const [sx,sz,start] of [[1,1,0],[-1,1,Math.PI/2],[-1,-1,Math.PI],[1,-1,Math.PI*1.5]])for(let i=0;i<=N;i++){
    const t=start+i*Math.PI/(2*N),nx=Math.cos(t),nz=Math.sin(t);
    points.push(tr([cx+sx*(w/2-radius)+rr*nx,cy+y,cz+sz*(d/2-radius)+rr*nz]));normals.push(rn([nx*Math.cos(a),Math.sin(a),nz*Math.cos(a)]));
   }return {points,normals};
  };
  const rings=[ring(-h/2,0,0),...Array.from({length:5},(_,i)=>{const a=i*Math.PI/8;return ring(h/2-edge+edge*Math.sin(a),edge*(1-Math.cos(a)),a);})],cnt=rings[0].points.length;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const emit=(vs,vn,ref)=>{let n=norm(cross(sub(vs[1],vs[0]),sub(vs[2],vs[0])));if(dot(n,ref)<0)n=n.map(v=>-v);out.push({vs,n,vn,c,id,material,part});};
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<cnt;j++){
   const k=(j+1)%cnt,a=rings[i],b=rings[i+1],vn=[a.normals[j],a.normals[k],b.normals[k],b.normals[j]];
   emit([a.points[j],a.points[k],b.points[k],b.points[j]],vn,norm(vn.reduce((v,n)=>v.map((x,m)=>x+n[m]),[0,0,0])));
  }
  for(const [i,sign] of [[0,-1],[rings.length-1,1]]){
   const r=rings[i],center=tr([cx,cy+sign*h/2,cz]),n=[0,sign,0];for(let j=0;j<cnt;j++)emit([center,r.points[j],r.points[(j+1)%cnt],r.points[(j+1)%cnt]],Array(4).fill(n),n);
  }
 };
 // Dining-chair back: an upholstered shell swept around the sitter, with
 // rounded end returns and a gently arched crest. The continuous rear posts
 // intersect its padded body, not a detached flat panel. Same concept part ID,
 // no extra trim/hardware or factory specifications.
 const chairBack=(cx,cy,cz,w,h,d,c,id,theta,tx,tz,part)=>{
  if(![w,h,d].every(v=>Number.isFinite(v)&&v>0))return;
  const ca=Math.cos(theta),sa=Math.sin(theta),tr=([x,y,z])=>[tx+x*ca+z*sa,y,tz-x*sa+z*ca],rn=([x,y,z])=>norm([x*ca+z*sa,y,-x*sa+z*ca]);
  const samples=[-1,-.98,-.945,-.92,-.89,-.76,-.58,-.36,0,.36,.58,.76,.89,.92,.945,.98,1],rings=[];
  for(const u of samples){
   const abs=Math.abs(u),end=Math.pow(abs,18),hh=h*(1-.085*end),dd=d*(1-.19*end),y=cy-h*(.024*abs*abs),z=cz+d*(.52*u*u),r=Math.min(dd*.39,hh*.085);
   const points=[];for(const [sy,sz,start] of [[1,1,0],[-1,1,Math.PI/2],[-1,-1,Math.PI],[1,-1,Math.PI*1.5]])for(let j=0;j<5;j++){
    const a=start+j*Math.PI/8;points.push([cx+u*w/2,y+sy*(hh/2-r)+r*Math.cos(a),z+sz*(dd/2-r)+r*Math.sin(a)]);
   }
   rings.push({points,center:[cx+u*w/2,y,z]});
  }
  const N=rings[0].points.length,cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const normals=rings.map((r,i)=>r.points.map((p,j)=>{
   const tangent=sub(r.points[(j+1)%N],r.points[(j+N-1)%N]),along=sub(rings[Math.min(i+1,rings.length-1)].points[j],rings[Math.max(0,i-1)].points[j]);let n=norm(cross(tangent,along));if(dot(n,sub(p,r.center))<0)n=n.map(v=>-v);
   // Soft rolled end at the closure; normals blend smoothly toward the end cap.
   const blend=Math.pow(Math.abs(samples[i]),30)*.65;n=norm([n[0]*(1-blend)+Math.sign(samples[i])*blend,n[1]*(1-blend),n[2]*(1-blend)]);return rn(n);
  }));
  const push=(local,vn,C,ref)=>{
   const vs=local.map(tr),mid=vs[0].map((_,i)=>vs.reduce((a,p)=>a+p[i],0)/vs.length),reference=tr(ref);let n=norm(cross(sub(vs[1],vs[0]),sub(vs[2],vs[0])));if(dot(n,sub(mid,reference))<0)n=n.map(v=>-v);
   out.push({vs,n,vn,c:C,id,material:4,part});
  };
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<N;j++){
   const k=(j+1)%N,a=rings[i],b=rings[i+1],ref=a.center.map((v,m)=>(v+b.center[m])/2),seam=(Math.abs(samples[i])>=.89&&Math.abs(samples[i+1])>=.89&&Math.abs(samples[i])<=.92&&Math.abs(samples[i+1])<=.92);
   push([a.points[j],a.points[k],b.points[k],b.points[j]],[normals[i][j],normals[i][k],normals[i+1][k],normals[i+1][j]],seam?tint(c,.92):c,ref);
  }
  for(const [i,sign] of [[0,-1],[rings.length-1,1]]){
   const r=rings[i],n=rn([sign,0,0]),ref=[r.center[0]-sign,r.center[1],r.center[2]];
   for(let j=0;j<N;j++)push([r.center,r.points[j],r.points[(j+1)%N],r.points[(j+1)%N]],[n,normals[i][j],normals[i][(j+1)%N],normals[i][(j+1)%N]],c,ref);
  }
 };
 // A draped, softly wrinkled duvet within the bed envelope. Decorative bedding is explicitly
 // presentation-only and can be omitted; mattress and headboard remain actual furniture visuals.
 const duvet=(cx,cy,cz,w,h,d,c,id,theta,tx,tz,part)=>{
   const ca=Math.cos(theta),sa=Math.sin(theta),tr=([x,y,z])=>[tx+x*ca+z*sa,y,tz-x*sa+z*ca],rn=([x,y,z])=>norm([x*ca+z*sa,y,-x*sa+z*ca]),NX=10,NZ=12;
   const point=(i,j)=>{const u=i/NX,v=j/NZ,x=(u-.5)*w,z=(v-.5)*d,fall=Math.pow(Math.abs(u-.5)*2,7)*.48+Math.pow(Math.abs(v-.5)*2,8)*.18;
    const ripple=(Math.sin(v*17+u*7)*.135+Math.sin(v*33-u*12)*.055)*Math.sin(Math.PI*u)*Math.sin(Math.PI*v);return [cx+x,cy+h*clamp(.88-fall+ripple,.14,1),cz+z];};
   const normal=(i,j)=>{const a=point(Math.max(0,i-1),j),b=point(Math.min(NX,i+1),j),c=point(i,Math.max(0,j-1)),d=point(i,Math.min(NZ,j+1)),u=b.map((x,k)=>x-a[k]),v=d.map((x,k)=>x-c[k]);return rn([v[1]*u[2]-v[2]*u[1],v[2]*u[0]-v[0]*u[2],v[0]*u[1]-v[1]*u[0]]);};
   for(let i=0;i<NX;i++)for(let j=0;j<NZ;j++)out.push({vs:[tr(point(i,j)),tr(point(i,j+1)),tr(point(i+1,j+1)),tr(point(i+1,j))],n:[0,1,0],vn:[normal(i,j),normal(i,j+1),normal(i+1,j+1),normal(i+1,j)],c,id,material:4,part});
   // Soft drape falls down to the mattress surface, with closed side faces inside the envelope.
   for(const [axis,end,N]of [['x',0,NZ],['x',NX,NZ],['z',0,NX],['z',NZ,NX]])for(let i=0;i<N;i++){
    const a=axis==='x'?point(end,i):point(i,end),b=axis==='x'?point(end,i+1):point(i+1,end),n=rn(axis==='x'?[end?1:-1,0,0]:[0,0,end?1:-1]);
    out.push({vs:[tr(a),tr(b),tr([b[0],cy,b[2]]),tr([a[0],cy,a[2]])],n,c:tint(c,.93),id,material:4,part});
   }
 };
 // Smooth elliptical or tapered column/disk. A vertical disk (axis='z') models the vanity mirror
 // within its integral envelope; no physical specification or separate accessory is inferred.
 const ellipse=(cx,cy,cz,w,h,d,c,id,theta,tx,tz,material,part,axis='y',taper=1,segments=32)=>{
  if(![w,h,d].every(v=>Number.isFinite(v)&&v>0))return;
  const ca=Math.cos(theta),sa=Math.sin(theta),tr=([x,y,z])=>[tx+x*ca+z*sa,y,tz-x*sa+z*ca],rn=([x,y,z])=>[x*ca+z*sa,y,-x*sa+z*ca],N=segments;
  const pt=(sign,i)=>{const a=i*Math.PI*2/N,k=sign<0?taper:1;return axis==='y'?tr([cx+w*.5*k*Math.cos(a),cy+sign*h*.5,cz+d*.5*k*Math.sin(a)]):tr([cx+w*.5*k*Math.cos(a),cy+h*.5*k*Math.sin(a),cz+sign*d*.5]);};
  const n=(i)=>{const a=i*Math.PI*2/N;return rn(norm(axis==='y'?[Math.cos(a)/w,0,Math.sin(a)/d]:[Math.cos(a)/w,Math.sin(a)/h,0]));};
  for(let i=0;i<N;i++){const j=i+1;out.push({vs:[pt(-1,i),pt(1,i),pt(1,j),pt(-1,j)],n:n(i+.5),vn:[n(i),n(i),n(j),n(j)],c,id,material,part});
   for(const sign of [-1,1]){const mid=axis==='y'?tr([cx,cy+sign*h*.5,cz]):tr([cx,cy,cz+sign*d*.5]),normal=rn(axis==='y'?[0,sign,0]:[0,0,sign]);out.push({vs:[mid,pt(sign,i),pt(sign,j),pt(sign,j)],n:normal,c,id,material,part});}}
 };
 // Concept appliance detail inside canonical measured cutouts. These surfaces are not factory
 // sink/cooktop templates and never extend the editable piece envelope or add a quoted appliance.
 const basin=(x,y,z,w,d,depth,c,id,theta,tx,tz)=>{
   const ca=Math.cos(theta),sa=Math.sin(theta),tr=([x,y,z])=>[tx+x*ca+z*sa,y,tz-x*sa+z*ca],center=tr([x,y-depth*.55,z]);
   const ring=(Y,W,D)=>{const a=W/2,b=D/2,k=Math.min(24,a*.16,b*.16);return [[-a+k,-b],[a-k,-b],[a,-b+k],[a,b-k],[a-k,b],[-a+k,b],[-a,b-k],[-a,-b+k]].map(([u,v])=>tr([x+u,Y,z+v]));};
   const topRing=ring(y,w,d),bottom=ring(y-depth,w*.78,d*.75),N=topRing.length;
   const face=(vs,part,n0)=>{const a=vs[1].map((v,i)=>v-vs[0][i]),b=vs[2].map((v,i)=>v-vs[0][i]);let n=n0||norm([a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]);
    if(!n0){const mid=vs[0].map((_,i)=>vs.reduce((sum,v)=>sum+v[i],0)/vs.length);if(dot(n,center.map((v,i)=>v-mid[i]))<0)n=n.map(v=>-v);}
    out.push({vs,n,c,id,material:6,part});};
   for(let i=0;i<N;i++){const j=(i+1)%N;face([topRing[i],topRing[j],bottom[j],bottom[i]],'sink-bowl-side-'+i);}
   for(let i=1;i<N-1;i++)face([bottom[0],bottom[i],bottom[i+1],bottom[i+1]],'sink-bowl-bottom',[0,1,0]);
 };
 const ringSurface=(cx,cy,cz,r,th,c,id,theta,tx,tz,part)=>{
   const ca=Math.cos(theta),sa=Math.sin(theta),tr=(rad,a)=>{const x=cx+rad*Math.cos(a),z=cz+rad*Math.sin(a);return [tx+x*ca+z*sa,cy,tz-x*sa+z*ca];},N=32;
   for(let i=0;i<N;i++){const a=i*Math.PI*2/N,b=(i+1)*Math.PI*2/N;out.push({vs:[tr(r,a),tr(r,b),tr(r-th,b),tr(r-th,a)],n:[0,1,0],c,id,material:0,part});}
 };
 const notch=roomNotchRect(r),floorRects=notch?roomFloorRectangles(r):null;
 if(!notch){
  box(W/2,-45,D/2,W,85,D,floor,null,0,0,0,3);
  // Preserve the previous rectangular floor mesh byte-for-byte.
  for(let x=280;x<W;x+=280){box(x,-2,D/2,2,1,D,tint(floor,.91));for(let z=850+(x/280%3)*330;z<D;z+=1250)box(x-140,-2,z,278,1,2,tint(floor,.92));}
 }else{
  for(const a of floorRects)box(a.x+a.w/2,-45,a.z+a.d/2,a.w,85,a.d,floor,null,0,0,0,3,'room-floor');
  const joint=(x0,z0,x1,z1,c)=>{for(const a of floorRects){const lx=Math.max(x0,a.x),lz=Math.max(z0,a.z),hx=Math.min(x1,a.x+a.w),hz=Math.min(z1,a.z+a.d);if(hx>lx&&hz>lz)box((lx+hx)/2,-2,(lz+hz)/2,hx-lx,1,hz-lz,c,null,0,0,0,0,'room-floor-joint');}};
  for(let x=280;x<W;x+=280){joint(x-1,0,x+1,D,tint(floor,.91));for(let z=850+(x/280%3)*330;z<D;z+=1250)joint(x-279,z-1,x-1,z+1,tint(floor,.92));}
 }
 const vertical=Math.cos(az)>0?'north':'south',horizontal=Math.sin(az)>0?'west':'east';
 const walls=options.fullWalls?['north','south','west','east']:[vertical,horizontal];
 if(options.walkCeiling===true){if(notch){for(const a of floorRects)box(a.x+a.w/2,H+35,a.z+a.d/2,a.w,70,a.d,wall,null,0,0,0,0,'room-ceiling');}else box(W/2,H+35,D/2,W,70,D,wall,null,0,0,0,0,'room-ceiling');}
 for(const side of walls)for(const seg of wallSegments(r,side)){
   const {offsetMm,widthMm,yMm,heightMm}=seg,cy=yMm+heightMm/2,along=offsetMm+widthMm/2;
   if(side==='north'||side==='south')box(along,cy,side==='north'?-36:D+36,widthMm,heightMm,70,wall,null,0,0,0,0,'room-wall-'+side);
   else box(side==='west'?-36:W+36,cy,along,70,heightMm,widthMm,tint(wall,.98),null,0,0,0,0,'room-wall-'+side);
 }
 // The missing corner has real inward-facing boundary walls, not a
 // fictitious column occupying a rectangular room. Cutaway visibility uses
 // the same inward-wall direction as the outer wall set.
 if(notch)for(const run of roomWallRuns(r).filter(a=>a.id.startsWith('notch-')&&walls.includes(a.wall)))for(const seg of wallSegments(r,run.id)){
  // The return uses its own local measured axis, with the same solid wall
  // thickness as before. Aperture cells are absent, not painted on the wall.
  const along=seg.offsetMm-run.offsetMm+seg.widthMm/2,x=run.x+run.dx*along-run.nx*36,z=run.z+run.dz*along-run.nz*36;
  box(x,seg.yMm+seg.heightMm/2,z,run.dx?seg.widthMm:70,seg.heightMm,run.dz?seg.widthMm:70,run.dz?tint(wall,.98):wall,null,0,0,0,0,'room-wall-'+run.id);
 }
 // Measured site openings, not purchasable furniture. Solid wallSegments above are unmodified.
 // Frames and glazing fit strictly inside the measured gross aperture; profiles, clear passage
 // and glazing construction remain illustrative, not surveyed/factory/window supplier specs.
 const sitePart=(f,span,part,u,y,w,h,depth,color,material)=>{
   const side=f.wall,along=f.offsetMm+u,cy=f.sillMm+y,tag='site-'+f.type+'-'+f.id+'-'+part;
   if(side.startsWith('notch-')&&span){const run=span.run,x=span.start.x+run.dx*u-run.nx*33,z=span.start.z+run.dz*u-run.nz*33;box(x,cy,z,run.dx?w:depth,h,run.dz?w:depth,color,null,0,0,0,material,tag);}
   else if(side==='north'||side==='south')box(along,cy,side==='north'?-33:D+33,w,h,depth,color,null,0,0,0,material,tag);
   else box(side==='west'?-33:W+33,cy,along,depth,h,w,color,null,0,0,0,material,tag);
 };
 for(const f of r.features||[]){
   const span=typeof f.wall==='string'&&f.wall.startsWith('notch-')?featureWorldSpan(r,f):null;
   if(!walls.includes(span?.run.wall??f.wall)||!['window','door'].includes(f.type)||![f.offsetMm,f.sillMm,f.widthMm,f.heightMm].every(Number.isFinite))continue;
   const w=f.widthMm,h=f.heightMm;if(!(w>0&&h>0))continue;
   const S=(part,u,y,W,H,depth,color,mat)=>sitePart(f,span,part,u,y,W,H,depth,color,mat);
   if(f.type==='window'){
     const t=Math.min(42,w*.14,h*.14,Math.max(16,Math.min(w,h)*.045)),depth=44,frame=rgb('#514d46'),glass=rgb('#c6dfe7'),n=w>=1800?3:w>=900?2:1,innerW=w-2*t,innerH=h-2*t,pitch=innerW/n,divider=Math.min(t*.76,pitch*.14);
     for(const sign of [-1,1]){
       S('jamb-'+(sign<0?'left':'right'),(w+sign*(w-t))/2,h/2,t,h,depth,frame,6);
       S('rail-'+(sign<0?'sill':'head'),w/2,(h+sign*(h-t))/2,innerW,t,depth,frame,6);
     }
     for(let j=1;j<n;j++)S('mullion-'+j,t+pitch*j,h/2,divider,innerH,depth*.91,frame,6);
     for(let j=0;j<n;j++){
       const left=t+pitch*j+(j?divider/2:0),right=t+pitch*(j+1)-(j<n-1?divider/2:0);
       S('pane-'+j,(left+right)/2,h/2,right-left,innerH,4,glass,13);
     }
   }else{
     // Open portal: the measured aperture is still open, no invented door leaf/swing/threshold.
     const t=Math.min(32,w*.10,h*.04),trim=rgb('#c9bfb2'),depth=52;
     S('jamb-left',t/2,h/2,t,h,depth,trim,14);S('jamb-right',w-t/2,h/2,t,h,depth,trim,14);
     S('head',w/2,h-t/2,w-2*t,t,depth,trim,14);
   }
 }

 // Fixed measured full-height architectural columns: never a furniture ID,
 // priced component, wall cutaway substitute or detail-isolation object.
 if(options.focusId==null)for(const c of roomColumnZones(r))box(c.x+c.w/2,c.h/2,c.z+c.d/2,c.w,c.h,c.d,wall,null,0,0,0,7,'site-column-'+c.id);

 for(const p of project.pieces||[]){
  if(options.focusId!=null&&p.id!==options.focusId)continue;
  const {id}=p,w=+p.w,h=+p.h,d=+p.d,theta=(+p.rotation||0)*Math.PI/180,sw=Math.abs(Math.sin(theta))>.5;
  if(![w,d,h,p.x,p.z].every(Number.isFinite)||Math.min(w,d,h)<=0)continue;
  const tx=p.x+(sw?d:w)/2,tz=p.z+(sw?w:d)/2,Y=Number.isFinite(p.y)?p.y:(p.type==='wall'||p.type==='glass'||p.type==='hood'?1450:0);
  const wood=finish(p.finish),t=Math.min(18,w*.08,d*.08,h*.06),kind=String(p.type||'base').toLowerCase(),island=kind==='island',draw=kind==='drawer'||kind==='drawers',bed=kind==='bed'||kind==='bedframe',desk=kind==='desk'||kind==='table',upper=['wall','glass','hood'].includes(kind),seat=['chair','stool','sofa','lounge-chair'].includes(kind),table=['dining-table','coffee-table'].includes(kind);
  const soft=(x,y,z,W,H,D,C,e,part=null,mat=4)=>cushion(x,Y+y,z,W,H,D,C,id,theta,tx,tz,e,mat,part);
  const plush=(x,y,z,W,H,D,C,part,axis='y')=>(options.tailoredUpholstery!==false&&/^(sofa|sectional|lounge-chair)-(seat-|back-)/.test(part||'')?tailoredCushion:pillow)(x,Y+y,z,W,H,D,C,id,theta,tx,tz,part,axis);
  const arm=(x,y,z,W,H,D,C,part)=>armLoft(x,Y+y,z,W,H,D,C,id,theta,tx,tz,part);
  const timber=/walnut|oak|ash/.test(String(p.finish));const b=(x,y,z,W,H,D,C,material=C===wood&&timber?1:C===top?2:0,part=null,grip=0)=>box(x,Y+y,z,W,H,D,C,id,theta,tx,tz,material,part,grip);
  const e=(x,y,z,W,H,D,C,mat,part,axis='y',taper=1,segments=32)=>ellipse(x,Y+y,z,W,H,D,C,id,theta,tx,tz,mat,part,axis,taper,segments);
  const wm=timber?1:0,tagged=(part,x,y,z,W,H,D,C=wood,mat=wm)=>b(x,y,z,W,H,D,C,mat,part);
  // Shared visual-only assembly plan adapter. A hollow drawer's five walls
  // and its original front move together; all other canonical members stay
  // stationary. The plan is not a priced or approved joinery template.
  const renderConceptAssembly=(planned,tone)=>{
   const state=options.operations&&Object.hasOwn(options.operations,id)?options.operations[id]:null,movement=state?cabinetOperationPlan(p,state).transforms:{};
   for(const member of planned?.boxes||[]){
    const {part,x,y,z,w:pw,h:ph,d:pd,material}=member,tMove=movement[part],dz=tMove?.kind==='translate'?tMove.dz:0,color=tint(tone,member.tone??1);
    if(part==='desk-top'){soft(x,y,z,pw,ph,pd,color,member.radiusMm??Math.min(12,ph*.30),part,wm);continue;}
    if(part==='desk-support'){soft(x,y,z,pw,ph,pd,color,member.radiusMm??Math.min(4,pw*.14),part,wm);continue;}
    if(part==='console-top'){soft(x,y,z,pw,ph,pd,color,member.radiusMm??Math.min(42,ph*.25),part,wm);continue;}
    if(part==='vanity-top'){soft(x,y,z,pw,ph,pd,color,member.radiusMm??Math.min(15,ph*.30),part,wm);continue;}
    if(part.startsWith('console-leg-')){e(x,y,z,pw,ph,pd,color,wm,part,'y',member.taper??.58);continue;}
    if(part.startsWith('vanity-leg-')){e(x,y,z,pw,ph,pd,color,wm,part,'y',member.taper??.68);continue;}
    if(part==='vanity-mirror-frame'){e(x,y,z,pw,ph,pd,color,wm,part,'z',1,96);continue;}
    if(part==='vanity-mirror'){e(x,y,z,pw,ph,pd,rgb('#d4dcdb'),10,part,'z',1,96);continue;}
    if(material==='drawer'){
     const wall=member.wallMm??Math.min(14,pw*.12,ph*.22,pd*.12),z0=z+dz;
     tagged(part,x,y-ph/2+wall/2,z0,pw,wall,pd,color,wm);
     for(const sign of [-1,1]){
      tagged(part,x+sign*(pw-wall)/2,y+wall/2,z0,wall,ph-wall,pd,color,wm);
      tagged(part,x,y+wall/2,z0+sign*(pd-wall)/2,pw-2*wall,ph-wall,wall,color,wm);
     }
    }else tagged(part,x,y,z+dz,pw,ph,pd,color,wm);
   }
  };
  if(Y===0&&kind!=='wall-cladding'){const fw=sw?d:w,fd=sw?w:d;for(let i=6;i>=1;i--){const off=i*12;
   if(!notch)box(tx,-1.5+(6-i)*.13,tz,fw+off, .10,fd+off,tint(floor,.80+i*.022));
   else for(const a of floorRects){const lx=Math.max(a.x,tx-(fw+off)/2),lz=Math.max(a.z,tz-(fd+off)/2),hx=Math.min(a.x+a.w,tx+(fw+off)/2),hz=Math.min(a.z+a.d,tz+(fd+off)/2);if(hx>lx&&hz>lz)box((lx+hx)/2,-1.5+(6-i)*.13,(lz+hz)/2,hx-lx,.10,hz-lz,tint(floor,.80+i*.022));}
  }}

  const stageWardrobe=()=>{
   if(options.styledFurniture!==true||options.wardrobeStyling===false||options.focusId!=null||options.inspectId||!['dressing','wardrobe'].includes(project.kind)||stagedWardrobes>=4||Object.values(options.operations||{}).some(s=>s?.door>0||s?.drawer>0))return;
   const props=wardrobeStylingPlan(p);if(!props.garments.length&&!props.stacks.length)return;stagedWardrobes++;
   const ca=Math.cos(theta),sa=Math.sin(theta),tr=([x,y,z])=>[tx+x*ca+z*sa,Y+y,tz-x*sa+z*ca],rn=([x,y,z])=>norm([x*ca+z*sa,y,-x*sa+z*ca]);
   const sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
   const emit=(points,n,normals,c,part,material)=>{out.push({vs:points.map(tr),n:rn(n),vn:normals?.map(rn),c,id,material,part});};
   // Small shaped hanger hooks/shoulders follow the existing exact rail.
   // Their rods are presentation props and not selected supplier hardware.
   const tube=(path,r,c,part)=>{
    const N=8;
    for(let k=0;k<path.length-1;k++){const a=path[k],b=path[k+1],axis=norm(sub(b,a)),u=[1,0,0],v=norm(cross(axis,u)),rad=i=>{const t=i*Math.PI*2/N;return u.map((q,j)=>q*Math.cos(t)+v[j]*Math.sin(t));},pt=(p,i)=>p.map((q,j)=>q+r*rad(i)[j]);
     for(let i=0;i<N;i++){const j=i+1,nn=norm(rad(i).map((v,k)=>v+rad(j)[k]));emit([pt(a,i),pt(a,j),pt(b,j),pt(b,i)],nn,[rad(i),rad(j),rad(j),rad(i)],c,part,0);}
    }
   };
   for(const [i,g] of props.garments.entries()){
    const x=g.x,z=g.z,y=g.railY,span=g.span,th=g.thickness,hook='wardrobe-style-hanger-'+i,garment='wardrobe-style-garment-'+i,R=g.railDiameter/2+2.5,hookPoints=[];
    for(let j=0;j<=10;j++){const a=-Math.PI*.40+Math.PI*1.40*j/10;hookPoints.push([x,y+R*Math.cos(a),z+R*Math.sin(a)]);}
    hookPoints.push([x,y-43,z]);tube(hookPoints,2.4,rgb('#b3a68f'),hook);
    // A small alternating natural swivel keeps garments from reading as
    // identical flat strips while the hook stays aligned with the real rod.
    const co=Math.cos(g.yaw),si=Math.sin(g.yaw),twist=([a,b,c])=>[x+(a-x)*co+(c-z)*si,b,z-(a-x)*si+(c-z)*co],twistN=([a,b,c])=>[a*co+c*si,b,-a*si+c*co];
    tube([[x,y-43,z],[x,y-104,z-span*.45]].map(twist),3.6,rgb('#b7a58b'),hook);tube([[x,y-43,z],[x,y-104,z+span*.45]].map(twist),3.6,rgb('#b7a58b'),hook);
    const color=rgb(g.color),N=12,profiles=[[0,.23],[.055,.47],[.14,.49],[.26,.36],[.52,.39],[.78,.40],[1,.43]],rings=[];
    for(const [u,width] of profiles){const cy=y-66-g.length*u,pts=[],ns=[];for(let j=0;j<N;j++){const a=j*Math.PI*2/N,fold=.87+.10*Math.sin(5*u+a*3+i*.72),xx=Math.cos(a)*th*.5*fold,zz=Math.sin(a)*span*width;pts.push(twist([x+xx,cy,z+zz]));ns.push(twistN(norm([Math.cos(a),.04*Math.sin(u*7+a),Math.sin(a)*.22])));}rings.push({pts,ns});}
    for(let k=0;k<rings.length-1;k++)for(let j=0;j<N;j++){const m=(j+1)%N,a=rings[k],b=rings[k+1],v=[a.pts[j],a.pts[m],b.pts[m],b.pts[j]],nn=norm(cross(sub(v[1],v[0]),sub(v[2],v[0]))),outward=a.ns[j];if(dot(nn,outward)<0)nn=nn.map(q=>-q);emit(v,nn,[a.ns[j],a.ns[m],b.ns[m],b.ns[j]],color,garment,4);}
    for(const [k,sign] of [[0,1],[rings.length-1,-1]]){const ring=rings[k],cy=ring.pts[0][1],n=[0,sign,0];for(let j=0;j<N;j++)emit([[x,cy,z],ring.pts[j],ring.pts[(j+1)%N],ring.pts[(j+1)%N]],n,[n,n,n,n],color,garment,4);}
   }
   for(const [i,s] of props.stacks.entries())for(let j=0;j<s.layers;j++){
    const shift=(j%2===0?1:-1)*Math.min(4,s.w*.016),scale=1-j*.055;
    soft(s.x+shift,s.y+s.layerH*(j+.5),s.z,s.w*scale,s.layerH,s.d*scale,rgb(s.colors[j]),Math.min(10,s.layerH*.23),'wardrobe-style-folded-'+i);
   }
  };
  const plan=interiorPlan(p),worktop=worktopPlan(p);
  for(const t of worktop?.boxes||[]){const col=finish(t.finish),mat=t.material==='stone'?(t.finish==='granite'?8:2):9;box(t.x,Y+t.y,t.z,t.w,t.h,t.d,col,id,theta,tx,tz,mat,t.part);}
  if(kind==='wall-cladding'){
   // Actual editable measured fluted panel: every solid is emitted from
   // the authoritative local plan, not the optional room slat texture.
   const cladding=claddingPlan(p);
   for(const member of cladding?.boxes||[]){const {part,x,y,z,w:pw,h:ph,d:pd}=member;tagged(part,x,y,z,pw,ph,pd,part==='cladding-backing'?tint(wood,.84):wood,wm);}
  }
  else if(plan){
   // Use the model's actual local BOM geometry, never a second inferred shelf/door count.
   const state=options.operations&&Object.hasOwn(options.operations,id)?options.operations[id]:null;
   const movement=state?cabinetOperationPlan(p,state).transforms:{};
   // Legacy view-only removal remains for saved UI compatibility, but a supplied real operation
   // state always renders the actual closed or moved front.
   const inspect=options.inspectId===id&&!state,glazing=glazingProfilePlan(p),hinge=doorHingeFor(p),pushToOpen=handleSystemFor(p)==='push-to-open';
   for(const boxPlan of plan.boxes||[]){
    const {part,x,y,z,w:pw,h:ph,d:pd,material,finish:pf}=boxPlan;
    // View-only inspection removes fronts without changing the underlying config, price or BOM.
    if(inspect&&(/^door-/.test(part)||/^drawer-front-/.test(part)))continue;
    const glass=material==='glass',mirror=material==='mirror',sliding=['sliding','sliding-mirror'].includes(plan.config?.front),customGlass=glass&&glazing?.color?glazing:null,faceStart=out.length,col=glass?rgb(customGlass?.color??'#a5bdb7'):mirror?rgb('#d0d7d6'):material==='drawer'?tint(finish(pf||p.finish),.88):finish(pf||p.finish);
    const code=glass?5:mirror?15:material==='stone'?2:/walnut|oak|ash/.test(String(pf||p.finish))?1:0;
    // Reverse the existing surface-only grip cue for the single-leaf hinge.
    // Glass/sliding fronts and canonical push-to-open visual fronts have no grip cue.
    // The visual choice suppresses only the grip shading, not the seam or part geometry.
    const op=movement?.[part],grip=glass||mirror||sliding||pushToOpen?0:/^drawer-front-/.test(part)?1:/^door-\d+$/.test(part)?(hinge==='right'||Number(part.split('-')[1])%2===0?3:2):0;
    if(op?.kind==='rotate'&&Math.abs(op.angleRadians)>1e-9){
      const a=op.angleRadians,ca=Math.cos(a),sa=Math.sin(a),dx=x-op.pivotX,dz=z-op.pivotZ;
      const lx=op.pivotX+dx*ca+dz*sa,lz=op.pivotZ-dx*sa+dz*ca,ct=Math.cos(theta),st=Math.sin(theta);
      // Rotate the leaf around the exact local hinge pivot then place it in world coordinates.
      // The canonical part and pick ID do not change, including glazing/edge surface properties.
      box(0,Y+y,0,pw,ph,pd,col,id,theta+a,tx+lx*ct+lz*st,tz-lx*st+lz*ct,code,part,grip);
    }else if(op?.kind==='slide'&&Math.abs(op.dx)>1e-9){
      // A bypass leaf translates only along its canonical X track; its exact Z plane,
      // thickness, orientation, part and pick ID stay unchanged at every fraction.
      box(x+op.dx,Y+y,z,pw,ph,pd,col,id,theta,tx,tz,code,part,grip);
    }else if(op?.kind==='translate'&&Math.abs(op.dz)>1e-9){
      if(material==='drawer'){
        // Visual hollow drawer envelope while extended. This is not a specified drawer cut list
        // or hardware template: all five walls remain strictly within the canonical envelope.
        const wall=Math.min(14,pw*.12,ph*.22,pd*.12),z0=z+op.dz;
        box(x,Y+y-ph/2+wall/2,z0,pw,wall,pd,col,id,theta,tx,tz,code,part);
        for(const sign of [-1,1]){
          box(x+sign*(pw-wall)/2,Y+y+wall/2,z0,wall,ph-wall,pd,col,id,theta,tx,tz,code,part);
          box(x,Y+y+wall/2,z0+sign*(pd-wall)/2,pw-2*wall,ph-wall,wall,col,id,theta,tx,tz,code,part);
        }
      }else box(x,Y+y,z+op.dz,pw,ph,pd,col,id,theta,tx,tz,code,part,grip);
    }else box(x,Y+y,z,pw,ph,pd,col,id,theta,tx,tz,code,part,grip);
    // Appearance only, including a moved hinge: none of the canonical vertices,
    // pick/part IDs, material codes or front-edge frame cues change.
    if(customGlass)for(let i=faceStart;i<out.length;i++)out[i].glazing={profile:customGlass.profile,treatment:customGlass.treatment,opacity:customGlass.opacity,roughness:customGlass.roughness};
   }
   for(const r of plan.rails||[])rail(r,steel,id,theta,tx,tz,Y);
   stageWardrobe();
   // Canonical requested LED placement intent, visual surface only. One zero-
   // thickness quad per exact existing gable segment, never an electrical part.
   const light=lightingPlan(p);if(light){
    const ca=Math.cos(theta),sa=Math.sin(theta),tr=([x,y,z])=>[tx+x*ca+z*sa,Y+y,tz-x*sa+z*ca];
    for(const seg of light.segments){const sign=seg.side==='left'?1:-1,x=seg.x+sign*.08,z0=seg.z-seg.widthMm/2,z1=seg.z+seg.widthMm/2;
     let vs=[[x,seg.y0,z0],[x,seg.y1,z0],[x,seg.y1,z1],[x,seg.y0,z1]].map(tr);if(sign<0)vs=vs.reverse();
     out.push({vs,n:[sign*ca,0,-sign*sa],c:rgb('#fff0c5'),id,material:16,part:seg.part,theta});
    }
   }
  }
  else if(kind==='dishwasher'){
   // Supply-excluded appliance space: a distinct neutral stainless concept front/kick
   // beneath the actual shared worktop. No cabinet-panel template invented.
   const cap=worktop?.config?.thicknessMm??0,body=h-cap,kick=Math.min(82,body*.11),frontD=Math.min(34,d*.09),fasciaH=Math.min(63,body*.10),frontH=body-kick-fasciaH;
   tagged('dishwasher-envelope',0,kick+(body-kick)/2,-frontD/2,w-5,body-kick,d-frontD,rgb('#727776'),11);
   tagged('dishwasher-kick',0,kick/2,-d*.045,w-12,kick,d*.84,dark,0);
   tagged('dishwasher-front',0,kick+frontH/2,d/2-frontD/2,w-6,frontH-4,frontD,rgb('#abb0ae'),11);
   tagged('dishwasher-fascia',0,body-fasciaH/2,d/2-frontD/2,w-6,fasciaH-2,frontD,rgb('#585d5d'),11);
   tagged('dishwasher-recess',0,body-fasciaH*.68,d/2-1,w*.72,Math.min(9,fasciaH*.20),2,rgb('#262928'),0);
  }
  else if(kind==='sink'||kind==='hob-base'){
   // Dedicated concept cabinet beneath its canonical cutout. Avoid a solid top panel under
   // the basin or cooktop opening; actual hardware/supply and cutout templates need review.
   const cap=worktop?.config?.thicknessMm??0,body=h-cap,pl=Math.min(70,body*.10),t0=Math.min(18,w*.065,d*.065,body*.055),front=d/2-t0/2,innerW=w-2*t0;
   tagged(kind+'-plinth',0,pl/2,-d*.035,w-2*t0,pl,d*.86,tint(wood,.42),wm);
   for(const sign of [-1,1])tagged(kind+'-side-'+sign,sign*(w-t0)/2,pl+(body-pl)/2,0,t0,body-pl,d,wood,wm);
   tagged(kind+'-back',0,pl+(body-pl)/2,-d/2+t0/2,innerW,body-pl,t0,tint(wood,.80),wm);
   tagged(kind+'-bottom',0,pl+t0/2,0,innerW,t0,d-t0,wood,wm);
   const frontH=body-pl,cut=worktop?.cutout;
   if(kind==='sink'){
    const n=Math.max(1,Math.ceil(innerW/520)),fw=innerW/n;
    for(let i=0;i<n;i++)b(-innerW/2+fw*(i+.5),pl+frontH/2,front,fw-4,frontH-4,t0,wood,wm,'sink-door-'+(i+1),i%2?3:2);
    if(cut){const rim=Math.min(8,cut.w*.05,cut.d*.05),bw=cut.w-2*rim,bd=cut.d-2*rim,depth=Math.min(175,body*.27),rimY=h-1.5,steelC=rgb('#c5caca');
     for(const sign of [-1,1]){tagged('sink-rim-x-'+sign,cut.x+sign*(cut.w-rim)/2,rimY,cut.z,rim,3,cut.d,steelC,6);tagged('sink-rim-z-'+sign,cut.x,rimY,cut.z+sign*(cut.d-rim)/2,bw,3,rim,steelC,6);}
     basin(cut.x,Y+h-3,cut.z,bw,bd,depth,steelC,id,theta,tx,tz);
     e(cut.x,h-3-depth+.8,cut.z,Math.min(48,bw*.22),1.4,Math.min(48,bd*.22),rgb('#454a49'),6,'sink-drain-concept');
    }
   }else{
    for(let i=0;i<3;i++){const f=[.23,.33,.44],bottom=f.slice(0,i).reduce((a,b)=>a+b,0);b(0,pl+frontH*(bottom+f[i]/2),front,innerW-4,frontH*f[i]-4,t0,wood,wm,'hob-front-'+(i+1),1);}
    if(cut){const surfH=Math.min(11,Math.max(3,cap*.62)),col=rgb('#292b2b');tagged('hob-surface',cut.x,h-surfH/2-.4,cut.z,cut.w-4,surfH,cut.d-4,col,12);
     let index=0;for(const sx of [-1,1])for(const sz of [-1,1]){const rad=Math.min(cut.w*.16,cut.d*.16)*(index%2?.86:1);ringSurface(cut.x+sx*cut.w*.245,Y+h-.15,cut.z+sz*cut.d*.245,rad,Math.min(2.2,rad*.06),rgb('#888b88'),id,theta,tx,tz,'hob-zone-'+(++index));}
    }
   }
  }
  else if(kind==='sectional'){
   // An actual chaise sectional: two intersecting modules, no filled rectangular block.
   const sectionalStart=out.length;
   const sh=h*.49,leg=Math.min(105,sh*.25),seatH=sh*.29,frameH=sh-leg-seatH,frameTop=leg+frameH,mainD=d*.55,chaiseW=w*.38,armW=Math.min(w*.085,170),backD=mainD*.24;
   const upholstery=upholsteryProfilePlan(p),mainZ=-d/2+mainD/2,chaiseX=-w/2+chaiseW/2,mainX=chaiseW/2,cloth=upholstery?.color?rgb(upholstery.color):wood.map(v=>clamp(v*.48+.43,0,1)),base=tint(cloth,.85),cush=tint(cloth,1.07),edge=Math.min(65,h*.07);
   soft(chaiseX,leg+frameH/2,0,chaiseW-3,frameH,d,base,edge,'sectional-base-chaise');
   soft(mainX,leg+frameH/2,mainZ,w-chaiseW-3,frameH,mainD,base,edge,'sectional-base-sofa');
   // Separate legs on the real occupied portions (conservative rectangular layout bounds unchanged).
   let li=0;for(const [x,z] of [[-w/2+armW*.5,-d/2+mainD*.12],[-w/2+armW*.5,d/2-mainD*.12],[-w/2+chaiseW-armW*.55,d/2-mainD*.12],[w/2-armW*.5,-d/2+mainD*.12],[w/2-armW*.5,-d/2+mainD*.88],[mainX,-d/2+mainD*.88]])e(x,leg/2,z,Math.min(55,w*.04),leg,Math.min(55,d*.05),dark,6,'sectional-leg-'+(++li),'y',.76);
   const leftSeatW=chaiseW-armW-12,sz0=-d/2+backD+8,sz1=d/2-9;
   plush(-w/2+armW+leftSeatW/2,frameTop+seatH/2,(sz0+sz1)/2,leftSeatW,seatH,sz1-sz0,cush,'sectional-seat-chaise');
   const rightSeatW=(w-chaiseW-armW)/2;
   for(let i=0;i<2;i++)plush(-w/2+chaiseW+rightSeatW*(i+.5),frameTop+seatH/2,-d/2+backD+(mainD-backD)/2,rightSeatW-9,seatH,mainD-backD-14,cush,'sectional-seat-'+i);
   const backH=h-sh;soft(0,(frameTop+h)/2,-d/2+backD*.48,w,h-frameTop,backD*.96,base,edge,'sectional-back-frame');
   const backW=(w-2*armW)/3;for(let i=0;i<3;i++)plush(-w/2+armW+backW*(i+.5),sh+backH*.48,-d/2+backD*.80,backW-13,backH*.94,backD*.58,cloth,'sectional-back-'+i,'z');
   const ah=backH*.58;for(const sign of [-1,1])arm(sign*(w-armW)/2,(frameTop+sh+ah)/2,-d/2+backD+(mainD-backD)/2,armW,sh+ah-frameTop,mainD-backD-8,cloth,'sectional-arm-'+sign);
   // The default hand keeps the original geometry exactly. A right chaise
   // mirrors the whole assembled mesh in furniture-local X, not just a box
   // or material. Reflect normals and reverse winding with their vertices;
   // preserve triangle encoding (duplicated final vertex), face IDs/material.
   if(sectionalPlan(p)?.mirrorX===-1){
    const ca=Math.cos(theta),sa=Math.sin(theta),reflect=([x,y,z])=>{const localX=x*ca-z*sa;return[x-2*localX*ca,y,z+2*localX*sa];};
    const position=([x,y,z])=>{const q=reflect([x-tx,y,z-tz]);return[q[0]+tx,q[1],q[2]+tz];};
    for(let i=sectionalStart;i<out.length;i++){
     const f=out[i],triangle=f.vs.length===4&&f.vs[2].every((v,k)=>v===f.vs[3][k]),order=triangle?[0,2,1,1]:[0,3,2,1];
     f.vs=order.map(j=>position(f.vs[j]));f.n=reflect(f.n);
     if(f.vn)f.vn=order.map(j=>reflect(f.vn[j]));
     if(f.edge)f.edge=order.map(j=>f.edge[j]);
    }
   }
  }
  else if(kind==='console'){
   const tone=String(p.finish).toLowerCase()==='charcoal'?tint(wood,1.14):wood;
   renderConceptAssembly(consoleConceptPlan(p),tone);
  }
  else if(kind==='bench'){
   const seatH=h*.24,legH=h-seatH,legW=Math.min(w*.062,d*.16,65),tone=String(p.finish).toLowerCase()==='charcoal'?tint(wood,1.14):wood,cap=wood.map(v=>clamp(v*.72+.28,0,1));
   // Existing seat crown, seam and genuinely flat support plane.
   pillow(0,Y+h-seatH/2,0,w,seatH,d,cap,id,theta,tx,tz,'bench-top','y',true);
   for(const x of [-1,1])for(const z of [-1,1])e(x*(w/2-legW*1.55),legH/2,z*(d/2-legW*1.20),legW,legH,legW,tone,wm,'bench-leg-'+x+'-'+z,'y',.58);
   for(const z of [-1,1])tagged('bench-stretcher-'+z,0,legH*.28,z*(d/2-legW*1.20),w-3.1*legW,Math.min(48,h*.09),legW*.65,tone,wm);
  }
  else if(kind==='side-table'){
   const capH=Math.min(36,h*.11),baseH=Math.min(42,h*.12),pillarH=h-capH-baseH,pw=w*.31,pd=d*.31;
   e(0,baseH/2,0,w*.66,baseH,d*.66,wood,wm,'side-table-base');
   e(0,baseH+pillarH/2,0,pw,pillarH,pd,wood,wm,'side-table-pedestal','y',.72);
   // Shallow flutes integral to the pedestal's visual silhouette, inside its envelope.
   for(let i=0;i<18;i++){const a=i*Math.PI*2/18;e(Math.cos(a)*pw*.46,baseH+pillarH/2,Math.sin(a)*pd*.46,pw*.075,pillarH,pd*.075,tint(wood,.83),wm,'side-table-flute-'+i);}
   e(0,h-capH/2,0,w,capH,d,wood,wm,'side-table-top');
  }
  else if(kind==='vanity'){
   // The original top, four tapered legs, and oval mirror are retained by
   // the shared concept plan. Only the actual selected drawer members move.
   renderConceptAssembly(vanityConceptPlan(p),wood);
  }
  else if(kind==='media-wall'){
   const backD=Math.min(30,d*.12),baseH=h*.21,baseD=d*.92,openW=w*.26,panelW=w-openW,openX=w/2-openW/2,midX=-openW/2,backZ=-d/2+backD/2,frontZ=d/2;
   // Subtle same-finish tonal lift on dark charcoal surfaces, helping the
   // real inset/recess shapes read under room lighting; not a material change.
   const mediaTone=String(p.finish).toLowerCase()==='charcoal'?tint(wood,1.18):wood;
   tagged('media-panel',midX,h/2,backZ,panelW,h,backD,mediaTone,wm);
   tagged('media-niche-back',openX,h/2,backZ,openW,h,backD,tint(mediaTone,.84),wm);
   const slatArea=panelW*.22,n=Math.max(3,Math.min(17,Math.floor(slatArea/40))),pitch=slatArea/n;
   // Rounded edges on the existing decorative slats; selected finish is retained.
   for(let i=0;i<n;i++)soft(-w/2+pitch*(i+.5),(baseH+h)/2,backZ+backD*.72,pitch*.55,h-baseH,backD*.80,tint(mediaTone,.91+(i%3)*.035),Math.min(3.2,pitch*.07,backD*.12),'media-slat-'+i,wm);
   // Unoccupied broad central wall area is a mounting zone, NOT a rendered TV/appliance.
   const shelfT=Math.min(22,h*.055,d*.07);// Full-height existing niche gables support the lowest shelf and leave a
   // genuinely open lower niche, not a disconnected floating tower.
   for(const sign of [-1,1])tagged('media-niche-side-'+sign,openX+sign*(openW-shelfT)/2,h/2,0,shelfT,h,d,mediaTone,wm);
   for(let i=0;i<=4;i++)tagged('media-shelf-'+i,openX,baseH+shelfT/2+(h-baseH-shelfT)*i/4,0,openW-shelfT*2,shelfT,d,mediaTone,wm);
   const foot=baseH*.16,baseTop=baseH-foot,bd=baseD*.96;
   tagged('media-base-plinth',midX,foot/2,0,panelW*.91,foot,bd*.72,tint(wood,.45),wm);
   tagged('media-base-case',midX,foot+baseTop/2,-d*.025,panelW,baseTop,d*.85,tint(wood,.79),wm);
   const faceW=panelW/3;for(let i=0;i<3;i++)tagged('media-base-'+i,-w/2+faceW*(i+.5),foot+baseTop/2,frontZ-d*.055,faceW*.985,baseTop*.96,d*.10,wood,wm);
   tagged('media-base-top',midX,baseH-shelfT/2,0,panelW,shelfT,d,wood,wm);
  }
  else if(kind==='washer-space'||kind==='dryer-space'){
   // Appliance accommodation only: abstract front-load envelope, no
   // manufacturer, specific appliance, purchased hardware or door motion.
   const foot=h*.035,frontD=Math.min(28,d*.06),trim=Math.min(10,w*.025,h*.025),washer=kind==='washer-space',bodyC=rgb(washer?'#a9acab':'#969c9c'),faceC=rgb(washer?'#e9e7df':'#cbc9c2');
   const front=d/2,recess=Math.min(15,frontD*.52),slabD=frontD-recess,slabFront=front-recess;
   soft(0,foot+(h-foot)/2,-frontD/2,w,h-foot,d-frontD,bodyC,trim,'laundry-envelope',11);
   tagged('laundry-kick',0,foot/2,0,w*.91,foot,d*.89,dark,0);
   // Actual front slab is recessed behind the separate disc surfaces. The
   // former common d/2 face caused visually destructive coplanar overlap.
   soft(0,foot+(h-foot)/2,slabFront-slabD/2,w,h-foot,slabD,faceC,Math.min(trim,slabD*.25),'laundry-face',11);
   const dia=Math.min(w*(washer?.72:.76),h*.52),cy=h*.47,ringD=recess*.66;
   const ringStart=slabFront-.5,ringFront=ringStart+ringD,centerStart=ringFront-.5,centerD=front-centerStart;
   e(0,cy,ringStart+ringD/2,dia,dia,ringD,rgb(washer?'#7e8787':'#555d5a'),11,'laundry-door-illustration','z',1,48);
   // Opaque central cover rather than a fake transparent drum interior.
   e(0,cy,centerStart+centerD/2,dia*(washer?.78:.84),dia*(washer?.78:.84),centerD,rgb(washer?'#485b62':'#77736b'),0,'laundry-drum-illustration','z',1,48);
   const controlD=recess*.38;
   tagged('laundry-control-illustration',0,h*.87,slabFront+controlD/2,w*.70,h*.08,controlD,rgb(washer?'#6c7372':'#464b4b'),11);
   if(washer)tagged('laundry-detergent-panel-illustration',-w*.26,h*.76,slabFront+controlD*.38,w*.36,h*.052,controlD*.76,rgb('#c4c8c5'),0);

  }
  else if(kind==='fridge'){
   // Appliance envelope only: split stainless front visual, supply not included.
   const trim=Math.min(14,w*.04,d*.04,h*.04),frontD=Math.min(45,d*.18),foot=h*.035,bodyH=h-foot,steelC=rgb('#a9b0b1'),bodyC=rgb('#737b7b');
   soft(0,foot+bodyH/2,-frontD/2,w,bodyH,d-frontD,bodyC,trim,'fridge-envelope',11);
   tagged('fridge-kick',0,foot/2,-trim,w*.91,foot,d*.89,dark,0);
   const lower=bodyH*.32,upper=bodyH-lower,fw=w*.49,gap=Math.min(6,w*.025);
   for(const sign of [-1,1]){soft(sign*w*.25,foot+lower+upper/2,d/2-frontD/2,fw-gap,upper-gap,frontD,steelC,trim*.62,'fridge-door-upper-'+sign,11);}
   soft(0,foot+lower/2,d/2-frontD/2,w-gap*2,lower-gap,frontD,steelC,trim*.62,'fridge-door-lower',11);
   tagged('fridge-recess-divider',0,foot+lower,d/2-frontD*.47,w*.95,gap,frontD*.10,dark,0);
  }
  else if(kind==='oven-tower'){
   // Empty oven aperture modeled explicitly inside the cabinet envelope, no supplied oven.
   const t=Math.min(18,w*.07,h*.055,d*.06),pl=h*.045,apH=h*.29,apY=h*.48,front=d/2-t/2;
   for(const sign of [-1,1])tagged('oven-tower-side-'+sign,sign*(w-t)/2,pl+(h-pl)/2,0,t,h-pl,d,wood,wm);
   tagged('oven-tower-back',0,pl+(h-pl)/2,-d/2+t/2,w-2*t,h-pl,t,tint(wood,.72),wm);
   for(const [name,y] of [['bottom',pl+t/2],['top',h-t/2],['aperture-bottom',apY-apH/2-t/2],['aperture-top',apY+apH/2+t/2]])tagged('oven-'+name,0,y,0,w-2*t,t,d,wood,wm);
   const lowerTop=apY-apH/2-t,upperBottom=apY+apH/2+t,lowH=lowerTop-pl,highH=h-upperBottom;
   if(lowH>t)tagged('oven-door-lower',0,pl+lowH/2,front,w-2*t-3,lowH-3,t,wood,wm);
   if(highH>t)tagged('oven-door-upper',0,upperBottom+highH/2,front,w-2*t-3,highH-3,t,wood,wm);
   tagged('oven-aperture-back',0,apY,-d/2+t*1.4,w-2*t,apH,t,rgb('#494744'),0);
  }
  else if(kind==='platform-bed'){
   // Actual headboard-free fitted platform. The local plan owns every
   // solid envelope; rounded upholstery changes silhouette only within it.
   const profile=upholsteryProfilePlan(p),baseCloth=profile?.color?rgb(profile.color):wood.map(v=>clamp(v*.72+.28,0,1));
   for(const member of platformBedPlan(p)?.boxes||[]){
    const {part,x,y,z,w:pw,h:ph,d:pd}=member;
    if(part==='platform-base')soft(x,y,z,pw,ph,pd,baseCloth,Math.min(35,ph*.18),part,4);
    else if(part==='platform-mattress')soft(x,y,z,pw,ph,pd,rgb('#ede8dd'),Math.min(26,ph*.16),part,4);
    else tagged(part,x,y,z,pw,ph,pd,tint(wood,.62),wm);
   }
   // Loose textiles would extend above this exact measured low-bed height.
   // No pillows/duvet or headboard invented in this family.
  }
  else if(bed){
   const leg=Math.min(105,h*.115),baseH=Math.min(250,h*.28),matt=Math.min(240,h*.24),headD=Math.min(125,d*.085),gap=Math.min(18,w*.025,d*.025),deckD=d-headD,mattD=deckD-2*gap,deckZ=headD/2,sleepTop=leg+baseH+matt;
   const cloth=wood.map(v=>clamp(v*.72+.28,0,1)),baseCloth=tint(cloth,.86),linen=rgb('#f5f0e6');
   // Deep upholstered bed platform and plinth at its actual measured size, not a floating mattress.
   for(const x of [-1,1])for(const z of [-1,1])e(x*(w/2-w*.13),leg/2,deckZ+z*(deckD/2-deckD*.13),Math.min(63,w*.12),leg,Math.min(63,deckD*.12),wood,wm,'bed-leg-'+x+'-'+z,'y',.76);
   soft(0,leg+baseH/2,deckZ,w,baseH,deckD,baseCloth,Math.min(45,baseH*.18),'bed-upholstered-base');
   // Actual headboard envelope with six upholstered channels and narrow upholstered reveal.
   const headBack=headD*.30,headZ=-d/2+headBack/2;
   // Smooth continuous shoulder crest, full height at centre; a sculpted form
   // of the same existing frame and channel envelopes.
   const shoulder=Math.min(h*.115,w*.065),headContour=(x,y)=>y-shoulder*Math.pow(clamp(Math.abs(x)/(w/2),0,1),4)*Math.pow(clamp(((y-Y)/h-.4)/.6,0,1),2);
   headboardChannel(0,Y+h/2,headZ,w,h,headBack,baseCloth,id,theta,tx,tz,'bed-headboard-frame',headContour,true);
   const n=Math.max(3,Math.min(6,Math.floor(w/280))),channelW=(w-2*gap)/n,channelH=h-leg-gap*2;
   for(let j=0;j<n;j++)headboardChannel(-w/2+gap+channelW*(j+.5),Y+leg+gap+channelH/2,-d/2+headD*.63,channelW-Math.min(3,channelW*.025),channelH,headD*.73,tint(cloth,.995+(j%2)*.015),id,theta,tx,tz,'bed-headboard-channel-'+j,headContour);
   soft(0,leg+baseH+matt/2,deckZ,w-2*gap,matt,mattD,linen,Math.min(36,matt*.15),'bed-mattress');
   // Decorative linens are illustrative presentation layers, not sold/engineered bed parts.
   if(options.styledFurniture!==false){
    const reserve=Math.max(1,h-sleepTop),pillowD=Math.min(460,mattD*.25),ph=Math.min(115,h*.105,reserve*.4),pillowZ=-d/2+headD+gap+pillowD*.55;
    for(const sign of [-1,1]){
      plush(sign*w*.235,sleepTop+ph/2,pillowZ,w*.40,ph,pillowD,rgb('#faf6ed'),'bed-bedding-pillow-'+sign);
    }
    const linenD=mattD*.72,linenZ=deckZ+mattD*.12,linenH=Math.min(65,reserve*.28),linenW=w-gap,drape=Math.min(36,matt*.15);
    duvet(0,Y+sleepTop-drape,linenZ,linenW,linenH+drape,linenD,rgb('#e9e1d4'),id,theta,tx,tz,'bed-bedding-duvet');
    const throwD=mattD*.22,throwZ=deckZ+mattD*.33,throwH=Math.min(34,reserve*.14);
    duvet(0,Y+sleepTop+linenH*.55,throwZ,linenW*.92,throwH,throwD,tint(cloth,.70),id,theta,tx,tz,'bed-bedding-throw');
   }
  }
  else if(kind==='shelving'){
    b(-w/2+t/2,h/2,0,t,h,d,wood);b(w/2-t/2,h/2,0,t,h,d,wood);b(0,h/2,-d/2+t/2,w-2*t,h,t,tint(wood,.78));
    const n=Math.max(2,Math.min(7,Math.floor(h/350)));for(let i=0;i<=n;i++)b(0,t/2+i*(h-t)/n,0,w-2*t,t,d,wood);
  }
  else if(desk){
   const deskTone=String(p.finish).toLowerCase()==='charcoal'?tint(wood,1.16):wood;
   renderConceptAssembly(deskConceptPlan(p),deskTone);
  }
  else if(table){
    // Existing table envelope and four leg silhouettes, with a gently softened
    // top and taper. The editable furniture finish drives every surface: a
    // coffee table does not silently acquire an unquoted quartz countertop.
    // These are illustrative furniture surfaces, not joinery specifications.
    const profile=tableProfilePlan(p);
    if(profile?.profile==='rounded'){
      roundedTableTop(0,Y+profile.topY-profile.topThicknessMm/2,0,w,profile.topThicknessMm,d,profile.radiusMm,wood,id,theta,tx,tz,wm,kind+'-top');
      for(const leg of profile.legs)e(leg.x,leg.h/2,leg.z,leg.w,leg.h,leg.d,wood,wm,leg.part,'y',.64,16);
      for(const apron of profile.aprons)tagged(apron.part,apron.x,apron.y,apron.z,apron.w,apron.h,apron.d,wood,wm);
    }else{
    const ct=Math.min(kind==='coffee-table'?36:42,h*.12),legW=Math.min(kind==='coffee-table'?76:64,w*.09,d*.09);
    soft(0,h-ct/2,0,w,ct,d,wood,Math.min(12,ct*.30),kind+'-top',wm);
    const lh=h-ct;
    for(const x of [-1,1])for(const z of [-1,1])e(x*(w/2-legW*1.35),lh/2,z*(d/2-legW*1.35),legW,lh,legW,wood,wm,kind+'-leg-'+x+'-'+z,'y',.64,16);
    if(kind==='dining-table'){
      const apronH=Math.min(76,lh*.55);
      for(const z of [-1,1])tagged(kind+'-apron-'+z,0,lh-apronH/2,z*(d/2-legW*1.35),w-legW*2.7,apronH,legW*.55,wood,wm);
    }
    }
  }
  else if(kind==='chair'||kind==='stool'){
   // Connected chair assembly: tapered legs reach the seat apron; rear posts continue
   // up through the upholstered back. No disconnected blocks or floating seat/back pieces.
   const sh=h*.52,seatH=Math.min(h*.11,85),apronH=Math.min(h*.065,55),seatBottom=sh-seatH,legH=seatBottom-apronH,postW=Math.min(w*.084,d*.09,46),backD=d*.15,seatD=d*.88,backZ=-d/2+backD*.55,cloth=wood.map(v=>clamp(v*.48+.42,0,1));
   tagged('chair-seat-apron',0,legH+apronH/2,d*.015,w*.90,apronH,d*.90,wood,wm);
   if(kind==='chair')pillow(0,Y+seatBottom+seatH/2,d*.045,w*.91,seatH,seatD,cloth,id,theta,tx,tz,'chair-seat','y',true);
   else soft(0,seatBottom+seatH/2,d*.045,w*.91,seatH,seatD,cloth,Math.min(22,seatH*.24),'chair-seat',4);
   for(const x of [-1,1]){
    const postX=x*(w*.40-postW*.16),frontZ=d*.39,topY=kind==='chair'?h*.96:legH+apronH*.65;
    e(postX,(legH+apronH*.65)/2,frontZ,postW,legH+apronH*.65,postW,wood,wm,'chair-front-leg-'+x,'y',.64);
    // Rear uprights overlap the actual apron and the rear cushion instead of stopping below it.
    e(postX,topY/2,backZ,postW,topY,postW,wood,wm,'chair-rear-post-'+x,'y',.75);
    tagged('chair-side-stretcher-'+x,postX,legH*.70,(frontZ+backZ)/2,postW*.60,postW*.52,frontZ-backZ,wood,wm);
   }
   if(kind==='chair'){const bh=h-sh,cy=sh+bh*.455;chairBack(0,Y+cy,backZ+backD*.06,w*.94,bh*1.075,backD*1.04,cloth,id,theta,tx,tz,'chair-back');}
  }
  else if(seat){
    const upholstery=upholsteryProfilePlan(p),roomy=kind==='sofa'||kind==='lounge-chair',sh=h*(roomy?.49:.52),leg=Math.min(roomy?125:205,sh*.55),sw=roomy?Math.min(w*.13,170):Math.min(w*.08,38),sd=roomy?Math.min(d*.24,220):Math.min(d*.16,75),seatD=d-sd,cloth=upholstery?.color?rgb(upholstery.color):wood.map(v=>clamp(v*.57+.35,0,1)),base=tint(cloth,.82),cush=tint(cloth,1.06),n=kind==='sofa'?Math.max(2,Math.min(4,Math.round(w/730))):1;
    const frameH=sh-leg,seatH=Math.min(roomy?135:75,frameH*.40),frameTop=sh-seatH;
    if(roomy)soft(0,leg+(frameTop-leg)/2,0,w,frameTop-leg,d,base,32);
    else b(0,frameTop-20,0,w-sw,40,d,wood);
    for(const x of [-1,1])for(const z of [-1,1])b(x*(w/2-Math.min(w*.09,110)),leg/2,z*(d/2-Math.min(d*.09,90)),Math.min(45,w*.08),leg,Math.min(45,d*.08),timber?wood:dark);
    const cw=(w-2*sw)/n;
    for(let i=0;i<n;i++)plush(-w/2+sw+cw*(i+.5),frameTop+seatH/2,sd/2,cw-6,seatH,seatD-10,cush,kind+'-seat-'+i);
    const backH=h-sh;
    if(kind!=='stool'){
      if(roomy){soft(0,(frameTop+h)/2,-d/2+sd/2,w,h-frameTop,sd,base,35);for(let i=0;i<n;i++)plush(-w/2+sw+cw*(i+.5),sh+backH/2,-d/2+sd*1.04,cw-8,backH-8,sd*.58,cush,kind+'-back-cushion-'+i,'z');}
      else soft(0,sh+backH/2,-d/2+sd/2,w-2*sw,backH,sd,cloth,15);
    }
    if(roomy){const ah=Math.min(backH*.66,220);for(const sign of [-1,1])arm(sign*(w-sw)/2,(frameTop+sh+ah)/2,sd/2,sw,sh+ah-frameTop,seatD,cloth,kind+'-arm-'+sign);}
    if(kind==='sofa'&&options.styledFurniture===true){
     const pw=Math.min(340,(w-2*sw)*.20),ph=Math.min(300,backH*.68),pd=Math.min(125,seatD*.19);
     for(const sign of [-1,1])plush(sign*(w/2-sw-pw*.57),sh+ph/2,Math.min(d/2-pd/2,-d/2+sd*1.4+pd/2),pw,ph,pd,sign===-1?rgb('#ded3bc'):rgb('#9b9b81'),'sofa-styling-pillow-'+sign,'z');
    }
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
 return options.focusId!=null?out.filter(f=>f.id===options.focusId):out;
}
// Fit the actual selected component including its current swept door and drawer positions.
// Isolated component presentation intentionally excludes other pieces and room architecture.
export function detailGeometry(project,{focusId,operations,inspectId,tailoredUpholstery}={}){
 const p=project.pieces.find(p=>p.id===focusId);if(!p)throw Error('Selected furniture required for detail preview');
 // For an operated right-hinged leaf, view its interior from the
 // opposite side of the hinge. Closed and legacy detail cameras stay unchanged.
 const op=operations?.[focusId],rightOpen=doorHingeFor(p)==='right'&&op?.door>.01&&!!cabinetOperationPlan(p,op).transforms['door-1'],az=(p.rotation||0)*Math.PI/180+(rightOpen?-.38:op?.door>.01?.38:.34),el=op?.drawer>.01?.31:.19;
 const faces=geometry(project,null,az,{focusId,operations,inspectId,styledFurniture:false,tailoredUpholstery}),vertices=faces.flatMap(f=>f.vs);
 if(!vertices.length)throw Error('Selected furniture has no renderable geometry');
 const min=[0,1,2].map(i=>Math.min(...vertices.map(v=>v[i]))),max=[0,1,2].map(i=>Math.max(...vertices.map(v=>v[i])));
 return {faces,min,max,az,el};
}
// The interactive studio starts on the front of the actual media wall,
// rather than looking through its back. Other categories, still previews,
// and explicitly supplied view angles retain the established default.
export function defaultNativeOrbit(project){
 const baseline={az:.58,el:.47};
 if(project?.kind!=='living')return baseline;
 const pieces=project.pieces||[],eligible=type=>pieces.filter(p=>p.type===type&&[0,90,180,270].includes(p.rotation)&&Number.isFinite(p.w)&&Number.isFinite(p.h)).sort((a,b)=>b.w*b.h-a.w*a.h)[0];
 const media=eligible('media-wall')??eligible('floating-media');
 if(!media)return baseline;
 const front=media.rotation*Math.PI/180,distance=a=>Math.abs(Math.atan2(Math.sin(a-baseline.az),Math.cos(a-baseline.az)));
 if(Math.cos(baseline.az-front)>=.65)return baseline;
 const az=[front-.43,front+.43].sort((a,b)=>distance(a)-distance(b))[0];
 return {az,el:baseline.el};
}

// Shared by the live walkthrough and exact offline capture. The union of
// each operated object's actual visible mesh is conservative, not a claim
// of precise manufacturing clearances or a swept animation.
export function walkOperatedObstacles(project,operations){
 const active=new Set(Object.entries(operations||{}).filter(([id,o])=>o?.door>0||o?.drawer>0).map(([id])=>id));
 if(!active.size)return [];
 const boxes=new Map();for(const f of geometry(project,null,0,{operations})){if(!active.has(f.id))continue;let b=boxes.get(f.id);if(!b){b={lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity]};boxes.set(f.id,b);}for(const v of f.vs)for(let i=0;i<3;i++){b.lo[i]=Math.min(b.lo[i],v[i]);b.hi[i]=Math.max(b.hi[i],v[i]);}}
 return [...boxes.values()].map(({lo,hi})=>({x:lo[0],y:lo[1],z:lo[2],w:hi[0]-lo[0],h:hi[1]-lo[1],d:hi[2]-lo[2]}));
}
// A still may never silently substitute another camera if this exact
// standing position is no longer valid for the supplied editable snapshot.
export function validatedWalkCapture(project,pose,{operations}={}){
 if(!project||validate(project).length||!pose||typeof pose!=='object'||Object.keys(pose).length!==5||!['x','y','z','yaw','pitch'].every(k=>Object.hasOwn(pose,k)&&Number.isFinite(pose[k]))||Math.abs(pose.yaw)>Math.PI||!walkPoseValid(project,pose,{extraObstacles:walkOperatedObstacles(project,operations)}))throw Error('Exact walkthrough position unavailable');
 return {x:pose.x,y:pose.y,z:pose.z,yaw:pose.yaw,pitch:pose.pitch};
}

// Hit the actual projected triangles, not cabinet bounding rectangles.
// The supplied depth is the renderer's existing z (reciprocal perspective
// depth in Eye, linear depth otherwise); nearer is larger. Keep fixed site
// geometry and unsupported furniture in this hit pass as real occluders.
export function nearestProjectedFace(projected,x,y){
 if(!Number.isFinite(x)||!Number.isFinite(y))return null;
 let best=null,zbest=-Infinity;
 for(const f of projected||[])for(const ind of [[0,1,2],[0,2,3]]){
  const [a,b,c]=ind.map(i=>f.p?.[i]);if(!a||!b||!c)continue;
  const den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(den)<1e-8)continue;
  const u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/den,v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/den;
  if(u>=0&&v>=0&&u+v<=1){const z=u*a[2]+v*b[2]+(1-u-v)*c[2];if(z>zbest){zbest=z;best=f;}}
 }
 return best;
}
// Resolve only actual parts declared by the canonical operation planner.
// A visible drawer body or front maps to one logical drawer; glass is a
// real door, not a license to pick the shelf behind it. No motion here.
export function resolveOperationFace(project,face){
 if(!face)return {status:'unavailable',reason:'no-hit'};
 const piece=typeof face.id==='string'?project?.pieces?.find(p=>p.id===face.id):null,facePart=typeof face.part==='string'?face.part:null;
 const unsupported={status:'unavailable',reason:'unsupported-face',...(piece?{pieceId:piece.id}:{}),...(facePart?{facePart}:{})};
 if(!piece||!facePart)return unsupported;
 const match=resolveOperablePart(piece,facePart);
 return match?{status:'picked',pieceId:piece.id,kind:match.kind,part:match.part,facePart}:unsupported;
}

// View-only illumination approximation; canonical furniture finish and mesh
// are not altered. Day uses the established native shading exactly.
export function conceptLightingColor(color,normal,material,mode='day'){
 const day=tint(color,.70+.30*Math.max(0,dot(normal,norm([.5,1,.6]))));
 if(mode!=='evening'||material===16)return day;
 const key=.60+.25*Math.max(0,dot(normal,norm([-.35,1,.45])));
 if(material===13)return day.map((v,i)=>clamp(v*[.43,.54,.66][i],0,1));
 return color.map((v,i)=>clamp(v*key*[1.10,.98,.85][i],0,1));
}
export const validLightingMode=mode=>mode==='day'||mode==='evening';

export function createRenderer(canvas,onSelect=()=>{},options={}){
 let project=null,selected=null,viewOptions={inspectId:options.inspectId,operations:options.operations,focusId:options.focusId},lightingMode=validLightingMode(options.lightingMode)?options.lightingMode:'day',camera='orbit',requestedCamera='orbit',az=options.az??.58,el=options.el??.47,zoom=1,pan=[0,0],disposed=false,gl=null,ctx=null,prog,buf,pos,col,matAttr,edgeAttr,gripAttr,frame=0,projected=[],listeners=[],lastEye=null,partPickEnabled=false,walkPose=null,walkExtra=[],walkPrevious=null,walkStatus={active:false,blocked:false,reason:null,pose:null};
 const listen=(el,k,fn,opt)=>{el.addEventListener(k,fn,opt);listeners.push(()=>el.removeEventListener(k,fn,opt))};
 try{gl=canvas.getContext('webgl',{antialias:true,alpha:false,preserveDrawingBuffer:!!options.preview});if(gl){
  const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
  prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,'attribute vec3 aPos; attribute vec3 aCol; attribute vec4 aMat; attribute vec4 aEdge; attribute float aGrip; varying float vGrip; varying vec3 vCol; varying vec4 vMat; varying vec4 vEdge;void main(){float decalBias=aMat.w>15.5&&aMat.w<16.5?0.00005:0.0;gl_Position=vec4(aPos.xy,aPos.z-decalBias,1.);vCol=aCol;vMat=aMat;vEdge=aEdge;vGrip=aGrip;}'));
  gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,`precision mediump float;varying vec3 vCol;varying vec4 vMat;varying vec4 vEdge;varying float vGrip;
   float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*4375.8545);}
   void main(){vec3 q=vMat.xyz;float shade=1.;
   if(vMat.w>.5&&vMat.w<1.5){float g=sin(q.x*37.+q.z*39.+sin(q.y*2.7)*1.8)+.45*sin(q.x*103.+q.z*97.+sin(q.y*11.));shade=.995+g*.023;}
   if(vMat.w>1.5&&vMat.w<2.5){float v=sin(q.x*8.+q.z*11.+sin(q.x*5.-q.z*7.)*1.1);shade=.994-.018*pow(abs(v),17.);}
   if(vMat.w>2.5&&vMat.w<3.5){shade=.993+.008*sin(q.x*45.+sin(q.z*3.)*2.);}if(vMat.w>7.5&&vMat.w<8.5){shade=.96+.045*sin(q.x*123.+q.z*133.)*sin(q.z*97.+q.y*103.);}
   if(vMat.w>3.5&&vMat.w<4.5){shade=.99+.009*sin(q.x*85.+q.y*55.)*sin(q.z*80.+q.y*45.);}
   float alpha=vMat.w>12.5&&vMat.w<13.5?.17:vMat.w>4.5&&vMat.w<5.5?(vGrip<0.?-vGrip:.30):1.;vec3 base=vCol;
   if(vEdge.z>0.){float border=min(min(vEdge.x,vEdge.y),min(vEdge.z-vEdge.x,vEdge.w-vEdge.y));if(vMat.w>4.5&&vMat.w<5.5){float frame=smoothstep(15.,23.,border);base=mix(vec3(.20,.17,.14),base,frame);alpha=mix(.90,vGrip<0.?-vGrip:.30,frame);}else shade*=.67+.33*smoothstep(0.,7.,border);}
   if(vGrip>.5&&vEdge.z>0.){float w=vEdge.z,h=vEdge.w;float dx=vGrip<1.5?abs(vEdge.x-w*.5):abs(vEdge.x-(vGrip<2.5?w-min(34.,w*.12):min(34.,w*.12)));float dy=abs(vEdge.y-(vGrip<1.5?h-min(28.,h*.15):h*.56));float gx=vGrip<1.5?min(85.,w*.27):5.;float gy=vGrip<1.5?4.:min(86.,h*.16);float mask=(1.-smoothstep(gx-1.,gx+1.,dx))*(1.-smoothstep(gy-1.,gy+1.,dy));base=mix(base,base*.30,mask*.82);}
   if(vMat.w>9.5&&vMat.w<10.5){base=mix(base,vec3(.86,.89,.88),.48);shade*=.94+.06*sin(q.y*3.);}
   if(vMat.w>10.5&&vMat.w<11.5){shade*=.97+.03*sin(q.y*105.);}
   if(vMat.w>14.5&&vMat.w<15.5){float v=vEdge.w>0.?vEdge.y/vEdge.w:fract(q.y*.43);float u=vEdge.z>0.?vEdge.x/vEdge.z:.5;float k=(u-v*.35-.22)*4.5;float band=exp(-k*k);base=mix(vec3(.57,.64,.65),vec3(.90,.93,.92),.34+.36*v+.20*band);}
   if(vMat.w>15.5&&vMat.w<16.5){base=vec3(1.,.94,.77);shade=1.;}
   gl_FragColor=vec4(clamp(base*shade,0.,1.),alpha);}`));
  gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));pos=gl.getAttribLocation(prog,'aPos');col=gl.getAttribLocation(prog,'aCol');matAttr=gl.getAttribLocation(prog,'aMat');edgeAttr=gl.getAttribLocation(prog,'aEdge');gripAttr=gl.getAttribLocation(prog,'aGrip');buf=gl.createBuffer();
 }}catch(e){gl=null;}
 if(!gl)ctx=canvas.getContext('2d');
 canvas.tabIndex=0;canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Interactive 3D design. Arrow keys orbit, plus/minus zoom, Home resets, Enter cycles furniture selection.');canvas.style.touchAction='none';
 const schedule=()=>{if(!frame&&!disposed)frame=requestAnimationFrame(()=>{frame=0;draw();})};
 function setLightingMode(mode){if(!validLightingMode(mode)||disposed)return false;if(lightingMode!==mode){lightingMode=mode;schedule();}return true;}
 const CAMERA_KEYS=new Set(['orbit','eye','front','top','left','right','back']);
 const normalLabel='Interactive 3D design. Arrow keys orbit, plus/minus zoom, Home resets, Enter cycles furniture selection.';
 const walkLabel='Interactive first-person room view. Drag to look; W/S or up/down move; A/D strafe; left/right turn; Home returns to starting point.';
 const partPickingAvailable=()=>!disposed&&!!project&&!!gl&&!gl.isContextLost()&&!options.preview&&camera!=='walk'&&viewOptions.focusId==null;
 function setPartPickEnabled(enabled){partPickEnabled=enabled===true&&partPickingAvailable();return partPickEnabled;}
 const getPartPickEnabled=()=>partPickEnabled&&partPickingAvailable();
 const getWalkState=()=>({...walkStatus,pose:walkStatus.pose?{...walkStatus.pose}:null});
 function reportWalk(blocked=false,reason=null){walkStatus={active:camera==='walk'&&!!walkPose,blocked,reason,pose:walkPose?{...walkPose}:null};options.onWalkChange?.(getWalkState());return getWalkState();}
 // Cache actual operated envelope whenever live view/model changes.
 function updateWalkObstacles(){walkExtra=project?walkOperatedObstacles(project,viewOptions.operations):[];}
 function enterWalk(){
  if(camera==='walk'&&walkPose)return true;
  if(!project||options.preview||viewOptions.focusId!=null){reportWalk(true,'no-clear-position');return false;}
  updateWalkObstacles();const start=initialWalkPose(project,{extraObstacles:walkExtra});if(!start){reportWalk(true,'no-clear-position');return false;}
  partPickEnabled=false;walkPrevious={camera,requestedCamera,az,el,zoom,pan:pan.slice()};walkPose=start;requestedCamera=camera='walk';
  canvas.setAttribute('aria-label',walkLabel);reportWalk();options.onViewChange?.('walk');schedule();return true;
 }
 function exitWalk(reason=null){
  if(camera!=='walk')return false;
  const prior=walkPrevious;walkPose=null;walkPrevious=null;walkExtra=[];
  if(prior){({camera,requestedCamera,az,el,zoom,pan}=prior);}else applyView('orbit',true);
  canvas.setAttribute('aria-label',normalLabel);reportWalk(!!reason,reason);options.onViewChange?.(camera);schedule();return true;
 }
 function resetWalk(){if(camera!=='walk')return false;updateWalkObstacles();const start=initialWalkPose(project,{extraObstacles:walkExtra});if(!start){exitWalk('no-clear-position');return false;}walkPose=start;reportWalk();schedule();return true;}
 function walkMotion(motion){if(camera!=='walk'||!walkPose)return getWalkState();const result=moveWalkPose(project,walkPose,{...motion,extraObstacles:walkExtra});walkPose=result.pose;reportWalk(result.blocked,result.reason);if(result.changed)schedule();return getWalkState();}
 const walkStep=direction=>{const step={forward:{forwardMm:200},back:{forwardMm:-200},left:{strafeMm:-200},right:{strafeMm:200},'turn-left':{yawDelta:.15},'turn-right':{yawDelta:-.15},'look-up':{pitchDelta:.10},'look-down':{pitchDelta:-.10}}[direction];return step?walkMotion(step):getWalkState();};
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 function applyView(key,force=false){
  if(key==='walk'){enterWalk();return;}
  if(camera==='walk'&&CAMERA_KEYS.has(key)){walkPose=null;walkPrevious=null;walkExtra=[];canvas.setAttribute('aria-label',normalLabel);camera=key;reportWalk();}
  if(!CAMERA_KEYS.has(key)||(!force&&requestedCamera===key))return;
  requestedCamera=key;camera=key;zoom=1;pan=[0,0];
  if(key==='orbit'){const initial=options.preview?{az:.58,el:.47}:defaultNativeOrbit(project);az=options.az??initial.az;el=options.el??initial.el;}
  else if(key==='eye'){el=0;}
  else if(key==='top'){az=0;el=Math.PI/2;}
  else{az={front:0,left:-Math.PI/2,right:Math.PI/2,back:Math.PI}[key];el=0;}
 }
 function eyeProjection(r,ww,hh,span){
  const items=project.pieces||[],bs=items.map(p=>{const sw=p.rotation%180!==0,Y=p.y??(p.type==='wall'?1450:0);return {x:p.x,z:p.z,w:sw?p.d:p.w,d:sw?p.w:p.d,y:Y,h:p.h};});
  const notch=roomNotchRect(r),columns=[...roomColumnZones(r),...(notch?[{...notch,y:0,h:r.h}]:[])];
  let tx=bs.length?(Math.min(...bs.map(b=>b.x))+Math.max(...bs.map(b=>b.x+b.w)))/2:r.w/2,tz=bs.length?(Math.min(...bs.map(b=>b.z))+Math.max(...bs.map(b=>b.z+b.d)))/2:r.d/2;
  if(notch&&tx>=notch.x&&tx<=notch.x+notch.w&&tz>=notch.z&&tz<=notch.z+notch.d){const a=roomFloorRectangles(r).sort((a,b)=>b.w*b.d-a.w*a.d)[0];tx=a.x+a.w/2;tz=a.z+a.d/2;}
  const eyeY=Math.min(1550,r.h*.76),ty=clamp((bs.length?Math.max(...bs.map(b=>b.y+b.h))*.46:r.h*.45)+Math.tan(el)*850,500,r.h*.87);
  const dx=Math.sin(az),dz=Math.cos(az),margin=180,limits=[];
  if(dx>.00001)limits.push((r.w-margin-tx)/dx);else if(dx<-.00001)limits.push((margin-tx)/dx);
  if(dz>.00001)limits.push((r.d-margin-tz)/dz);else if(dz<-.00001)limits.push((margin-tz)/dz);
  const validLimits=limits.filter(v=>Number.isFinite(v)&&v>0);let dist=Math.max(250,validLimits.length?Math.min(...validLimits):250),eye=[tx+dx*dist,eyeY,tz+dz*dist],target=[tx,ty,tz],forward,right,up,required=0;
  const setup=()=>{forward=norm(target.map((v,i)=>v-eye[i]));right=norm(cross(forward,[0,1,0]));up=norm(cross(right,forward));required=.4;
   for(const b of bs)for(const x of [b.x,b.x+b.w])for(const y of [b.y,b.y+b.h])for(const z of [b.z,b.z+b.d]){const v=[x-eye[0],y-eye[1],z-eye[2]],depth=dot(v,forward);required=Math.max(required,depth<80?3:Math.abs(dot(v,up))/depth,depth<80?3:Math.abs(dot(v,right))/depth*hh/ww);}
  };
  setup();
  const blocked=()=>[...bs,...columns].some(b=>eye[0]>b.x-180&&eye[0]<b.x+b.w+180&&eye[2]>b.z-180&&eye[2]<b.z+b.d+180&&eyeY>b.y-120&&eyeY<b.y+b.h+120);
  // Preserve actual eye height; when the room is too tight use a short cutaway retreat rather than
  // a fake zoom-through wall or an eye position inside furniture.
  for(let i=0;i<6&&(blocked()||required>.78);i++){dist+=Math.min(350,span*.075);eye=[tx+dx*dist,eyeY,tz+dz*dist];setup();}
  // A solid measured column cannot become a camera position even when the
  // bounded ordinary retreat is exhausted. Continue outside the closest
  // room boundary along this ray (cutaway), never through the obstruction.
  if(columns.length&&blocked()){
   const exit=[];if(dx>.00001)exit.push((r.w+220-tx)/dx);else if(dx<-.00001)exit.push((-220-tx)/dx);
   if(dz>.00001)exit.push((r.d+220-tz)/dz);else if(dz<-.00001)exit.push((-220-tz)/dz);
   const distance=exit.filter(v=>Number.isFinite(v)&&v>0);if(distance.length){dist=Math.max(dist,Math.min(...distance));eye=[tx+dx*dist,eyeY,tz+dz*dist];setup();}
  }
  const focal=hh/(2*clamp(required*1.10,.50,.90))*zoom,near=45,px=ww/Math.max(1,canvas.getBoundingClientRect().width),py=hh/Math.max(1,canvas.getBoundingClientRect().height);
  return {eye,forward,projectPoint(v){const q=v.map((x,i)=>x-eye[i]),depth=dot(q,forward);if(depth<=near)return null;return [ww/2+focal*dot(q,right)/depth+pan[0]*px,hh/2-focal*dot(q,up)/depth+pan[1]*py,span*(2*near/depth-1)];}};
 }
 // A genuine standing camera needs continuous floor/walls when a polygon
 // straddles its near plane. Clip in world coordinates, preserving attributes.
 function walkProjection(ww,hh,span){
  const {x,y,z,yaw,pitch}=walkPose,eye=[x,y,z],forward=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)],right=norm(cross(forward,[0,1,0])),up=norm(cross(right,forward)),near=45,focal=hh/(2*Math.tan(Math.PI*62/360));
  const depth=v=>dot(v.map((q,i)=>q-eye[i]),forward);
  const projectPoint=v=>{const q=v.map((a,i)=>a-eye[i]),d=dot(q,forward);return [ww/2+focal*dot(q,right)/d,hh/2-focal*dot(q,up)/d,span*(2*near/d-1)];};
  const clipFace=f=>{
   const depths=f.vs.map(depth);if(depths.every(d=>d>=near))return [f];if(depths.every(d=>d<near))return [];
   const output=[];
   // Split original quads into the same triangles as the ordinary renderer.
   for(const ids of [[0,1,2],[0,2,3]]){
    let poly=ids.map(i=>({v:f.vs[i],n:f.vn?.[i],e:f.edge?.[i]}));const clipped=[];
    for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=depth(a.v)-near,db=depth(b.v)-near;
     if(da>=0)clipped.push(a);if((da>=0)!==(db>=0)){const t=da/(da-db),mix=(x,y)=>x&&y?x.map((v,j)=>v+(y[j]-v)*t):undefined;const n=mix(a.n,b.n);clipped.push({v:mix(a.v,b.v),n:n?norm(n):undefined,e:mix(a.e,b.e)});}}
    for(let i=1;i+1<clipped.length;i++){const a=[clipped[0],clipped[i],clipped[i+1],clipped[i+1]];output.push({...f,vs:a.map(p=>p.v),vn:f.vn?a.map(p=>p.n):undefined,edge:f.edge?a.map(p=>p.e):null});}
   }
   return output;
  };
  return {eye,forward,projectPoint,clipFace};
 }
 function draw(){
  if(!project||disposed)return;
  const rect=canvas.getBoundingClientRect(),ratio=Math.min(options.pixelRatio??(devicePixelRatio||1),2,Math.sqrt(3200000/Math.max(1,rect.width*rect.height))),ww=Math.max(1,Math.round(rect.width*ratio)),hh=Math.max(1,Math.round(rect.height*ratio));
  if(canvas.width!==ww||canvas.height!==hh){canvas.width=ww;canvas.height=hh;}
  const r=project.room,detail=viewOptions.focusId!=null?detailGeometry(project,viewOptions):null;
  if(detail){az=detail.az;el=detail.el;}
  const center=detail?detail.min.map((v,i)=>(v+detail.max[i])/2):[r.w/2,r.h*.39,r.d/2],cam=[Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)],right=[Math.cos(az),0,-Math.sin(az)],up=[-Math.sin(az)*Math.sin(el),Math.cos(el),-Math.cos(az)*Math.sin(el)],span=Math.hypot(r.w,r.d,r.h);
  const corners=[];for(const x of detail?[detail.min[0],detail.max[0]]:[0,r.w])for(const y of detail?[detail.min[1],detail.max[1]]:[0,r.h])for(const z of detail?[detail.min[2],detail.max[2]]:[0,r.d])corners.push([x,y,z].map((v,i)=>v-center[i]));
  // Actual perspective projection for rendered previews, bounded to keep the full measured room in view.
  // Editor remains orthographic for reliable pick/measure interactions.
  const cameraDistance=span*1.45,perspective=!detail&&!!options.perspective&&camera==='orbit', factor=a=>perspective?cameraDistance/Math.max(span*.35,cameraDistance-dot(a,cam)):1;
  const component=(a,v)=>dot(a,v)*factor(a);
  const extent=v=>Math.max(...corners.map(p=>component(p,v)))-Math.min(...corners.map(p=>component(p,v))),mid=v=>(Math.max(...corners.map(p=>component(p,v)))+Math.min(...corners.map(p=>component(p,v))))/2;
  const scale=Math.min(ww*.89/extent(right),hh*.89/extent(up))*zoom,rx=mid(right),uy=mid(up);
  const projectPoint=v=>{const a=v.map((x,i)=>x-center[i]);return [ww/2+(component(a,right)-rx)*scale+pan[0]*ratio,hh/2-(component(a,up)-uy)*scale+pan[1]*ratio,dot(a,cam)];};
  const walking=camera==='walk'&&!!walkPose,eye=walking?walkProjection(ww,hh,span):camera==='eye'?eyeProjection(r,ww,hh,span):null;const notch=roomNotchRect(r);lastEye=eye?{position:eye.eye.slice(),inside:eye.eye[0]>=0&&eye.eye[0]<=r.w&&eye.eye[2]>=0&&eye.eye[2]<=r.d&&(!notch||eye.eye[0]<notch.x||eye.eye[0]>notch.x+notch.w||eye.eye[2]<notch.z||eye.eye[2]>notch.z+notch.d)}:null;
  projected=(detail?detail.faces:geometry(project,selected,az,walking?{...viewOptions,fullWalls:true,walkCeiling:true}:viewOptions)).filter(f=>{if(!perspective&&!eye)return dot(f.n,cam)>.00001;const mid=f.vs[0].map((_,i)=>f.vs.reduce((sum,v)=>sum+v[i],0)/f.vs.length);return dot(f.n,(eye?eye.eye:center.map((v,i)=>v+cam[i]*cameraDistance)).map((v,i)=>v-mid[i]))>.00001}).flatMap(f=>walking?eye.clipFace(f):[f]).map(f=>({...f,p:f.vs.map(eye?eye.projectPoint:projectPoint),color:conceptLightingColor(f.c,f.n,f.material,lightingMode)})).filter(f=>f.p.every(Boolean));
  if(gl){gl.viewport(0,0,ww,hh);if(lightingMode==='evening')gl.clearColor(.69,.68,.66,1);else gl.clearColor(.945,.934,.91,1);gl.clearDepth(1);gl.enable(gl.DEPTH_TEST);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(prog);
   const paint=polys=>{const verts=[];for(const f of polys)for(const i of [0,1,2,0,2,3]){const [x,y,z]=f.p[i];verts.push(x/ww*2-1,1-y/hh*2,-z/span,...(f.vn?.[i]?conceptLightingColor(f.c,f.vn[i],f.material,lightingMode):f.color),...f.vs[i].map(q=>q/1000),f.material,...(f.edge?.[i]??[0,0,0,0]),f.material===5&&f.glazing?-f.glazing.opacity:f.grip||0);}
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(col);gl.enableVertexAttribArray(matAttr);gl.enableVertexAttribArray(edgeAttr);gl.enableVertexAttribArray(gripAttr);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,60,0);gl.vertexAttribPointer(col,3,gl.FLOAT,false,60,12);gl.vertexAttribPointer(matAttr,4,gl.FLOAT,false,60,24);gl.vertexAttribPointer(edgeAttr,4,gl.FLOAT,false,60,40);gl.vertexAttribPointer(gripAttr,1,gl.FLOAT,false,60,56);gl.drawArrays(gl.TRIANGLES,0,verts.length/15);};
   gl.depthMask(true);gl.disable(gl.BLEND);paint(projected.filter(f=>f.material!==5&&f.material!==13));
   const transparent=projected.filter(f=>f.material===5||f.material===13).sort((a,b)=>a.p.reduce((n,v)=>n+v[2],0)-b.p.reduce((n,v)=>n+v[2],0));
   if(transparent.length){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);paint(transparent);gl.depthMask(true);gl.disable(gl.BLEND);}

  } else if(ctx){ctx.fillStyle=lightingMode==='evening'?'#b0ada8':'#f1eee8';ctx.fillRect(0,0,ww,hh);let sorted=projected.slice().sort((a,b)=>a.p.reduce((n,v)=>n+v[2],0)-b.p.reduce((n,v)=>n+v[2],0));for(const f of sorted){ctx.beginPath();f.p.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle='rgb('+f.color.map(v=>Math.round(v*255)).join(',')+')';ctx.globalAlpha=f.material===13?.17:f.material===5?(f.glazing?.opacity??.30):1;ctx.fill();ctx.globalAlpha=1;}}
 }
 const choose=(x,y)=>{
  const rect=canvas.getBoundingClientRect(),px=(x-rect.left)*canvas.width/rect.width,py=(y-rect.top)*canvas.height/rect.height;
  if(partPickEnabled){if(!partPickingAvailable()){options.onPartPick?.({status:'unavailable',reason:'unavailable'});return;}const hit=nearestProjectedFace(projected,px,py);options.onPartPick?.(resolveOperationFace(project,hit));return;}
  const hit=nearestProjectedFace(projected,px,py);if(hit?.id!=null)onSelect(hit.id);
 };

 const points=new Map();let moved=false,origin=null,lastPinch=0;
 const coords=e=>[e.clientX,e.clientY];
 listen(canvas,'pointerdown',e=>{if(e.button!==0&&e.button!==1&&e.button!==2)return;canvas.setPointerCapture?.(e.pointerId);points.set(e.pointerId,coords(e));if(points.size===1){moved=false;origin=coords(e);}else{moved=true;const [a,b]=[...points.values()];lastPinch=Math.hypot(a[0]-b[0],a[1]-b[1]);}});
 listen(canvas,'pointermove',e=>{if(!points.has(e.pointerId))return;const old=points.get(e.pointerId),now=coords(e),dx=now[0]-old[0],dy=now[1]-old[1];points.set(e.pointerId,now);if(origin&&Math.hypot(now[0]-origin[0],now[1]-origin[1])>4)moved=true;if(!moved)return;
  if(camera==='walk'){if(points.size>=2){const [a,b]=[...points.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(lastPinch>0&&d>0)walkMotion({forwardMm:clamp((d-lastPinch)*4,-200,200)});lastPinch=d;}else walkMotion({yawDelta:clamp(dx*.005,-.3,.3),pitchDelta:clamp(-dy*.004,-.3,.3)});return;}
  if(points.size>=2){const [a,b]=[...points.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(lastPinch>0&&d>0)zoom=clamp(zoom*d/lastPinch,.45,4);lastPinch=d;pan[0]+=dx/2;pan[1]+=dy/2;}else if(e.shiftKey||e.buttons===2||e.buttons===4){pan[0]+=dx;pan[1]+=dy;}else{if(camera!=='eye'&&camera!=='orbit'){requestedCamera=camera='orbit';options.onViewChange?.('orbit');}az+=dx*.008;el=clamp(el+dy*.006,camera==='eye'?-.50:.05,camera==='eye'?.50:1.49);}schedule();
 });
 const end=e=>{if(!points.has(e.pointerId))return;if(e.type==='pointerup'&&!moved&&points.size===1&&(!partPickEnabled||e.button===0))choose(e.clientX,e.clientY);points.delete(e.pointerId);if(points.size===0){lastPinch=0;origin=null;}};
 listen(canvas,'pointerup',end);listen(canvas,'pointercancel',end);listen(canvas,'lostpointercapture',end);listen(canvas,'contextmenu',e=>e.preventDefault());
 listen(canvas,'wheel',e=>{e.preventDefault();if(camera==='walk'){walkMotion({forwardMm:clamp(-e.deltaY*1.5,-250,250)});return;}zoom=clamp(zoom*Math.exp(-e.deltaY*.0015),.45,4);schedule();},{passive:false});
 function reset(){if(camera==='walk'){resetWalk();return;}applyView('orbit',true);options.onViewChange?.('orbit');schedule();}
 listen(canvas,'keydown',e=>{if(!project)return;const k=e.key;if(camera==='walk'){if(e.metaKey||e.ctrlKey||e.altKey)return;const action={ArrowUp:'forward',w:'forward',W:'forward',ArrowDown:'back',s:'back',S:'back',a:'left',A:'left',d:'right',D:'right',ArrowLeft:'turn-left',ArrowRight:'turn-right',PageUp:'look-up',PageDown:'look-down','+':'forward','=':'forward','-':'back'}[k];if(action){e.preventDefault();walkStep(action);return;}if(k==='Escape'){e.preventDefault();exitWalk();return;}}if(k==='Home')reset();else if(k==='Enter'){const ps=project.pieces||[];if(ps.length)onSelect(ps[(ps.findIndex(p=>p.id===selected)+1)%ps.length].id);}else if(k==='+'||k==='=')zoom=clamp(zoom*1.15,.45,4);else if(k==='-')zoom=clamp(zoom/1.15,.45,4);else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(k)){if(camera!=='eye'&&camera!=='orbit'){requestedCamera=camera='orbit';options.onViewChange?.('orbit');}if(k==='ArrowLeft')az-=.16;else if(k==='ArrowRight')az+=.16;else el=clamp(el+(k==='ArrowUp'?.12:-.12),camera==='eye'?-.50:.05,camera==='eye'?.50:1.49);}else return;e.preventDefault();schedule();});
 const ro=typeof ResizeObserver!=='undefined'?new ResizeObserver(schedule):null;ro?.observe(canvas);if(!ro)listen(window,'resize',schedule);
 applyView(options.camera||'orbit',true);
 return {render(p,s,opts={}){const fresh=project===null||project.id!==p.id;project=p;selected=s;if(validLightingMode(opts.lightingMode))lightingMode=opts.lightingMode;if(fresh)partPickEnabled=false;viewOptions={inspectId:opts.inspectId??options.inspectId,operations:opts.operations??options.operations,focusId:opts.focusId??options.focusId};if(viewOptions.focusId!=null)partPickEnabled=false;if(options.preview&&options.walkPose){walkPose=validatedWalkCapture(project,options.walkPose,{operations:viewOptions.operations});requestedCamera=camera='walk';}else if(camera==='walk'){if(fresh){exitWalk('project-changed');}else{updateWalkObstacles();if(!walkPoseValid(project,walkPose,{extraObstacles:walkExtra}))exitWalk('no-clear-position');else if(opts.camera&&opts.camera!=='walk')applyView(opts.camera);}}else if(fresh&&!options.preview&&(opts.camera??requestedCamera)==='orbit')applyView('orbit',true);else if(opts.camera)applyView(opts.camera);draw();},setView(key){applyView(key,true);schedule();},setOperations(operations){viewOptions={...viewOptions,operations};if(camera==='walk'){updateWalkObstacles();if(!walkPoseValid(project,walkPose,{extraObstacles:walkExtra}))exitWalk('no-clear-position');}schedule();},enterWalk,exitWalk:()=>exitWalk(),resetWalk,walkStep,getWalkState,setPartPickEnabled,getPartPickEnabled,setLightingMode,getLightingMode:()=>lightingMode,getView:()=>camera,getCameraPose:()=>({camera,az,el,zoom,pan:pan.slice()}),getEyePose:()=>lastEye?{position:lastEye.position.slice(),inside:lastEye.inside}:null,reset,backend:gl?'webgl':ctx?'2d':'unavailable',dispose(){if(disposed)return;disposed=true;if(frame)cancelAnimationFrame(frame);ro?.disconnect();listeners.forEach(f=>f());if(gl){gl.deleteBuffer(buf);for(const sh of gl.getAttachedShaders(prog)||[])gl.deleteShader(sh);gl.deleteProgram(prog);if(options.preview)gl.getExtension('WEBGL_lose_context')?.loseContext();}project=null;projected=[];}};
}

// The proposed-design preview draws the identical editable object, not an AI-generated image.
// Synchronous PNG capture is await-compatible. A fresh canvas and bounded context are released every time.
export function renderPreview(project,{width=640,height=420,az=.58,el=.47,perspective=true,inspectId,operations,camera,focusId,view,walkPose,lightingMode='day'}={}){
 if(!validLightingMode(lightingMode))throw Error('Invalid concept lighting mode');
 if(view==='walk'){walkPose=validatedWalkCapture(project,walkPose,{operations});camera=undefined;}else walkPose=undefined;
 if(view==='detail'&&!project?.pieces?.some(p=>p.id===focusId))throw Error('Selected furniture required for detail preview');
 focusId=view==='detail'?focusId:undefined;
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<80||height<80||width>1600||height>1600||width*height>2000000)throw new RangeError('Preview size out of range');
 if(!project?.room||!Array.isArray(project.pieces))throw new TypeError('Valid editable project required');
 let canvas,renderer;
 const make=()=>{const el=document.createElement('canvas');el.width=width;el.height=height;Object.assign(el.style,{position:'fixed',left:'-20000px',top:'0',width:width+'px',height:height+'px',maxWidth:'none',maxHeight:'none',display:'block',visibility:'hidden',pointerEvents:'none'});el.setAttribute('aria-hidden','true');(document.body||document.documentElement).appendChild(el);return el;};
 try{
  canvas=make();renderer=createRenderer(canvas,()=>{},{preview:true,pixelRatio:1,az,el,perspective,inspectId,operations,camera,focusId,walkPose,lightingMode});
  if(renderer.backend==='unavailable'){renderer.dispose();canvas.remove();canvas=make();const original=canvas.getContext.bind(canvas);canvas.getContext=(kind,...args)=>kind==='webgl'?null:original(kind,...args);renderer=createRenderer(canvas,()=>{},{preview:true,pixelRatio:1,az,el,perspective,inspectId,operations,camera,focusId,walkPose,lightingMode});}
  if(renderer.backend==='unavailable')throw new Error('Design preview unavailable');
  renderer.render(project,null,{inspectId,operations,camera,focusId});const data=canvas.toDataURL('image/png');if(!data.startsWith('data:image/png;base64,'))throw new Error('Design preview capture unavailable');return data;
 }finally{renderer?.dispose();canvas?.remove();}
}
