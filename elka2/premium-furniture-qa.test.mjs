import test from 'node:test';
import assert from 'node:assert/strict';
import {CATALOG, newProject, applyEdit, validate, estimate, bom, bounds} from './model.mjs';
import {geometry} from './render.mjs';
const legacy=[{"project":{"id":"235792aa-ebb7-4651-9f00-121d02d2d07b","name":"Kitchen project","kind":"kitchen","room":{"w":5000,"d":4000,"h":2700},"pieces":[{"id":"piece-1","type":"base","x":0,"z":0,"w":600,"d":600,"h":820,"rotation":0,"finish":"walnut"},{"id":"piece-2","type":"drawer","x":600,"z":0,"w":800,"d":600,"h":820,"rotation":0,"finish":"walnut"},{"id":"piece-3","type":"sink","x":1400,"z":0,"w":900,"d":600,"h":820,"rotation":0,"finish":"walnut"},{"id":"piece-4","type":"base","x":2300,"z":0,"w":600,"d":600,"h":820,"rotation":0,"finish":"walnut"},{"id":"piece-5","type":"tall","x":2900,"z":0,"w":600,"d":600,"h":2150,"rotation":0,"finish":"walnut"},{"id":"piece-6","type":"wall","x":0,"z":0,"w":600,"d":350,"h":720,"rotation":0,"finish":"walnut","y":1450},{"id":"piece-7","type":"wall","x":600,"z":0,"w":600,"d":350,"h":720,"rotation":0,"finish":"walnut","y":1450},{"id":"piece-8","type":"wall","x":1400,"z":0,"w":600,"d":350,"h":720,"rotation":0,"finish":"walnut","y":1450},{"id":"piece-9","type":"island","x":1450,"z":1800,"w":1800,"d":900,"h":900,"rotation":0,"finish":"oak"}]},"total":3252.4},{"project":{"id":"9caacd33-a75e-4c4f-bdb4-7ebc592f3910","name":"Wardrobe project","kind":"wardrobe","room":{"w":4000,"d":3300,"h":2800},"pieces":[{"id":"piece-1","type":"wardrobe","x":0,"z":0,"w":1200,"d":600,"h":2400,"rotation":0,"finish":"walnut"},{"id":"piece-2","type":"wardrobe","x":1200,"z":0,"w":1200,"d":600,"h":2400,"rotation":0,"finish":"oak"},{"id":"piece-3","type":"shelving","x":2400,"z":0,"w":900,"d":350,"h":2200,"rotation":0,"finish":"walnut"}]},"total":2517},{"project":{"id":"404d939b-212e-4be7-b4f2-19f380f9ee51","name":"Bedroom project","kind":"bedroom","room":{"w":5000,"d":4000,"h":2700},"pieces":[{"id":"piece-1","type":"bed","x":1550,"z":1000,"w":1900,"d":2100,"h":1100,"rotation":0,"finish":"walnut"},{"id":"piece-2","type":"bedside","x":900,"z":1000,"w":550,"d":400,"h":500,"rotation":0,"finish":"walnut"},{"id":"piece-3","type":"bedside","x":3550,"z":1000,"w":550,"d":400,"h":500,"rotation":0,"finish":"walnut"}]},"total":1870},{"project":{"id":"158d5996-fcee-40f9-a63a-df3391f32548","name":"Living project","kind":"living","room":{"w":5000,"d":4000,"h":2700},"pieces":[{"id":"piece-1","type":"tv","x":1600,"z":0,"w":1800,"d":450,"h":500,"rotation":0,"finish":"oak"},{"id":"piece-2","type":"sideboard","x":0,"z":1000,"w":1800,"d":480,"h":800,"rotation":0,"finish":"walnut"},{"id":"piece-3","type":"sofa","x":1400,"z":3000,"w":2200,"d":950,"h":800,"rotation":180,"finish":"sand"},{"id":"piece-4","type":"coffee-table","x":1900,"z":1850,"w":1200,"d":620,"h":380,"rotation":0,"finish":"oak"},{"id":"piece-5","type":"lounge-chair","x":350,"z":1800,"w":860,"d":860,"h":800,"rotation":90,"finish":"sage"}]},"total":3941.6},{"project":{"id":"4503a1ea-66ae-4555-a776-d4adb279d502","name":"Dining project","kind":"dining","room":{"w":5000,"d":4000,"h":2700},"pieces":[{"id":"piece-1","type":"sideboard","x":0,"z":0,"w":1800,"d":480,"h":800,"rotation":0,"finish":"walnut"},{"id":"piece-2","type":"dining-table","x":1500,"z":1500,"w":2000,"d":1000,"h":750,"rotation":0,"finish":"oak"},{"id":"piece-3","type":"chair","x":1750,"z":800,"w":500,"d":550,"h":840,"rotation":0,"finish":"sand"},{"id":"piece-4","type":"chair","x":2750,"z":800,"w":500,"d":550,"h":840,"rotation":0,"finish":"sand"},{"id":"piece-5","type":"chair","x":1750,"z":2650,"w":500,"d":550,"h":840,"rotation":180,"finish":"sand"},{"id":"piece-6","type":"chair","x":2750,"z":2650,"w":500,"d":550,"h":840,"rotation":180,"finish":"sand"},{"id":"piece-7","type":"chair","x":850,"z":1750,"w":500,"d":550,"h":840,"rotation":90,"finish":"sand"},{"id":"piece-8","type":"chair","x":3650,"z":1750,"w":500,"d":550,"h":840,"rotation":270,"finish":"sand"}]},"total":2753.2},{"project":{"id":"c7a2fa06-ac4d-44a4-999f-158327a0e974","name":"Office project","kind":"office","room":{"w":5000,"d":4000,"h":2700},"pieces":[{"id":"piece-1","type":"desk","x":0,"z":0,"w":1600,"d":700,"h":750,"rotation":0,"finish":"walnut"},{"id":"piece-2","type":"shelving","x":1600,"z":0,"w":900,"d":350,"h":2200,"rotation":0,"finish":"walnut"}]},"total":1260},{"project":{"id":"e0b09412-90d0-4a17-ac0a-17daa3abecd2","name":"Dressing project","kind":"dressing","room":{"w":4000,"d":3300,"h":2800},"pieces":[{"id":"piece-1","type":"wardrobe","x":0,"z":0,"w":1200,"d":600,"h":2400,"rotation":0,"finish":"walnut"},{"id":"piece-2","type":"wardrobe","x":1200,"z":0,"w":1200,"d":600,"h":2400,"rotation":0,"finish":"oak"},{"id":"piece-3","type":"shelving","x":0,"z":600,"w":900,"d":350,"h":2200,"rotation":90,"finish":"oak"},{"id":"piece-4","type":"desk","x":1500,"z":2500,"w":1600,"d":700,"h":750,"rotation":180,"finish":"walnut"},{"id":"piece-5","type":"chair","x":2050,"z":1800,"w":500,"d":550,"h":840,"rotation":0,"finish":"sand"}]},"total":3430.2}];
const newTypes=['sectional','dresser','vanity','console','bench','display','media-wall','side-table','fridge','oven-tower'];
test('v0.6 saved projects preserve validation, geometry and old quoted totals',()=>{
  for(const {project,total} of legacy){const old=JSON.stringify(project);assert.deepEqual(validate(project),[]);assert.equal(estimate(project).total,total);assert.equal(JSON.stringify(project),old);assert.equal(bom(project).nativeImportVerified,false);}
});
test('all ten new furniture types have distinct real geometry, correct rotated envelope and quote/BOM identity',()=>{
  for(const type of newTypes)for(const rotation of [0,90,180,270]){
    const p=applyEdit(newProject('custom'),{op:'add',piece:{type,x:100,z:100,rotation}}),piece=p.pieces[0],b=bounds(piece);
    const original=JSON.stringify(p),f=geometry(p,null,.58).filter(f=>f.id===piece.id);
    assert.deepEqual(validate(p),[]);assert.ok(f.length>6,type+' primitive/no mesh');
    for(const face of f)for(const [x,y,z] of face.vs){
       assert.ok(x>=b.x-.01&&x<=b.x+b.w+.01,type+' x bound');
       assert.ok(z>=b.z-.01&&z<=b.z+b.d+.01,type+' z bound');
       assert.ok(y>=-.01&&y<=piece.h+.01,type+' y bound');
    }
    const quote=estimate(p),m=bom(p);assert.equal(quote.items[0].id,piece.id);assert.equal(m.pieces[0].id,piece.id);assert.equal(m.status,'PRELIMINARY_NOT_FOR_PRODUCTION');
    if(type==='fridge'){assert.equal(quote.total,0);assert.equal(quote.items[0].priceStatus,'excluded');assert.ok(quote.excludedItems.some(x=>x.id===piece.id));}
    else {assert.ok(quote.total>0);if(type==='oven-tower')assert.equal(quote.items[0].priceStatus,'cabinet-only');}
    assert.equal(JSON.stringify(p),original);
  }
});
test('specialized mesh parts, actual sectional footprint and mirrors/appliance placeholders',()=>{
  for(const [type,prefixes] of Object.entries({
     sectional:['sectional-seat-','sectional-back-','sectional-arm-','sectional-leg-'],
     vanity:['vanity-mirror','vanity-top'],
     'media-wall':['media-panel','media-slat-','media-shelf-','media-base-'],
     fridge:['fridge-envelope','fridge-door-'],
     'oven-tower':['oven-aperture-']
  })){
    const p=applyEdit(newProject('custom'),{op:'add',piece:{type,x:100,z:100}}),piece=p.pieces[0],f=geometry(p,null,.58).filter(f=>f.id===piece.id);
    for(const prefix of prefixes)assert.ok(f.some(x=>x.part?.startsWith(prefix)),type+': '+prefix);
    if(type==='vanity')assert.ok(f.some(x=>x.material===10&&x.part==='vanity-mirror'));
    if(type==='sectional'){
      // actual L silhouette: at least one quadrant of floor footprint remains free of seat mesh.
      const seats=f.filter(x=>x.part?.startsWith('sectional-seat-'));
      const quadrants=[[.25,.25],[.75,.25],[.25,.75],[.75,.75]];
      const occupied=quadrants.filter(([u,v])=>seats.some(x=>{const xx=x.vs.map(a=>a[0]),zz=x.vs.map(a=>a[2]),X=piece.x+piece.w*u,Z=piece.z+piece.d*v;return X>=Math.min(...xx)&&X<=Math.max(...xx)&&Z>=Math.min(...zz)&&Z<=Math.max(...zz)}));
      assert.ok(occupied.length>=2&&occupied.length<4,'sectional seat geometry is a solid rectangle or missing');
    }
  }
});
test('presentation architectural context stays inside room and outside measured apertures, never mutates model or estimate',async()=>{
  const {architecturalContext}=await import('./architectural-scene.mjs');
  let p=newProject('living');
  p=applyEdit(p,{op:'room',patch:{features:[{id:'test-window',type:'window',wall:'east',offsetMm:1100,widthMm:1300,sillMm:1000,heightMm:1100}]}});
  const before=JSON.stringify(p),q=estimate(p),b=bom(p);
  const scene=architecturalContext(p,.58,true);
  if(scene.rug){const r=scene.rug;assert.ok(r.x>=0&&r.z>=0&&r.x+r.w<=p.room.w&&r.z+r.d<=p.room.d);}
  for(const art of scene.art){
    const s=scene.walls.find(x=>x.wall===art.wall).segments;
    assert.ok(s.some(x=>art.x>=x.offsetMm&&art.x+art.w<=x.offsetMm+x.widthMm&&art.y>=x.yMm&&art.y+art.h<=x.yMm+x.heightMm));
  }
  assert.equal(JSON.stringify(p),before);assert.deepEqual(estimate(p),q);assert.deepEqual(bom(p),b);
});

test('actual dining chair legs, seat apron and back-rest are physically connected at their envelopes',()=>{
 const p=applyEdit(newProject('custom'),{op:'add',piece:{type:'chair',x:100,z:100}}),f=geometry(p,null,.58).filter(x=>x.id===p.pieces[0].id);
 const envelope=part=>{const vs=f.filter(x=>x.part===part).flatMap(x=>x.vs);assert.ok(vs.length,part);return [0,1,2].map(i=>[Math.min(...vs.map(x=>x[i])),Math.max(...vs.map(x=>x[i]))]);};
 const connected=(a,b)=>a.every(([lo,hi],i)=>lo<=b[i][1]+.01&&hi>=b[i][0]-.01);
 let apron=envelope('chair-seat-apron'),seat=envelope('chair-seat'),back=envelope('chair-back');assert.ok(connected(apron,seat),'seat floats above apron');
 for(const sign of [-1,1]){const front=envelope('chair-front-leg-'+sign),rear=envelope('chair-rear-post-'+sign);assert.ok(connected(front,apron),'front leg detached');assert.ok(connected(rear,apron),'rear post detached from seat');assert.ok(connected(rear,back),'backrest detached from rear post');}
});
