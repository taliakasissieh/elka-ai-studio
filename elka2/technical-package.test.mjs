import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,bom,bounds,validate} from './model.mjs';
import {reviewProject} from './review.mjs';
import {COLLECTION_CATALOGUE,collectionConcept} from './collection-catalogue.mjs';
import {buildTechnicalPackage} from './technical-package.mjs';
const decode=b=>new TextDecoder().decode(b);
const parseCsv=s=>s.trimEnd().split('\r\n').map(line=>{
 const cells=[];let v='',quoted=false;
 for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'){if(quoted&&line[i+1]==='"'){v+='"';i++;}else quoted=!quoted;}else if(c===','&&!quoted){cells.push(v);v='';}else v+=c;}cells.push(v);return cells;
});
function unzipLocal(bytes){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),files=[];let at=0;
 while(v.getUint32(at,true)===0x04034b50){
  const n=v.getUint16(at+26,true),extra=v.getUint16(at+28,true),size=v.getUint32(at+18,true);
  const name=decode(bytes.slice(at+30,at+30+n)),start=at+30+n+extra,text=decode(bytes.slice(start,start+size));
  files.push({name,text});at=start+size;
 }
 assert.equal(v.getUint32(at,true),0x02014b50);assert.equal(v.getUint32(bytes.length-22,true),0x06054b50);
 assert.equal(v.getUint16(bytes.length-12,true),files.length);assert.equal(v.getUint32(bytes.length-6,true),at);
 return files;
}
test('all 39 actual defaults and 11 canonical starters export exact detached estimate, BOM, neutral schedules and stored ZIP',()=>{
 const projects=[...COLLECTION_CATALOGUE.map(c=>collectionConcept(c.type).project),...['kitchen','wardrobe','living','bedroom','dining','entryway','office','dressing','laundry','custom','full'].map(newProject)];
 for(const p of projects){
  const before=JSON.stringify(p),pkg=buildTechnicalPackage(p,7000),files=new Map(pkg.files.map(f=>[f.name,f.text]));
  assert.deepEqual(unzipLocal(pkg.bytes),pkg.files);assert.equal(pkg.files.length,6+Number(p.pieces.some(x=>x.type==='wall-cladding'))+Number(p.pieces.some(x=>x.type==='floating-media'))+Number(p.pieces.some(x=>x.type==='dressing-island'))+Number(p.pieces.some(x=>x.type==='shoe-storage'))+Number(p.pieces.some(x=>x.type==='blind-corner-base'))+Number(p.pieces.some(x=>x.type==='room-divider'))+Number(p.pieces.some(x=>x.type==='platform-bed')));if(p.pieces.some(x=>x.type==='wall-cladding'))assert.ok(files.has('cladding-envelopes.csv'));if(p.pieces.some(x=>x.type==='floating-media'))assert.ok(files.has('floating-media-mounting.csv'));if(p.pieces.some(x=>x.type==='dressing-island'))assert.ok(files.has('dressing-island-envelopes.csv'));if(p.pieces.some(x=>x.type==='shoe-storage'))assert.ok(files.has('shoe-storage-envelopes.csv'));if(p.pieces.some(x=>x.type==='blind-corner-base'))assert.ok(files.has('blind-corner-envelopes.csv'));if(p.pieces.some(x=>x.type==='room-divider'))assert.ok(files.has('room-divider-envelopes.csv'));if(p.pieces.some(x=>x.type==='platform-bed'))assert.ok(files.has('platform-bed-assembly-envelopes.csv'));assert.match(pkg.filename,/\.zip$/);
  const data=JSON.parse(files.get('project.json'));
  assert.deepEqual(data.project,p);assert.deepEqual(data.estimate,estimate(p));assert.deepEqual(data.bom,bom(p));assert.deepEqual(data.review,JSON.parse(JSON.stringify(reviewProject(p,7000))));
  assert.equal(data.nativeImportVerified,false);assert.match(files.get('README.txt'),/NOT A PRODUCTION CUT LIST/);
  const rows=parseCsv(files.get('components.csv')).slice(1);
  assert.equal(rows.length,p.pieces.length);
  for(const [i,r] of rows.entries()){
   const item=p.pieces[i],world=bounds(item),q=data.estimate.items[i];
   assert.deepEqual(r.slice(1,3),[item.id,item.type]);assert.deepEqual(r.slice(3,12).map(Number),[item.w,item.d,item.h,item.x,item.z,item.y??(item.type==='wall'?1450:0),item.rotation,world.w,world.d]);
   if(['wall-cladding','floating-media','dressing-island','shoe-storage','blind-corner-base','room-divider','platform-bed'].includes(item.type))assert.equal(r[14],'');else assert.equal(Number(r[14]),q.amount);assert.equal(r[15],q.priceStatus??'provisional');
  }
  const panels=parseCsv(files.get('panel-envelopes.csv')).slice(1);
  assert.equal(panels.length,data.bom.panels.length);
  for(const [i,r] of panels.entries()){const b=data.bom.panels[i];assert.deepEqual(r.slice(1,4),[b.id,b.pieceId,b.part]);assert.deepEqual(r.slice(4,8).map(Number),[b.w,b.h,b.thickness,b.qty]);}
  assert.equal(JSON.stringify(p),before);
 }
});
test('actual measured window, door, existing column and unusual safe ID; spreadsheet protection and exact JSON',()=>{
 let p=newProject('custom');p=applyEdit(p,{op:'room',patch:{features:[{id:'north-window',type:'window',wall:'north',offsetMm:1500,widthMm:1600,sillMm:950,heightMm:1200},{id:'south-door',type:'door',wall:'south',offsetMm:2000,widthMm:900,sillMm:0,heightMm:2100}],columns:[{id:'site-column',x:2500,z:1500,w:300,d:350}]}});
 p=applyEdit(p,{op:'add',piece:{id:'-wardrobe',type:'wardrobe',x:0,z:0,finish:'oak',rotation:90,interior:{front:'sliding-mirror',shelves:2,drawers:0,hanging:'long',panelMm:18},lighting:'vertical-led'}});
 assert.deepEqual(validate(p),[]);
 const pkg=buildTechnicalPackage(p),files=new Map(pkg.files.map(f=>[f.name,f.text])),d=JSON.parse(files.get('project.json'));
 assert.deepEqual(d.project,p);assert.equal(d.estimate.unquotedFronts.length,1);assert.equal(d.estimate.unquotedLighting.length,1);
 assert.equal(parseCsv(files.get('components.csv'))[1][1],"'-wardrobe");assert.equal(d.project.pieces[0].id,'-wardrobe');
 const rows=parseCsv(files.get('room-measurements.csv'));
 assert.deepEqual(rows[2].slice(1),['window','north-window','north','','','1600','','1200','1500','950','']);
 assert.deepEqual(rows[3].slice(1),['door','south-door','south','','','900','','2100','2000','0','']);
 assert.deepEqual(rows[4].slice(1),['existing-column','site-column','','2500','1500','300','350','2700','','','']);
 assert.match(files.get('panel-envelopes.csv'),/door-1/);assert.match(files.get('review-checks.csv'),/LIGHTING_ELECTRICAL_TEMPLATE_REQUIRED/);
 assert.throws(()=>buildTechnicalPackage({}));assert.throws(()=>buildTechnicalPackage(p,-1));
});
test('custom shelf elevations preserved exactly in every technical schedule and incomplete estimate',()=>{
 let p=newProject('custom');p=applyEdit(p,{op:'add',piece:{id:'ward',type:'wardrobe',x:1000,z:1000,finish:'oak',interior:{front:'open',shelves:3,drawers:0,hanging:'none',panelMm:18}}});
 const baseline=estimate(p).total;
 p=applyEdit(p,{op:'update',id:'ward',patch:{shelfHeightsMm:[300,700,1300]}});
 const pkg=buildTechnicalPackage(p,7000),files=new Map(pkg.files.map(f=>[f.name,f.text])),d=JSON.parse(files.get('project.json'));
 const components=parseCsv(files.get('components.csv')),panels=parseCsv(files.get('panel-envelopes.csv'));
 assert.equal(components[0].at(-1),'custom_shelf_underside_elevations_mm');assert.equal(components[1].at(-1),'[300,700,1300]');
 assert.equal(panels[0].at(-1),'shelf_underside_elevation_mm');assert.deepEqual(panels.slice(1).filter(r=>/^shelf-/.test(r[3])).map(r=>Number(r.at(-1))),[300,700,1300]);
 assert.equal(d.estimate.total,baseline);assert.deepEqual(d.estimate.unquotedShelfPositions,[{id:'ward',type:'wardrobe',shelfHeightsMm:[300,700,1300],reason:'CUSTOM_SHELF_POSITION_MACHINING_UNQUOTED'}]);
 assert.match(files.get('README.txt'),/support verification are unquoted/);assert.match(files.get('review-checks.csv'),/UNQUOTED_SHELF_POSITIONS/);assert.match(files.get('review-checks.csv'),/BUDGET_INCOMPLETE/);
});
test('measured concave room adds exact six wall runs and usable floor area, never manufactured or priced',()=>{
 const base=newProject('custom'),p=applyEdit(base,{op:'room',patch:{notch:{corner:'north-west',w:1300,d:1600}}});
 const pkg=buildTechnicalPackage(p),files=new Map(pkg.files.map(f=>[f.name,f.text])),d=JSON.parse(files.get('project.json'));
 assert.deepEqual(d.project,p);assert.equal(d.roomFootprint.netFloorAreaMm2,17920000);assert.equal(d.roomFootprint.wallRuns.length,6);assert.equal(d.roomFootprint.outline.length,6);
 assert.equal(d.roomFootprint.structuralApproval,false);assert.equal(d.roomFootprint.innerWallOpeningsSupported,true);
 assert.deepEqual(d.estimate,estimate(base));assert.deepEqual(d.bom,bom(base));
 const rows=parseCsv(files.get('room-measurements.csv')),headers=rows[0],records=rows.slice(1).map(row=>Object.fromEntries(headers.map((h,i)=>[h,row[i]])));
 const missing=records.find(r=>r.kind==='measured-missing-corner');
 assert.equal(missing.notch_corner,'north-west');assert.deepEqual([missing.width_mm,missing.depth_mm,missing.net_usable_floor_area_mm2].map(Number),[1300,1600,17920000]);
 const runs=records.filter(r=>r.kind==='measured-wall-run');assert.equal(runs.length,6);
 for(const run of runs){const model=d.roomFootprint.wallRuns.find(x=>x.id===run.id);assert.deepEqual([run.x_mm,run.z_mm,run.wall_run_length_mm,run.run_end_x_mm,run.run_end_z_mm,run.inward_normal_x,run.inward_normal_z].map(Number),[model.x,model.z,model.widthMm,model.x+model.dx*model.widthMm,model.z+model.dz*model.widthMm,model.nx,model.nz]);}
 assert.match(files.get('README.txt'),/no structural approval/);assert.match(files.get('review-checks.csv'),/MEASURED_CORNER_NOTCH/);
});
