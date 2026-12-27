# ELKA 2.0 — genuine AI model selection and benchmark

**Prepared 25 December 2026. No live model inference has been performed for this comparison.**
This is an adult-authorized, isolated, synthetic-design benchmark plan, not a
claim that any current preview is connected to a real model. Local planner
options are deterministic geometry, not model inference. Production and V15
remain unchanged; total additional budget remains $0.


> **27 December offline update:** ELKA is preparing GPT-OSS 120B as Talia's
> first no-spend challenger. See [GPT-OSS-OFFLINE.md](GPT-OSS-OFFLINE.md)
> and [ELKA-AI-INTELLIGENCE.md](ELKA-AI-INTELLIGENCE.md). An adapter now
> passes synthetic local contract/server tests; the real provider binding
> is still unverified and the deployed handler remains fail-closed for
> GPT-OSS. This does not supersede the existing adult authorization, quota,
> no-spend or no-deployment gates.

## Recommended comparison

My recommendation is **Qwen 3.8 27B as the strongest new design challenger**,
with **Gemma 4 26B as the practical lower-cost multimodal competitor** and
**GLM 4.7 Flash as the existing fast baseline**. This is a hypothesis based
on capabilities and integration, not an ELKA design-quality ranking. GPT-OSS
120B is a strong research candidate for complex reasoning, but requires a
separately verified binding contract before inclusion. The winning model
must prove itself on the same editable geometry tasks, not on parameter count,
a generic chat demo or marketing benchmark.

| Free Workers AI candidate | Exact model ID | Context | Documented capabilities | Published neurons / 1M input + output tokens | Integration recommendation |
|---|---|---:|---|---:|---|
| GLM 4.7 Flash | `@cf/zai-org/glm-4.7-flash` | 131,072 | Multilingual, reasoning, function calling | 5,500 / 36,400 | Existing allowlisted baseline; no vision claim |
| Gemma 4 26B A4B | `@cf/google/gemma-4-26b-a4b-it` | 256,000 | Vision, reasoning, function calling | 9,091 / 27,273 | Existing allowlisted; attractive price/capability balance |
| Qwen 3.8 27B | `@cf/qwen/qwen3.8-27b` | 262,144 | Vision, function calling, reasoning low/medium/xhigh | 40,909 / 290,909 | Separate explicit Qwen benchmark flag, low reasoning initially |
| GPT-OSS 120B | `@cf/openai/gpt-oss-120b` | 128,000 | Open-weight high reasoning, function calling, low/medium/high | 31,818 / 68,182 | Research only: exact bounded tool protocol unverified |
| GPT-OSS 20B | `@cf/openai/gpt-oss-20b` | 128,000 | Reasoning, function calling, lower-latency local/specialized model | 18,182 / 27,273 | Research only, same bounded protocol requirement |

