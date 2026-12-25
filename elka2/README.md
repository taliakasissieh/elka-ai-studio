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
