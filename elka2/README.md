# ELKA 2.0 — private development milestone 0.1

Clean-slate, dependency-free web application. This directory is isolated from the existing ELKA V15 and production website. It uses a new canonical integer-millimetre model and does not migrate or change any V15 customer projects.

## Implemented
- New editorial showroom and responsive English/Arabic workspace.
- Kitchen, wardrobe, dressing room, bedroom, living room, office and empty-room starters; 13 component types.
- Actual native WebGL editable primitive furniture geometry with orbit, selection, zoom and pan; dimensioned SVG plan; validated placements, manual dimension/position/finish/rotation and deletion, undo/redo across full project model, local save and reopen, JOD estimate and JSON concept export.
- Strict transactional AI proposal adapter and mock-tested consent/voice foundation. **Neither is connected or enabled in this preview.** The UI never silently substitutes scripted AI, calls V15, or asks for credentials. AI requires an isolated eligible free adult-authorized service, server-side secrets, session/consent enforcement and genuine end-to-end verification.
- Pricing rates are explicitly fictional demonstration rules, not ELKA's actual rates; no quote or factory release.
- BOM is a preliminary concept carcass schedule, not construction drawings or a certified Cabinet Vision export. Collision checks cover oriented rectangular footprints and vertical overlap, not door openings, utilities, appliance clearances or structural details.

## Verify
`node --test *.test.mjs`
`CHROMIUM_PATH=/tmp/chromium python3 smoke.py .` (Playwright Chromium); `ELKA_BROWSER=webkit python3 smoke.py .` (WebKit if installed).
Do not add secrets or enable deployment workflows on this branch.

Next: actual editable door and internal partitions, real room openings/obstacles, professional manufacturing rules and approved ELKA pricing; adult-authorized AI and physical Safari testing. Preserve production.

## Concept Studio milestone 0.2
- Original locally generated editorial inspiration image, clearly labeled as non-editable concept imagery.
- Guided project brief: measured room, style, optional budget; deterministic validated comparisons for kitchens, wardrobes and bedrooms, not AI-generated. Actual layout topology, real model preview and demo estimates; impossible room returns no proposal.
- Dynamic advisory design review: actual four island aisle distances, vertical gaps, budget discrepancy, and explicitly unverified site openings/services/door swing/manufacturing. This is not regulatory compliance. Measured obstacle review is a pure engine helper; site obstacle entry/persistence is not enabled yet.
- More detailed native WebGL concept meshes, procedural wood and stone finishes, practical detail and improved camera. All pieces remain editable in the canonical model. New geometry is conceptual, not exact manufacturing assembly.
- Improved localized accessible controls, keyboard-selectable plan, quick position search, continue-current-project link, unsaved replacement prompt, budget saved with the guided concept.
- Tests: `node --test *.test.mjs`, `python3 smoke.py .`, `python3 guided-smoke.py .`.
- Reference research: Zawia's public workflow inspired the guided requirements/option review structure (https://zawia.ai/). No content, branding or assets copied. The hero is original design inspiration generated for ELKA, not an installed project or a live editable model.

## Furniture Atelier milestone 0.3
- A complete collection-first homepage and eight showroom starter categories (seven furnished designs plus empty custom room); living room editorial concept and kitchen inspiration distinctly marked AI-generated and non-editable.
- Guided measured options for kitchen, wardrobe, bedroom, living, dining, office and dressing rooms. Every option uses true canonical dimensions and model-based pricing; actual render snapshot before choosing, secondary measured 2D plan, no live provider.
- Rendered previews are the very same editable model, from the native WebGL renderer (with Canvas2D fallback); full-screen local perspective, front and top concept render views from exact geometry, with explicit edit handoff. Studio presentation preserves project and revision history. Render snapshots use bounded dimensions and dispose temporary contexts; no substitute AI images or external API.
- New sofa, lounge chair, dining chair, dining table and coffee table editable component shapes with demonstration rates and assembly-required manufacturing warnings, no fabricated panel designs for upholstery or tables. 18 component types.
- Rendering is a conceptual 3D visualization, not photorealistic product photography or a factory-approved drawing. Further material fidelity, interior room camera, actual construction interiors, doors/hardware, room openings, pricing approval and genuine adult-authorized AI remain in development.
- Test: `node --test *.test.mjs`; `python3 rendered-options-smoke.py .`; baseline and guided suites also remain supported.

