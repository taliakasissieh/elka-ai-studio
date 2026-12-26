// Validate the actual packaged browser module graph without running browser code,
// contacting providers, or copying server-side files into a public bundle.
// Run via node --experimental-vm-modules verify-review-assets.mjs <dist>.
import {readFile,lstat,readdir} from 'node:fs/promises';
import {resolve,relative,dirname,sep} from 'node:path';
import {SourceTextModule} from 'node:vm';
const root=resolve(process.argv[2]||'elka2-review-dist');
const inside=path=>path!==root&&path.startsWith(root+sep);
const scanned=new Set();
async function localFile(path,from){
 if(!inside(path))throw Error(`Asset outside review bundle: ${from}`);
 let stat;try{stat=await lstat(path);}catch{throw Error(`Missing review asset ${relative(root,path)} imported by ${from}`);}
 if(!stat.isFile()||stat.isSymbolicLink())throw Error(`Invalid review asset ${relative(root,path)}`);
}
async function walk(path,from){
 await localFile(path,from);if(scanned.has(path))return;scanned.add(path);
 const source=await readFile(path,'utf8'),module=new SourceTextModule(source,{identifier:relative(root,path)});
 const staticImports=module.moduleRequests?.map(r=>r.specifier)??module.dependencySpecifiers;
 // Static imports use the JS parser. The only supported lazy imports are literal local paths.
 const dynamicImports=[...source.matchAll(/\bimport\s*\(\s*(['"])([^'"\r\n]+)\1\s*\)/g)].map(m=>m[2]);
 for(const ref of new Set([...staticImports,...dynamicImports])){
  if(!ref.startsWith('./')&&!ref.startsWith('../'))throw Error(`Non-local module in review asset ${relative(root,path)}: ${ref}`);
  await walk(resolve(dirname(path),ref),relative(root,path));
 }
}
const index=resolve(root,'index.html');await localFile(index,'review entry');
const html=await readFile(index,'utf8');
const roots=[...html.matchAll(/<script\b[^>]*\bsrc\s*=\s*(['"])([^'"\r\n]+)\1[^>]*>/gi)].map(m=>m[2]);
if(!roots.length)throw Error('Missing review browser script entry');
for(const ref of roots)await walk(resolve(root,ref),'index.html');
// Also check any standalone JS / module in the allowlisted output, so an
// unreachable module introduced for a later entry does not silently lack imports.
async function scan(dir){for(const item of await readdir(dir,{withFileTypes:true})){const path=resolve(dir,item.name);if(item.isDirectory())await scan(path);else if(/\.(?:mjs|js)$/i.test(item.name))await walk(path,'review asset inventory');}}
await scan(root);
console.log(`Verified ${scanned.size} packaged review modules and transitive imports.`);
