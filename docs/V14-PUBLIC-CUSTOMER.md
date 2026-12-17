# Public customer AI

V14 starts from the deployed V13 application. It keeps Gemini tools behind the same transaction, engineering validation and confirmation flow. Browser sessions are anonymous and held in memory. The browser obtains a signed 30-minute token before checking the configured model. The customer must still consent before a design conversation is transmitted. The showroom access code remains a separate server-side staff credential.

The public relay uses a SQLite-backed Cloudflare Durable Object to reserve capacity before each Google generation request, including retries. Initial application limits are 40 generations per UTC day across customers and 12 per network per UTC day. A multi-step design can consume several generations. These are ELKA limits. Google or Cloudflare may impose lower limits. A per-session limit, a per-network session issuance limit and a deployment-wide session issuance limit also apply. The origin check prevents ordinary cross-origin browser access. The signed token, persistent counters and hard daily limits bound usage even when a non-browser caller supplies an Origin header. Shared networks may encounter limits together.

## Conversation reliability

The original connection test sends a short prompt without tools. A real design turn can include tool schemas, tool results and signed function calls. The old timeout allowed two provider attempts to outlive the browser deadline. The original request limit could reject later rounds of a valid turn. The relay now fits two bounded attempts within the browser deadline, accepts up to 80 message entries, strips unusable empty nested declarations, and keeps a continuation on the model that issued its tool calls. Status logs contain error categories and counts only. These fixes address reproducible protocol problems. The deployed V13 relay's historical fallback errors have not been verified from private Cloudflare logs.

## Test deployment

Use the isolated Worker manifest in `relay/gemini-worker/wrangler.v14.toml` on a Cloudflare Free plan. Configure the Worker secrets `GEMINI_API_KEY`, `PUBLIC_SESSION_SECRET` (a dedicated high-entropy secret of at least 32 characters) and `ACCESS_CODE` (only for staff). Set the exact review origin in `ALLOWED_ORIGINS` and set `js/ai-config.js` to the resulting Worker URL for that deployment. Keep production on the existing Pages site and Worker until this branch is approved and genuine inference has been exercised. The branch's default relay URL still targets V13, which requires a code. In this configuration a fresh customer receives guided mode with a visible connection status.

Browser tests intercept the relay to exercise anonymous sessions, editable geometry, undo, pricing and simulated English and Arabic conversation. The Worker test runs quota transactions against in-memory SQLite and stubs Google. These results cannot verify Gemini's conversational quality, the deployed Cloudflare binding or Safari microphone behavior. Run representative design turns on the isolated Worker and check physical iPhone and iPad speech and device permissions before approval. Manufacturing remains a neutral handoff pending the factory's installed Cabinet Vision version, modules, import formats and approved mappings.

Hexagon's [Cabinet Vision product overview](https://hexagon.com/products/cabinet-vision) identifies the software family. It does not establish compatibility between ELKA's neutral export and a particular factory installation. The new wardrobe drawer detailing is for visualization. It does not introduce new panel machining or hardware mappings.

## Review evidence

- `node relay/gemini-worker/worker.test.mjs` passed 19 tests with Google replaced by a fixture.
- `python3 -m unittest discover -s tests -p 'test_*.py'` passed 7 tests. The inventory verified all 307 recorded actions, 25 routes and 41 APIs.
- Chromium found no missing local assets across 20 routes at 3 viewport sizes. Separate English and Arabic layout checks found no horizontal overflow on the homepage, studio and saved designs at phone, iPad portrait, iPad landscape and desktop sizes.
- The customer journey verified the 7,000 JOD brief in both languages, cabinet resizing, estimate updates, save/reopen, JSON download and onboarding in all three project categories.
- Simulated English and Arabic voice passed 32 checks, including microphone denial and text fallback. Audio protocol tests disable software WebGL so frame rendering does not distort callback timing.
- The expanded furniture viewport passed entry, Escape and model preservation checks at 393×852, 820×1180 and 1180×820.
- `ELKA_PUBLIC_TEST=1 CHROMIUM_PATH=/usr/bin/chromium python3 tests/v13/gemini_mock.py` passed 45 simulated relay checks, including an expired customer session renewed before the first design action and exact-model continuity for signed tool calls. The protocol suite also passed with `ELKA_TEST_WEBGL=0`.
