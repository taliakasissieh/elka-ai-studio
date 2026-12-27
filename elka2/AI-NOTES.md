# ELKA 2.0: genuine AI migration contract (not connected yet)

## Current preview

The browser has manual editable models and a strict proposal-validation module.
It deliberately performs **zero AI network requests**. It does not connect the old
V15 endpoint to the incompatible new geometry tools, pretend manual edits are model
output, or fall back to a scripted "AI" answer. The genuine AI status is **not connected**.
No credentials are included. Preview data and estimates remain provisional/demo.

## Future server integration

1. Keep the new site on a separate approved review branch and a private staging origin.
   Do not merge, expose customer access, or deploy until separately approved.
2. Adapt the existing V15 adult-only review authentication, exact-origin/CSRF checks,
   Secure/HttpOnly/SameSite cookie, short session lifetime, rate limiter, daily durable
   quota, and same-account model allowlist. Do not reuse credentials in frontend source,
   widen its CORS allowlist, or share the review password. A qualified adult administers
   the account and personally approves model consent. Do not bypass eligibility.
3. The browser captures the current project snapshot (projectRevision) and sends only a
   bounded, redacted demonstration design context and explicit user request to the
   authenticated same-origin review endpoint. No customer identities, actual customer
   plans, confidential supplier pricing, or personal details. Validate and bound the
   request before any quota reservation. No public AI endpoint until security and
   consent are reviewed.
4. The model receives the **available editable component and finish IDs**, room in
   millimetres, existing editable component positions, supported actions and explicit
   locks/constraints. It returns one bounded structured edit list and a design-intent
   explanation, not arbitrary executable code, numeric prices, manufacturing claims
   or invented components. The server attaches trusted protocol version, project ID,
   and the exact base snapshot; the model does not invent the revision or authority.
5. Proposed envelope:
   `{version:1,projectId,baseRevision,edits:[...],explanation}`.
   Supported operations: add a known component, update its editable geometry/finish
   by exact ID, remove by ID, update room dimensions. All dimensions are integers in
   millimetres. No generic JSON patch, script/eval, external imports, prices, approvals,
   URLs, changes to user identity or arbitrary project metadata. Maximum 12 operations;
   domain validation still controls room fit, overlaps, catalogue and dimensions.
6. The frontend calls `validateProposal(currentProject,envelope)`. It checks the exact
   snapshot binding, schema and explicit fields, runs the entire edit list on a clone
   through the deterministic model, validates every step and calculates the actual
   provisional estimate. If anything fails, the original project remains unchanged.
   Show preview/diff and engine price separately from model explanation; all edits
   require affirmative user approval. Never auto-apply or announce completion.
   Before committing, call `approveProposal(currentProject,envelope,reviewed)` to
   recheck the same base revision and exact resulting state. Keep undo history.
7. Genuine provider status must mean an authenticated, explicitly consented, verified
   connection. Malformed output/refusal/timeout/quota errors are reported honestly;
   never relabel a local/manual edit as cloud AI. Preserve model-route pinning in
   continuation and never replay an already applied edit.
8. Keep the existing explicitly free plan and hard quota; a retry is a separately
   reserved generation, no automatic plan upgrade, credits, new accounts or paid
   provider. No live testing without adult account holder approval. GLM/Gemma eligibility
   and quotas must be checked again at deployment, using official sources.

## Acceptance gate

Offline fixtures must reject malformed structures, extra fields, bad catalogue IDs,
non-integer dimensions, duplicates, collision/out-of-room edits, incorrect or stale
project revisions, unsupported operations and untrusted numeric price claims; test
multi-edit rollback, real estimate, approval staleness and altered proposal. Mock only
provider responses; a mocked test does not establish real model accuracy or uptime.
Before enabling actual cloud AI, adult-approved staging tests must verify authorization,
consent, quota accounting, true provider labels, one-call structured proposals and no
unapproved project mutation, as well as browser/iPad review.
