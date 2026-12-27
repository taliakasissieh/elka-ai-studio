// Optional, explicitly excluded presentation context. These are NOT ELKA furniture
// geometry, price items, construction instructions or actual site finishes.
import {bounds,interiorPlan,vanityConceptPlan,tableProfilePlan} from './model.mjs';
import {wallSegments} from './room-features.mjs';
import {materialMapImage} from './pbr-materials.mjs';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const horiz=w=>w==='north'||w==='south';
const span=(r,w)=>horiz(w)?r.w:r.d;
const towards=(r,b,w)=>w==='north'?b.z:w==='south'?r.d-b.z-b.d:w==='west'?b.x:r.w-b.x-b.w;
const along=(b,w)=>horiz(w)?{start:b.x,size:b.w}:{start:b.z,size:b.d};
const baseY=p=>p.y??(p.type==='wall'?1450:0);
const overlap=(a,w,b,n)=>a<b+n&&b<a+w;
// Optional unpriced display compositions derived from actual measured
// shelf cavities. All item coordinates/dimensions are local in whole mm
// (world conversion only for the render), and each item rests on a real
// shelf/bottom support. No products, labels, new hardware or model IDs.
export function displayStylingPlan(project,{excludeIds=[]}={}){
 if(!project?.pieces||!['living','dining','office','entryway'].includes(project.kind))return [];
 const excluded=new Set(excludeIds),props=[],palette=['#e6dac4','#bca68b','#747d69','#5c5a53','#d7c4ad','#a47a60'];
 let cabinetCount=0;
 for(const p of project.pieces){
  if(cabinetCount>=4||props.length>=32)break;
  if(!['display','shelving'].includes(p.type)||excluded.has(p.id))continue;
  const plan=interiorPlan(p);if(!plan||plan.issues.length||plan.boxes.some(b=>b.part==='partition-vertical')||plan.config.hanging!=='none'||plan.rails.length||!['glass','open'].includes(plan.config.front))continue;
  const by=part=>plan.boxes.find(b=>b.part===part),left=by('side-left'),right=by('side-right'),back=by('back'),bottom=by('bottom'),top=by('top');
  if(!left||!right||!back||!bottom||!top)continue;
  const x0=left.x+left.w/2+18,x1=right.x-right.w/2-18,z0=back.z+back.d/2+18,z1=Math.min(left.z+left.d/2,...plan.boxes.filter(b=>b.material==='glass'||b.material==='front').map(b=>b.z-b.d/2))-18,drawTop=Math.max(bottom.y+bottom.h/2,...plan.boxes.filter(b=>/^drawer-/.test(b.part)).map(b=>b.y+b.h/2)),ceilY=top.y-top.h/2;
  const shelves=plan.boxes.filter(b=>/^shelf-\d+$/.test(b.part)).sort((a,b)=>a.y-b.y),supports=[...(drawTop<=bottom.y+bottom.h/2+.01?[bottom]:[]),...shelves],cavities=[];
  for(const s of supports){
   const y=s.y+s.h/2,next=Math.min(ceilY,...shelves.filter(b=>b.y-b.h/2>y+.01).map(b=>b.y-b.h/2)),ax0=Math.max(x0,s.x-s.w/2+25),ax1=Math.min(x1,s.x+s.w/2-25),az0=Math.max(z0,s.z-s.d/2+25),az1=Math.min(z1,s.z+s.d/2-25);
   if(y<drawTop-.01||next-y<105||ax1-ax0<155||az1-az0<120)continue;
   cavities.push({part:s.part,y,next,ax0,ax1,az0,az1});
  }
  if(!cavities.length)continue;
  // Three levels maximum per cabinet, including deliberately empty shelves.
  const count=Math.min(3,cavities.length),chosen=count===1?cavities:[...Array(count)].map((_,i)=>cavities[Math.round(i*(cavities.length-1)/(count-1))]),start=props.length,b=bounds(p),theta=(p.rotation??0)*Math.PI/180,ca=Math.cos(theta),sa=Math.sin(theta);
  for(const [tier,c] of chosen.entries()){
   const aw=c.ax1-c.ax0,ad=c.az1-c.az0,ah=c.next-c.y-18,phase=(tier+cabinetCount)%3,col=i=>palette[(tier*2+cabinetCount+i)%palette.length];
   const vase=(w,h,i=0)=>({kind:'vase',w,d:w,h,color:col(i)}),bowl=(w,h,i=0)=>({kind:'bowl',w,d:w,h,color:col(i)}),plate=(w,i=0)=>({kind:'plate',w,d:w,h:29,color:col(i)});
   const books=(i=0)=>[{kind:'book',w:42,d:140,h:178,color:col(i)},{kind:'book',w:48,d:150,h:203,color:col(i+1)},{kind:'book',w:38,d:134,h:186,color:col(i+2)}];
   let items=project.kind==='dining'?(phase===0?[{...plate(242,0),color:'#e8dece'},{...bowl(185,98,1),color:'#d3bda2'}]:phase===1?[{...vase(154,248,0),color:'#d9c5ab'}]:[{...bowl(208,106,0),color:'#c2ac92'},{...plate(225,1),color:'#e7dbca'}]):phase===0?[vase(136,218,0),bowl(130,76,1)]:phase===1?[...books(0),vase(100,143,3)]:[vase(157,178,1)];
   const fits=items=>items.length>0&&items.every(o=>o.d<=ad&&o.h<=ah)&&items.reduce((sum,o)=>sum+o.w,0)+Math.max(0,items.length-1)*18<=aw;
   if(!fits(items)){
    items=project.kind==='dining'?[bowl(Math.min(135,aw*.75,ad*.82),Math.min(68,ah*.72),0)]:[vase(Math.min(115,aw*.7,ad*.82),Math.min(158,ah*.86),0)];
    if(!fits(items)||items[0].w<78||items[0].h<55)continue;
   }
   const total=items.reduce((sum,o)=>sum+o.w,0)+(items.length-1)*18,slack=aw-total,shift=(phase===1?-1:1)*Math.min(slack*.16,45);
   let cursor=(c.ax0+c.ax1-total)/2+shift;
   for(const [i,item] of items.entries()){
    if(props.length>=32)break;
    const lx=cursor+item.w/2,lz=(c.az0+c.az1)/2+Math.min(12,(ad-item.d)*.18);cursor+=item.w+18;
    if(lx-item.w/2<c.ax0||lx+item.w/2>c.ax1||lz-item.d/2<c.az0||lz+item.d/2>c.az1)continue;
    props.push({...item,id:p.id,part:'display-style-'+c.part+'-'+i,shelfPart:c.part,lx,lz,localY:c.y,ceilY:c.next,x:b.x+b.w/2+lx*ca+lz*sa,y:baseY(p)+c.y,z:b.z+b.d/2-lx*sa+lz*ca,rotation:p.rotation??0});
   }
  }
  if(props.length>start)cabinetCount++;
 }
 return props;
}
// Conservative flat support for a local axis-aligned prop rectangle. Rounded
// profiles lose the real corner area; the 30+mm inner margin also stays clear
// of the rolled edge and polygonal approximation of the round top.
function tabletopFits(table,lx,lz,halfX,halfZ,margin){
 const x=Math.abs(lx)+halfX,z=Math.abs(lz)+halfZ,a=table.w/2,b=table.d/2;
 if(x>a-margin||z>b-margin)return false;
 const q=tableProfilePlan(table),R=q?.radiusMm??0;
 if(q?.profile!=='rounded'||R<=margin)return true;
 return Math.hypot(Math.max(0,x-(a-R)),Math.max(0,z-(b-R)))<=R-margin;
}
// Original optional tabletop compositions. Derive place settings from
// actually measured, correctly facing chair/table pairs, never a seat count
// or a fabricated appliance/furniture item. All coordinates are mm.
export function tableStylingPlan(project){
 const settings=[],coffee=[],props=[];
 if(!Array.isArray(project?.pieces)||!project.room||![project.room.w,project.room.d,project.room.h].every(v=>Number.isFinite(v)&&v>0)||!['dining','living'].includes(project.kind))return {settings,coffee,props};
 const rooms=project.pieces.map(p=>({p,b:bounds(p)})),topY=p=>baseY(p)+p.h,theta=p=>(p.rotation??0)*Math.PI/180;
 const world=(table,lx,lz)=>{const b=bounds(table),a=theta(table);return {x:b.x+b.w/2+lx*Math.cos(a)+lz*Math.sin(a),z:b.z+b.d/2-lx*Math.sin(a)+lz*Math.cos(a)};};
 const occupied=(table,x,z,w,d,h,y=topY(table))=>y+h>project.room.h||rooms.some(({p,b})=>p!==table&&overlap(x-w/2,w,b.x,b.w)&&overlap(z-d/2,d,b.z,b.d)&&overlap(y,h,baseY(p),p.h));
 const footprint=(p)=>p.rotation%180?{w:p.d,d:p.w}:{w:p.w,d:p.d};
 const conflict=(a,b)=>{const A=footprint(a),B=footprint(b);return overlap(a.x-A.w/2,A.w,b.x-B.w/2,B.w)&&overlap(a.z-A.d/2,A.d,b.z-B.d/2,B.d);};
 const make=(table,{x,z,y=topY(table),rotation=table.rotation??0,kind,w,h,d,part,chairId=null,support='table',color})=>({tableId:table.id,chairId,part,kind,x,y,z,w,h,d,rotation,support,color});
 if(project.kind==='dining'){
  const tables=rooms.filter(q=>q.p.type==='dining-table'&&q.p.w>=1200&&q.p.d>=800).slice(0,2),chairs=rooms.filter(q=>q.p.type==='chair'),candidates=[];
  for(const {p:table,b} of tables){
   const a=theta(table),ca=Math.cos(a),sa=Math.sin(a),cx=b.x+b.w/2,cz=b.z+b.d/2;
   for(const {p:chair,b:cb} of chairs){
    // The chair's actual +Z forward direction in the table's local frame.
    const rel=((chair.rotation-table.rotation)%360+360)%360,dx=cb.x+cb.w/2-cx,dz=cb.z+cb.d/2-cz,lx=dx*ca-dz*sa,lz=dx*sa+dz*ca;
    let side,gap,sx,sz;
    if(rel===0){side='north';gap=-table.d/2-(lz+chair.d/2);sx=lx;sz=-table.d/2+180;}
    else if(rel===180){side='south';gap=lz-chair.d/2-table.d/2;sx=lx;sz=table.d/2-180;}
    else if(rel===90){side='west';gap=-table.w/2-(lx+chair.d/2);sx=-table.w/2+180;sz=lz;}
    else if(rel===270){side='east';gap=lx-chair.d/2-table.w/2;sx=table.w/2-180;sz=lz;}else continue;
    if(gap<-.0001||gap>300||baseY(chair)!==baseY(table))continue;
    const sw=330,sd=290,halfX=(rel%180?sd:sw)/2,halfZ=(rel%180?sw:sd)/2;
    if(!tabletopFits(table,sx,sz,halfX,halfZ,30))continue;
    const pos=world(table,sx,sz),r=chair.rotation??0,fp=r%180?{w:sd,d:sw}:{w:sw,d:sd};
    if(occupied(table,pos.x,pos.z,fp.w,fp.d,125))continue;
    candidates.push({table,chair,side,gap,lx:sx,lz:sz,...pos,y:topY(table),w:sw,d:sd,rotation:r});
   }
  }
  // Closest eligible table owns a chair. Conservative no-overlap of full
  // setting rectangles; no automatic scaling or invented place counts.
  candidates.sort((a,b)=>a.gap-b.gap||String(a.table.id).localeCompare(String(b.table.id))||String(a.chair.id).localeCompare(String(b.chair.id)));
  const assigned=new Set(),perTable=new Map();
  for(const s of candidates){
   if(settings.length>=8||assigned.has(s.chair.id)||(perTable.get(s.table.id)||0)>=6||settings.some(v=>conflict(v,s)))continue;
   assigned.add(s.chair.id);perTable.set(s.table.id,(perTable.get(s.table.id)||0)+1);
   const {table,chair,...rest}=s,seatId=table.id+'-'+chair.id;settings.push({...rest,tableId:table.id,chairId:chair.id,seatId});
   const a=s.rotation*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),part='table-style-'+chair.id;
   const item=(kind,w,d,h,lx,lz,y,color,support)=>make(table,{x:s.x+lx*ca+lz*sa,z:s.z-lx*sa+lz*ca,y,rotation:s.rotation,kind,w,h,d,part:part+'-'+kind,chairId:chair.id,color,support});
   props.push(item('placemat',330,290,3,0,0,s.y,'#bcad96','table'));
   props.push(item('plate',240,240,22,0,-10,s.y+3,'#eee6d5',part+'-placemat'));
   props.push(item('glass',62,62,109,118,97,s.y+3,'#c4b7a4',part+'-placemat'));
   props.push(item('fork',14,150,4,-140,-15,s.y+3,'#a99b88',part+'-placemat'));
   props.push(item('knife',14,150,4,140,-15,s.y+3,'#a99b88',part+'-placemat'));
  }
  // One low, unobtrusive ceramic bowl on the actual clear table center,
  // replacing the previous generic tall vase only when new settings emit.
  for(const {p:table} of tables){if((perTable.get(table.id)||0)<2)continue;const pos=world(table,0,0),item=make(table,{...pos,kind:'center-bowl',w:192,d:192,h:72,part:'table-style-center',color:'#d6c6ab'});if(tabletopFits(table,0,0,96,96,30)&&!settings.some(v=>conflict(v,item))&&!occupied(table,pos.x,pos.z,192,192,72))props.push(item);}
 }
 if(project.kind==='living')for(const {p:table} of rooms.filter(q=>q.p.type==='coffee-table').slice(0,2)){
  if(table.w<850||table.d<440)continue;
  const tw=Math.min(380,Math.floor(table.w*.42)),td=Math.min(245,Math.floor(table.d*.52)),lx=-table.w*.15,lz=-table.d*.025;
  if(tw<300||td<210||!tabletopFits(table,lx,lz,tw/2,td/2,35))continue;
  const pos=world(table,lx,lz),fp=table.rotation%180?{w:td,d:tw}:{w:tw,d:td};
  if(occupied(table,pos.x,pos.z,fp.w,fp.d,150))continue;
  const tray=make(table,{...pos,kind:'tray',w:tw,d:td,h:14,part:'table-style-coffee-tray',color:'#75604d'});
  const bookPos=world(table,lx-tw*.21,lz),vasePos=world(table,lx+tw*.25,lz+td*.08),book=make(table,{...bookPos,y:tray.y+6,kind:'book-flat',w:150,d:110,h:19,part:'table-style-coffee-book',color:'#c3b29a',support:tray.part}),vase=make(table,{...vasePos,y:tray.y+6,kind:'coffee-vase',w:94,d:94,h:128,part:'table-style-coffee-vase',color:'#e2d6bf',support:tray.part});
  if(conflict(book,vase))continue;
  coffee.push({tableId:table.id,...pos,w:tw,d:td,y:tray.y,rotation:table.rotation??0});props.push(tray,book,vase);
 }
 return {settings,coffee,props};
}
// Deterministic plan uses measured wall cells and actual project footprints.
// Art never covers doors/windows or the face of existing furniture.
export function architecturalContext(project, angle=.58, fullWalls=true){
 const r=project.room,kind=project.kind,visible=fullWalls?['north','south','west','east']:[Math.cos(angle)>0?'north':'south',Math.sin(angle)>0?'west':'east'];
 const f=project.pieces.map(p=>({p,b:bounds(p)}));
 // Real wall cladding replaces decorative wall overlays on that measured
 // wall. Keep the actual cladding geometry in both model and styled views.
 // Optional styling on unrelated walls is unchanged.
 const claddingWalls=new Set(f.filter(q=>q.p.type==='wall-cladding').map(q=>['north','west','south','east'][(q.p.rotation??0)/90]));
 const styleWalls=visible.filter(w=>!claddingWalls.has(w)),walls=styleWalls.map(w=>({wall:w,segments:wallSegments(r,w)}));
 const palette=kind==='bedroom'?['#bcae99','#e7d9c9','#766354']:kind==='living'?['#b3aca0','#dfd5c9','#796248']:kind==='dining'?['#b9aa96','#e3d6c0','#826349']:kind==='office'?['#c4bca8','#e5dece','#695647']:kind==='kitchen'||kind==='full'?['#c8c2b3','#ede6da','#8b7b65']:['#c1b4a5','#e7ddce','#78634f'];
 const far=visible[0],fav=visible.reduce((best,w)=>f.filter(q=>towards(r,q.b,w)<150).length>f.filter(q=>towards(r,q.b,best)<150).length?w:best,far);
 const art=[],backsplash=[],underlights=[],entrySconces=[];
 const isKitchen=['kitchen','full'].includes(kind),backs=['north','west','south','east'];
 if(isKitchen){
  for(const q of f.filter(q=>['base','drawer','sink','hob-base','dishwasher'].includes(q.p.type))){
   const wall=backs[(q.p.rotation??0)/90];if(!styleWalls.includes(wall)||towards(r,q.b,wall)>55)continue;
   const a=along(q.b,wall),lo=baseY(q.p)+q.p.h;
   const uppers=f.filter(v=>v.p.type==='wall'&&backs[(v.p.rotation??0)/90]===wall&&towards(r,v.b,wall)<55&&overlap(a.start,a.size,along(v.b,wall).start,along(v.b,wall).size));
   const high=Math.min(r.h-50,lo+620,...uppers.map(v=>baseY(v.p)));if(high-lo<80)continue;
   for(const cell of wallSegments(r,wall)){
    const x=Math.max(a.start,cell.offsetMm),x2=Math.min(a.start+a.size,cell.offsetMm+cell.widthMm),y=Math.max(lo,cell.yMm),y2=Math.min(high,cell.yMm+cell.heightMm);
    if(x2-x>30&&y2-y>30)backsplash.push({wall,x,y,w:x2-x,h:y2-y});
   }
  }
  for(const q of f.filter(q=>q.p.type==='wall')){
   const wall=backs[(q.p.rotation??0)/90];if(!styleWalls.includes(wall)||towards(r,q.b,wall)>55)continue;
   const a=along(q.b,wall),y=baseY(q.p)-14;
   for(const cell of wallSegments(r,wall)){
    const x=Math.max(a.start+12,cell.offsetMm),x2=Math.min(a.start+a.size-12,cell.offsetMm+cell.widthMm);
    if(x2-x>50&&y>=cell.yMm&&y+9<=cell.yMm+cell.heightMm&&y>850)underlights.push({wall,x,y,w:x2-x,h:9});
   }
  }
 }
 // Foyer feature composition is anchored to an actual console; all artwork
 // and sconces remain explicitly unpriced presentation styling. Never cover
 // measured openings or adjacent tall furniture, and never infer a site wall.
 if(kind==='entryway'){
  const free=(wall,x,y,w,h)=>styleWalls.includes(wall)&&x>=90&&x+w<=span(r,wall)-90&&y>=0&&y+h<=r.h-100&&
   wallSegments(r,wall).some(s=>x>=s.offsetMm&&x+w<=s.offsetMm+s.widthMm&&y>=s.yMm&&y+h<=s.yMm+s.heightMm)&&
   !f.some(q=>{const a=along(q.b,wall);return towards(r,q.b,wall)<160&&overlap(x-30,w+60,a.start,a.size)&&overlap(y-30,h+60,baseY(q.p),q.p.h);});
  for(const {p,b} of f.filter(q=>q.p.type==='console')){
   const wall=backs[(p.rotation??0)/90],a=along(b,wall);
   if(!styleWalls.includes(wall)||towards(r,b,wall)>55||a.size<900)continue;
   const w=Math.min(1080,Math.floor(a.size*.64)),h=Math.min(780,Math.floor(r.h*.28)),x=Math.round(a.start+(a.size-w)/2),y=baseY(p)+p.h+290;
   if(!free(wall,x,y,w,h))continue;
   art.push({wall,x,y,w,h,anchorId:p.id});
   const sw=86,sh=320,sy=Math.round(y+(h-sh)/2),positions=[x-155-sw,x+w+155];
   if(positions.every(sx=>sx>=a.start+20&&sx+sw<=a.start+a.size-20&&free(wall,sx,sy,sw,sh))){
    for(const sx of positions)entrySconces.push({wall,x:sx,y:sy,w:sw,h:sh,anchorId:p.id});
   }
   break;
  }
 }
 // A small gallery piece where a genuine blank wall is available.
 for(const wall of [fav,...visible.filter(w=>w!==fav)].filter(w=>styleWalls.includes(w))){
  if(art.length)break;
  if(isKitchen&&wall===fav)continue;
  const length=span(r,wall),width=Math.min(1400,Math.max(550,Math.round(length*.28))),height=Math.min(850,Math.round(r.h*.31));
  const y=Math.round(r.h*.48);
  if(y+height>r.h-150)continue;
  for(const center of [length*.5,length*.27,length*.73]){
   const x=Math.round(center-width/2);
   if(x<120||x+width>length-120)continue;
   if(!wallSegments(r,wall).some(s=>x>=s.offsetMm&&x+width<=s.offsetMm+s.widthMm&&y>=s.yMm&&y+height<=s.yMm+s.heightMm))continue;
   if(f.some(q=>{const a=along(q.b,wall);return towards(r,q.b,wall)<180&&overlap(x-80,width+160,a.start,a.size)&&overlap(y-50,height+100,baseY(q.p),q.p.h);}))continue;
   art.push({wall,x,y,w:width,h:height});break;
  }
  if(art.length)break;
 }
 let rug=null;
 if(['living','dining','bedroom','office','dressing','entryway'].includes(kind)){
  const targets=f.filter(q=>['sectional','sofa','bed','dining-table','coffee-table','desk','vanity','bench'].includes(q.p.type));
  const b=targets.length?targets.map(q=>q.b):[];
  const minX=b.length?Math.min(...b.map(q=>q.x)):r.w*.25,maxX=b.length?Math.max(...b.map(q=>q.x+q.w)):r.w*.75;
  const minZ=b.length?Math.min(...b.map(q=>q.z)):r.d*.25,maxZ=b.length?Math.max(...b.map(q=>q.z+q.d)):r.d*.75;
  const x=clamp(minX-250,100,r.w-500),z=clamp(minZ-250,100,r.d-500),w=clamp(maxX+250-x,350,r.w-x-100),d=clamp(maxZ+250-z,350,r.d-z-100);
  if(w>=350&&d>=350)rug={x,z,w,d};
 }
 const table=f.find(q=>q.p.type==='island')||f.find(q=>q.p.type==='dining-table')||f.find(q=>q.p.type==='coffee-table')||f.find(q=>q.p.type==='console')||f.find(q=>q.p.type==='side-table');
 let accessory=null;
 if(table&&table.b.w>=400&&table.b.d>=350){
  const x=table.b.x+table.b.w/2,z=table.b.z+table.b.d/2,y=baseY(table.p)+table.p.h,size=Math.min(table.b.w,table.b.d),s=Math.min(160,size*.25),rad=Math.max(100,s*.58+6),height=s+140;
  // The older optional generic centerpiece is still retained where it
  // genuinely fits; never fall back to a vase through a measured ceiling
  // or an elevated component when a new table composition is skipped.
  if((tableProfilePlan(table.p)?.profile!=='rounded'||tabletopFits(table.p,0,0,rad,rad,30))&&y+height<=r.h&&!f.some(q=>q!==table&&overlap(x-rad,rad*2,q.b.x,q.b.w)&&overlap(z-rad,rad*2,q.b.z,q.b.d)&&overlap(y,height,baseY(q.p),q.p.h)))accessory={id:table.p.id,x,z,y,size};
 }
 // Optional, unpriced sculptural lamps on actual bedside surfaces. Fit the
 // tabletop and skip any other furniture occupying the candidate lamp volume.
 const bedsideLamps=kind==='bedroom'?f.filter(q=>q.p.type==='bedside').slice(0,4).flatMap(q=>{
  if(Math.min(q.b.w,q.b.d)<340)return [];
  const rad=Math.min(135,Math.floor(Math.min(q.b.w,q.b.d)*.30)),x=q.b.x+q.b.w/2,z=q.b.z+q.b.d/2,y=baseY(q.p)+q.p.h,h=390;
  if(y+h>r.h-80||f.some(v=>v!==q&&overlap(x-rad,rad*2,v.b.x,v.b.w)&&overlap(z-rad,rad*2,v.b.z,v.b.d)&&overlap(y,h,baseY(v.p),v.p.h)))return [];
  return [{id:q.p.id,x,z,y,h,rad}];
 }):[];
 // Illustrative, explicitly unpriced screen in the actual media mounting bay.
 // Match the modeled panel and slat envelope, not a guessed wall or appliance.
 const mediaScreens=f.filter(q=>q.p.type==='media-wall').slice(0,3).flatMap(({p,b})=>{
  const openW=p.w*.26,panelW=p.w-openW,baseH=p.h*.21,backD=Math.min(30,p.d*.12),start=-p.w/2+panelW*.22+70,end=p.w/2-openW-70;
  const w=Math.floor(Math.min(1450,end-start,(p.h-baseH-200)*16/9)/10)*10,h=w*9/16;
  if(w<760||p.d<120||h<=0)return [];
  const y=clamp(1250,baseH+100+h/2,p.h-100-h/2)+baseY(p),lx=(start+end)/2,lz=-p.d/2+backD+12;
  const a=(p.rotation??0)*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a);
  return [{id:p.id,x:b.x+b.w/2+lx*ca+lz*sa,z:b.z+b.d/2-lx*sa+lz*ca,y,w,h,d:24,rotation:p.rotation??0,lx,lz}];
 });
 // Sparse presentation-only decor on two real open media niche shelves.
 // No object is present in the authoritative project or priced components.
 const mediaVignettes=f.filter(q=>q.p.type==='media-wall').slice(0,3).flatMap(({p,b})=>{
  const openW=p.w*.26,baseH=p.h*.21,t=Math.min(22,p.h*.055,p.d*.07),pitch=(p.h-baseH-t)/4;
  if(openW-2*t<340||p.d<240||pitch-t<250)return [];
  const a=(p.rotation??0)*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),lx=p.w/2-openW/2,lz=-p.d*.08;
  return [1,2].map((shelf,i)=>({id:p.id,kind:i===0?'books':'vase',x:b.x+b.w/2+lx*ca+lz*sa,z:b.z+b.d/2-lx*sa+lz*ca,y:baseY(p)+baseH+t+pitch*shelf,rotation:p.rotation??0,openW,depth:p.d,pitch}));
 });
 // Optional office accents are dimensioned from the actual desk and open shelves.
 // They are neither electronic equipment nor a priced/engineered lighting system.
 const officeAccents=kind==='office'?f.filter(q=>q.p.type==='desk').slice(0,2).flatMap(({p,b})=>{
  if(p.w<1000||p.d<500||p.h+380>r.h-100)return [];
  const a=(p.rotation??0)*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),y=baseY(p)+p.h;
  const convert=(lx,lz,kind,w,d,h)=>({id:p.id,kind,x:b.x+b.w/2+lx*ca+lz*sa,z:b.z+b.d/2-lx*sa+lz*ca,y,w,d,h,rotation:p.rotation??0});
  const items=[convert(-p.w/2+195,-p.d/2+150,'task-lamp',250,220,345),convert(p.w/2-230,40,'notebook',260,185,22)];
  return items.filter(v=>!f.some(q=>q.p!==p&&overlap(v.x-Math.max(v.w,v.d)/2,Math.max(v.w,v.d),q.b.x,q.b.w)&&overlap(v.z-Math.max(v.w,v.d)/2,Math.max(v.w,v.d),q.b.z,q.b.d)&&overlap(v.y,v.h,baseY(q.p),q.p.h)));
 }):[];
 const officeBooks=kind==='office'?f.filter(q=>q.p.type==='shelving'&&q.p.partitionCenterMm==null&&interiorPlan(q.p)?.config.front==='open').slice(0,3).flatMap(({p,b})=>{
  const shelves=interiorPlan(p).boxes.filter(q=>q.part.startsWith('shelf-')),a=(p.rotation??0)*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a);
  return shelves.slice(1,3).flatMap((q,i)=>{
   const next=shelves[shelves.indexOf(q)+1],top=q.y+q.h/2,clear=(next?next.y-next.h/2:p.h-18)-top;
   if(q.w<360||q.d<220||clear<230)return [];
   const lx=-q.w/2+150,lz=q.z;return [{id:p.id,x:b.x+b.w/2+lx*ca+lz*sa,z:b.z+b.d/2-lx*sa+lz*ca,y:baseY(p)+top,rotation:p.rotation??0,clear,kind:i?'horizontal':'vertical'}];
  });
 }):[];
 // Optional dressing-surface vignette follows the real modeled deck rather
 // than the furniture's full mirror height. Keep clear of the mirror, edges
 // and all adjacent model furniture; no priced accessories or product claims.
 const vanityAccents=['bedroom','dressing'].includes(kind)?f.filter(q=>q.p.type==='vanity').slice(0,3).flatMap(({p,b})=>{
  const boxes=vanityConceptPlan(p)?.boxes??[],top=boxes.find(q=>q.part==='vanity-top'),mirror=boxes.find(q=>q.part==='vanity-mirror-frame');
  if(!top||!mirror||top.w<900||top.d<400)return [];
  const w=240,d=140,h=170,y=baseY(p)+top.y+top.h/2,lx=p.w*.27,lz=p.d*.18;
  if(lx+w/2>top.w/2-30||lz+d/2>top.d/2-25||lz-d/2<mirror.z+mirror.d/2+25||y+h>r.h-100)return [];
  const a=(p.rotation??0)*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),x=b.x+b.w/2+lx*ca+lz*sa,z=b.z+b.d/2-lx*sa+lz*ca;
  const bw=p.rotation%180?d:w,bd=p.rotation%180?w:d;
  if(f.some(q=>q.p!==p&&overlap(x-bw/2,bw,q.b.x,q.b.w)&&overlap(z-bd/2,bd,q.b.z,q.b.d)&&overlap(y,h,baseY(q.p),q.p.h)))return [];
  return [{id:p.id,x,z,y,w,d,h,rotation:p.rotation??0,lx,lz}];
 }):[];
 const above=f.find(q=>['dining-table','island'].includes(q.p.type));
 const pendant=above&&r.h>=2400?{x:above.b.x+above.b.w/2,z:above.b.z+above.b.d/2,top:r.h,bottom:Math.max(above.p.h+800,r.h-560),width:Math.min(above.b.w,650)}:r.h>=2400&&['bedroom','living','dressing','wardrobe'].includes(kind)?{x:r.w/2,z:r.d/2,top:r.h,bottom:r.h-290,width:470,kind:'ceiling'}:null;
 const pendants=pendant?(above?.p.type==='island'&&Math.max(above.b.w,above.b.d)>=1600?[-1,1].map(sign=>({...pendant,x:pendant.x+(above.b.w>=above.b.d?sign*390:0),z:pendant.z+(above.b.d>above.b.w?sign*390:0),width:360})):[pendant]):[];
 const displayProps=displayStylingPlan(project,{excludeIds:officeBooks.map(b=>b.id)}),tableProps=tableStylingPlan(project).props;
 return {walls,palette,fav,art,rug,accessory,pendant,pendants,backsplash,underlights,bedsideLamps,mediaScreens,mediaVignettes,officeAccents,officeBooks,entrySconces,vanityAccents,displayProps,tableProps};
}
function canvasTexture(THREE,resources,kind,colors,variant=''){
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=kind==='art'?192:256;const c=canvas.getContext('2d');
 if(!c)return null;let seed=37231;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const w=canvas.width,h=canvas.height;c.fillStyle=colors[0];c.fillRect(0,0,w,h);
 if(kind==='slats'){
  for(let x=0;x<w;x+=32){const g=c.createLinearGradient(x,0,x+32,0);g.addColorStop(0,'#6b5846');g.addColorStop(.09,colors[2]);g.addColorStop(.18,colors[0]);g.addColorStop(.82,colors[0]);g.addColorStop(.94,colors[2]);g.addColorStop(1,'#665443');c.fillStyle=g;c.fillRect(x,0,32,h);for(let k=0;k<12;k++){c.strokeStyle='rgba(60,40,25,0.07)';c.beginPath();c.moveTo(x+rnd()*25,0);c.lineTo(x+rnd()*25,h);c.stroke();}}
 }else if(kind==='rug'){
  // Reuse the authorized local textile texture as a restrained woven appearance layer.
  const woven=materialMapImage('boucle')||materialMapImage('linen');c.fillStyle='#e5d9c5';c.fillRect(0,0,w,h);
  if(woven){c.globalAlpha=.62;c.globalCompositeOperation='multiply';for(let y=0;y<h;y+=128)for(let x=0;x<w;x+=128)c.drawImage(woven,x,y,128,128);c.globalCompositeOperation='source-over';c.globalAlpha=1;}
  else for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){const q=Math.round(225+rnd()*7+2*Math.sin(x*.55)+2*Math.sin(y*.60));c.fillStyle='rgb('+q+','+(q-8)+','+(q-18)+')';c.fillRect(x,y,2,2);}
  c.strokeStyle=colors[2];c.lineWidth=1.5;c.strokeRect(9,9,w-18,h-18);c.strokeStyle='rgba(115,91,69,.27)';c.lineWidth=1;c.strokeRect(16,16,w-32,h-32);
 }else{
  // Original abstract composition, generated locally, not a real artwork reproduction.
  c.fillStyle='#eee6d9';c.fillRect(0,0,w,h);
  if(variant==='bedroom'||variant==='dressing'||variant==='wardrobe'){
   c.fillStyle=colors[0];c.beginPath();c.moveTo(0,h*.76);c.bezierCurveTo(w*.28,h*.18,w*.71,h*.15,w,h*.55);c.lineTo(w,h);c.lineTo(0,h);c.fill();
   c.fillStyle='#d0b59a';c.beginPath();c.ellipse(w*.68,h*.34,w*.18,h*.23,.15,0,Math.PI*2);c.fill();
   c.strokeStyle=colors[2];c.lineWidth=2.3;c.beginPath();c.moveTo(w*.12,h*.64);c.bezierCurveTo(w*.36,h*.16,w*.72,h*.80,w*.91,h*.38);c.stroke();
  }else if(variant==='living'){
   c.fillStyle=colors[0];c.fillRect(w*.13,h*.14,w*.43,h*.72);c.fillStyle='#9e7252';c.beginPath();c.arc(w*.62,h*.48,w*.25,Math.PI*.50,Math.PI*1.50,false);c.closePath();c.fill();c.strokeStyle=colors[2];c.lineWidth=2.5;c.strokeRect(w*.54,h*.19,w*.33,h*.60);
  }else{c.fillStyle=colors[0];c.beginPath();c.ellipse(w*.40,h*.60,w*.23,h*.40,-.3,0,Math.PI*2);c.fill();c.fillStyle='#9e7252';c.beginPath();c.ellipse(w*.67,h*.56,w*.18,h*.32,.4,0,Math.PI*2);c.fill();c.strokeStyle=colors[2];c.lineWidth=3;c.beginPath();c.moveTo(w*.12,h*.78);c.bezierCurveTo(w*.42,h*.10,w*.79,h*.98,w*.92,h*.24);c.stroke();}
 }
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;resources.push(texture);return texture;
}
// Actual scene meshes for measured display props; exposed separately for
// deterministic world-bound tests without a browser/canvas or model edits.
export function addDisplayStyling(THREE,scene,props,resources){
 const emitted=new Set(),pieces=new Set(),counts={pieces:0,objects:0,books:0,ceramics:0,tableware:0},materials=new Map();
 const mat=(color,roughness=.65)=>{const key=color+'|'+roughness;if(!materials.has(key)){const m=new THREE.MeshStandardMaterial({color,roughness});resources.push(m);materials.set(key,m);}return materials.get(key);};
 for(const a of props||[]){
  const theta=a.rotation*Math.PI/180,ca=Math.cos(theta),sa=Math.sin(theta),x=a.x/1000,y=a.y/1000,z=a.z/1000,w=a.w/1000,h=a.h/1000,d=a.d/1000;
  if(![theta,x,y,z,w,h,d].every(Number.isFinite)||Math.min(w,h,d)<=0)continue;
  const m=mat(a.color,a.kind==='book'?.82:.47),key=a.id+'|'+a.part;
  const mesh=(g,m,lx=0,ly=0,lz=0)=>{resources.push(g);const o=new THREE.Mesh(g,m);o.position.set(x+lx*ca+lz*sa,y+ly,z-lx*sa+lz*ca);o.rotation.y=theta;o.castShadow=true;o.receiveShadow=true;o.userData.displayStyling={pieceId:a.id,part:a.part,kind:a.kind};scene.add(o);return o;};
  const block=(bw,bh,bd,material,lx,ly,lz)=>mesh(new THREE.BoxGeometry(bw,bh,bd),material,lx,ly,lz);
  if(a.kind==='book'){
   // Real side covers, spine and pages, all contained in the original
   // planned book rectangle, no brand/text or copied cover art.
   const t=Math.min(.0027,w*.13),spine=Math.min(.004,d*.12),page=mat('#e9e1d1',.91);
   for(const sign of [-1,1])block(t,h,d,m,sign*(w-t)/2,h/2,0);
   block(w-2*t,h,spine,m,0,h/2,d/2-spine/2);
   block(w-2*t,h-.004,d-spine-.003,page,0,h/2,-spine/2+.0015);
   counts.books++;
  }else if(['vase','bowl','plate'].includes(a.kind)){
   const r=Math.min(w,d)/2,raw=a.kind==='vase'?[[0,0],[.50,0],[.78,.05],[1,.29],[.85,.67],[.42,.90],[.46,1],[.33,1],[.31,.91],[.47,.64],[.61,.28],[.42,.10],[0,.10]]:a.kind==='bowl'?[[0,0],[.54,0],[.66,.09],[.94,.48],[1,.91],[.98,1],[.90,1],[.87,.90],[.72,.50],[.47,.18],[0,.18]]:[[0,0],[.55,0],[.65,.14],[.92,.51],[1,.78],[.98,1],[.87,.97],[.73,.49],[.48,.27],[0,.27]];
   const profile=raw.map(([a,b])=>new THREE.Vector2(r*a,h*b));mesh(new THREE.LatheGeometry(profile,32),m);
   counts.ceramics++;if(a.kind!=='vase')counts.tableware++;
  }else continue;
  emitted.add(key);pieces.add(a.id);
 }
 counts.objects=emitted.size;counts.pieces=pieces.size;return counts;
}
// Actual procedural table objects; all separate from editable/native
// furniture geometry. Each declared prop bounds encloses the rendered mesh,
// and the mat/tray support planes are measured from the actual tabletop.
export function addTableStyling(THREE,scene,props,resources){
 const tableIds=new Set(),objects=new Set(),seats=new Set(),coffeeTables=new Set(),materials=new Map();
 const mat=(color,roughness=.72,metalness=0,extra={})=>{const key=color+'|'+roughness+'|'+metalness+'|'+JSON.stringify(extra);if(!materials.has(key)){const m=new THREE.MeshStandardMaterial({color,roughness,metalness,...extra});resources.push(m);materials.set(key,m);}return materials.get(key);};
 for(const p of props||[]){
  const x=p.x/1000,y=p.y/1000,z=p.z/1000,w=p.w/1000,h=p.h/1000,d=p.d/1000,a=p.rotation*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a);
  if(![x,y,z,w,h,d,a].every(Number.isFinite)||Math.min(w,h,d)<=0)continue;
  const mesh=(geo,material,lx=0,ly=0,lz=0,cast=true)=>{resources.push(geo);const o=new THREE.Mesh(geo,material);o.position.set(x+lx*ca+lz*sa,y+ly,z-lx*sa+lz*ca);o.rotation.y=a;o.castShadow=cast;o.receiveShadow=true;o.userData.tableStyling={tableId:p.tableId,chairId:p.chairId,part:p.part,kind:p.kind};scene.add(o);return o;};
  const box=(bw,bh,bd,m,lx,ly,lz,cast=true)=>mesh(new THREE.BoxGeometry(bw,bh,bd),m,lx,ly,lz,cast);
  const m=mat(p.color,p.kind==='placemat'?1:.51),radius=Math.min(w,d)/2;
  if(p.kind==='placemat'){
   box(w,h,d,m,0,h/2,0,false);
  }else if(['plate','center-bowl','coffee-vase','glass'].includes(p.kind)){
   const profile=p.kind==='plate'?[[0,0],[.48,0],[.56,.14],[.86,.46],[.99,.77],[1,1],[.93,.98],[.78,.48],[.48,.27],[0,.27]]:p.kind==='center-bowl'?[[0,0],[.52,0],[.63,.08],[.90,.44],[1,.94],[.98,1],[.89,.99],[.85,.89],[.70,.43],[.45,.16],[0,.16]]:p.kind==='coffee-vase'?[[0,0],[.48,0],[.78,.055],[1,.29],[.84,.67],[.40,.90],[.46,1],[.33,1],[.31,.91],[.47,.64],[.61,.28],[.42,.10],[0,.10]]:[[0,0],[.66,0],[.71,.035],[.96,.14],[1,.87],[.91,1],[.82,1],[.89,.86],[.85,.16],[.61,.075],[0,.075]];
   const material=p.kind==='glass'?mat('#e4ded4',.14,.02,{transparent:true,opacity:.18,depthWrite:false,side:THREE.FrontSide}):m;
   mesh(new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(radius*r,h*y)),32),material,0,0,0,p.kind!=='glass');
  }else if(p.kind==='fork'||p.kind==='knife'){
   const metal=mat(p.color,.27,.76),handleH=h*.8;
   if(p.kind==='fork'){
    box(w*.60,handleH,d*.59,metal,0,handleH/2,-d*.20);box(w,h,d*.22,metal,0,h/2,d*.18);
    for(const i of [-1,0,1])box(w*.19,h*.66,d*.21,metal,i*w*.36,h*.33,d*.395);
   }else{
    box(w*.80,h,d*.50,metal,0,h/2,-d*.25);box(w,h*.61,d*.50,metal,0,h*.305,d*.25);
   }
  }else if(p.kind==='tray'){
   const floor=.006,rim=.007;box(w,floor,d,m,0,floor/2,0,true);
   for(const sign of [-1,1]){box(rim,h-floor,d,m,sign*(w-rim)/2,floor+(h-floor)/2,0);box(w-2*rim,h-floor,rim,m,0,floor+(h-floor)/2,sign*(d-rim)/2);}
   coffeeTables.add(p.tableId);
  }else if(p.kind==='book-flat'){
   const cover=.0024,spine=.004,page=mat('#e6ddca',.9);
   box(w,cover,d,m,0,cover/2,0);box(w,cover,d,m,0,h-cover/2,0);
   box(w,h-2*cover,spine,m,0,h/2,d/2-spine/2);box(w-.004,h-2*cover,d-spine-.003,page,0,h/2,-spine/2-.0015);
  }else continue;
  tableIds.add(p.tableId);objects.add(p.tableId+'|'+p.part);if(p.chairId)seats.add(p.tableId+'|'+p.chairId);
 }
 return {pieces:tableIds.size,objects:objects.size,settings:seats.size,coffeeTables:coffeeTables.size};
}
export function addArchitecturalStyling(THREE,scene,project,{angle,room,fullWalls,siteOpenings=false,displayStyling=true,tableStyling=true},resources){
 if(!project.pieces.length)return {displayStyling:{pieces:0,objects:0,books:0,ceramics:0,tableware:0},tableStyling:{pieces:0,objects:0,settings:0,coffeeTables:0}};
 const r=project.room,plan=architecturalContext(project,angle,fullWalls),[accent,cream,dark]=plan.palette,materials=new Map();
 const mat=(color,extra={})=>{const key=color+'|'+JSON.stringify(Object.keys(extra));if(!Object.keys(extra).length&&materials.has(key))return materials.get(key);const m=new THREE.MeshStandardMaterial({color,roughness:.78,...extra});resources.push(m);if(!Object.keys(extra).length)materials.set(key,m);return m;};
 const mesh=(g,m,x,y,z)=>{resources.push(g);const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.receiveShadow=true;scene.add(o);return o;};
 const box=(w,h,d,m,x,y,z,cast=false)=>{const o=mesh(new THREE.BoxGeometry(w,h,d),m,x,y,z);o.castShadow=cast;return o};
 const plane=(wall,x,y,w,h,m,depth=.001)=>{let o=mesh(new THREE.PlaneGeometry(w,h),m,horiz(wall)?x:wall==='west'?depth:room.x-depth,y,horiz(wall)?wall==='north'?depth:room.z-depth:x);o.rotation.y=wall==='south'?Math.PI:wall==='west'?Math.PI/2:wall==='east'?-Math.PI/2:0;return o;};
 const trim=mat('#c6b8a7'),wallColor=mat(accent),slat=canvasTexture(THREE,resources,'slats',plan.palette);
 if(slat){slat.wrapS=THREE.RepeatWrapping;slat.repeat.x=Math.max(3,span(r,plan.fav)*.74/320);}
 const panelMat=mat(0xffffff,{map:slat,roughness:.70});
 // Keep overlays on existing solid wall cells only. No added structural elements.
 for(const w of plan.walls){const wall=w.wall,limit=span(r,wall);
  for(const s of w.segments){
   if(s.yMm===0){const h=Math.min(82,s.heightMm)/1000;plane(wall,(s.offsetMm+s.widthMm/2)/1000,h/2,s.widthMm/1000,h,trim,.002);}
   // Feature-wall central band, measured existing wall. Clip exact apertures.
   if(wall===plan.fav){
    const a=Math.max(s.offsetMm,limit*.13),b=Math.min(s.offsetMm+s.widthMm,limit*.87),low=Math.max(s.yMm,90),high=Math.min(s.yMm+s.heightMm,r.h-70);
    if(b-a>40&&high-low>40)plane(wall,(a+b)/2000,(low+high)/2000,(b-a)/1000,(high-low)/1000,['living','bedroom','dressing','entryway'].includes(project.kind)?panelMat:wallColor,.001);
   }
  }
  // Visual ceiling trim/cove placed against wall, NOT part of cabinet specification.
  const len=limit/1000,y=room.y-.045;plane(wall,len/2,y,len,.065,mat(cream),.003);
 }
 if(plan.backsplash.length){
  const image=materialMapImage('quartz');let t=null;if(image){t=new THREE.Texture(image);t.needsUpdate=true;t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(1.6,1);resources.push(t);}
  const marble=mat('#e8dfce',{map:t,roughness:.38});for(const a of plan.backsplash)plane(a.wall,(a.x+a.w/2)/1000,(a.y+a.h/2)/1000,a.w/1000,a.h/1000,marble,.004);
 }
 if(plan.underlights.length){const luminous=new THREE.MeshBasicMaterial({color:'#ffe4b1'});resources.push(luminous);for(const a of plan.underlights)plane(a.wall,(a.x+a.w/2)/1000,(a.y+a.h/2)/1000,a.w/1000,a.h/1000,luminous,.005);
  // Light from the optional, explicitly presentation-only strip. Bounded count;
  // real cabinetry and site dimensions still come exclusively from the model.
  for(const a of [...plan.underlights].sort((a,b)=>b.w-a.w).slice(0,4)){
   const along=(a.x+a.w/2)/1000,y=a.y/1000-.035,light=new THREE.SpotLight(0xffe3b5,Math.min(4,1.8+a.w*.0025),1.4,Math.PI*.43,.9,2);
   light.position.set(horiz(a.wall)?along:a.wall==='west'?.20:room.x-.20,y,horiz(a.wall)?a.wall==='north'?.20:room.z-.20:along);light.target.position.copy(light.position);light.target.position.y-=.50;scene.add(light,light.target);
  }
 }
 if(plan.rug){const q=plan.rug,t=canvasTexture(THREE,resources,'rug',plan.palette),m=mat('#f0e7d9',{map:t,roughness:1});const a=mesh(new THREE.PlaneGeometry(q.w/1000,q.d/1000),m,(q.x+q.w/2)/1000,.003,(q.z+q.d/2)/1000);a.rotation.x=-Math.PI/2;}
 for(const a of plan.art){const t=canvasTexture(THREE,resources,'art',plan.palette,project.kind);plane(a.wall,(a.x+a.w/2)/1000,(a.y+a.h/2)/1000,a.w/1000,a.h/1000,mat(dark),.010);plane(a.wall,(a.x+a.w/2)/1000,(a.y+a.h/2)/1000,(a.w-45)/1000,(a.h-45)/1000,mat(0xffffff,{map:t,roughness:.9}),.012);}
 // Warm ribbed-glass wall lanterns are optional presentation accents,
 // not a specified luminaire, installed electrical circuit or priced product.
 for(const a of plan.entrySconces){
  const x=(a.x+a.w/2)/1000,y=(a.y+a.h/2)/1000,w=a.w/1000,h=a.h/1000;
  const metal=mat('#75604a',{metalness:.68,roughness:.38}),glass=mat('#f4e5ce',{roughness:.48,emissive:0xd8ab78,emissiveIntensity:.16});
  plane(a.wall,x,y,w,h,metal,.013);
  plane(a.wall,x,y,w*.80,h*.86,glass,.016);
  for(let i=-2;i<=2;i++)plane(a.wall,x+i*w*.14,y,.003,h*.80,metal,.018);
  plane(a.wall,x,y-h*.44,w*.94,.014,metal,.019);plane(a.wall,x,y+h*.44,w*.94,.014,metal,.019);
  const light=new THREE.PointLight(0xffdfb6,.45,.9,2);
  light.position.set(horiz(a.wall)?x:a.wall==='west'?.09:room.x-.09,y,horiz(a.wall)?a.wall==='north'?.09:room.z-.09:x);scene.add(light);
 }
 // Measured window frames only; do not invent a window. No opaque plane over apertures.
 const frameMat=mat('#514c44');
 for(const a of siteOpenings?[]:project.room.features??[]){if(a.type!=='window'||!plan.walls.some(w=>w.wall===a.wall))continue;
  const x=a.offsetMm/1000,y=a.sillMm/1000,w=a.widthMm/1000,h=a.heightMm/1000,t=Math.min(.045,w*.08,h*.08);
  plane(a.wall,x+w/2,y+t/2,w,t,frameMat,.006);plane(a.wall,x+w/2,y+h-t/2,w,t,frameMat,.006);
  for(const at of [x+t/2,x+w-t/2,x+w/2])plane(a.wall,at,y+h/2,t,h,frameMat,.006);
 }
 const tableCounts=tableStyling!==false?addTableStyling(THREE,scene,plan.tableProps,resources):{pieces:0,objects:0,settings:0,coffeeTables:0};
 const styledTableIds=new Set(scene.children.filter(m=>m.userData?.tableStyling).map(m=>m.userData.tableStyling.tableId));
 if(plan.accessory&&!styledTableIds.has(plan.accessory.id)){const a=plan.accessory,s=Math.min(.16,a.size/1000*.25),x=a.x/1000,y=a.y/1000,z=a.z/1000;
  const vase=mat('#b59673',{roughness:.42}),leaf=mat('#718268');
  const profile=[new THREE.Vector2(0,0),new THREE.Vector2(s*.45,0),new THREE.Vector2(s*.58,s*.20),new THREE.Vector2(s*.49,s*.72),new THREE.Vector2(s*.27,s*.92),new THREE.Vector2(s*.25,s),new THREE.Vector2(0,s)];
  mesh(new THREE.LatheGeometry(profile,22),vase,x,y+.002,z).castShadow=true;
  for(let i=0;i<4;i++){const t=i*1.53,o=mesh(new THREE.SphereGeometry(.047,10,7),leaf,x+Math.cos(t)*.035,y+s+.06+Math.sin(t)*.025,z+Math.sin(t)*.035);o.scale.set(.43,1.1,.30);o.rotation.z=Math.cos(t)*.45;}
 }
 // Off-screen silhouette only; no television, mounting hardware or wiring
 // is included in the furniture project, estimate or manufacturing record.
 for(const a of plan.mediaScreens){
  const x=a.x/1000,y=a.y/1000,z=a.z/1000,theta=a.rotation*Math.PI/180,w=a.w/1000,h=a.h/1000,d=a.d/1000;
  const frame=mat('#151619',{metalness:.28,roughness:.38}),screen=mat('#20252b',{metalness:.12,roughness:.26});
  const body=box(w,h,d,frame,x,y,z,true);body.rotation.y=theta;
  const rim=.009,offset=d/2+.001;
  const face=mesh(new THREE.PlaneGeometry(w-rim*2,h-rim*2),screen,x+Math.sin(theta)*offset,y,z+Math.cos(theta)*offset);face.rotation.y=theta;
 }
 // Restrained books and ceramic vessel, sized inside the measured niche.
 // These are illustrative styling, not shelf contents quoted by ELKA.
 for(const a of plan.mediaVignettes){
  const x=a.x/1000,y=a.y/1000,z=a.z/1000,theta=a.rotation*Math.PI/180;
  if(a.kind==='books'){
   const colors=['#a89b83','#dfd0b8','#897e6d'];
   for(let i=0;i<3;i++){const w=.22-i*.018,d=.145-i*.013,h=.031;const b=box(w,h,d,mat(colors[i]),x,y+h*(i+.5),z,true);b.rotation.y=theta+(i===2?.055:0);}
  }else{
   const ceramic=mat('#c8b69a',{roughness:.74}),profile=[[0,0],[.051,0],[.074,.04],[.071,.11],[.045,.15],[.029,.175],[.032,.19],[.031,.20],[.024,.20],[.023,.179]].map(([x,y])=>new THREE.Vector2(x,y));
   mesh(new THREE.LatheGeometry(profile,30),ceramic,x,y+.002,z).castShadow=true;
  }
 }
 // Optional, understated work-surface vignette, aligned to the actual desk.
 for(const a of plan.officeAccents){
  const x=a.x/1000,y=a.y/1000,z=a.z/1000,theta=a.rotation*Math.PI/180;
  if(a.kind==='task-lamp'){
   const metal=mat('#675644',{metalness:.67,roughness:.35}),shade=mat('#efe0c7',{roughness:.72,emissive:0xd7b77f,emissiveIntensity:.18});
   mesh(new THREE.CylinderGeometry(.09,.10,.018,32),metal,x,y+.009,z).castShadow=true;
   mesh(new THREE.CylinderGeometry(.009,.012,.237,18),metal,x,y+.136,z).castShadow=true;
   const head=mesh(new THREE.CylinderGeometry(.055,.11,.095,32,1,true),shade,x,y+.297,z);head.castShadow=true;
   const disk=mesh(new THREE.CircleGeometry(.103,30),mat('#fff0d1',{emissive:0xffd19b,emissiveIntensity:.45}),x,y+.251,z);disk.rotation.x=Math.PI/2;
   const light=new THREE.PointLight(0xffe4b8,.85,.9,2);light.position.set(x,y+.25,z);scene.add(light);
  }else{
   const cover=box(.26,.017,.185,mat('#84735b'),x,y+.0085,z,true);cover.rotation.y=theta;
   const leaves=box(.247,.012,.174,mat('#e9dfce'),x,y+.012,z,false);leaves.rotation.y=theta;
   const top=box(.26,.003,.185,mat('#84735b'),x,y+.0205,z,true);top.rotation.y=theta;
  }
 }
 const displayCounts=displayStyling!==false?addDisplayStyling(THREE,scene,plan.displayProps,resources):{pieces:0,objects:0,books:0,ceramics:0,tableware:0};
 for(const a of plan.officeBooks){
  const x=a.x/1000,y=a.y/1000,z=a.z/1000,theta=a.rotation*Math.PI/180,colors=['#a89c85','#67766c','#b5a18b','#e1d5c2'];
  const ca=Math.cos(theta),sa=Math.sin(theta);
  for(let i=0;i<4;i++){
   const lx=a.kind==='vertical'?(i-1.5)*.043:0,h=a.kind==='vertical'?.17+i*.012:.026;
   const w=a.kind==='vertical'?.039:.21-i*.013,d=a.kind==='vertical'?.16:.145-i*.007;
   const book=box(w,h,d,mat(colors[i]),x+lx*ca,y+(a.kind==='vertical'?h/2:h*(i+.5)),z-lx*sa,true);book.rotation.y=theta;
  }
 }
 // A restrained tray and two sculptural toiletry vessels, optional staging.
 // All are within the measured deck envelope; no branded products are copied.
 for(const a of plan.vanityAccents){
  const x=a.x/1000,y=a.y/1000,z=a.z/1000,theta=a.rotation*Math.PI/180,ca=Math.cos(theta),sa=Math.sin(theta);
  const tray=mat('#73604d',{roughness:.52,metalness:.25}),liner=mat('#d8c6ab',{roughness:.65}),amber=mat('#99734e',{roughness:.28,metalness:.10}),ceramic=mat('#e1d6c3',{roughness:.46}),brass=mat('#9a8057',{metalness:.58,roughness:.34});
  const at=(lx,lz)=>[x+lx*ca+lz*sa,z-lx*sa+lz*ca];
  const plate=(w,h,d,m,lx,ly,lz)=>{const [xx,zz]=at(lx,lz);const o=box(w,h,d,m,xx,y+ly,zz,true);o.rotation.y=theta;return o;};
  plate(.24,.010,.14,tray,0,.005,0);plate(.226,.006,.126,liner,0,.013,0);
  for(const sign of [-1,1]){plate(.006,.013,.14,tray,sign*.117,.016,0);plate(.228,.013,.006,tray,0,.016,sign*.067);}
  plate(.065,.078,.050,amber,-.055,.055,0);plate(.027,.012,.027,brass,-.055,.100,0);plate(.030,.026,.030,brass,-.055,.119,0);
  const [vx,vz]=at(.052,0);const profile=[[0,0],[.029,0],[.035,.018],[.035,.083],[.026,.105],[.017,.111],[.017,.120]].map(([u,v])=>new THREE.Vector2(u,v));
  mesh(new THREE.LatheGeometry(profile,28),ceramic,vx,y+.016,vz).castShadow=true;
  mesh(new THREE.CylinderGeometry(.018,.018,.022,26),brass,vx,y+.147,vz).castShadow=true;
 }
 // Small spun-metal base and ivory linen-style tapered shade; styling only,
 // not part of the editable bedside cabinet or an electrical specification.
 for(const a of plan.bedsideLamps){
  const x=a.x/1000,z=a.z/1000,y=a.y/1000,rad=a.rad/1000,h=a.h/1000;
  const brass=mat('#73604a',{metalness:.65,roughness:.36}),shade=mat('#f0e2ce',{roughness:.82,emissive:0xc7a16d,emissiveIntensity:.22}),glow=mat('#fff0cf',{roughness:.65,emissive:0xffd49b,emissiveIntensity:.52});
  mesh(new THREE.CylinderGeometry(rad*.5,rad*.60,.022,28),brass,x,y+.011,z).castShadow=true;
  mesh(new THREE.CylinderGeometry(.012,.018,h*.50,20),brass,x,y+.022+h*.25,z).castShadow=true;
  const lower=h*.51,upper=h*.97;
  const profile=[[rad,lower],[rad*.98,lower+.008],[rad*.63,upper-.008],[rad*.61,upper],[rad*.58,upper],[rad*.60,upper-.008],[rad*.95,lower+.008],[rad*.96,lower]].map(([u,v])=>new THREE.Vector2(u,v));
  mesh(new THREE.LatheGeometry(profile,36),shade,x,y,z).castShadow=true;
  const diffuser=mesh(new THREE.CircleGeometry(rad*.91,28),glow,x,y+lower+.010,z);diffuser.rotation.x=Math.PI/2;
  const top=mesh(new THREE.CircleGeometry(rad*.57,28),glow,x,y+upper-.012,z);top.rotation.x=-Math.PI/2;
  const light=new THREE.PointLight(0xffdfae,2.0,.9,2);light.position.set(x,y+lower-.028,z);scene.add(light);
 }
 for(const a of plan.pendants){const x=a.x/1000,z=a.z/1000,y=a.bottom/1000,top=a.top/1000,rad=Math.min(.29,a.width/2000);
  if(top-y>.20){const bulb=new THREE.SpotLight(0xffebca,a.kind==='ceiling'?18:14,a.kind==='ceiling'?3.8:2.4,Math.PI*.42,.85,2);bulb.position.set(x,y-.065,z);bulb.target.position.set(x,0,z);scene.add(bulb,bulb.target);const metal=mat('#746049',{metalness:.55,roughness:.32}),shade=mat('#eadac1',{roughness:.55,emissive:0xb68c4f,emissiveIntensity:.18}),diffuser=mat('#faf0db',{roughness:.62,emissive:0xffe2a8,emissiveIntensity:.46});
   if(a.kind==='ceiling'){
    mesh(new THREE.CylinderGeometry(.084,.084,.045,24),metal,x,top-.023,z);
    mesh(new THREE.CylinderGeometry(.014,.014,Math.max(.04,top-y-.11),12),metal,x,(top+y+.11)/2,z);
    const globe=mesh(new THREE.SphereGeometry(rad,30,16),diffuser,x,y+.12,z);globe.scale.set(1,.43,1);globe.castShadow=false;
   }else{
    mesh(new THREE.CylinderGeometry(.008,.008,Math.max(.04,top-y-.11),12),metal,x,(top+y+.11)/2,z);
    const profile=[[rad*.12,.17],[rad*.25,.155],[rad*.47,.12],[rad*.68,.08],[rad*.84,.035],[rad*.96,0],[rad,-.015],[rad*.94,-.022],[rad*.88,.005],[rad*.70,.06],[rad*.48,.10],[rad*.22,.135]].map(([x,y])=>new THREE.Vector2(x,y));
    mesh(new THREE.LatheGeometry(profile,40),shade,x,y,z).castShadow=false;
    const disk=mesh(new THREE.CircleGeometry(rad*.88,32),diffuser,x,y-.015,z);disk.rotation.x=Math.PI/2;
   }
  }
 }
 return {displayStyling:displayCounts,tableStyling:tableCounts};
}
