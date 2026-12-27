// Bounded measured missing-corner room footprint. No structural design,
// service install or certified accessibility claim. All units millimetres.
export const NOTCH_CORNERS=Object.freeze(['north-west','north-east','south-west','south-east']);
const int=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
const plain=o=>!!o&&typeof o==='object'&&!Array.isArray(o)&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null);
const validNotch=r=>{const n=r?.notch;return plain(n)&&Object.keys(n).length===3&&['corner','w','d'].every(k=>Object.hasOwn(n,k))&&NOTCH_CORNERS.includes(n.corner)&&int(n.w,100,r.w-1000)&&int(n.d,100,r.d-1000);};
export function roomNotchRect(r){
 if(!validNotch(r))return null;
 const n=r.notch;return {x:n.corner.endsWith('west')?0:r.w-n.w,z:n.corner.startsWith('north')?0:r.d-n.d,w:n.w,d:n.d};
}
export function roomFloorRectangles(r){
 const n=roomNotchRect(r);if(!n)return [{x:0,z:0,w:r.w,d:r.d}];
 return [{x:0,z:n.z===0?n.d:0,w:r.w,d:r.d-n.d},{x:n.x===0?n.w:0,z:n.z,w:r.w-n.w,d:n.d}];
}
export function roomOutline(r){
 const n=roomNotchRect(r),W=r.w,D=r.d;
 let pts;
 if(!n)pts=[[0,0],[W,0],[W,D],[0,D]];
 else switch(r.notch.corner){
  case 'north-west':pts=[[n.w,0],[W,0],[W,D],[0,D],[0,n.d],[n.w,n.d]];break;
  case 'north-east':pts=[[0,0],[n.x,0],[n.x,n.d],[W,n.d],[W,D],[0,D]];break;
  case 'south-west':pts=[[0,0],[W,0],[W,D],[n.w,D],[n.w,n.z],[0,n.z]];break;
  case 'south-east':pts=[[0,0],[W,0],[W,n.z],[n.x,n.z],[n.x,D],[0,D]];break;
 }
 return pts.map(([x,z])=>({x,z}));
}
export function roomWallRuns(r){
 const pts=roomOutline(r),runs=[];
 for(let i=0;i<pts.length;i++){
  const a=pts[i],b=pts[(i+1)%pts.length],horizontal=a.z===b.z;
  const tx=Math.sign(b.x-a.x),tz=Math.sign(b.z-a.z),nx=-tz||0,nz=tx||0;
  const wall=nz>0?'north':nz<0?'south':nx>0?'west':'east';
  const outer=horizontal?(a.z===0||a.z===r.d):(a.x===0||a.x===r.w);
  const x=Math.min(a.x,b.x),z=Math.min(a.z,b.z),widthMm=Math.abs(b.x-a.x)+Math.abs(b.z-a.z);
  runs.push({id:outer?wall:horizontal?'notch-horizontal':'notch-vertical',wall,offsetMm:outer?(horizontal?x:z):0,widthMm,x,z,dx:horizontal?1:0,dz:horizontal?0:1,nx,nz});
 }
 return runs;
}
export function roomExteriorInterval(r,wall){
 const run=roomWallRuns(r).find(x=>x.id===wall&&!x.id.startsWith('notch-'));return run?{startMm:run.offsetMm,endMm:run.offsetMm+run.widthMm}:null;
}
const overlap=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.z<b.z+b.d&&b.z<a.z+a.d;
export function roomContainsFootprint(room,b){
 if(!b||![b.x,b.z,b.w,b.d].every(Number.isFinite)||b.w<=0||b.d<=0||b.x<0||b.z<0||b.x+b.w>room.w||b.z+b.d>room.d)return false;
 const n=roomNotchRect(room);return !n||!overlap(n,b);
}
export function validateRoomFootprint(room,pieces=[]){
 if(!room||!Object.hasOwn(room,'notch'))return [];
 if(!validNotch(room))return ['Measured corner notch requires one valid corner, dimensions at least 100 mm, and remaining arms at least 1000 mm'];
 const errors=[];
 for(const p of pieces){
  if(!p||![p.x,p.z,p.w,p.d].every(Number.isInteger)||![0,90,180,270].includes(p.rotation))continue;
  const rotated=p.rotation%180!==0,b={x:p.x,z:p.z,w:rotated?p.d:p.w,d:rotated?p.w:p.d};
  if(overlap(roomNotchRect(room),b))errors.push(p.id+' overlaps measured missing corner');
 }
 for(const c of Array.isArray(room.columns)?room.columns:[])if(c&&[c.x,c.z,c.w,c.d].every(Number.isInteger)&&overlap(roomNotchRect(room),c))errors.push(c.id+' overlaps measured missing corner');
 for(const f of Array.isArray(room.features)?room.features:[]){
  if(!f||![f.offsetMm,f.widthMm].every(Number.isInteger))continue;
  const inner=['notch-horizontal','notch-vertical'].includes(f.wall),run=inner?roomWallRuns(room).find(x=>x.id===f.wall):null,interval=inner?(run?{startMm:0,endMm:run.widthMm}:null):roomExteriorInterval(room,f.wall);if(!interval||f.offsetMm<interval.startMm||f.offsetMm+f.widthMm>interval.endMm)errors.push(f.id+(inner?' opening lies outside measured inner return wall':' opening lies on removed exterior wall segment'));
 }
 for(const u of Array.isArray(room.utilities)?room.utilities:[]){
  if(!u||!Number.isInteger(u.offsetMm))continue;
  const interval=roomExteriorInterval(room,u.wall);if(!interval||u.offsetMm<interval.startMm||u.offsetMm>interval.endMm)errors.push(u.id+' utility lies on removed exterior wall segment');
 }
 return errors;
}
