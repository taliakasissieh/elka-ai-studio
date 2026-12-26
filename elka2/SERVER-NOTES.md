# ELKA 2.0 genuine AI designer — separate private Worker preparation

**NOT ACTIVATED OR DEPLOYED.** The current public/manual preview stays offline AI.
All tests are local fixtures; no credential, live provider request, Cloudflare change,
account purchase, production migration or V15 modification was made.

## Adult-authorized setup (only after separate owner approval)

Cloudflare's current [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)
lists a shared 10,000 Neurons/day allocation on Workers Free; beyond that the Free
plan fails rather than bills. Confirm the account actually remains Workers Free
(no payment method, paid Workers, AI Gateway credits or account upgrade). Do not
treat a code flag as proof of billing state. Use the same existing account only
if its adult account owner expressly authorizes the isolated test. The legacy
V15 private site and the new ELKA2 worker must not share passwords or sessions.

The official [free model announcement](https://developers.cloudflare.com/changelog/post/2026-07-28-models-require-workers-paid/)
lists GLM 4.7 Flash and Gemma 4 26B as Free options; the current pricing page
continues to distinguish paid-only models. Recheck eligibility immediately before
activation. Neither a larger paid model nor a fallback provider is enabled.
The [current terms](https://www.cloudflare.com/terms/) announce new terms effective
January 15, 2027, and the [age-threshold update](https://blog.cloudflare.com/terms-and-privacy-policy-update/)
changes the minimum from 18 to 16 subject to local law. Ineligible users cannot
operate this cloud account/service. The eligible adult account
owner, must personally authorize the account configuration, keep the review password
private, sign in himself, and personally approve the online AI consent notice.
Do not relay credentials to ineligible users or grant them the adult session. This
is not a workaround for age restrictions.

After approval, configure a **new private staging Worker**, for example
`elka2-review.<account-subdomain>.workers.dev`, not the V15 Worker or public production.
The module itself refuses hosts other than an exact configured ELKA2 review workers.dev
origin. Proposed isolated bindings (not created):
- `ELKA2_REVIEW_ORIGIN`: exact new HTTPS origin, no path.
- `ELKA2_ADULT_APPROVED`, `ELKA2_FREE_PROVIDER_ENABLED`,
  `ELKA2_FREE_PLAN_CONFIRMED`: all must explicitly be `true` after adult verifies
  permission and Free billing. Defaults are fail-closed; turn off to disable.
- `ELKA2_MODEL`: exactly `@cf/zai-org/glm-4.7-flash` or
  `@cf/google/gemma-4-26b-a4b-it` (no automatic fallback). The optional
  `@cf/qwen/qwen3.8-27b` model is allowed only with separate explicit
  `ELKA2_QWEN_BENCHMARK_APPROVED=true` after adult account-owner approval and
  Free eligibility confirmation; defaults false and fixed reasoning effort low.
  See [AI-MODEL-BENCHMARK.md](AI-MODEL-BENCHMARK.md) for model/fixture details.
- distinct secrets `ELKA2_REVIEW_PASSWORD` and `ELKA2_SESSION_SECRET`, each
  generated high-entropy 32–512 chars; only adult account owner sets them in the
  Worker secret UI. No secret goes into GitHub, browser storage, or chat.
- AI binding `ELKA2_AI`; separate SQLite Durable Object binding
  `ELKA2_QUOTA` class `ELKA2Quota` and unique migration tag; separate native
  Workers rate limiter binding `ELKA2_RATE_LIMITER` (e.g. 6/minute).
- serve private staging UI and API from the same origin; no CORS/public endpoint
  and no alternative preview/version hostname. The server module serves the native password login and gates every static asset before fetching the isolated asset binding. Build only the explicit browser asset allowlist with the provided local builder; source/test files and credentials are not included.

## Endpoint contract

All POSTs require exact same Origin and JSON; all authenticated requests require
the signed 30-minute Secure/HttpOnly/SameSite=Strict cookie. The login is rate
limited persistently and with native rate limiting. Explicit adult consent is
signed into the session cookie with the existing expiry (does not extend it).
Logout clears the cookie and revokes its session in the Durable Object. Password
or signing secret rotation invalidates all cookies. No browser storage of credentials.

- `GET /` without Origin shows the native adult login when unauthenticated; protected static assets always require an active signed adult cookie. `POST /review/login` JSON `{password}` or native password form → adult-authenticated session cookie; native login redirects to protected `GET /review/consent`.
- `GET /api/elka2/status` → `{enabled,adultAuthenticated,consented,source,model,remaining,resetAt,requestId}`.
  Enables UI only for the authenticated adult, not proof of a completed model response.
  GET requires exact Origin, same-origin Fetch Metadata, or an exact same-origin Referer only when both are absent. Direct document navigation without Origin is permitted only on protected static routes; physical Safari still needs adult-approved testing.
- `GET /review/consent` is a protected bilingual notice and explicit native form. Its POST accepts only the fixed consent version and affirmative button, with exact same-origin Origin and existing adult authentication; 303 back to the studio. No consent is set on navigation or login. The reviewer may continue manually via the root link without enabling AI. `POST /api/elka2/consent` body `{approved:true,consent:"elka2-cloud-v1"}`.
  Put a clear bilingual notice before the affirmative action: synthetic demonstration
  prompt and geometry go to Cloudflare Workers AI; no customer projects, private
  names, official prices or identifying details. Only Dad consents personally.
- `POST /api/elka2/proposal` body:
  `{project,baseRevision:projectRevision(project),prompt,priorRequests?:string[],scope:{allowRoomChange:false,allowRemove:false},demoOnly:true,designContext?:{budgetJOD?:number,selectedComponentIndex?:integer},clarificationContext?:{request:string,question:string}}`.
  Only scope explicitly authorized by the adult reviewer UI may set true. All proposals
  still require separate approve action in the editor. Prior requests are at most four,
  user-provided untrusted design context, not replayable actions or authoritative tool
  transcripts; current accepted geometry is authoritative. Do not send PII. Prompt
  and known email/phone redaction are defense in depth, not a guarantee of anonymity.
- `POST /review/logout` JSON `{}` or the protected native sign-out form `logout=1` clears the cookie and persistently revokes the session. Native form redirects to the login root.

The proposal route rejects extra keys, client-supplied tools, model/provider routes,
mistyped fields, stale exact project revisions, invalid model geometry, non-demo
flags and oversized requests/payloads before generation reservation. It constructs
the sole server-owned proposalContract tool with real catalogue dimensions,
interior/worktop options, measured openings, opaque component IDs, and no private
project name or ID in provider context. Payload max 48 KB; bounded completion 1800
tokens; one generation with a 45 s deadline. No automatic retry or fallback. Daily
ledger hard cap three reserved requests across this isolated worker; visitor/day
cap three and signed session/minute cap two. Failed attempts and timeouts retain
their reservation. UTC day resets; the account's Workers AI neuron quota is shared
with any other authorized service and may exhaust earlier. Usage/status checks do
not invoke or reserve any generation.

The real provider binding executes `env.ELKA2_AI.run(model,payload)` only after all
preconditions and reservation. Only a complete structured proposal can be returned.
Known free provider quota/capacity/timeout/refusal/malformed errors are sanitized;
provider body, exception text, prompt and key are never returned or logged.
Test injection always labels source `fixture`; the default handler has no fixture.
A model may return one bounded clarification question instead of an edit when essential ambiguity prevents a safe proposal. It is not a general read-only conversational answer service; unsupported non-editing requests must not produce scripted advice or invented designs.

A valid result is `{source,model,proposal,review,requestId,remaining,resetAt}`.
The signed-in UI must render only actual validated editable candidate geometry and
its deterministic provisional estimate, not a generated image replacing the model.
It must display `source` accurately and never label fixtures or manual edits as AI.
The server does **not** change any project. The browser must call
`validateProposal(currentProject,proposal)` again and display preview/diff,
real quote, exact revision, and explicit Apply/Reject; then call
`approveProposal(currentProject,proposal,review)` immediately before updating
local state and adding undo history. A stale or changed candidate/price cannot apply.

## Offline checks and remaining gates

Run `node --test server.test.mjs` alongside model/AI tests. SQLite fixture verifies
separate authenticated scope, explicit consent, revoked session replay rejection,
server-owned tools and redacted context, exact real model validation and price, no
reservation for bad/stale requests, two-per-minute and three-per-UTC-day caps,
failed attempt accounting and disabled billing/approval/model/binding states.
No model calls are made, including in tests; the provider is an injected fixture.

Before any actual deployment: independent security review; verify private asset wrapper and native login on Safari; verify new Worker build dry-run, exact allowed origin,
required bindings/secrets in adult administrator account, Free billing and
eligibility; obtain Dad's explicit permission. Only Dad can run an actual
synthetic live test after consent. Real model latency, quality, provider billing
configuration and physical Safari authentication are unverified. Production and
V15 must stay unchanged.

## Local build artifacts
Copy worker-entry.mjs, server.mjs, server.test.mjs, build-ai-review.mjs and wrangler.elka2-review.toml.example beside ELKA2 source. Run only node build-ai-review.mjs locally to build the explicit static allowlist. The example configuration has all three enable/authorization flags and the separate Qwen benchmark flag false, isolated Worker/bindings, run_worker_first=true and preview_urls=false. No command in this workflow deploys or configures accounts.

## Internal compute isolation (SQLite Durable Object)

The example now requires a separate `ELKA2_PLANNER` binding to
`ELKA2Planner`, created by its own `elka2-review-planner-1` SQLite migration.
The public Worker still owns exact-origin authentication, adult consent,
rate checks, the hard daily generation ledger and the single provider call.
It does not perform geometry search or canonical full-project validation
itself. The internal object executes `/prepare` before any generation
reservation, returning only the exact-revision server-owned schema and
context. After the one provider attempt, it independently recomputes the
contract and resolves the exact structured proposal, including its measured
layout macro if selected. Worker validates the returned revision/shape/scope
before returning the proposal. A missing binding or internal failure fails
closed; a preparation failure uses no generation quota, while a resolution
failure after inference retains that attempt's reservation. No retries or
fallback model.

This is an internal namespace binding, not a public HTTP route. The object
uses no SQL/storage calls, persistent records, in-memory cross-request
contract cache, provider binding, secrets, prompts, session cookie or
external network requests. Only the synthetic design snapshot and scope,
plus the structured model output during resolution, are processed. The
project's real estimate is recalculated and the browser separately revalidates
the exact transaction before explicit approval. Internal payload/response
limits and errors are bounded. The isolated Worker and object must remain
on Workers Free; do not upgrade plans or enable paid usage.

Official Cloudflare references, checked 2026-12-25:

- [Workers limits](https://developers.cloudflare.com/workers/platform/limits/):
  Free HTTP Worker CPU 10 ms, 50 subrequests/request; offloading expensive
  computation to Durable Objects is a documented architecture.
- [Durable Objects limits](https://developers.cloudflare.com/durable-objects/platform/limits/):
  SQLite-backed objects are available on Free, with a default 30 seconds
  CPU per invocation.
- [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/):
  Free includes 100,000 requests/day and 13,000 GB-seconds/day, resets at
  UTC midnight, and operations may fail if any account free limit is used.
  Existing ELKA2 generation cap remains three attempts/day, with at most
  two planner subrequests per successful provider attempt (preflight failures
  can consume only a bounded internal request). This new namespace stores
  no application data. Account limits are shared, not a guarantee of availability.

Actual Cloudflare free-runtime CPU, deployment and adult-authenticated model
execution remain unverified. Local tests instantiate the actual internal DO
class via a namespace fixture and demonstrate pre/post generation failure
accounting and statelessness; they are not live inference or deployment proof.

The Wrangler entry point is `worker-entry.mjs`, exporting only the default
fetch handler and the two Durable Object classes. `server.mjs` intentionally
retains test-only helpers and protocol constants for offline unit tests.
Exporting a non-handler constant such as `CONSENT` directly from the deployed
module caused workerd startup to fail; the thin entry prevents that invalid
runtime export while preserving test imports.

### 0.11 local Worker runtime verification (no provider or account access)

Wrangler 4.177.0 dry-run bundled the corrected entry point and both SQLite Durable Object bindings with all activation flags false. The earlier actual workerd launch failed because its module namespace included the exported `CONSENT` protocol constant; the runtime entry now exposes only valid handlers/classes. `worker-runtime-smoke.mjs` starts the exact dry-run bundle in local Miniflare 5.20261217.1/workerd, verifies the disabled API returns 503, invokes the internal Planner with a synthetic tool result, revalidates/approves the actual 8-component bedroom, checks stale/direct invalid routes, then exercises the actual SQLite daily quota and revocation ledger. No remote deployment, provider request, real credential, customer data or paid resource is used.

## Active target, visual focus, and genuine clarification (v0.12)

The optional `designContext` object has exactly one or both of
`budgetJOD` (finite positive number up to 1,000,000 JOD) and
`selectedComponentIndex` (zero-based whole index in the exact revision).
The private service never accepts extra component identity or arbitrary
metadata as focus. The server derives the opaque `component-N` alias
and exact provisional priced-scope budget gap from the canonical model;
candidate gaps use the labeled warm-palette reference subtotal. The
selection is contextual focus, not edit authority or an implicit lock.
The approved result is still calculated from the actual proposed model,
and appliance/site exclusions are not part of the priced-scope target.

The sole structured model tool can return
`{edits:[],explanation:"",clarification:"One question?"}` instead of a
proposal when a necessary requirement is missing. The question is a single
plain bounded English/Arabic question (8–300 characters), no links, contact
details, currency quote, completion or approval claims. It cannot coexist
with operations, layout replacement, or an explanation. Success response
is `{source,model,clarification:{question},requestId,remaining,resetAt}`
with no proposal or review and makes no project change. A clarification
consumes one ordinary provider attempt; invalid mixed output fails closed
as an invalid response, not a scripted fallback.

The next request can carry `clarificationContext:{request,question}`
(one unresolved exchange only; request up to 800 chars, question up to 300).
It is validated/redacted and given to the model as untrusted context separate
from the applied-request history. The latest answer is interpreted in this
context, but old text cannot grant new scope, apply an edit or override the
current snapshot. The browser clears pending clarification on design/focus
change or successful proposal. No conversation/project data is stored
server-side.

All new contract/endpoint tests use local synthetic fixture output. Adult
authorization, genuine provider quality and latency remain unverified.

### 0.13 sliding scope check
The real local Wrangler 4.177.0 dry-run and Miniflare workerd smoke now include a measured mirrored sliding wardrobe macro, returned from the SQLite Planner using a synthetic tool result. The exact canonical review has unquoted front/track/hardware surcharge, zero exposed drawers and actual two-track furniture geometry. The model contract validates explicit supported fronts, rejects silent drawer removal/pricing claims, and keeps budget fit unknown while the surcharge is unquoted. All three activation flags remain false; no live provider, real credential, customer data or remote deployment was used.

### Explicit private manual readiness (prepared, not deployed)

The example retains every activation flag false. An eligible adult who specifically authorizes the Free isolated review may choose ELKA2_MANUAL_REVIEW_ENABLED=true with ELKA2_FREE_PROVIDER_ENABLED=false, valid exact origin, adult/Free confirmation, distinct secrets, session ledger/rate/assets. The manual session uses a different signing domain from provider mode; no AI or planner binding, cloud consent, proposal, quota usage or model allowance is accessed. Provider mode is mutually exclusive; incomplete provider setup never silently falls back. A separately authorized model activation still requires the original strict checks, renewed sign-in/consent and owner-only secret rotation. No live inference or account change.
