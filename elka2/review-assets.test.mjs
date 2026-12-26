import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const verifier=join(dirname(fileURLToPath(import.meta.url)),'verify-review-assets.mjs');
const verify=root=>spawnSync(process.execPath,['--experimental-vm-modules',verifier,root],{encoding:'utf8'});
test('review asset verifier detects the exact missing startup dependency and lazy imports',async()=>{
 const root=await mkdtemp(join(tmpdir(),'elka-review-assets-'));
 try{
  await writeFile(join(root,'index.html'),'<script type="module" src="app.mjs"></script>');
  await writeFile(join(root,'app.mjs'),"import './designer-panel.mjs'; const load=()=>import('./pbr.mjs');");
  await writeFile(join(root,'designer-panel.mjs'),"import {validateClarification} from './ai-contract.mjs';");
  let result=verify(root);assert.notEqual(result.status,0);assert.match(result.stderr,/Missing review asset ai-contract\.mjs imported by designer-panel\.mjs/);
  await writeFile(join(root,'ai-contract.mjs'),'export const validateClarification = ()=>true;');
  result=verify(root);assert.notEqual(result.status,0);assert.match(result.stderr,/Missing review asset pbr\.mjs imported by app\.mjs/);
  await writeFile(join(root,'pbr.mjs'),"export * from './vendor/three.module.min.js';");await mkdir(join(root,'vendor'));await writeFile(join(root,'vendor/three.module.min.js'),"export const test=1;");
  result=verify(root);assert.equal(result.status,0,result.stderr);assert.match(result.stdout,/Verified 5 packaged review modules/);
  await writeFile(join(root,'vendor/three.module.min.js'),"import '../../outside.mjs';");result=verify(root);assert.notEqual(result.status,0);assert.match(result.stderr,/outside review bundle/);
 }finally{await rm(root,{recursive:true,force:true});}
});
