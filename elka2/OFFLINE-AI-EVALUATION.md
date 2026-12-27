# ELKA offline AI evaluation
This suite tests the existing ELKA proposal contract against deterministic synthetic room designs. It does not run any language model, access an account, call a provider or change application projects. All captures default to synthetic when produced by the self-test, and recorded provider metadata is not proof of inference.

## Run
    node --test ai-evaluation.test.mjs
    node ai-evaluation.mjs --manifest > evaluation-manifest.json
    node ai-evaluation.mjs --self-test > synthetic-evaluation.json

The baseline manifest contains 20 cases: equivalent English and Arabic room-layout prompts and follow-up finish edits for kitchens, wardrobes, bedrooms and living rooms, plus non-editing advice and clarification. Follow-up starting designs are fixed deterministic validated references, not outputs attributed to a language model.

## Future model comparison
Potential comparison labels include GPT-OSS 120B, GPT-OSS 20B, GLM, Gemma and a future authorized GPT API model. The evaluator neither enables nor establishes eligibility, funding, privacy or inference availability for any provider. Use exact same manifest, measured context, required single propose_design tool and current scope after separate adult-run authorization. Keep the same deadline, output bounds, no hidden retries and quota limits. Record actual usage and latency when available, without secrets. Never use actual customer files or identifying information.

Normalize actual provider captures to the existing proposal contract's single completed custom tool format via an independently verified provider adapter. This evaluator does not implement a network client or authorization. Example packet (all values are placeholders, not verification):

    {
      "manifestHash":"<exact sha256 from manifest>",
      "captures":[{
        "caseId":"kitchen-layout-en","model":"<exact authorized model ID/config>",
        "source":"recorded-authorized","outcome":"response","latencyMs":1234,
        "response":{"message":{"role":"assistant","tool_calls":[
          {"type":"function","function":{"name":"propose_design","arguments":{
            "layoutCandidate":"<actual opaque candidate ID>","edits":[],
            "explanation":"<actual model explanation>"
          }}}
        ]}}
      }]
    }

For failed requests use outcome "timeout" or "error", retaining case ID, model and source. Do not manufacture a replacement response.

    node ai-evaluation.mjs --score authorized-captures.json

The declared capture source is not independently authenticated evidence. Synthetic captures must always remain separately labeled.

## Interpreting results
- accepted: the current canonical contract accepted a captured response.
- allGoals: measured room, functional programme, requested language, exact follow-up and relevant priced-scope target passed.
- originalUnchanged: the benchmark never modifies the starting project, including rejection/timeout.
- pricedSubtotalWithinTarget: provisional engine-priced items only. fullBudgetFitConfirmed is always false. Actual supplier, hardware, appliance, installation and site costs remain unapproved.
- Valid partial layout may fail requested goals. Language script is only a basic signal, not proof of natural Arabic fluency.
- Compare every failure, completeness and per-case score, with same case coverage/configs. Use separate blind human review for aesthetic design and conversational quality; no invented scores or rankings by parameter count.
- Manifest hash changes if contract/planner changes. Regenerate and rerun; do not compare captures from different hashes as if they were identical.