## Render Studio milestone 0.4
- Higher-fidelity actual model rendering using locally vendored [Three.js r180](https://github.com/mrdoob/three.js/tree/r180) (MIT license preserved in vendor/THREE-LICENSE.txt): MeshStandardMaterial PBR shading, procedural wood/stone/fabric maps, actual cast shadows, warm key/fill illumination, native WebGL2 when supported. No external CDN, model calls, or paid rendering.
- Human-scale room view aims from a clear edge toward actual editable pieces; ceiling uses measured room height. Full-model perspective, exact orthographic front and overhead views. Detail and Quick resolutions. The fallback uses actual native model cutaway (labeled; room view explicitly unavailable if fallback), never a fabricated photograph.
- Large render-first gallery and comparisons; expandable measured 2D plans; larger iPad design viewport. Real rendering preview, editing remains the authoritative underlying model. Do not describe enhanced render as photoreal.
- Bed geometry now lower sleeping surface with headboard, full-height wardrobe fronts. Bedding is illustrative staging, not a separate quoted product. TV media cabinet excludes screen. All 18 catalogue types × four rotations remain within their original bounds; model, preliminary BOM and prices unchanged by rendering.
- Offline server-owned AI proposal contract builds strict minimal measured context, opaque aliases, bounded single proposal, price from engine and explicit confirmation, with new multi-turn stale/change/rollback tests; no actual provider enabled. See AI-CONTRACT-NOTES.md.
- Browser regression: pbr-smoke.py exercises real increased-fidelity output and deliberately unavailable WebGL2 fallback; baseline, guided and rendered-options-smoke remain mandatory. Physical iPad hardware performance and photoreal fidelity not yet verified.

- Mobile rendering performance: shared render queue yields between jobs, thumbnail shadow resolution 1024 vs detailed 2048; off-screen showroom cards defer rendering until visible.

- Touch/low-memory devices use honest quick native model thumbnails by default and request enhanced eye-level PBR renders only upon opening the full presentation. This avoids background PBR contention on tablets, preserving meaningful render-before-edit access. Desktop non-touch uses enhanced thumbnails where supported.

## Furniture Workshop milestone 0.5
- Eight supported configurable cabinetry types now share optional, backward-compatible interior data: hinged/open/glass front type, 0–12 shelves, 0–6 drawers, wardrobe-only short/long hanging, fixed 18 mm concept panel thickness. The same validated local box and rail plan is used by native interactive WebGL and PBR. Glass is a visual envelope/frame placeholder, not supplier specification.
- Select a supported cabinet, edit the interior draft and Apply atomically; Inspect inside hides selected fronts for viewing only, including full enhanced presentation when requested. No model/quote/history mutation from inspection. Wardrobe quick presets fill a draft; user explicitly applies. English/Arabic accessibility and labels, undo/redo and saved-project history use the same canonical data.
- Interior fit checks reject impossible storage configurations, preserve exact prior project and derive actual shelf/door panel envelopes, drawer/hanging review flags. Unsupported canopy, sink/island and other furniture retain concept geometry, no fabricated factory details. Configurable base/drawer tops currently represent panel material, not a separately specified worktop; dedicated worktop/appliance model is pending. Drawer box material/hardware and glass/rail dimensions require actual engineering review.
- All original starter demo estimates are unchanged. Explicit options update demonstration rates; not approved ELKA rates. The preliminary export follows actual interior envelopes, not certified production or native Cabinet Vision import.
- Offline AI contract now accepts only the five exact bounded interior config fields for supported types; effective defaults supplied without inventing values. Live AI remains disabled pending secure authorized adult service integration.
- Test: `node --test *.test.mjs`, `python3 interior-smoke.py .`, existing room/guided/PBR regression suites. Physical iPad voice/live AI not claimed.

## Atelier Rooms milestone 0.6
- Optional measured windows and door openings persist inside the same room model. English/Arabic room controls add/edit/remove validated wall offsets, width, sill and height; 2D plan marks actual locations; both 3D render paths cut measured apertures from the room walls. Doors reserve an interior access zone up to 900 mm deep and windows check furniture near the wall within their vertical extent. Geometry, history, save/reopen and concept export share data; room openings do not add furniture charges. Site measurements must be confirmed, and swing, structure, utilities and regulatory checks are not certified.
- Configurable worktops for base, drawer, sink and island components: quartz, laminate and granite at 20/30/40 mm. Slab is part of total height, not extra geometry; worktop and sink cutout are derived from exact model dimensions. The preliminary BOM includes one slab envelope and cutout metadata (not a fabrication template). Legacy quoted defaults remain unchanged. Explicit options are demonstration estimates, not ELKA prices.
- Enhanced local renderer now uses refined material grain and upholstered surfaces, contact and directional shadows, eye-level room lighting and real room apertures; actual model geometry only. Presentation remains editable, with explicit fallback labels, not professional photography.
- Design summary can be spoken on explicit request using only voices reported local by the browser. Stop is available during playback; no microphone/cloud speech/live AI is connected. Local Arabic voice availability depends on the device.
- Testable without provider account or charges. Manual design remains available even if local speech and WebGL2 are unavailable.
- Test: node --test *.test.mjs; worktop-smoke.py and room-features-smoke.py supplement the existing baseline, guided, interior and PBR browser checks.
- Guided proposals now use more differentiated real furniture configurations: adaptive kitchen runs and worktop materials; wardrobe/dressing storage intents (balanced, hanging-and-shelves, drawer-rich) with actual editable interior counts; additional office/bedroom storage and work zones, dining sideboards and living display storage where measurements allow. No invented openings. Strict AI proposal contract supports exact worktop specification and read-only anonymized room-opening context; offline fixtures only.

## Room Collections milestone 0.7
- New V15-inspired luxury editorial showroom experience, with actual full-room collections shown separately from clearly labeled AI-generated inspiration. Complete editable curated layouts for kitchens, bedrooms, wardrobes, dressing rooms, living, dining, home offices and entryways (plus custom empty room). Guided designs use canonical deterministic layout composition, not live AI.
- Expanded catalogue to 28 real editable parametric component types. New: sectional, dresser, vanity, entry console, upholstered bench, glass display, media wall (screen excluded), side table, refrigerator envelope and oven tower. New cabinet interiors use the same exact validated model and editor; category filters and distinct schematic product thumbnails. Sectional collision uses conservative full envelope. Appliance supply explicitly excluded; no zero-price offer. Cabinet-only oven tower and unsupported assemblies flagged for factory review.
- Actual enriched 3D meshes, smooth upholstery, modeled mirror/glass, media-wall compartments, appliance envelopes and a composition-aware eye-level camera. Preview-only room styling (rug, wall finish, pendant, art and minimal decorative accessories) is clearly labeled not editable or priced; toggle it off to show the pure actual furniture model. No fabricated measured windows in customer briefs. Render remains concept visualization, not a photograph.
- More differentiated deterministic proposals, 175 measured-room grid tests, exact oriented clearance and provisional estimate, storage intent and component pricing. Full-room previews hand off the exact editable model, not a substitute image. Site-data and manufacturing limits remain.
- Local English/Arabic speech summaries name actual supported component types, measurement/opening scope and excluded appliance supply; no microphone or live AI connected. No genuine AI claim.
- Tests: node --test *.test.mjs; premium-layout-smoke.py and premium-catalogue-smoke.py, rich-collection-smoke.py, existing baseline/guided/interior/worktop/room/PBR suites. Physical Safari and native Cabinet Vision import remain unverified.
- Fictional curated showroom examples may include a canonically validated sample window (explicitly labeled not the customer's measured room; supply/installation excluded). Measured customer briefs never invent openings. Touch devices keep bounded quick actual-model thumbnails; explicit full-room views use enhanced rendering. An attempted automatic enhanced touch thumbnail proved unstable in WebKit QA and was reverted.
