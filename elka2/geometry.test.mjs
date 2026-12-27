import {claddingFixturePosition} from './cladding-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, newProject,applyEdit,bounds,estimate,bom } from './model.mjs';
import {geometry} from './render.mjs';
test('all 34 concept components stay within exact rotated canonical bounds',()=>{
 for(const c of CATALOG)for(const rotation of [0,90,180,270]){
  const p=newProject('custom'),q=applyEdit(p,{op:'add',piece:{type:c.type,...(['wall-cladding','floating-media'].includes(c.type)?claddingFixturePosition(p.room,rotation,100,c.type==='floating-media'?450:40):{x:100,z:100}),rotation}});
  const part=q.pieces[0], b=bounds(part), y=part.y??(part.type==='wall'?1450:0);
  const original=JSON.stringify(q), quote=JSON.stringify(estimate(q)), panels=JSON.stringify(bom(q));
  const faces=geometry(q,null,.58).filter(f=>f.id===part.id);assert.ok(faces.length>=6,c.type);
  for(const f of faces)for(const [x,h,z]of f.vs){assert.ok(x>=b.x-.01&&x<=b.x+b.w+.01,c.type+' x '+x);assert.ok(z>=b.z-.01&&z<=b.z+b.d+.01,c.type+' z '+z);assert.ok(h>=y-.01&&h<=y+part.h+.01,c.type+' h '+h);}
  assert.equal(JSON.stringify(q),original);assert.equal(JSON.stringify(estimate(q)),quote);assert.equal(JSON.stringify(bom(q)),panels);
 }
});
