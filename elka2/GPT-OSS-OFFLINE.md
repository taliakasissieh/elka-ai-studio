# GPT-OSS 120B — offline candidate only

Candidate ID: `@cf/openai/gpt-oss-120b`. First requested candidate for a future adult-authorized, no-spend benchmark.

## Evidence and limitation

Cloudflare's [GPT-OSS model page](https://developers.cloudflare.com/workers-ai/models/gpt-oss-120b/) identifies function calling and a 128,000-token context. Its [official announcement](https://developers.cloudflare.com/changelog/post/2025-08-05-openai-open-models/) explicitly describes the Responses API through the Worker binding. The model page nevertheless does not document the exact `tools`, `tool_choice`, `max_output_tokens`, `store`, and parallel tool parameters in its binding schema. Therefore this is a prepared Responses protocol candidate, **not verified live compatibility**. No model has been called. No real free allocation, latency, multi-turn inference quality, retention or billing behavior was tested.

The adapter constructs a single forced custom function (`propose_design`) using the same server-owned proposal schema, requests max 1,800 output tokens, low reasoning, no stored state, no streaming, no parallel tools, and no built-in tools. Explicitly non-strict function mode preserves the existing conditional tool schema; ELKA's own exact validator remains mandatory. A completed result must have exactly one completed named function call with bounded JSON arguments. Unknown tools, prose-only answers, malformed data, truncation, multiple calls or refusals fail closed; reasoning metadata is discarded.

The existing authenticated synthetic handler alone may choose GPT-OSS when `ELKA2_GPT_OSS_OFFLINE_FIXTURE` is the exact string `true` and an injected fixture function exists. **The deployed default handler always rejects GPT-OSS, even when this flag is true.** This flag is test-only, not a deployment setting. No configuration flags were changed. Existing adult approval, consent, Free-plan attestation, same-origin sign-in, daily cap and explicit review/approval remain in force. A synthetic response is labelled fixture and never proves inference.

## Verification

`node --test gpt-oss-responses.test.mjs server.test.mjs`

Tests exercise the genuine server prepare/resolve and proposal approval path with synthetic Responses data: complete kitchen selection, exact canonical estimate, separate finish follow-up, malformed duplicate call, local quota exhaustion, and default-handler GPT exclusion. Unit tests cover exact one custom function and response rejection boundaries. The room geometry and current revision are authoritative.

Future live test requires explicit adult account-owner consent and separately verified Worker Free/no-overage eligibility, documented or authorized empirical exact binding compatibility, then synthetic brief comparison under the current 3/day local cap. Keep live mode unavailable until these are verified. No retries, fallback, provider substitution, new payment method or unrestricted tools.

The optional design-knowledge integration should be server-owned, versioned and bounded. Retrieve only by validated project kind and allowlisted preferences; do not send raw identifiers, customer data or private notes. Include canonical/advisory/management-required distinctions near the system instruction, ahead of the measured context, with source identifiers. Keep the measured context authoritative and apply the existing final serialized wire-payload check before quota reservation. Remove optional knowledge whole if it would exceed the cap; do not remove required geometry, scope or user-request context.

### Integrated offline candidate 0.100
The isolated GPT fixture now consumes room-specific bilingual rules from
`design-knowledge.mjs` as optional server-owned advice. The measured project
and authorization are authoritative, and knowledge is dropped as a whole
before the byte limit if necessary. English kitchen and Arabic wardrobe
fixtures prove exact canonical revision/quote continuity; a large measured
request proves truncation removes optional knowledge without losing required
geometry or the active budget. The public static client can inspect the
curated non-confidential rules, not invoke GPT.
