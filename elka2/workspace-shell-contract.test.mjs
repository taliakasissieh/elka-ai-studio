// V0.47 control contract preserved by V1-style shell; actual behavior is
// independently exercised by workspace-shell-smoke and artifact browser tests.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const legacyIds = [
  "ai-panel",
  "brief-mount",
  "brief-start",
  "catalog",
  "catalog-category",
  "catalog-count",
  "continue-project",
  "detail-render-caption",
  "estimate",
  "export",
  "heritage-title",
  "home",
  "home-design-prompt",
  "home-design-start",
  "inspect-selected",
  "inspiration-collections",
  "lang",
  "load",
  "materials-section",
  "nav-collections",
  "nav-designer",
  "nav-discover",
  "nav-projects",
  "operation-controls-mount",
  "piece-select",
  "piece-select-count",
  "plan",
  "plan-align-apply",
  "plan-align-controls",
  "plan-align-gap",
  "plan-align-gap-label",
  "plan-align-help",
  "plan-align-label",
  "plan-align-mode",
  "plan-align-piece-fields",
  "plan-align-preview",
  "plan-align-reference",
  "plan-align-relation",
  "plan-align-status",
  "plan-align-wall",
  "plan-align-wall-fields",
  "plan-camera-controls",
  "plan-camera-feedback",
  "plan-center-selected",
  "plan-fit",
  "plan-group-apply",
  "plan-group-controls",
  "plan-group-count",
  "plan-group-dx",
  "plan-group-dz",
  "plan-group-help",
  "plan-group-label",
  "plan-group-pieces",
  "plan-group-preview",
  "plan-group-status",
  "plan-move-controls",
  "plan-move-edges",
  "plan-move-grid",
  "plan-move-hint",
  "plan-move-settings",
  "plan-move-toggle",
  "plan-pan-down",
  "plan-pan-left",
  "plan-pan-right",
  "plan-pan-up",
  "plan-zoom-in",
  "plan-zoom-out",
  "plan-zoom-status",
  "presentation",
  "project-name",
  "project-review",
  "projects-mount",
  "projects-section",
  "quick-place",
  "redo",
  "render-current-room",
  "render-selected-detail",
  "resume-project",
  "room-apply",
  "room-d",
  "room-features-mount",
  "room-h",
  "room-w",
  "save",
  "search",
  "select-panel",
  "showroom-mount",
  "showroom-start",
  "status",
  "studio",
  "studio-budget",
  "studio-budget-apply",
  "studio-budget-form",
  "studio-budget-status",
  "undo",
  "view-3d",
  "view-controls-mount",
  "view-plan",
  "viewport",
  "welcome",
  "welcome-status",
  "workspace-render-actions"
];
const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
test('Heritage pane restoration retains each legacy static control ID exactly once',()=>{
  const ids=Array.from(html.matchAll(/\bid="([^"]+)"/g),m=>m[1]);
  assert.equal(ids.length,new Set(ids).size,'duplicated control IDs');
  for(const id of legacyIds)if(id!=='projects-mount')assert.equal(ids.filter(x=>x===id).length,1,id);
  // Projects now mounts the same legacy saved-list ID exactly once on its
  // dedicated page. Browser artifact regression also checks all legacy IDs.
  assert.equal(ids.filter(x=>x==='projects-mount').length,0,'duplicate static/dynamic saved-list ID');
  const projects=readFileSync(new URL('./projects-ui.mjs',import.meta.url),'utf8');
  const app=readFileSync(new URL('./app.mjs',import.meta.url),'utf8');
  assert.equal((projects.match(/\blist\.id='projects-mount'/g)||[]).length,1);
  assert.match(projects,/const list=el\('div','project-shelf'\);list\.id='projects-mount';[^\n]*saved\.append\(savedHeading,list\)/);
  assert.equal(ids.filter(x=>x==='projects-dashboard-mount').length,1);
  assert.match(app,/projectsView=mountProjectsDashboard\([^\n]*\);\$\('#projects-dashboard-mount'\)\.append\(projectsView\.element\)/);
  for(const id of ['workspace-tab-chat','workspace-tab-design','workspace-tab-details','workspace-left-chat','workspace-left-brief','workspace-left-history','workspace-left-library','workspace-quick-library','studio-library','studio-mode','studio-estimate-link','workspace-edit-selected','workspace-return-design'])assert.ok(ids.includes(id),id);
  for(const m of html.matchAll(/\baria-controls="([^"]+)"/g))for(const target of m[1].split(/\s+/))assert.ok(ids.includes(target),'Missing controlled element '+target);
  assert.ok(html.indexOf('id="workspace-chat"')<html.indexOf('id="workspace-design"'));
  assert.ok(html.indexOf('id="workspace-design"')<html.indexOf('id="workspace-details"'));
  assert.ok(html.indexOf('id="viewport"')<html.indexOf('id="view-controls-mount"'));
  assert.ok(html.indexOf('id="view-controls-mount"')<html.indexOf('id="room-features-mount"'));
});
