# ELKA AI Studio V12-dev — release notes

**Branch:** `v12-unified`, built on `main` @ `44610cc` (live V11).
**Backup tag:** `v11-live-backup` → `44610cc`.
**Additional software spend:** $0. No new libraries, CDNs, paid APIs or hosting.

## 1. Unification (V11 + unpublished V10-dev)

The merge was a three-way merge with V9-final as the common base. All V11 features were kept.

**Brought in from V10-dev:**
- `req10.js`: the requirements engine (budget roles, locks, conflict options)
- `design10.js`: the ELKA Design File and package
- `cv10.js`: the CV Bridge mapping manager and converter
- `i18n10.js`: their text
- `voicecmd.js`: in AI modes, view commands no longer override the AI

**Conflicts resolved:**
- `agent.js`: the requirements engine decides budgets; V11's `budgetIntent` is the fallback.
- `agent7.js`: V11's island lock and V10-dev's minimum island size now apply together.
- `index.html`: both sets of scripts load.

**Regressions in V11 that were fixed:**
- **Scripted replies.** V11 had dropped "scripted" from the guided assistant's label. Scripted replies are again labelled "scripted, not AI" (`i18n12.js`, `agent9.js`).
- **"Keep the island".** V11 fixed the island's width whenever the customer mentioned it, so "keep the island … bring the total within 7,000" could not be met. The width is now fixed only for "same size" or "as it is". Otherwise the island is kept and may shrink to the customer's minimum.

## 2. Mandatory budget conversation (unified app, current demonstration prices)

| Turn | English | Arabic |
|---|---|---|
| 1 | Budget 7,000 kept. Walnut fronts. 180 cm island. HPL worktop. **6,973 JOD**, with an explanation of what was reduced and why | Same: **6,973 JOD** |
| 2 ("you exceeded by 1,088") | Budget stays 7,000. The reply says the current design is within budget with 27 JOD to spare, and explains the choices (walnut fronts as asked, 180 cm island, HPL worktop) | Same, in Arabic |

All prices are ELKA demonstration values, not an approved quotation.

## 3. New: interactive furniture editor (wardrobes)

**Model** (`js/wardrobe12.js`):
- One authoritative model in millimetres: overall size, carcass and plinth, doors, and compartments with items (shelf, rail with garment type, drawers, shoe tiers, trouser rack, bag cubbies).
- The planner, editor, AI tools, natural-language commands, validation, the 3D and 2D views and pricing all use this one model.
- Pricing comes through the existing `E.furnitureLines` rules.

**3D view** (`js/gl3d.js`):
- Each door, drawer and cabinet is now its own animated group: hinged doors on their hinge side, sliding panels on two tracks, drawers by runner length.
- Every part can be tapped (ray-picking).
- A side view was added.
- Opening, hiding and camera moves never change the design.

**Editor** (`js/studio12.js`):
- Contextual inspector for each kind of part.
- Drag to move up or down.
- ±1/±5 cm buttons; duplicate, delete, hide, undo, redo.
- Dimension overlay, 2D elevation, "plan it from my clothes".
- Command bar in English and Arabic.
- The earlier configurator's sliders, steppers and toggles are kept and now write into the model.

**Kitchen** (same files):
- Tap a cabinet in 3D to select it.
- Open just that cabinet; nudge 5 cm; hide for inspection; redo.
- Open doors and open drawers are now visible to customers.

**Validation:** every change is made on a copy, validated deterministically, and committed only if it adds no new error. When a change is refused, the customer gets the reason and practical alternatives. The checks are not a manufacturing approval.

## 4. Design knowledge base (`js/kb12.js`, checked 2026-12-11)

Each entry is typed as **typical**, **ergonomic**, **hardware** (valid for the named system only), **engineering** (ELKA must confirm), **assumption** (needs review) or **ELKA rule**. No ELKA rules have been entered yet; staff must enter and approve them.

- **IKEA:** clothes storage planning (hanging lengths; shoe and folded-clothes heights) — https://www.ikea.com/ch/en/rooms/bedroom/how-to/step-by-step-find-your-perfect-clothes-storage-system-pubf9da8ed0/
- **raumplus:** interior wardrobe planning table (garment lengths and rail use) — https://issuu.com/garant-gruppe/docs/raumplus_innenschrankplannung
- **Elfa:** planning guide (rail length per shirt) — https://viewer.ipaper.io/elfa/international-eng/classic-by-elfa-eur/?Page=4
- **Houzz:** walk-in wardrobe measurements (short and long hanging; share of long hanging) — https://www.houzz.com.au/magazine/an-insiders-guide-to-walk-in-wardrobe-measurements-stsetivw-vs~74725564
- **Boston Wardrobes:** design rules (600 mm internal depth; double hanging ≥ 2.1 m) — https://archipro.co.nz/article/wardrobe-design-rules-from-the-experts-boston-wardrobes
- **nobilia:** wardrobe planning (gap to ceiling) — https://www.nobilia.de/en/products/bedroom/wardrobe-planning/
- **Blum:** number of hinges — https://ea.blum.com/en/number-of-hinges/
- **Blum:** LEGRABOX technical manual (internal depth = NL + 3 mm) — https://publications.blum.com/2022/catalogue/en/277/
- **GRASS:** Movement Systems 2026.27, hinges per door — https://mediacenter.grass.eu/Katalog/EN/686/
- **Häfele:** trouser rack; wardrobe lifts (planning references)
- **Composite Panel Association:** shelf span technical bulletin — https://pdf.lowes.com/productdocuments/f8975c59-6745-4684-bcfd-0b8f0d02c2e5/63115881.pdf
- **WOODWEB:** free span of cabinet shelving (trade discussion, marked engineering) — https://woodweb.com/knowledge_base/Free_Span_Limits_of_Cabinet_Shelving.html
- **NKBA:** Kitchen Planning Guidelines (aisles, walkways) — https://kb.nkba.org/uploads/2022/05/Kitchen-Planning-Guidelines.pdf
- **JLC:** island seating clearances — https://www.jlconline.com/?p=38366

