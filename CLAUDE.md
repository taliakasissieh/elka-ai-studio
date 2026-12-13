# ELKA AI Studio — instructions for Claude

This is a commercial showroom app. GitHub (`taliakasissieh/elka-ai-studio`) is the single source of truth.
- **Live site:** https://taliakasissieh.github.io/elka-ai-studio/ (GitHub Pages from `main`).
- **Stack:** vanilla JS, no build step. `index.html` loads `js/*.js` in order, with the namespace `window.ELKA` (E).

## Rules

**Releases**
- Never remove or hide a working feature without the owner's approval.
- Before every release, run `python3 tests/v12/feature_inventory_check.py` and update `docs/FEATURE_INVENTORY.md`.
- Work on a branch. Make a backup tag of `main` before merging. Never overwrite newer work: fetch first.

**Honesty with customers**
- Never present scripted replies as AI. Every reply is labelled with its source.
- Never invent prices, specifications, stock or availability. Demonstration values stay labelled.

**Design and manufacturing**
- The wardrobe model (`E.W12`, millimetres) is authoritative. Change it only through `E.W12.apply`, which validates before committing.
- Engineering checks are not a manufacturing approval. Staff approval stays server-only (V11 rule).
- Cabinet Vision: do not claim native compatibility, and keep ORD/ORDx disabled until official specifications or samples are available.

**Cost and confidentiality**
- $0 extra spend.
- No confidential factory data, credentials or internal prices in this public repository.

## Map

| Area | Files |
|---|---|
| Core, state, routes, plan editor | `app.js`, `engine.js` (pricing, layouts), `data.js` |
| 3D renderer (WebGL 1, no library) | `gl3d.js`: per-part groups (`setGroup`), picking (`pickAt`), `showProduct` |
| Assistants | `agent.js` (guided), `agent7.js` (planner), `agent9.js` (genuine AI and tools), `req10.js` (requirements) |
| V12 editor | `kb12.js` (knowledge base), `wardrobe12.js` (model, planner, operations, validation, 3D geometry), `studio12.js` (UI, commands, kitchen 3D panel, AI tools) |
| Manufacturing | `mfg9*.js`, `design10.js` (ELKA Design File), `cv10.js` and `cvbridge10.js` (Cabinet Vision) |
| Text | `i18n*.js`; `i18n12.js` loads last and wins |

## Tests

The Playwright suites live in `tests/v12/` and in the earlier `tests/`. To run them, serve the repository root on port 8765 and use Chrome with `--use-angle=swiftshader`.
