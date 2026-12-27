import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,bounds,validate,estimate,bom} from './model.mjs';
import {roomWallRuns,roomOutline} from './room-footprint.mjs';
import {roomUtilityPosition} from './room-features.mjs';
import {buildRoomElevation} from './room-elevation.mjs';
import {buildComponentDrawing,supportsComponentInteriorDrawing} from './component-drawing.mjs';
import {buildTechnicalPackage} from './technical-package.mjs';
import {buildDrawingPackage,DRAWING_PACKAGE_LIMITS} from './drawing-package.mjs';
const decode=new TextDecoder();
function checkZip(pkg){
 const a=pkg.bytes,v=new DataView(a.buffer,a.byteOffset,a.byteLength),files=[],localOffsets=[];let off=0;
 // Independent nibble table CRC implementation; verify local and central records.
 const tab=[0,0x1db71064,0x3b6e20c8,0x26d930ac,0x76dc4190,0x6b6b51f4,0x4db26158,0x5005713c,0xedb88320,0xf00f9344,0xd6d6a3e8,0xcb61b38c,0x9b64c2b0,0x86d3d2d4,0xa00ae278,0xbdbdf21c];
 while(v.getUint32(off,true)===0x04034b50){localOffsets.push(off);const n=v.getUint16(off+26,true),len=v.getUint32(off+18,true),name=decode.decode(a.slice(off+30,off+30+n)),data=a.slice(off+30+n,off+30+n+len);let crc=0xffffffff;for(const b of data){crc=(crc>>>4)^tab[(crc^b)&15];crc=(crc>>>4)^tab[(crc^(b>>>4))&15];}assert.equal((crc^0xffffffff)>>>0,v.getUint32(off+14,true));files.push({name,text:decode.decode(data)});off+=30+n+len;}
 const start=off;
 for(let i=0;i<files.length;i++){assert.equal(v.getUint32(off,true),0x02014b50);const n=v.getUint16(off+28,true);assert.equal(v.getUint32(off+42,true),localOffsets[i]);assert.equal(v.getUint32(off+16,true),v.getUint32(localOffsets[i]+14,true));assert.equal(decode.decode(a.slice(off+46,off+46+n)),files[i].name);off+=46+n;}
 assert.equal(v.getUint32(off,true),0x06054b50);assert.equal(v.getUint16(off+10,true),files.length);assert.equal(v.getUint32(off+16,true),start);assert.equal(off+22,a.length);
 assert.deepEqual(files,pkg.files);
 for(const f of files){assert.match(f.name,/^[a-zA-Z0-9.-]+$/);assert.ok(!f.name.includes('..'));if(f.name.endsWith('.svg'))assert.ok(!/<script|<image|https?:\/\/(?!www\.w3\.org\/2000\/svg)/i.test(f.text));}
 return new Map(files.map(f=>[f.name,f.text]));
}
test('all 11 starter rooms package exact 4 actual elevation views and selected actual geometry, dimensions, quote and BOM immutable',()=>{
 for(const kind of ['kitchen','wardrobe','living','bedroom','dining','office','dressing','entryway','laundry','custom','full']){
  const p=newProject(kind),before=JSON.stringify(p),old=buildTechnicalPackage(p,7000).bytes,ids=p.pieces.slice(0,2).map(x=>x.id),opts={componentIds:ids};
  const pkg=buildDrawingPackage(p,opts),files=checkZip(pkg);assert.deepEqual(pkg.bytes,buildDrawingPackage(p,opts).bytes);
  assert.equal(pkg.filename,'elka-drawing-review-en.zip');assert.match(files.get('README.txt'),/PRELIMINARY_NOT_FOR_PRODUCTION/);
  assert.deepEqual(JSON.parse(files.get('measurements.json')),pkg.manifest);assert.deepEqual(pkg.manifest.project,p);assert.deepEqual(pkg.manifest.estimate,estimate(p));assert.deepEqual(pkg.manifest.bom,bom(p));assert.equal(pkg.manifest.nativeImportVerified,false);
  assert.deepEqual(pkg.manifest.measurements.pieces.map(x=>x.reservedFootprint),p.pieces.map(bounds));
  assert.deepEqual(pkg.manifest.measurements.outline,roomOutline(p.room));
  for(const wall of ['north','south','west','east'])assert.equal(files.get('elevation-'+wall+'.svg'),buildRoomElevation(p,{wall}).svg);
  for(const [i,id] of ids.entries()){const n=String(i+1).padStart(2,'0'),piece=p.pieces.find(x=>x.id===id);assert.equal(files.get('component-'+n+'-closed.svg'),buildComponentDrawing(p,id).svg);if(supportsComponentInteriorDrawing(piece))assert.equal(files.get('component-'+n+'-inside.svg'),buildComponentDrawing(p,id,{view:'inside'}).svg);else assert.equal(files.has('component-'+n+'-inside.svg'),false);}
  assert.equal(JSON.stringify(p),before);assert.deepEqual(buildTechnicalPackage(p,7000).bytes,old);
 }
});
test('four notch orientations, actual columns/openings/utilities, rotated and elevated furniture and manual wardrobe rail export in English/Arabic',()=>{
 for(const corner of ['north-west','north-east','south-west','south-east']){
  let p=applyEdit(newProject('custom'),{op:'room',patch:{notch:{corner,w:1000,d:1000},columns:[{id:'col',x:2200,z:2500,w:300,d:300}]}});const runs=roomWallRuns(p.room).filter(x=>!x.id.startsWith('notch-'));
  p=applyEdit(p,{op:'room',patch:{features:runs.map((r,i)=>({id:'win-'+i,type:'window',wall:r.wall,offsetMm:r.offsetMm+200,widthMm:600,sillMm:1000,heightMm:800})),utilities:runs.map((r,i)=>({id:'util-'+i,type:'electrical',wall:r.wall,offsetMm:r.offsetMm+900,heightMm:500}))}});
  p=applyEdit(p,{op:'add',piece:{id:'-ward',type:'wardrobe',x:1500,z:1100,w:1200,h:2600,d:600,rotation:90,finish:'oak',interior:{front:'open',shelves:2,drawers:0,hanging:'long',panelMm:18},shelfHeightsMm:[1800,2200],railHeightMm:1700}});
  p=applyEdit(p,{op:'add',piece:{id:'wall',type:'wall',x:3000,z:1500,y:1600,rotation:270,finish:'oak'}});
  assert.deepEqual(validate(p),[]);
  for(const lang of ['en','ar']){
   const q=buildDrawingPackage(p,{lang,componentIds:['-ward','wall']}),f=checkZip(q),m=q.manifest.measurements;
   assert.equal(m.netFloorAreaMm2,19000000);assert.equal(m.wallRuns.length,6);assert.deepEqual(m.wallRuns,roomWallRuns(p.room));assert.deepEqual(m.columns,p.room.columns);assert.deepEqual(m.utilities.map(x=>x.position),p.room.utilities.map(u=>roomUtilityPosition(p.room,u)));assert.deepEqual(m.pieces.map(x=>x.reservedFootprint),p.pieces.map(bounds));assert.equal(m.pieces[1].elevationMm,1600);
   for(const x of m.openings){assert.equal(Math.abs(x.end.x-x.start.x)+Math.abs(x.end.z-x.start.z),x.widthMm);assert.ok(f.get('plan.svg').includes('data-opening="'+x.id+'"'));}
   assert.match(f.get('plan.svg'),/data-missing-corner="true"/);assert.match(f.get('plan.svg'),/data-column="col"/);assert.match(f.get('plan.svg'),/data-utility="util-0"/);assert.equal(q.manifest.estimate.unquotedRailPositions[0].railHeightMm,1700);
   assert.ok(f.get('component-01-inside.svg').includes('1700'));assert.equal(q.filename,'elka-drawing-review-'+lang+'.zip');if(lang==='ar')assert.match(f.get('plan.svg'),/غير صالح للتصنيع/);
  }
 }
});
test('invalid model, selection, language and bounded room rejected explicitly; fixed generated filenames',()=>{
 const p=newProject('wardrobe');assert.throws(()=>buildDrawingPackage({}));assert.throws(()=>buildDrawingPackage(p,{lang:'de'}));assert.throws(()=>buildDrawingPackage(p,{componentIds:[p.pieces[0].id,p.pieces[0].id]}));assert.throws(()=>buildDrawingPackage(p,{componentIds:['missing']}));assert.throws(()=>buildDrawingPackage(p,{componentIds:Array(13).fill('missing')}));
 const large=newProject('custom');large.room={w:20000,d:20000,h:2700};for(let i=0;i<121;i++)large.pieces.push({id:'bench-'+i,type:'bench',x:(i%20)*900,z:Math.floor(i/20)*1000,w:600,d:400,h:450,rotation:0,finish:'oak'});assert.deepEqual(validate(large),[]);assert.throws(()=>buildDrawingPackage(large),/120/);
 assert.equal(DRAWING_PACKAGE_LIMITS.bytes,16777216);
});
