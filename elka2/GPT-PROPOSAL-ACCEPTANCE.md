# GPT proposal acceptance repair (review branch, offline-verified only)

Base commit: `b8de12ecc837da22ee08a4caaad4dc9ef0db9fd7`. Scripted local replies
only. No live inference, deployment, Cloudflare setting, quota or flag change.
**The cause of the original live rejection is still not proven.** The defects
below are proven in the code; which one the live reply hit is unknown.

## What rejected good proposals

| Reply or request | Before | Now |
|---|---|---|
| Reasoning plus answer over 1,800 output tokens; no reasoning level sent (documented default: medium) | Truncated or refused | Cap 4,096; undocumented reasoning field omitted; larger replies still refused |
| Complete tool call with `finish_reason: "stop"` | Refused | Accepted |
| Short text beside the tool call | Refused | Text discarded, call validated |
| Tool arguments already parsed to an object | Refused | Accepted, same size limit |
| Same model reported as `openai/gpt-oss-120b` or `gpt-oss-120b` | Refused | Accepted; any other name refused |
| Unused optional fields sent as `null` or `""` | Refused | Padding removed, then validated |
| Workers AI native `tool_calls` envelope | Refused | Accepted unless the output cap was reached |
| Explanation with a figure or a word such as "applied" | Whole design refused | Only the forbidden sentence is hidden, and the panel says so |
| Explanation with a line break | Refused | Line break becomes a space |
| Full dressing-room redesign | `invalid_request`, never sent | Fits the unchanged 48,000-byte cap |

The model is also told limits it was previously refused for: at most twelve
edits, explanation length, and forbidden wording.

## What did not change

Authentication, consent, origin checks, quota (three a day), one call with no
retry, protected manual settings, geometry, access, pricing, explicit approval,
the twelve-edit limit, and the other models' request format. The wording rule
is the same function; only what is passed to it differs.

## Reading the next rejection

The error now carries fixed words and counts, never model text, for example:
`diagnostic: proposal_validation`, `detail: {reason: edit_count, envelope: chat,
finish: tool_calls, toolCalls: 1, hasText: false, outputTokens: 900}`.

- `unfinished_output` with a high token count: the output cap is too small.
- `response_envelope`: read `envelope` and `finish` for the shape returned.
- `proposal_validation`: `reason` names the design rule.
- `provider_unavailable` with `request_rejected`: the request format was refused.
  Check `tool_choice` and `parallel_tool_calls` first; they
  are not listed in the model's published input schema.

## Integrate

1. `git fetch origin && git switch -c claude/elka-proposal-acceptance-review b8de12ecc837da22ee08a4caaad4dc9ef0db9fd7`
2. `git am elka-proposal-acceptance.patch`
3. `node --test elka2/*.test.mjs` (Node 22)
4. `node elka2/build-ai-review.mjs`
5. Review the diff. Merge into the private deployment branch only by the owner's
   decision, with every activation flag false. Do not merge to `main`.
6. A live check needs the eligible adult owner's separate authorization under
   `GPT-STUDIO-PRIVATE-REVIEW.md`. Use one fictional request, then stop and read
   the diagnostic. Do not reset quotas or reuse a spent one-off test.

Rollback: `git revert` the commit. No data, storage or migration is involved.

## Remaining risks

- No live reply has been verified with this change.
- The undocumented GPT-OSS reasoning setting is omitted to avoid provider schema rejection. The higher cap still applies.
- A longer answer could reach the existing 45-second timeout.
- A request to change more than twelve components needs a follow-up request.
- Cabinet Vision compatibility and manufacturing readiness remain unverified.

## Follow-up: coordinated finish-only proposals (offline candidate)

An existing-room palette may now include up to 32 unique component updates,
each changing only the finish field. Ordinary edits and selected-layout
refinements stay capped at 12; duplicate targets, geometry changes, unsupported
fields and out-of-catalogue materials are rejected. All checks and explicit
review remain authoritative. The expanded allowance does not spend another
provider request.

An injected fixture for a 6,500 × 5,000 mm kitchen changed 18 cabinet finishes
and preserved the island, fridge, dishwasher, dimensions and all geometry.
Canonical provisional furniture subtotal: 7,122.60 → 6,931.33 JOD. This proves
the proposal and pricing path, not actual live GPT reasoning. No deployment,
model calls, quota modification or account setting changes. 814 full tests,
100 focused tests and 92 packaged asset checks passed.
