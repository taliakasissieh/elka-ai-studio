# ELKA 2.0 genuine AI — bounded integration proposal

**Status (v0.8):** Separate private adult review Worker and UI have now been implemented and locally tested; no live endpoint is connected,
no models have been called, and no source is connected to credentials. Rendering
improvements remain independent from AI integration. Realistic presentation should
continue rendering the same editable geometry, never substitute generated images for
editable models.

## Existing V15 relay audit

- V15 review Worker accepts client-provided tools, validates a bounded recursive
  OpenAI-style schema, checks tool call/result ordering, normalizes GLM/Gemma results,
  and uses durable generation reservations before inference.
- The new ELKA 2.0 model differs from V15 legacy kitchen/wardrobe operations. Do not
  aim it at the legacy chat endpoint or enable existing client tool schemas.
- Keep the review password gate and exact permitted origin, Secure/HttpOnly/SameSite
  cookie, CSRF checks, session HMAC and rate limiter. Retain adult-only access and
  explicit cloud consent; no minor account or credential sharing.
- Keep the verified Workers Free plan, free model allowlist (GLM 4.7 Flash, Gemma 4
  26B as previously verified), durable per-day/per-visitor/provider cap, bounded
  timeouts, and no paid failover or upgrade. Recheck official eligibility and
  account limits immediately before any adult-approved live test.

## Dedicated endpoint design (implemented locally; not activated or deployed)

1. Add a separately versioned same-origin authenticated route
   `POST /api/elka2/proposal`. It must never accept arbitrary provider/model names,
   tools, system messages or previous model transcripts from the browser.
2. Require the reviewer’s explicit cloud consent and authenticate *before* accepting
   bounded JSON. Validate content type and exact origin/CSRF; reject arbitrary
   URLs, PII, official customer projects and untrusted customer account metadata.
   Explicitly authorize optional destructive/room actions via request scope;
   approval still happens after proposal validation.
3. Use `proposalContract(project, scope)` in the trusted Worker to construct its ONE
   tool and minimal model context. No project name, actual project ID, private
   catalog prices, supplier data or user-controlled component identifiers go to
   the provider. Context carries measured room, real editable components and
   opaque aliases, actual catalogue dimensions and finish IDs. For this first
   version, accept **synthetic demo projects only**. A future production design
   will need privacy review and explicit consent.
4. Use the existing V15 alternate provider adapter + reservation policy. Pin fixed
   model route and never retry a refusal. Validate request, payload bytes and
   scope before reservation. At most one bounded initial malformed-output retry
   counted as its own reservation; no hidden calls. The new contract is intended
   to need a single generation for a complete proposal.
5. Normalize the completed response with `contract.read()` (exactly one structured
   `propose_design` call, no narrative substitution or arbitrary tools). The trusted
   wrapper attaches its actual base revision and assigns deterministic fresh IDs
   to additions. Existing model-visible IDs map only to existing components; no
   editing newly added components in the same list. Reuse the current
   `validateProposal` atomic clone + estimate, refusing collisions, unknown finishes,
   unsupported types, missing, malformed or unapproved edits. Explicit design
   explanations contain no numeric prices, measurements or completion claims.
6. Return the verified envelope and provisional candidate. Browser validates it again
   against the current local design, shows the actual editable rendered comparison,
   real model estimate and any limitations. The model explanation is labelled as
   proposal intent. `approveProposal` rechecks snapshot, resulting geometry and price
   after explicit approval immediately before commit; save undo state before commit.
7. No automatic geometry edits, no provider-generated raster replacing the model,
   no script or HTML output, no fabricated Factory/Cabinet Vision approval, no hidden
   scripted "AI" responses. Reject stale or changed results and keep manual editing
   available if model is unavailable. Never auto-replay a completed proposal.

## Verified offline now

- Four contract tests against the integrated ELKA 2.0 model: opaque model IDs,
  multi-turn manual/structured AI edit simulation with new actual sofa/lounge chair
  geometry and linked quote, scope/shape/unsupported price/finish/collision/stale
  rejection with rollback, and mandatory approval for measured room/removal edits.
