# ELKA AI Studio — feature inventory

**Release:** V13 (Gemini and voice conversation), on top of the published V12.
**Updated:** 2026-12-13

**Machine-checked list:** `docs/feature-inventory.json` records 306 action handlers, 25 routes and 41 core APIs. Run `python3 tests/v12/feature_inventory_check.py` before every release. It fails if any recorded feature has disappeared.

**Policy (from the owner):** every release keeps every working feature unless the owner approves its removal. A missing or inaccessible feature is a regression and must be fixed before deployment.

**Audit result for this release:**
- All 231 action handlers of live V11 are still present.
- All handlers from the V2–V9 backups are also present.
- V12 adds 57 new handlers.

**V13 audit:**
- All 288 V12 handlers, all 24 routes and all 32 APIs are still present.
- V13 adds 18 handlers (`ai13*`, `tk*`), the `#aisetup` route and 9 APIs.
- Nothing was removed.

| V13 feature | Implementation | Devices | Regression test |
|---|---|---|---|
| Gemini as primary genuine AI through a private relay; honest status chip ("Gemini connected" only after the relay verified the key) | `js/gemini13.js`, `relay/gemini-worker`, `windows/server/gemini_provider.py` | D, iP, Ph, W | `tests/v13/gemini_mock.py`, `relay/gemini-worker/worker.test.mjs`, `tests/test_gemini_provider.py` |
| Consent notice before the first Gemini message; phone numbers and e-mail removed before sending | `js/gemini13.js`, relay | D, iP, Ph | `gemini_mock.py` |
| Per-call validation and rollback: refused or malformed tool calls go back to the model with the reason; the design is unchanged | `js/transactions.js` | all | `gemini_mock.py` (scenarios 9, 15, 16) |
| In-app confirmation (Apply / Keep, or a spoken "yes"/"no") before removing units, replacing a layout or a large price increase | `js/transactions.js`, `js/gemini13.js` | all | `gemini_mock.py`, `voice_mock.py` |
| One-tap undo and redo of the last AI change | `js/gemini13.js` (`E.AIUndo`) | all | `gemini_mock.py` (19) |
| `kitchen_edit` (resize, remove, move, swap, add, change type, island seating side), saved-design tools, luggage in wardrobe planning | `js/gemini13.js` | all | `gemini_mock.py` |
| Voice conversation state machine: hands-free turns, interrupt, Stop, microphone mute, sound off, replay, transcript, typing, live-design bar, cleanup on leave | `js/voice13.js`, `js/voice.js` | D, iP (simulated), Ph | `tests/v13/voice_mock.py`, `tests/legacy/v5_voice.py` |
| Compact conversation screen: one status row, no overlapping notice, legible customer messages | `js/gemini13.js`, `css/v13.css` | D, iP, Ph | `gemini_mock.py`, `v9_ai.py` |
| Live 20-scenario self-test against real Gemini (staff) | `js/aitest13.js`, `#aisetup` | D, iP | runs on the owner's device after activation |

## Key customer and staff features

**Device codes used in the table:**
- **D** — desktop browser
- **iP** — iPad Safari (tested only as a simulated viewport in Chrome; never on a physical iPad)
- **Ph** — phone-size viewport
- **W** — Windows showroom server

