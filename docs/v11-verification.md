# V11 branch verification

V11 extends the existing static ELKA application on the `ux-copy-audit-fixes` branch. Review [draft pull request #1](https://github.com/taliakasissieh/elka-ai-studio/pull/1).

## Repository audit

- `index.html` loads the active `css/` and `js/` trees in dependency order. Root-level copies and the V10 ZIP are historical packaging. Several names exist at both levels, so the active browser files were identified from the HTML before editing. The V10 ZIP was outside the browser test tree.
- `app.js` hosts routing, event dispatch, editing and persistence. This includes browser storage and adapters for an existing host database or private showroom server. `engine.js` and `kitchen.js` implement dimensions, layout, engineering checks, furniture and illustrative pricing. `studio.js` coordinates the floor plan, estimate and editable WebGL model. Furniture still uses the existing furniture configurator and preview.
- `agent.js`, `agent7.js` and `agent9.js` share project tools. Guided mode uses deterministic rules. Genuine inference depends on the runtime's existing sampling integration or local Ollama. Voice still uses the existing `voice*.js` modules and available browser capabilities.
- `data.js`, `catalog8.js` and `assets8.js` maintain concept materials, products and showroom media. The new supplier catalogue is a separate source of manufacturer specifications.
- `mfg9.js`, `mfg9ui.js` and `cvbridge10.js` derive checks, cabinet schedules, panels and a neutral handoff from the current design. The public browser is a demonstration environment.
- Nine i18n layers are present, plus session-specific English and Arabic UI in the new intake. The starting revision had no checked-in test suite or package manifest. Static HTML, CSS, JavaScript and texture files used for local verification were checked against the GitHub blob IDs for the starting revision.
- A targeted working-tree scan checked for common GitHub, Anthropic and AWS credential prefixes and private-key headers. It found no matches in HTML and JavaScript. This check did not audit Git history, the V10 ZIP, or image rights. The existing demo staff PIN is public by design. It is neither a security boundary nor authorization to approve manufacturing.

## Verification commands

```sh
find js -name '*.js' -exec node --check {} \;
node --check tests/v11-browser.cjs
python3 -m py_compile showroom/server.py tests/showroom_test.py
python3 -m unittest discover -s tests -p '*_test.py'
python3 -m http.server 3000 --bind 0.0.0.0
# In another terminal. Use the installed Playwright package or set PLAYWRIGHT_MODULE.
CHROMIUM_PATH=/usr/bin/chromium node tests/v11-browser.cjs
```

The syntax checks, one Python relay test, and Chromium suite passed. Chromium created designs in desktop (1366 × 1024), tablet portrait (768 × 1024) and mobile (390 × 844) viewports. The bilingual conversation also ran at 1024 × 768. The suite verified cabinet width changes update the estimate, saved projects reopen at the same estimate, the JSON file downloads with correct measurements, and the studio switches to Arabic RTL without horizontal overflow in the tested viewport.

The exact English conversation and a Jordanian Arabic variation ran against the actual guided engine in Chromium. The original English baseline dropped walnut on both turns. V11 retained the walnut veneer, freestanding island and 7,000 JOD budget in both languages. The countertop revision reduced the illustrative estimate from 8,719 to 8,144 JOD. The engine accurately reports the remaining 1,144 JOD difference. The mentioned 1,088 JOD is a customer-reported overage and does not replace the target. For this room and the selected finish alternatives, the revised design remains over budget.

The local relay HTTP test substitutes a mock Ollama response. The test checks browser configuration, missing-model status, rejection of foreign-origin and malformed requests, and valid relay routing. It makes no inference-quality claim.

## Supplier catalogue

| Source checked on 2026-12-11 | Verified from the manufacturer page | Pending for a production specification |
| --- | --- | --- |
| [Emilgroup Level Marmi](https://www.emilgroup.com/collections/brand/level/level-marmi/) | Calacatta is listed in the Level Marmi collection. | Product-specific code, finish, dimensions, thickness, fabrication and maintenance limits. Collection-wide sizes were excluded from the individual record. |
| [Quartzforms Forest Taj](https://www.quartzforms.com/en/surfaces/forest-taj/) | Taj 4030, beige/brown/white diffuse veining, polished and matt finishes, 3200 × 1550 mm, 20 and 30 mm. The official page links a technical datasheet. | Datasheet limitations, maintenance and application review for the selected finish and thickness. |
| [FINSA SuperPan](https://www.finsa.com/en/fg/superpan) | Board family with a wood-particle core and wood-fibre exterior. The family lists furniture, kitchens and wardrobes among its applications. | Select a grade and SKU, then verify application-specific dimensions, thickness, exposure limits and care. |

All three references are unquoted and await ELKA availability and approval. No supplier images or prices were imported. Generic illustration materials drive rendering, pricing and engineering. The catalogue links them for reference only. Validation reports partial specifications and detects duplicate IDs, broken concept references, missing sources and unsupported applications. It does not approve a material for procurement or production.

## Local showroom assistant

Start the loopback relay with `python3 showroom/server.py`. On that same computer, open `http://127.0.0.1:8765/`. Configure `ELKA_OLLAMA_MODEL` to an installed, tool-capable Ollama model; the default is `qwen3:8b`. The relay activates the existing local assistant only when the model is listed by Ollama. The public static runtime never enables this relay and contains no model credentials. Genuine inference, hardware performance and Windows deployment were not exercised. The minimal relay does not replace the existing private storage/authentication backend. It uses browser storage locally and does not authorize staff workflow.

## Manufacturing and release

The bridge exports the existing neutral JSON and CSV schema in millimetres. The JSON adds measurement status and approval-stage status without exporting approver identities. Empty, invalid and unused catalogue mappings are reported. Automated tests compare the handoff and live project revision and confirm that public demonstration sign-in cannot sign off on site measurements. The handoff remains preliminary.

Requests to the [Hexagon product page](https://hexagon.com/products/cabinet-vision) and [CABINET VISION site](https://www.cabinetvision.com/) returned HTTP 403 here. Native integration is unverified. Verify the factory installation version, modules, import schema, catalogue and construction mappings, then compare imported assemblies with the source revision on the actual installation. No Blender export or production CNC integration was delivered.

## Open work

- Architectural quality and performance tuning of the renderer, editable 3D for additional furniture categories and per-module material and hardware editing remain open. The homepage example uses the existing editable kitchen renderer.
- The intake captures up to one door and one window. The existing room and studio edit paths support further refinement. Customer-measured dimensions still require site confirmation.
- A full keyboard and accessibility audit, physical iPad Safari testing, microphone testing and testing with genuine AI providers remain open. Browser viewport testing does not verify the physical iPad experience.
- The public project and review flow can save locally. Customer-data custody and reliable professional-review submission require a verified private service. Manufacturing approval and release likewise require a verified private backend and the factory workflow.

## Changed files

| Path | Change |
| --- | --- |
| `index.html` | Registers the intake and supplier catalogue in the static script order. |
| `css/v9.css` | Styles intake fields, accessible floor-plan choices, concept hero, workspace split and cabinet inspector title. |
| `js/app.js` | Handles a browser-storage showroom configuration, checks width edits against room collisions, and offers downloadable browser files with a copy option for text. |
| `js/agent.js` | Distinguishes a reported overage from a target budget, retains walnut alongside cream, records household needs and allows the guided planner to own its budget pass. |
| `js/agent7.js` | Preserves island and walnut constraints during guided budgeting and reports the price impact of constrained revisions. |
| `js/agent9.js` | Validates AI tool arguments, exposes structured requirements and supplier references, and labels assistant modes. |
| `js/cvbridge10.js` | Validates neutral cabinet mappings and exports measurement and approval-stage status. |
| `js/design-start.js` | Adds bilingual category-aware intake, editable dimensions and openings, plan choices, materials and an actual costed concept. |
| `js/discover.js` | Rebuilds the active homepage hero, connects three project entry points and simplifies primary navigation. |
| `js/i18n.js` | Updates composer, target budget, inspector, quote disclaimer and local review request copy. |
| `js/i18n2.js` | Labels the local assistant. |
| `js/i18n3.js` | Updates homepage support text and contextual suggestions. |
| `js/i18n4.js` | Labels Home and My Designs. |
| `js/i18n6.js` | Labels the estimate review action. |
| `js/mfg9.js` | Blocks staff approval and release in browser-only modes. |
| `js/staff.js` | Distinguishes browser-only showroom mode from the authenticated backend. |
| `js/studio.js` | Uses the updated composer placeholder in the working design view. |
| `js/supplier-catalogue.js` | Adds sourced manufacturer records, material reference checks and customer links. |
| `showroom/server.py` | Serves a loopback-only Ollama relay with request validation and model availability. |
| `tests/showroom_test.py` | Verifies the relay HTTP contract with a mocked upstream. |
| `tests/v11-browser.cjs` | Exercises bilingual budget dialogue, catalogue validation, approval restrictions, intake, cabinet sizing, persistence, downloads and RTL. |
| `docs/v11-verification.md` | Records architecture, sources, verification and external dependencies. |
| `docs/v11-before.png`, `docs/v11-after.png` | Chromium homepage screenshots at 1366 × 1024. |
