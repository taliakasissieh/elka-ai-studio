import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom,bounds,CATALOG} from './model.mjs';
import {geometry,detailGeometry} from './render.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);
const isArm=part=>/^(sofa|lounge-chair|sectional)-arm-/.test(part||'');
const extent=(points,i)=>[Math.min(...points.map(p=>p[i])),Math.max(...points.map(p=>p[i]))];
test('each existing upholstered arm is a bounded tapered connected surface with smooth normals and an integral seam',()=>{
 for(const type of ['sofa','lounge-chair','sectional'])for(const rotation of [0,90,180,270])for(const scale of [.65,1,1.2]){
  const c=CATALOG.find(x=>x.type===type),p=applyEdit(applyEdit(newProject('custom'),{op:'room',patch:{w:6000,d:5000,h:2800}}),{op:'add',piece:{id:'sofa',type,x:700,z:700,w:Math.round(c.w*scale),d:Math.round(c.d*scale),h:Math.round(c.h*scale),rotation,finish:'sand'}}),piece=p.pieces[0],B=bounds(piece),snap=JSON.stringify([p,estimate(p),bom(p)]);
  const all=geometry(p,null,.58,{styledFurniture:false}).filter(f=>f.id===piece.id),shapes=all.filter(f=>isArm(f.part)),ids=[...new Set(shapes.map(f=>f.part))];
  assert.equal(ids.length,2);assert.ok(shapes.every(f=>f.material===4&&f.vn?.length===4&&f.vs.length===4));
  const ca=Math.cos(rotation*Math.PI/180),sa=Math.sin(rotation*Math.PI/180),cx=B.x+B.w/2,cz=B.z+B.d/2,local=v=>[(v[0]-cx)*ca-(v[2]-cz)*sa,v[1],(v[0]-cx)*sa+(v[2]-cz)*ca];
  const h=piece.h,w=piece.w,d=piece.d,sectional=type==='sectional',sh=h*.49,leg=Math.min(sectional?105:125,sh*(sectional?.25:.55)),seatH=sectional?sh*.29:Math.min(135,(sh-leg)*.4),frameTop=sectional?leg+(sh-leg-seatH):sh-seatH,armW=sectional?Math.min(w*.085,170):Math.min(w*.13,170),ah=sectional?(h-sh)*.58:Math.min((h-sh)*.66,220);
  const armDepth=sectional?d*.55*(1-.24)-8:d-Math.min(d*.24,220);
  for(const id of ids){
   const fs=shapes.filter(f=>f.part===id),pts=fs.flatMap(f=>f.vs.map(local));const [x0,x1]=extent(pts,0),[y0,y1]=extent(pts,1),[z0,z1]=extent(pts,2);
   near(x1-x0,armW);near(z1-z0,armDepth);near(y0,frameTop);near(y1,sh+ah);
   // Front cap is gently lower and narrower than the middle, not a uniform bulky block.
   const front=pts.filter(v=>Math.abs(v[2]-z1)<1e-6),rear=pts.filter(v=>Math.abs(v[2]-z0)<1e-6),mid=pts.filter(v=>Math.abs(v[2]-(z0+z1)/2)<1e-6);
   assert.ok(front.length&&rear.length&&mid.length);
   assert.ok(Math.max(...front.map(v=>v[1]))<Math.max(...rear.map(v=>v[1])));
   const span=a=>Math.max(...a.map(v=>v[0]))-Math.min(...a.map(v=>v[0]));
   assert.ok(span(front)<span(mid));
   assert.equal(new Set(fs.map(f=>f.c.join(','))).size,2); // normal cloth + shaded seam, no new mesh object.
   for(const f of fs){near(Math.hypot(...f.n),1);for(const n of f.vn)near(Math.hypot(...n),1);}
  }
  const verts=all.flatMap(f=>f.vs);near(Math.min(...verts.map(v=>v[0])),B.x);near(Math.max(...verts.map(v=>v[0])),B.x+B.w);near(Math.min(...verts.map(v=>v[2])),B.z);near(Math.max(...verts.map(v=>v[2])),B.z+B.d);near(Math.min(...verts.map(v=>v[1])),0);near(Math.max(...verts.map(v=>v[1])),h);
  const styled=geometry(p,null,.58,{styledFurniture:true}).filter(f=>f.id===piece.id&&isArm(f.part));assert.deepEqual(styled,shapes);
  assert.deepEqual(detailGeometry(p,{focusId:piece.id}).faces.filter(f=>isArm(f.part)),shapes);
  assert.deepEqual(validate(p),[]);assert.equal(JSON.stringify([p,estimate(p),bom(p)]),snap);
  assert.equal(bom(p).panels.length,0);assert.ok(bom(p).issues.some(i=>i.code==='ASSEMBLY_TEMPLATE_REQUIRED'));assert.equal(bom(p).nativeImportVerified,false);
 }
});
