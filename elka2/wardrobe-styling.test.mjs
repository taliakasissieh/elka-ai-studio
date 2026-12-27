import assert from 'node:assert/strict';
import {geometry,detailGeometry,wardrobeStylingPlan} from './render.mjs';
import {interiorPlan,newProject,estimate,bom,validate} from './model.mjs';
const eps=1e-6;let count=0,garments=0,stacks=0;
const style=f=>f.part?.startsWith('wardrobe-style-');
for(const rotation of [0,90,180,270])for(const front of ['open','glass','hinged','sliding','sliding-mirror'])for(const hanging of ['none','short','long']){
 const p={id:'ward',type:'wardrobe',x:700,z:700,w:1600,d:650,h:2400,rotation,finish:'walnut',interior:{front,shelves:2,drawers:0,hanging,panelMm:18}},q={...newProject('wardrobe'),room:{w:6000,d:6000,h:2800},pieces:[p]};
 assert.deepEqual(validate(q),[]);const snapshot=JSON.stringify([q,estimate(q),bom(q)]),plan=interiorPlan(p),props=wardrobeStylingPlan(p),closed=geometry(q,null,.58,{styledFurniture:true,wardrobeStyling:false}),styled=geometry(q,null,.58,{styledFurniture:true}),faces=styled.filter(style);
 assert.deepEqual(styled.filter(f=>!style(f)),closed);
 assert.deepEqual(geometry(q,null,.58),closed);
 assert.deepEqual(geometry(q,null,.58,{styledFurniture:false}),closed);
 assert.ok(!detailGeometry(q,{focusId:p.id}).faces.some(style));
 assert.ok(!geometry(q,null,.58,{styledFurniture:true,inspectId:p.id}).some(style));
 assert.ok(!geometry(q,null,.58,{styledFurniture:true,operations:{[p.id]:{door:1,drawer:0}}}).some(style));
 const changedKind={...q,kind:'office'};assert.ok(!geometry(changedKind,null,.58,{styledFurniture:true}).some(style));
 if(['hinged','sliding','sliding-mirror'].includes(front)){assert.equal(faces.length,0);assert.equal(props.garments.length+props.stacks.length,0);}
 else{
  assert.ok(props.stacks.length>0);if(hanging!=='none')assert.ok(props.garments.length>0);
  for(let i=1;i<props.garments.length;i++){const a=props.garments[i-1],b=props.garments[i];assert.ok(a.x+a.xExtent<b.x-b.xExtent,'adjacent actual garment/hanger envelopes separate');}
  const W=rotation%180?p.d:p.w,D=rotation%180?p.w:p.d,tx=p.x+W/2,tz=p.z+D/2,a=rotation*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),local=([x,y,z])=>[(x-tx)*ca-(z-tz)*sa,y,(x-tx)*sa+(z-tz)*ca];
  const ids=new Set(faces.map(f=>f.part));assert.equal([...ids].filter(x=>x.startsWith('wardrobe-style-garment-')).length,props.garments.length);
  assert.equal([...ids].filter(x=>x.startsWith('wardrobe-style-hanger-')).length,props.garments.length);
  assert.equal([...ids].filter(x=>x.startsWith('wardrobe-style-folded-')).length,props.stacks.length);
  const back=plan.boxes.find(b=>b.part==='back'),nearDoor=Math.min(p.d/2,...plan.boxes.filter(b=>b.material==='glass'||b.material==='front').map(b=>b.z-b.d/2));
  for(const f of faces){assert.equal(f.id,p.id);const idx=Number(f.part.split('-').at(-1)),g=f.part.includes('-garment-')||f.part.includes('-hanger-')?props.garments[idx]:null,s=f.part.includes('-folded-')?props.stacks[idx]:null;
   for(const v of f.vs){const [x,y,z]=local(v);assert.ok(Math.abs(x)<=p.w/2-18-12+eps,'away from gable and LED');assert.ok(z>=back.z+back.d/2+12-eps&&z<=nearDoor-12+eps,'staging inside actual back/front planes');
    if(g){assert.ok(y>=g.floorY+20-eps&&y<=g.ceilY-8+eps,'actual hanging cavity');assert.ok(Math.abs(x-g.x)<=g.xExtent+eps);}
    if(s){assert.ok(y>=s.y-eps&&y<=s.ceilY-8+eps,'actual shelf cavity');}
    for(const b of plan.boxes){const inside=Math.abs(x-b.x)<b.w/2-eps&&Math.abs(y-b.y)<b.h/2-eps&&Math.abs(z-b.z)<b.d/2-eps;assert.ok(!inside,'prop vertex intersects '+b.part);}
   }
   if(f.vn)for(const n of f.vn)assert.ok(Math.abs(Math.hypot(...n)-1)<eps);
  }
  garments+=props.garments.length;stacks+=props.stacks.length;
 }
 assert.equal(JSON.stringify([q,estimate(q),bom(q)]),snapshot);count++;
}
for(const [type,w,d,h,front,shelves,drawers] of [['shelving',900,350,2200,'open',6,0],['display',900,420,2200,'glass',4,0],['wardrobe',1000,500,2200,'glass',2,2],['shelving',200,180,300,'open',0,0]]){
 const p={id:'test',type,x:500,z:500,w,d,h,rotation:0,finish:'oak',interior:{front,shelves,drawers,hanging:'none',panelMm:18}},q={...newProject('dressing'),room:{w:6000,d:6000,h:2800},pieces:[p]};assert.deepEqual(validate(q),[]);
 const plan=interiorPlan(p),props=wardrobeStylingPlan(p),faces=geometry(q,null,.58,{styledFurniture:true}).filter(style);
 if(w===200)assert.equal(faces.length,0);else assert.ok(props.stacks.length>0&&faces.length>0);
 for(const f of faces)for(const [wx,y,wz]of f.vs){const x=wx-p.x-w/2,z=wz-p.z-d/2;for(const b of plan.boxes)assert.ok(!(Math.abs(x-b.x)<b.w/2-eps&&Math.abs(y-b.y)<b.h/2-eps&&Math.abs(z-b.z)<b.d/2-eps),b.part);}
 count++;
}
console.log('PASS',count,'actual shelf/rail fitting, front/rotation/operation/pure gating cases;',garments,'bounded garments +',stacks,'measured shelf stacks; canonical geometry/BOM/price unchanged');
