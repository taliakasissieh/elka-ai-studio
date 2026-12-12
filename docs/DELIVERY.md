# ELKA AI Studio V12 review

[Latest visual review and updated preview](SHOWROOM.md)

**Draft for owner review, 12 December 2026.** Additional software spend USD 0. No production merge, cloud billing, native factory acceptance, or live model claim.

[Interactive preview](https://raw.githack.com/taliakasissieh/elka-ai-studio/a3bf9bb82de5b4436de0964f1dcd965f379e5cc3/index.html#welcome) · [Private setup and AI comparison](AI-PROVIDER-DEVELOPMENT.md) · [Inventory](FEATURE_INVENTORY.md)

Choose **Open the page** on the preview host. Use fictional information. This third-party mirror is a static review link, has no availability guarantee and runs the labelled guided mode. Chromium opened the hosted revision and created an editable 3,000 mm wardrobe from “I want a 3 metre wardrobe for long dresses”. The permanent Pages site remains on main.

## Provenance

GitHub main and v12-unified both started at 44610cc. The handover bundle ended at 0e67377, the earlier development bundle at 9e37455 and the complete updated bundle at fdd5ce3. No copy of c1e19b1 was found locally or by GitHub commit lookup. Its intended changes are unknown. The newest verified bundle is the baseline. Git transport accepted reads but had no push credential. GitHub object writes preserved the source tree, excluding compiled Python cache, in a recovery commit. Original local commit identities remain in the bundle.

| GitHub revision | Change |
| --- | --- |
| b614b930aae3f3f63bec4eb64a49327a21b6a06d | Verified V12 recovery |
| d38f9dae2d0015505860d3ee8d67c47f31c3f828 | Windows components, private relay and Blender |
| 0d42b8c504043f6ad4c5b5d3c7039fa624bcf297 | Transactional editor path, design persistence, visuals, bilingual budget and seating |
| a3bf9bb82de5b4436de0964f1dcd965f379e5cc3 | Dimension parsing, browser suites and visual evidence |

## Customer journey

```mermaid
flowchart TD
 A[Welcome] --> B[Describe a room]
 A --> C[Choose category and dimensions]
 B --> D{Provider available?}
 D -->|Yes| E[AI proposal]
 D -->|No| F[Labelled guided mode]
 C --> G[Editable design]
 F --> G
 E --> H{Valid and confirmed?}
 H -->|Yes| G
 H -->|No| B
 G <--> I[3D and manual editing]
 G <--> J[Materials and estimate]
 G --> K[Check engineering]
 K -->|Revise| I
 K --> L[Add or update and save]
 L --> M[Design file and factory review]
 L -->|Reopen| G
```

```mermaid
flowchart TD
 P[Project and furniture model] --> V[WebGL and elevation]
 P --> Q[Estimate and checks]
 P --> D[Design file]
 P --> B[Panel boxes in metres]
 B --> R[Optional Blender render]
 D --> C[Cabinet Vision review package]
 C --> T[Factory mapping and trial]
```

| Finding | Change and limits |
| --- | --- |
| Homepage could bypass the live designer for furniture | Route to the available provider first. Keep category controls and the offline intake. Staff photography takes priority. |
| A spoken-style width could fall back to 2.4 m | Accept metre, millimetre and centimetre variants, Arabic numerals, depth, sliding fronts and additional storage descriptions. Unrecognized or out-of-range measurements can still fall back to defaults. Check the inspector. |
| Arabic overrun mistaken for a budget | Separate “زدت عن ميزانيتي” from a budget declaration. The English and Arabic test design stayed at JOD 6,973 against JOD 7,000. |
| An early successful tool could survive a failed later call | Stage proposals and reject malformed operations and stale drafts. Keep offline guidance separate. |
| Back, reload and reopening could discard context | Preserve editor state and transcript on explicit non-kiosk saves and same-tab reload. No crash-proof synchronization. Clear customer data between showroom visitors. |
| Stool clearance was only a passage check | Report seat count, approximate knee depth and passage separately. [NKBA planning guidance](https://media.nkba.org/uploads/2022/05/Kitchen-Planning-Guidelines.pdf) is advisory. The calculation assumes the current renderer's 60 cm case, rear face and top projection. Verify actual support, overhang and circulation on site. |
| Blender failed on view-transform selection and missing denoiser | Select a supported transform, retry without unavailable denoising, apply physical bevel width, retain furniture camera framing and hinge side for handles. |
| Local optional texture manifest returned 404 | Ship an empty manifest so bundled finishes load without external dependencies. |

## Visual evidence

| Viewport | Before | After |
| --- | --- | --- |
| Desktop | [1440](before-1440.jpg) | [1440](after-1440.jpg) |
| Landscape | [1024](before-1024.jpg) | [1024](after-1024.jpg) |
| Portrait | [768](before-768.jpg) | [768](after-768.jpg) |
| Phone | [390](before-390.jpg) | [390](after-390.jpg) |

No horizontal homepage overflow at those widths. The desktop capture recorded DOM content loaded at 203 ms on the final local run. This is a single observation, not a speed guarantee. No physical iPad or microphone was used. The cover uses the existing ELKA concept artwork “Elka Bespoke Kitchen Retreat” as a local 1122 × 1402 WebP. Confirm publication rights and branding before release. A future replacement brief follows.

> Portrait 1600 × 2000 architectural editorial photograph of a contemporary Amman kitchen. Full-height natural walnut cabinetry with continuous vertical grain, pale honed limestone island, brushed bronze tap and quiet cream plaster. Soft late afternoon daylight from the left. Eye height 1.45 m, 35 mm equivalent lens, corrected verticals, balanced shadows, no text, logos or people. Keep the island and sink in the central 60 percent for responsive crops.

## Test evidence

- All 19 restored browser scripts exited zero after supplying a local image fixture and temporary export folder. Chromium 141 with SwiftShader ran the legacy scripts with paths adapted. These are mixed diagnostic and assertion suites. Some ran before the final edits. Selected suites ran again after changes. No assertion that every interaction on every device passed.
- The editor reported 38 passes, extended V12 checks 28, engineering 49, AI interface and transaction suite 30, design file suite 20. Stand-in providers only. Voice suite exercised controls and consent in a simulated browser.
- The unchanged V11 browser test fails at line 67. It requires a new revision even when the design already fits. The V12 journey asserts the preserved revision and 6,973 JOD estimate, awaits navigation and supports automatic local downloads. It passed English and Arabic turns, Back, kitchen width edit, changed price, save and reopen, JSON download, RTL and all three category forms.
- The lightweight relay passed three unit tests. All 39 Windows package tests passed under Linux Python after web staging. No Windows installation was performed. Browser fixture checks passed creation, batch rollback, invalid data, unknown IDs, unauthorized operation, linked edits, undo, redo, reload, saved chat, 429 recovery and bilingual widths.
- Inventory presence passed for 288 actions, 24 routes and 32 APIs. Translation scan covered 2,852 keys. Legacy same-cabinet comparison found zero differences in 144 cases. Seating checks covered four rotations, peninsula exclusion, a boundary clearance and knee depth. Node category and wardrobe diagnostics executed.
- [Blender 4.3.2 Cycles render](wardrobe-cycles.jpg) used a browser-generated wardrobe passed through the Windows scene validator. Six samples at 1920 × 1080, reduced for this evidence image. Review noise, material accuracy, sliding geometry and camera placement before customer presentation. No kitchen render verified in this run.

### Genuine inference acceptance

**0 of 18 live-model scenarios verified.** No Ollama process, weights or configured cloud credential were available. Model target qwen3:8b. Follow the private setup guide, then record model tag, date, language, geometry before and after, estimate, validation and undo result for each case. These checks remain open even where other tests passed.

| Scenarios | Evidence available without a live model |
| --- | --- |
| 1–3 wardrobe, long dresses retaining drawers, shelves and drawers | Fixture creation and deterministic editor checks. Confirm drawer preservation and practical hanging depth on a real turn. |
| 4–6 move kitchen units, change finishes, meet budget | Manual kitchen coverage and bilingual guided estimate. Verify placement, consent and cost tradeoffs with inference. |
| 7–11 reopen, impossible request, Arabic, indirect language, remembered choices | Save, guided Arabic and geometry checks. Conversational quality remains ungraded. |
| 12–16 outage, malformed response, unknown ID, unauthorized command, undo | Synthetic failure and rollback coverage. Repeat with an actual provider and interrupted requests. |
| 17–18 custom furniture and continuation after manual changes | Category and editor checks. Verify actual reasoning and stale edits. |

### Reproduce

Serve the checkout on port 8765 with a local static server for legacy checks. With Playwright for Python and Node installed, set CHROMIUM_PATH to Chrome. Run python tests/run_legacy.py, python tests/v12/feature_inventory_check.py and node tests/v12/seating_check.js. Then stop the static host, start python showroom/server.py and run python tests/v12/relay_browser.py. Set ELKA_URL to http://127.0.0.1:8765/ for node tests/v12/journey.cjs. Run python -m unittest discover -s tests -p "*.py" from the root. In windows run python build_web.py and python -m unittest discover tests.

## Factory acceptance and remaining work

Use Add or Update before saving. Check the itemized JOD estimate against approved material, hardware, labour, installation and accessory data. Demo values are preliminary. [Quartzforms](https://www.quartzforms.com/en/surfaces/forest-taj/), [Emilgroup](https://www.emilgroup.com/collections/brand/level/level-marmi/) and [FINSA](https://www.finsa.com/en/fg/superpan) remain references. No new technical approval, supplier price, inventory or licence is inferred. Full per-component finishing, every custom subtype, exact appliance and utilities clearances, complete walk-in planning and broad visual parity remain open.

The [Hexagon product description](https://hexagon.com/products/cabinet-vision-design) does not establish a native import path for ELKA. Treat the Design File, intermediate bridge, cabinet mapping and panel data as review material. Confirm installed CABINET VISION edition, build, licensed import or automation modules, vendor-approved schema and example file, units, construction methods, catalogue IDs, material codes, hardware, boring rules and CNC postprocessor. Compare a test cabinet with a known factory job including widths, panels, grain, edging, hinges, machining and cost. Obtain staff sign-off. No native import, machining or automated production is claimed. 2020 Design is optional.

Do not merge before model, factory, accessibility, device, privacy and owner review. No service was purchased.