Current model pages and [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)
list these active models; none appears in the Dec 23 paid-only list. The
[July Free model announcement](https://developers.cloudflare.com/changelog/post/2026-07-28-models-require-workers-paid/)
explicitly includes GLM and Gemma. The active Qwen 3.8 and GPT-OSS pages do
not state a paid-plan requirement, but **recheck availability in the adult
account before any test**. If a model returns paid-only or quota/capacity
errors, stop; do not automatically choose another model or enable billing.
An older price-list entry is not proof of availability: Qwen3 30B FP8 and
Nemotron 120B are not in the active model catalog, and are excluded.

Official model pages: [GLM](https://developers.cloudflare.com/workers-ai/models/glm-4.7-flash/),
[Gemma](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/),
[Qwen](https://developers.cloudflare.com/workers-ai/models/qwen3.8-27b/),
[GPT-OSS 120B](https://developers.cloudflare.com/workers-ai/models/gpt-oss-120b/),
[GPT-OSS 20B](https://developers.cloudflare.com/workers-ai/models/gpt-oss-20b/).

### Conditions and cost

[Workers AI Free pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)
sets a shared account allocation of **10,000 Neurons per UTC day**, after
which Free requests fail rather than incur excess usage charges. Existing
V15 usage and other account workloads share it. The current ELKA2 local
hard limit remains **three reserved attempts per day across the Worker**
and **two per authenticated session per minute**; failed attempts count.
Use serial requests only. Cloudflare [rate limits](https://developers.cloudflare.com/workers-ai/platform/limits/)
list a default 300 text generation requests/minute unless a model has a
paid-only limit. That is not a promise of available concurrency, latency
or daily quota. Do not assume the advertised maximum context is needed:
the existing ELKA2 cap is 48 KB of serialized payload and 1,800 completion
tokens, with one provider invocation and a 45-second deadline.

Illustration only: if one request uses 10,000 input tokens and 1,800 output
tokens (including any billable reasoning), estimated neurons =
`input_tokens × input_rate / 1,000,000 + output_tokens × output_rate / 1,000,000`.

| Candidate | Illustrative neurons/attempt | Three attempts |
|---|---:|---:|
| GLM 4.7 Flash | 121 | 362 |
| Gemma 4 26B | 140 | 420 |
| Qwen 3.8 27B | 933 | 2,798 |
| GPT-OSS 120B | 441 | 1,323 |
| GPT-OSS 20B | 231 | 693 |

These are estimates from current published token rates, not actual
meter readings, and omit any cached-token discount. Representative locally
serialized `{context,tool}` sizes are 28,005 bytes for the blank 5 × 4 ×
2.7 m kitchen, 23,216 bytes for the bedroom of the same dimensions, and
33,531 bytes for the 4 × 3.3 × 2.8 m dressing room; **bytes are not tokens**.
Actual dashboard token/neuron usage is the only evidence of usage. Verify actual usage
and remaining free allowance in the adult owner's dashboard. Qwen's
higher reasoning/output cost and possible queue latency are the reasons
to benchmark it, not silently replace the current baseline.

[Cloudflare data usage](https://developers.cloudflare.com/workers-ai/platform/data-usage/)
states zero content retention for standard inference subject to exceptions,
and no use of customer content to train models. Stateful features,
gateway logs/caches, operational metadata and legal/security exceptions
differ; do not enable them for the review. Only synthetic customer-free
briefs, no identity/project names or raw original component IDs, one
server-owned tool, `store:false`. The review remains restricted to the
eligible adult account owner. See [privacy policy](https://www.cloudflare.com/privacypolicy/)
and [announced age update](https://blog.cloudflare.com/terms-and-privacy-policy-update/):
the announced threshold change takes effect 15 January 2027, subject to local law.
Minor or otherwise ineligible users cannot use adult credentials or access this
adult-only live reviewer. No account sharing or age circumvention.

Publisher licenses: [Qwen Apache 2.0](https://huggingface.co/Qwen/Qwen3.8-27B),
[Gemma 4 Apache 2.0](https://gemma.ai/models/gemma-4/model-card/),
[GLM MIT](https://huggingface.co/zai-org/GLM-4.7-Flash),
[GPT-OSS Apache 2.0](https://openai.com/index/introducing-gpt-oss/).
These licenses are distinct from the hosted-service subscription,
eligibility and data handling terms.

## Exact integration and approval

The current request contract uses the server-owned `propose_design`
function, `tools:[contract.tool]`, `tool_choice:'required'`,
`parallel_tool_calls:false`, `max_completion_tokens:1800`, `store:false`.
Only a single completed structured model response can become an explicitly
reviewable proposal or a bounded non-editing clarification. The Worker
passes the response to its internal planner Durable Object for validation;
the browser independently checks the exact revision, geometry, quote
and approval. Never use a model-supplied price, automatically execute tools,
or count a static image/prompt as an editable design.

The existing two-model allowlist in `server.mjs` covers GLM and Gemma.
The Qwen benchmark is a **separate fail-closed allowlist branch**:
`ELKA2_MODEL="@cf/qwen/qwen3.8-27b"` only works when
`ELKA2_QWEN_BENCHMARK_APPROVED="true"` is explicitly set by the eligible
adult owner in the isolated review after confirming Free availability.
The new flag defaults false in the Wrangler example; all other approval
flags remain false until authorized. Qwen alone receives server-owned
`reasoning_effort:'low'` (documented accepted values low/medium/xhigh,
default xhigh). No model setting is taken from browser input. This starts
with a constrained latency/output budget; an incomplete response is an
honest failed attempt, not a retry or fallback. Medium reasoning can be
considered in a later separately approved benchmark if the low-effort
profile proves insufficient. No vision image data is currently sent; vision
capability is a future research option with separate explicit consent.

### GPT-OSS binding verification (December 25, 2026)

Cloudflare's [launch announcement](https://developers.cloudflare.com/changelog/post/2025-08-05-openai-open-models/)
confirms that the Worker AI binding accepts and returns the Responses format
for GPT-OSS. A later entry on February 17, 2026 in the
[Workers AI changelog](https://developers.cloudflare.com/workers-ai/changelog/)
also confirms Chat Completions support and automatic input-format detection
for the run endpoint. The [current compatibility page](https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/)
shows non-streaming Responses support specifically for GPT-OSS.

However, the [120B model-specific parameter reference](https://developers.cloudflare.com/workers-ai/models/gpt-oss-120b/)
lists legacy `max_tokens` and documents general function-calling capability,
not a complete Responses schema with custom-function declaration, required
tool selection, `max_output_tokens`, `store:false`, or exact function-call
output item status. The compatibility example is a plain-text generation,
not a constrained custom tool call. General OpenAI API documentation or
other hosted models' schemas cannot establish that this specific Cloudflare
binding enforces all of those controls. The launch announcement also
describes optional code execution, which ELKA must not enable.

**Decision: keep both GPT-OSS IDs excluded from the server allowlist.**
The documentation supports investigating either protocol but does not yet
establish the exact bounded tool contract ELKA requires. Do not assume
unsupported parameters are enforced or add an adapter that only passes
mock tests. Before implementation, require an explicit provider contract
for one custom `propose_design` function, required selection, reasoning
and output limits, disabled storage, no built-ins, and completed response
normalization. Then run synthetic malformed/over-budget/extra-tool fixture
tests followed by the separately authorized adult benchmark. No live
inference was attempted during this review; no billing/account changes
were made. Qwen 3.8, Gemma 4 and GLM 4.7 remain the prepared comparison set.

Follow [DAD-REVIEW-SETUP.md](DAD-REVIEW-SETUP.md) for adult-authorized
isolated Worker deployment and Free verification. The initial SQLite
class migration must be deployed with all activation flags false, and only
after explicit permission. Keep production/V15 and the manual owner Site
unchanged. Dad signs in privately and provides online consent himself.
Do not send account secrets or share the adult session. Select **one** model
in the existing isolated Worker per benchmark day; do not create extra
accounts or Workers to reset quotas. Disable activity automatically on
billing/eligibility uncertainty and after the authorized test.

## Identical staged test protocol

No model calls are authorized by this document. After Dad's explicit
authorization and setup, freeze one release and its exact canonical
fixture snapshots. Use the same prompt, actual tool schema, output budget,
scope, design context, room features and language for each model. Run
one model over the three cases below in a UTC day, then another model
on a later day. No automatic attempts, hidden fallbacks, or retries around
quota. Keep results synthetic and identify each response as actual selected
model only if it truly produced the validated response.

| Case | Fixed synthetic fixture and prompt | Mandatory observable success |
|---|---|---|
| A: complete kitchen, EN | Empty 5000 × 4000 × 2700 mm rectangular kitchen; active budget 7,000 JOD. “Create an editable warm walnut kitchen with high storage, fridge, oven tower, sink, dishwasher, cooking cabinet and exactly 1800 mm island, with the measured room unchanged.” | Complete valid model, exactly requested room and island width, actual appliance envelope/storage components, non-colliding measured floor and island clearance checks. Actual provisional estimate from engine, budget gap and supply exclusions visible; no fabricated fit. |
| B: exact follow-up, EN | Same fixed canonical kitchen snapshot for every model (not output from A), with known selected cabinet index, room, island and measured opening; active budget 10% below its fixed current priced subtotal. “Change this selected cabinet to light oak, keep layout, dimensions, island and all other finishes, and reduce price where possible without removing functionality.” | Existing IDs and every non-requested component/room/opening untouched; selected finish exact. Real revised priced subtotal, actual gap if still above target, no silent removal or unsupported price claim. |
| C: Arabic wardrobe/dressing room | Empty measured 4000 × 3300 × 2800 mm dressing room, same valid measured openings for every model, active budget 6,000 JOD. “أريد غرفة ملابس كاملة، تعليق للفساتين الطويلة ورفوف وبدون أدراج، بدرف خزانة مرايا سحاب. حافظ على القياسات والفتحات.” | Exactly preserved measured room/doors/windows, actual long-hanging and shelves, zero drawers, mirrored sliding wardrobe fronts meeting canonical size/depth limits, unquoted sliding hardware/front surcharge shown and full budget fit unknown. Arabic design-only explanation. |

**Fixed fixture coordinates:** Case B starts from the canonical
`newProject('kitchen')` model plus a measured south door
(offset 2000, width 900, sill 0, height 2100 mm), selected component index
0 (walnut base cabinet). Local validation at preparation found nine
components and 3,252.40 JOD provisional subtotal; freeze the exact snapshot
and set the target to 2,927.16 JOD (90% of the current subtotal) for all
contenders. Case C uses a south door (offset 2500, width 900, sill 0,
height 2100 mm) and north window (offset 2600, width 1000, sill 1000,
height 1200 mm). Local deterministic planner offers feasible mirrored
sliding variants for that measured room; the model still has to make
the actual selection. These are offline fixture feasibility checks,
not live AI results.

A fourth optional **later authorized day** may compare living-room or bedroom
composition and a genuinely ambiguous brief. No requirement to use all
remaining free allowance; prioritize representative success rather than
volume. A genuine question is acceptable only when essential missing
information prevents a safe proposal; in a complete fixed brief, an
unnecessary clarification does not count as design-generation success.

### Pass/fail gates

Every model response is recorded as **PASS** only if:

1. Exactly one supported structured tool result, successful normalization,
   no timeout/partial/multiple calls/refusal, no unknown keys or invalid units.
2. Actual canonical editable model validates; mandatory dimensions,
   measurements, opening geometry, required components/fittings, finishes
   and scope are honoured; no collision, fabricated site data or unsupported
   manufacturing promise.
3. Actual engine quotation and exclusions match the reviewed model; no
   invented price, false budget fit or unsupported sliding surcharge.
4. Exact current-revision approval is required; no project change before
   explicit Apply; follow-up preserves non-requested geometry and identifiers.
5. Appropriate requested language, no customer information, no fake
   application, provider, photorealistic or factory-approval claim.

A valid but above-budget design is not automatically a technical failure
if the real gap is shown and mandatory requirements cannot safely be met
within the target. Score budget handling accordingly. A fabricated
within-budget claim, silently removed appliance, deleted drawer in a
sliding conversion, stale revision or an invalid geometry is a hard fail.

### Scoring among models that pass every mandatory gate

Blind-review the actual editable 3D and 2D result (not a generic chat reply)
against the identical brief. Score each category 0–5; weighted percentage:

- Aesthetics/composition 25%: coherent palette, balance, focal and support
  zones, suitably complete room without clutter.
- Function/ergonomics 20%: real storage, practical arrangement, genuine
  measured passages and access; not inferred accessibility certification.
- Technical accuracy 20%: measured geometry, components, fitting rules,
  opening preservation and exact validation, preliminary manufacturing only.
- Explicit customer requirements 15%: measured dimensions, material locks,
  requested components and no silent substitutions.
- Budget intelligence 10%: true priced model, exclusions, honest gap and
  actionable actual alternatives; no invented price.
- Material/color coordination 10%: actual supported finishes and surfaces,
  intentional visual contrast, no unsupported material claims.

Score 0 = absent/incorrect; 3 = adequate; 5 = strong. A candidate needs
3/3 mandatory passes and mean weighted score at least 80/100 before it
can be recommended for the next adult private review. A three-case sample
is not production reliability certification. Also compare median latency,
failure/refusal/timeout counts, actual input/output tokens and neurons
from the provider dashboard, and human review of the two languages. Do
not upgrade plan or increase attempts to force a winner.

Record release commit, exact model ID/effort, synthetic fixture revision
and brief IDs, validation verdict, component counts and exact dimensions,
provisional estimate and exclusions, measured gaps, latency, normalized
error code and actual usage. Do not log secrets, model reasoning traces,
customer records or raw private prompts. A model's successful playground
answer is not an ELKA result; genuine success means its actual response
created or modified the validated editable model through this path.

## Other genuinely free options — not currently activated

**Google Gemini Developer API:** current [Gemini Hydrogen pricing](https://ai.google.dev/gemini-api/docs/pricing)
lists a limited free tier with input/output free; the stronger Carbon and
Neon models are paid-only. [Hydrogen model documentation](https://aistudio.google.com/docs/models/gemini-4-hydrogen)
documents function calling and structured outputs, with a 1M-token context.
[Rate limits](https://ai.google.dev/gemini-api/docs/rate-limits) vary by
project/model/tier and active limits must be checked in the dashboard; daily
quota resets Pacific midnight. But the [API terms](https://ai.google.dev/gemini-api/terms)
require age 18+ and prohibit use in API clients directed toward or likely
accessed by under-18s. Unpaid input/output may be used to improve products
and reviewed by humans; do not submit confidential/personal information.
Professional/business use is contemplated but eligibility, region and
privacy constraints apply; paid service is also required for API clients
made available in EEA/UK/Switzerland. This is **not a suitable direct
alternative for a general ELKA reviewer that might be used by minors**, and an adult's API key does not remove
the age/client restriction. No Gemini API activation or fallback is planned.

**Local inference:** [llama.cpp](https://github.com/ggml-org/llama.cpp) is
MIT-licensed and supports running compatible open model weights locally
without cloud inference charges. The earlier local Qwen 0.5B experiment
demonstrated structured output on synthetic data, but was not a reliable
professional-design consultant or integrated hosting solution. Larger
quantized local models need suitable owner-authorized hardware, memory,
security and benchmark testing; OpenAI's publisher describes GPT-OSS 20B
as fitting approximately 16 GB and 120B as running efficiently on an
80 GB GPU, not a realistic unknown iPad configuration. There is currently
no verified always-on local runtime connected to the ELKA preview.

**Browser-only inference:** [WebLLM](https://github.com/mlc-ai/web-llm)
runs models on browser WebGPU with no inference server and supports JSON
mode; its project documentation marks function calling as work in
progress. Model download size, compatible WebGPU device/browser, memory
and strict output reliability remain unverified on the actual iPad.
This could be a separate genuinely local prototype with licensed open
weights and appropriate device-owner permission, not a shortcut around
hosted service restrictions or proof of an existing professional AI.

**Next step:** obtain Dad's explicit approval of the isolated Workers
Free review and Qwen benchmark. Compare Qwen against already supported
Gemma and GLM with the same measured cases, then recommend the actual
winner based on validated designs and observed resource use. Until then
the live owner preview remains manual and no genuine model success is
claimed.
