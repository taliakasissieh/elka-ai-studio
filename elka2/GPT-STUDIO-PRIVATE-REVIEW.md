# Private adult GPT-OSS studio evaluation — disabled by default

This is the ordinary private ELKA studio workflow, **not** an additional
one-shot benchmark, not a replay/retry, and not a customer launch. The earlier
compatibility and native living-room tests remain spent; both reservations,
the stored failure, and the existing shared daily ledger are preserved.

## Scope and controls
The current release candidate enables the documented Chat Completions
messages transport only when the eligible adult account owner explicitly
confirms the existing Free plan, available account-wide AI quota, and this
separate ordinary private studio scope. It uses the existing protected
/api/elka2/proposal route, existing atomic quota and existing rate limiter,
exact existing review host, separate fresh sign-in and distinct consent.
Every new ordinary request consumes the same existing daily cap (three
total generation attempts per UTC day across all modes). There are no
automated retries, fallbacks, alternate accounts, or resets. If the
existing shared quota has no remaining attempts, no provider call is sent.

Use fictional designs only. Do not enter customer information or private
commercial data. No public users or minors are authorized to access the
provider review. Design output must pass the canonical measured proposal
and quote checks; the editable design only changes after explicit preview
and approval. Sanitized diagnostic categories, not raw model responses,
help distinguish malformed/unfinished output, model metadata, token
accounting, response JSON and canonical proposal validation.

## Adult owner only: after a verified disabled private deployment

1. Confirm Workers Free plan and available account-wide AI allocation.
2. In the existing elka2-ai-review Worker production settings, personally
   enable only ELKA2_ADULT_APPROVED, ELKA2_FREE_PLAN_CONFIRMED and
   ELKA2_GPT_STUDIO_APPROVED (true). The generic provider, manual, native
   and compatibility and Qwen benchmark flags must remain false. The
   exact model and origin must remain unchanged; do not share or replace
   credentials. Deploy the settings, not a new Worker.
3. Visit the exact private review origin, sign in privately, read the
   distinct bilingual ordinary-studio consent, and approve it only if
   you agree. The existing verified available allowance is enforced.
   Use the studio for a fictional measured design, review the exact
   result and check logged usage. If the output fails, stop; do not
   retry the completed one-off benchmarks. After evaluation, disable
   ELKA2_GPT_STUDIO_APPROVED again and deploy the settings.

The developer tests use fake Workers AI bindings and simulated responses
only, not real live inference. A passing build is not evidence of an
actual generated design. Permanent production is not part of this change.

## Dec 28 ordinary studio response-repair candidate (offline verification)
The adult reviewer reported a successful status authorization and 2 requests remaining. The fictional 16-piece kitchen material request was rejected as invalid_response, so no model edits were applied. The browser hid the specific stage; exact root cause has not been established. Do not retry the failed request or reuse either one-off reservation.

The candidate requests one native Chat Completions propose_design tool call, following Cloudflare's documented GPT-OSS Chat Completions and tool-call support (https://developers.cloudflare.com/workers-ai/changelog/). It still accepts a single completed JSON assistant response, never executes external tools, validates the exact canonical proposal, and does not change spending caps, authentication, or adult consent. The browser shows a sanitized diagnostic, reference ID and remaining allowance in the chat if output is rejected. No raw response, reasoning, or credentials are logged or rendered. The selected design context includes explicit, optional style and front preferences. A seeded fixture for the exact 16-piece, 5 x 4 m kitchen used in the live test exercises an editable coordinated palette and preserves the existing components and geometry.

The new transport and actual provider behavior are not yet live-verified. Review must be disabled before deploying a new version. Do not interpret synthetic tests as successful online AI. All activation variables remain false in tracked deployment manifests, and only the adult account owner may explicitly enable and authorize private testing.
