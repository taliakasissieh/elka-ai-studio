// Local-only explicit static asset allowlist. No deployment, fetching or credentials.
// Copy to elka2/build-ai-review.mjs and execute beside the staged browser source.
import {cp,rm,mkdir,lstat,readdir} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const root=dirname(fileURLToPath(import.meta.url)),out=join(root,'elka2-review-dist');
const files=['index.html','style.css','collections.css','projects.css','component-drawing.css','design-examples.css','brief.css','collection-v07.css','designer-panel.css',
  'interior-ui.css','operation-ui.css','presentation-v05.css','presentation.css','rendering.css',
  'room-ui.css','worktop-ui.css','v15-heritage.css','accessibility.mjs','ai.mjs','ai-contract.mjs','app.mjs','piece-finder.mjs','batch-finish.mjs','group-distribution.mjs','group-edge-alignment.mjs','group-copy.mjs','group-rotation.mjs','measured-copy.mjs','measured-copy-ui.mjs','centered-rotation.mjs','centered-rotation-ui.mjs','cladding-placement.mjs','architectural-scene.mjs',
  'brief.mjs','design-critique.mjs','design-critique-ui.mjs','kitchen-placement.mjs','brief-openings.mjs','collections-ui.mjs','collection-catalogue.mjs','cabinet-operation.mjs','batch-operation.mjs','part-operation.mjs','catalog-ui.mjs','catalogue-favorites.mjs','design-examples.mjs','design-examples-ui.mjs','workspace-layout.mjs','knowledge-preview.mjs','recorded-local-ai.mjs','recorded-local-ai-data.mjs','design-knowledge.mjs','design-preferences.mjs','library-configure.mjs','designer-panel.mjs','dictation-ui.mjs','local-dictation.mjs','reply-reader.mjs','designer-service.mjs','proposal-diagnostics.mjs',
  'finish-comparison-ui.mjs',
  'interior-accessibility.mjs','interior-ui.mjs','model.mjs','operation-ui.mjs','pbr-materials.mjs','pbr.mjs','planner.mjs',
  'component-drawing.mjs','component-drawing-ui.mjs','room-elevation.mjs','room-elevation-ui.mjs','drawing-package.mjs','drawing-package-ui.mjs','site-survey.mjs','mounted-feature-schedule.mjs','notch-planner.mjs','notch-planner-ui.mjs','presentation.mjs','walk-camera.mjs','plan-camera.mjs','reference-underlay.mjs','plan-movement.mjs','preview.mjs','project-shelf.mjs','project-import.mjs','projects-ui.mjs','projects-quote.mjs','technical-package.mjs','revision-history.mjs','revision-checkpoints.mjs','revision-checkpoint-ui.mjs','render.mjs','review.mjs','room-features.mjs','room-footprint.mjs','wall-mounting.mjs','room-ui.mjs',
  'showroom.mjs','voice.mjs','worktop-ui.mjs','table-profile-ui.mjs','sectional-hand-ui.mjs','upholstery-profile-ui.mjs','glazing-profile-ui.mjs','door-hinge-ui.mjs','handle-system-ui.mjs'];
const dirs=['assets','vendor'];
async function checkTree(path){
  const st=await lstat(path);if(st.isSymbolicLink())throw Error('Symbolic links prohibited in private asset build');
  if(st.isDirectory())for(const n of await readdir(path)){if(n.startsWith('.')||/\.(?:env|pem|key)$/i.test(n))throw Error('Unexpected private asset file');await checkTree(join(path,n));}
}
for(const f of [...files,...dirs])await checkTree(join(root,f));
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
for(const f of files)await cp(join(root,f),join(out,f));
for(const d of dirs)await cp(join(root,d),join(out,d),{recursive:true,dereference:false});
execFileSync(process.execPath,['--experimental-vm-modules',join(root,'verify-review-assets.mjs'),out],{stdio:'inherit'});
console.log('Built private ELKA2 static assets locally. Server, tests and credentials excluded. No deployment.');
