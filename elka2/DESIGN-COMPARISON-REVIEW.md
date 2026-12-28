# ELKA: three measured design directions (private review candidate)
 
This is an offline-verified feature; it has not been deployed or called against a real model.
 
- When explicitly enabled in the GPT studio, one design request asks for exactly three different measured layout topologies, with a recommended first option and up to four scoped refinements per option. The model selects from measured candidates, rather than generating unrestricted geometry. It must not return palette-only duplicates.
- Replacement of existing furniture requires separate explicit scope authorization to propose; actual approval still requires previewing the chosen option. Room changes cannot be combined with this comparison. Insufficient physically distinct candidates are rejected before model quota is consumed.
- Server and client independently validate each alternative. Local geometry, provisional pricing, existing measured openings and normal project protections remain authoritative. Switching cards invalidates the previous preview approval. Discard never changes the design.
- The normal single proposal path, adult consent, private review authentication, quota and worker bindings are unchanged. No provider or paid service is newly enabled.
- Test fixture: a 5000 x 4000 x 2700 mm fictional kitchen. Three distinct editable candidate topologies: island (16 pieces, JOD 5079.15); U-shaped (21, JOD 4287.82); galley (24, JOD 5362.90). Prices are illustrative furniture/worktop estimates, not commercial quotes; exclusions remain visible. The renderer is derived from the actual model, not generated photography. All selection and refinements in this test were scripted, not live inference.
- Reproduce with `node --test elka2/*.test.mjs`, `node elka2/build-ai-review.mjs`, and `CHROMIUM=/path/to/chromium python elka2/portfolio-browser.py` (Playwright installed; browser uses software WebGL). Test-only local requests, no remote service.
- Final offline checks: 822/822 Node tests; 92 packaged modules verified; both English desktop and Arabic mobile Chromium fixture cases passed, with three actual model-derived renders and no external traffic.
