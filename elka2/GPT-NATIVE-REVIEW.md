# Private GPT-OSS native living-room review: disabled release candidate

This review evaluates a different native messages protocol and material
coordination decision, not a retry of the earlier forced-function Responses
API test. The original `gpt-compatibility-once` lifetime reservation and
any stored result are untouched. The same account-wide Free allocation and
existing ELKA UTC-day and per-session rate limits apply. Never delete or
reset either reservation, create another Worker to get more attempts, or
repeat the native test after failure.

## Scope and independent authorization

The one new native test is disabled by default. Before any activation, an
eligible adult Cloudflare account owner must separately authorize the exact
synthetic living-room native protocol review and confirm the actual Free
plan and remaining account-wide quota. Chat screenshots are not runtime
authorization. The adult must privately control the existing credentials,
confirm the correct disabled deployment, explicitly enable only this mode,
sign in on the exact private review origin and accept the distinct bilingual
consent notice. No credentials are shared with the development team.

A new mode-specific session signature and consent value prevent old review
sessions from authorizing the new experiment. The earlier compatibility
mode, ordinary provider, manual-review and Qwen benchmark modes must all
be disabled. The reviewed manifests default to false for every activation
flag. General proposal and original compatibility submission endpoints
are refused in this mode.

## Test operation and controls

The native request uses the documented `messages` interface and bounded
`max_tokens: 1024` with no streaming or tools. It asks the model to select a
coordinating lounge-chair finish in a fixed fictional living room. No
customer prompt, private project, proprietary price or arbitrary input is
accepted. The response must contain exactly the allowed single edit and
brief explanation, pass ELKA's authoritative geometry, pricing and proposal
validation, and include bounded, internally consistent token usage. If
native usage is absent, the model is unsupported, the source reports a
different model, or a response is malformed, the test fails closed. Provider
metadata is distinguished from the configured binding target. A preview
result is never treated as commercial approval.

The new fixed-purpose reservation shares the existing SQLite daily and rate
ledger. Queues are saved atomically with the reservation; the alarm claims a
job before inference and never repeats a claimed job. Both test types retain
their own fixed-purpose rows, even after deployment or authentication
changes; a changed, revoked, stale or conflicting mode fails closed instead
of invoking the provider. The page refreshes only saved status; it safely
shows a validated result or sanitized diagnostic after the private session
is authenticated and separately consented. One attempt only, including
failure. The adult must disable the native review after completion; general
GPT access remains unavailable until further verified review.

No live inference is authorized or performed by the development build.
The live model and native response compatibility remain **unverified**;
simulated tests only. The permanent production site is unchanged.
See [GPT-NATIVE-OFFLINE-REVIEW.md](GPT-NATIVE-OFFLINE-REVIEW.md) for source
documentation and candidate design.

## Adult account-owner activation checklist (after disabled release and approval)

Verify the named Worker is `elka2-ai-review`, not V15/permanent production,
and its private host is `https://elka2-ai-review.talia-kasissieh.workers.dev`.
The disabled build defaults to GPT-OSS-120B, which is not enabled. The
adult owner alone, while signed in independently and after checking Workers
Free / available usage, may set the adult-confirmation, current-Free-plan
confirmation, and separate native-review authorization fields: `ELKA2_ADULT_APPROVED`, `ELKA2_FREE_PLAN_CONFIRMED`, and `ELKA2_GPT_NATIVE_REVIEW_APPROVED` only. All other provider/manual/benchmark flags must remain false. The account owner explicitly approves the exact test himself, not through another person. Do not change binding,
secrets, build configuration or the original compatibility flag. The runtime
will show separate consent and a one-test button only if all checks pass.
After completion, the adult owner disables the separate review again.
Do not enable general provider mode or treat this fixed test as live
customer access.