## 5. Tests (Linux, Chrome with SwiftShader WebGL — viewport simulation, not a physical iPad)

- **Previous suites:** smoke, flow, flow2, flow3, v3_extra, island_ui, gl2, prog3, v4_flow, v5_voice, v6_flow, v7_conv, v8_visual — all pass.
  - v9_eng: 49/49 (updated for V11's server-only approvals)
  - v9_ai: 30/30
  - v10_design: 20/20
  - Price regression: 144 projects, 0 differences
  - Translation keys: none missing
- **New:** `tests/v12/v12_editor.py` 38/38, covering:
  - every brief command
  - tap-select, door and drawer opening, undo/redo, impossible-geometry refusals
  - plans for suits and shirts, long dresses and abayas, a shared wardrobe and a child's wardrobe
  - Arabic; kitchen tap, open and nudge
  - desktop, iPad landscape, iPad portrait and phone layouts
- **Other new checks:** `tests/v12/wardrobe_engine_check.js` and `tests/v12/feature_inventory_check.py` both pass.
- **Known old failure:** `v3_flow.py` fails on V11 itself. V11 replaced the homepage free-text box (`#h-in`) with entry buttons, and that test still expects the box.

## 6. Second round (continuation brief)

**Priority 1 — customers can find and use the editor.**
- Every key control is a visible button without professional mode: open/close all, views, dimensions, undo/redo, presentation image, finishes, front/interior.
- First-use hints appear over the furniture and kitchen 3D views.
- Editor touch targets are at least 32 px.
- These are tested in `v12_more.py`.

**Priority 2 — kitchen intelligence on the real geometry** (`js/kitchen12.js`):
- **Working zones** are shown on the plan.
- **Island clearance** is measured on every side: work aisle 107 cm, or 122 cm with two cooks; walkway 91 cm (NKBA).
- **Door swings:** the dishwasher, oven and fridge doors and the drawers are projected, and anything they hit is named.
- **Landing space** is checked beside the sink, hob and fridge, along with the dishwasher's distance to the sink and a pots drawer by the hob.
- **Fixes** change the geometry, are re-validated and can be undone. Fixes that keep the price are applied to every new layout automatically; price-changing fixes wait for approval.
- **Layout recommendation** scores the alternative layouts.
- **Entry point:** a "Design check" button in the studio toolbar.
- **AI tools:** `kitchen_review` and `kitchen_fix`.

**Priority 3 — custom furniture.** TV units, desks, bookcases, dressing tables, sideboards, bedside tables, living cabinets, storage and custom pieces now use the parametric editor. Each category has:
- its own construction: legs or plinth, worktop, knee space, external drawers, glass display;
- questions about real use (TV size and devices, monitors and printer, book size and count, jewellery and mirror, crockery and glassware, mattress height);
- its own rules:
  - desk height and knee space (EN 527-1 named; ELKA to confirm the values);
  - book shelf spacing and span;
  - anti-tip fixing for tall free-standing storage (CPSC STURDY, 686 mm).

**Priority 4 — realism with the same geometry:**
- cream melamine interiors and warm interior LED lighting;
- legs, worktops and drawer fronts;
- books, TV and mirror for context;
- a high-quality presentation image (2× supersampling, soft shadows) rendered from the editable model;
- a Blender scene (`elka-blender/1`, the same schema as kitchens) built from `W.panels`;
- every furniture piece saved in the ELKA Design File with its panels.

The kitchen renderer itself is unchanged.

**Priority 5 — UX:**
- The homepage free-text box is back and understands English and Arabic descriptions of furniture.
- The studio toolbar wraps instead of cutting off labels.
- **Material collections rechecked 2026-12-11:**
  - EMIL Level Marmi: Calacatta confirmed, with formats added (12 mm at 1620 × 3240; 6.5 mm at 1600 × 3200).
  - FINSA: SuperPan description confirmed.
  - Quartzforms Forest: the page could not be fetched this session, so V11's record is kept unchanged.

**Priority 6 — genuine AI and voice:**
- Not testable here, so not claimed: no Ollama or Blender is installed in this workspace, there is no microphone, and the Claude inference stand-in is not real inference.
- **Tested:** the Windows server unit tests pass; the V11 showroom relay test passes; the AI tool wiring and labels pass in `v9_ai.py` and `v12_more.py`.
- Editor and kitchen commands are answered by rules and labelled "scripted, not AI".

**Priority 7 — verification:**
- All 19 browser suites pass, including `v3_flow`, the homepage regression that failed before.
- Price regression: 0 differences across 144 projects. Translation keys: none missing.
- Feature inventory: 288 handlers, none lost.
- Mandatory conversation: 6,973 JOD, walnut fronts, 180 cm island, in English and Arabic.

## 6. Not done yet (honest list)

- The GitHub push and pull request: they need the Claude GitHub App to have write access to this repository.
- **Kitchen renderer:** no change to kitchen appliances or lighting this round. Plan overlays of door swings are 2D only.
- **Kitchen seating:** island seating clearance is not modelled, because the plan holds no seat positions.
- **Materials:** Quartzforms Forest still needs re-verification.
- **Not verified:** real Claude or Ollama inference, physical iPad Safari, voice on devices, Windows and Cabinet Vision imports.