| Feature | Implementation | Devices | What it does now | Regression test | Known limitations |
|---|---|---|---|---|---|
| Kitchen 2D plan: tap to select, drag to move with snapping | `js/app.js` (`bindPlan`, `snap`) | D, iP, Ph | Moving a cabinet updates the project modules; the run is reassigned on release | `flow*.py`, `island_ui.py` | Collision is checked by `E.validate`; there is no hard block while dragging |
| Kitchen cabinet: width, rotate, duplicate, delete, arrow moves | `js/app.js` (`ks` panel), `js/ui*.js` | D, iP, Ph | V11 panel "Customize selected cabinet" | `flow.py`, `v4_flow.py` | — |
| **Kitchen 3D: tap a cabinet to select it** (V12) | `js/gl3d.js` (picks), `js/studio12.js` (`kPanel`) | D, iP | Tapping in 3D selects the same cabinet as the plan; a floating panel opens | `tests/v12/v12_editor.py` | — |
| **Kitchen 3D: open just this cabinet** (V12) | `js/gl3d.js` (per-module groups) | D, iP | Animates that cabinet's doors and drawers only; inspection state only | `v12_editor.py` | Hinge angle is a visual ~92°, not a specific hinge's opening angle |
| Kitchen 3D: open all doors / open all drawers | `js/gl3d.js` (`open`), `js/studio.js` | D, iP | Now visible to customers (before, only in professional mode) | `v12_editor.py` | — |
| **Kitchen: nudge 5 cm, hide for inspection, redo** (V12) | `js/studio12.js` | D, iP | Precise moves, temporary hiding, undo and redo | `v12_editor.py` | Hidden cabinets are kept for the session only |
| 3D views: fit, front, side (V12), top, eye level, walk, reset | `js/gl3d.js` (`preset`) | D, iP | Orbit, pinch zoom, double-tap fit, camera presets | `gl2.py`, `v12_editor.py` | — |
| **Wardrobe 3D editor** (V12) | `js/wardrobe12.js`, `js/studio12.js` | D, iP, Ph | Tap to select any shelf, rail, drawer, door or compartment; contextual inspector | `v12_editor.py` | Covers wardrobes only. TV units, desks and other furniture still use the earlier configurator |
| **Wardrobe: hinged and sliding door animation** (V12) | `js/gl3d.js` (vertex modes 1, −1 and 5, per-part groups) | D, iP | Each door opens on its own hinge side; sliding panels run on two tracks | `v12_editor.py` | Hinge side alternates by default and can be changed per compartment |
| **Wardrobe: drawers extend to the runner length** (V12) | `wardrobe12.js` + `kb12.js` (`drawerNL`) | D, iP | Travel follows the Blum LEGRABOX nominal length that fits the inner depth | `v12_editor.py` | Runner choice is a planning guide; the hardware is not ordered |
| **Wardrobe: drag a selected part up or down** (V12) | `studio12.js` (`dragStart`) | D, iP | The move is validated on release; impossible moves are refused | manual + `v12_editor.py` (moves) | Sections move with ◀ ▶, not by dragging |
| **Wardrobe: precise editing** (V12) | `studio12.js` inspector | D, iP, Ph | Height from floor; space above and below; ±1/±5 cm buttons; widths; drawer count and height; shelf thickness; rail garment type | `v12_editor.py` | — |
| **Wardrobe: duplicate, delete, hide, undo, redo** (V12) | `studio12.js` | D, iP, Ph | Every change goes through `W.apply`, so it is validated and can be undone | `v12_editor.py` | — |
| **Wardrobe: plan from my clothes** (V12) | `W.plan` in `wardrobe12.js` | D, iP, Ph | Profiles for one adult, a child or two people sharing, built from garment counts, shoes, bags, folded clothes and accessories | `v12_editor.py` | Planner rules are ELKA's; values come from the knowledge base |
| **Wardrobe: natural-language commands, English and Arabic** (V12) | `E.W12UI.command` | D, iP, Ph | Every command in the brief performs a real model change, or explains why it can't | `v12_editor.py` | Jordanian Arabic covers common verbs only |
| **Engineering validation** (V12) | `W.validate` | all | Checks overlaps, garment drop, rail clearance, shelf span, depth for hangers, door width and proportion, drawer runners, reach and ceiling | `wardrobe_engine_check.js`, `v12_editor.py` | Not a manufacturing approval; values are typed by their source |
| **Design knowledge base** (V12) | `js/kb12.js` | all | Source-referenced entries, each typed as typical, ergonomic, hardware, engineering, assumption or ELKA rule | `feature_inventory_check.py` | No ELKA-approved rules have been entered yet |
| Wardrobe 2D elevation (V12) and earlier quick controls | `studio12.js` (`elevSVG`), app.js controls | D, iP, Ph | Size sliders, steppers, door chips and LED toggle are kept and now write into the model | `flow.py` | — |
| **Kitchen professional design check** (V12) | `js/kitchen12.js` | D, iP | Working zones, island clearance on every side (NKBA values), appliance and drawer door swings, landing space, dishwasher–sink distance, pots drawer by the hob, corner storage | `tests/v12/v12_more.py` | Door swing depths are typical sizes, not the chosen appliance models |
| **Kitchen fixes and layout recommendation** (V12) | `js/kitchen12.js` | D, iP | One tap moves or resizes the island, puts the dishwasher next to the sink, gives the hob landing space or adds a pots drawer. Every fix is re-validated and can be undone. Fixes that keep the price are applied to new layouts automatically; price-changing fixes wait for approval | `v12_more.py`; price regression (0 differences) | — |
| **Furniture categories on the editor** (V12) | `js/wardrobe12.js` (`CAT`, `planCat`) | D, iP, Ph | TV unit, desk, bookcase, dressing table, sideboard, bedside, living cabinet, storage, custom: legs or plinth, worktops, knee space, external drawers, glass display, books/TV/mirror visuals, category questions and rules | `v12_more.py`, `category_engine_check.js` | Category pricing uses the existing ELKA furniture rules (demonstration values) |
| **Homepage free text** (V12, restored) | `js/discover.js`, `E.W12UI.fromText` | D, iP, Ph | A described piece of furniture opens as a planned, editable design; kitchens go to the studio and assistant | `v3_flow.py`, `v12_more.py` | Text understanding is rule-based (labelled scripted) unless genuine AI is on |
| **Presentation image and Blender scene for furniture** (V12) | `gl3d.js` (`still`), `W.blenderScene` | D, iP; W (Blender) | High-quality render of the editable model; Blender scene (`elka-blender/1`) built from the same panels | `v12_more.py` | Blender itself was not run here |
| **Furniture in the ELKA Design File** (V12) | `studio12.js` (wraps `E.Design.build`), `W.panels` | all | Each furniture piece is saved with its model, panels in mm and its checks; reopening rebuilds it identically | `v12_more.py`, `v10_design.py` | — |
| Requirements engine: budget roles and locks (V10-dev) | `js/req10.js` | all | "Over by 1,088" is never read as a budget; locked materials are kept | `v9_ai.py`, mandatory conversation | — |
| Budget revision keeps the island at a smaller size (V12) | `js/agent7.js` | all | Mandatory conversation result: 6,973 JOD, walnut, 180 cm island, in English and Arabic | `reference/v10-repro/v12_mandatory_conversation.py` | Prices are demonstration values |
| Genuine AI with honest labels | `js/agent9.js`, `i18n12.js` | D, iP; W (Ollama) | Claude inside the Claude app after consent, or the local model on Windows; scripted replies are labelled "scripted, not AI" | `v9_ai.py` | Real inference has not been verified in this environment |
| ELKA Design File and package (V10-dev) | `js/design10.js` | all | Versioned `elka-design/1.0`; ZIP package; round trip | `v10_design.py` | — |
| Cabinet Vision bridge and mapping manager (V10-dev + V11) | `js/cv10.js`, `js/cvbridge10.js` | D, W | CSV order and worksheet, staged tests, staff mappings | `v10_design.py` | ORD and ORDx are disabled until official specifications or samples are available |
| Manufacturing model, cut lists, approvals (V9; V11 server-only approvals) | `js/mfg9.js`, `js/mfg9ui.js` | D, W | Staff approvals require a real server login; the demo PIN cannot approve | `v9_eng.py` | — |
| Design-start intake and supplier catalogue (V11) | `js/design-start.js`, `js/supplier-catalogue.js` | all | Explicit dimensions and categories; manufacturer data kept separate from ELKA stock and prices | `tests/v11-browser.cjs` | — |
| Voice input and spoken replies | `js/voice*.js` | D, iP | Microphone and text-to-speech where the browser supports them | `v5_voice.py` | Not verified on a physical iPad |

### December review

The baseline still covers 288 handlers, 24 routes and 32 API names. This is a presence check. Runtime evidence and limits are in [Delivery](DELIVERY.md). New internal entry points include beginProposal, moveModule and Agent.liveSend. The relay exposes position_module and inspect_storage in addition to the inherited design tools. The cabinet revision now includes project furniture. Older approvals may require review after opening a furnished project.
