# Isolated V15 review build

The adult administrator confirmed Workers Free and enabled builds on the test branch on December 22, 2026. Deploy only the isolated `elka-gemini-v15` Worker; never the live relay, production branch or site. No secrets or personal data belong in this repository.

## Quota revision

V15 previously had three shared generation attempts per UTC day, including failures. The V2 review flag raises ELKA’s distinct internal cap to 16 attempts on the same durable UTC counters (no counter reset). The provider's account-wide free allocation remains 10,000 neurons/day, independently enforced by Cloudflare Workers Free. Never enable billing, paid models, or bypass a provider limit. The read-only authenticated usage endpoint labels ELKA’s reservations, not account-wide neurons. Cloudflare account usage can be checked by the adult administrator in its dashboard. All UTC daily counters reset at midnight UTC (03:00 Amman).

GLM-4.7-Flash is primary; Gemma 4 26B is a same-account capacity/model fallback only before a tool continuation. Both are documented as free-plan models and zero-data-retention inference. Shared provider quota never triggers a same-account retry. Model selection remains pinned during an in-progress tool chain, and the browser validates all edits before applying them. Explicit adult consent and private reviewer login remain required. No simulated tests are evidence of live inference.

References: https://developers.cloudflare.com/workers-ai/platform/pricing/ and https://developers.cloudflare.com/changelog/post/2026-07-28-models-require-workers-paid/