- Current V15 Worker request-schema and model argument matcher accept the generated
  tool schema and valid result and reject an injected price field.
- No actual provider generation, network requests, account setup or deployment.
- Browser integration, adult-approved live quality and uptime are still unverified.

## Next acceptance

Before activation, use a private staged Worker fixture to verify authentication,
explicit consent, rejection before quota reservation, per-attempt accounting,
same-origin behavior, server-owned schema and route, no model access to hidden
metadata, safe error codes, preview/approval/undo, and exact revision binding.
Only then adult-authorized live tests on a synthetic measured design.

Milestone 0.5: interior proposals now support the full exact set of front, shelves, drawers, hanging and panelMm (fixed 18) on the eight interior-capable component types. The model context emits effective defaults from the canonical interiorFor function even for legacy objects. Nested partial or arbitrary model tool fields are refused; no client-set prices; explicit approvals still validate plan geometry/quote and reject stale projects. Offline regression only.

Milestone 0.6: strict full worktop material/thickness schema for the four eligible cabinet types, with actual inclusive cabinet height and provisional pricing validation. Measured room openings can be supplied in anonymized context; the AI cannot invent, add, update or delete these features. Resizes that invalidate measured openings are rejected. Fresh guided briefs remain deterministic and do not infer windows. No provider connected or called.

Milestone 0.8: see SERVER-NOTES.md, server.mjs and server.test.mjs for the separate concrete future adult reviewer Worker, native consent/login/logout, revocable auth, strict quota, actual provider binding interface and disabled config. Local Wrangler dry-run and browser fixture validation passed; no credential or actual inference. Owner-only static preview has no service and sends zero API requests.

### Full measured room proposal macro

The server-owned `propose_design` tool optionally offers `layoutCandidate`
when the snapshot has no pieces or the current request explicitly permits
removal/replacement. It computes measured layouts deterministically from the
same planner, retaining the original room dimensions and exact openings; the
model receives bounded opaque candidate IDs, compact shared geometry rows,
palette mappings, actual warm-palette provisional subtotal (alternate palettes use a labelled warm-palette reference until selection), and appliance-supply exclusions.
The model can choose one candidate and zero to twelve exact refinements using
only `selected-piece-N` aliases from that geometry. Ordinary follow-up edits
use the existing `component-N` aliases. The model must not select a replacement
for an ordinary finish or dimension edit.

The server expands the selection to a wire proposal version 1 with optional
`layout:{candidate,prefixCount}`: all original component removals, followed by
the exact selected additions with new IDs, then the model's optional add/update
refinements. Maximum expanded transaction is 80 operations (maximum deterministic
prefix 68); macro refinements cannot remove or resize the room. A non-macro
proposal remains limited to 12 operations. The browser independently recomputes
and compares the canonical layout prefix, validates the complete detached project
and all refinements, recalculates the price, verifies the current revision, and
requires explicit approval. Neither the marker nor any model-supplied number
can override geometry or price. The authenticated Worker uses a per-contract
private prepared candidate cache to avoid repeating the spatial search after
provider response; it never accepts a client-provided candidate list.

The server still makes one provider attempt and consumes one generation quota
per request. Tests use an explicitly labelled synthetic fixture, not live
inference. No production or free-plan CPU readiness is implied; CPU overhead on
Cloudflare's Free Worker limit must be verified during authorized isolated
staging. The standalone deterministic planner cannot prove a genuine AI model
is available or working; the model must actually choose or refine a candidate
and pass the contract before genuine inference is credited.

### 0.11 richer design decisions and conversation safety

The internal planner supplies real functional programme, type counts, shelf/drawer and hanging metrics, provisional subtotal and safe alias-based per-component prices. Model guidance distinguishes reserved footprint from verified circulation, emphasizes geometry-preserving refinements, and validates selected no-drawer/long-hanging/shelves or drawer-rich programme after refinement. The conversation surface stores only applied turns; manual revisions reset prior conversation context. Exact bilingual undo/redo is a local editor command. All current validation fixtures use synthetic provider responses: provider performance and genuine multi-turn generation have not been established for the owner Site. No live provider is enabled.
