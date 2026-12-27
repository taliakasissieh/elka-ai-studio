# Fictional local ELKA inference experiment

OpenAI's [official GPT-OSS announcement](https://openai.com/index/introducing-gpt-oss/) states 16 GB memory for the 20B variant and an 80 GB GPU for 120B. The available cloud machine has 9.7 GiB total RAM, no swap, 9 CPU threads, no verified GPU; neither model is a defensible bounded local test.

The openly licensed fallback experiment uses Alibaba's official [Qwen3-4B-GGUF](https://huggingface.co/Qwen/Qwen3-4B-GGUF), pinned [Q4_K_M release](https://huggingface.co/Qwen/Qwen3-4B-GGUF/blob/bc640142c66e1fdd12af0bd68f40445458f3869b/Qwen3-4B-Q4_K_M.gguf), Apache-2.0. The weight file is 2,497,280,256 bytes and SHA-256 7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5. CPU runtime pinned [llama.cpp b13733](https://github.com/ggml-org/llama.cpp/releases/tag/b13733), SHA-256 c802158d8e14a35c5ea9283627ffef40bcbcb52e5bb67a0584050f3eaa81877e. These are public downloaded model/software artifacts, no model-provider inference service or account used.

`run-offline-local.sh` verifies the model hash, binds the local runtime to 127.0.0.1 only, disables the Web UI/proxy, runs two fictional requests via `local-ai-evidence.mjs`, then stops the process. The actual model receives the real ELKA measured candidate summaries; JSON grammar constrains output shape but does not decide which measured geometry or edit is selected. The existing canonical proposal contract validates the model-produced object and explicit local approval checks the revision. No fallback to deterministic scripted outputs is permitted. Any malformed/unsupported response fails. Only the final structured response is saved; no model reasoning or private data.

This is a recorded offline proof of concept, not a live internet model, GPT-OSS substitute, production service or deployment. Model quality and latency are unverified until the actual evidence exists; live adult-authorized Free-plan provider test remains a distinct prerequisite.

## Recorded results

* Attempt A: local model chose a real warm island layout, but model-generated explanation repeated a numeric price and claimed budget fit. The existing contract correctly rejected it (48.661 seconds, 2703 prompt + 97 generated tokens). Frozen failure: `rejected-first-attempt.json`. No design was applied.
* Separate Attempt B, turn one: a tighter qualitative output grammar (no digits, constrained short English prose) and instructions, with no fixed explanation and no output rewriting. Actual model selected layout-1, with the verbatim final sentence: “A warm timber kitchen with an independent island, featuring oak and walnut finishes, emphasizing natural materials and a cohesive design throughout the space.” Existing proposalContract and explicit approval accepted an actual fictional 5000 × 4000 × 2700 mm room with 16 editable components and a 2300 × 900 mm walnut island. Canonical priced-component subtotal 5332.88 JOD, appliance supply and site installation excluded. No full budget-fit assertion. Elapsed 46.972 seconds, 2742 prompt + 52 generated tokens. Frozen first-turn evidence: `accepted-first-design.json`.
* Attempt B, turn two: requested only selected walnut island finish to become light oak. Actual model generated `{"edits":[{"op":"update","id":"component-16","patch":{"finish":"oak"}}],"explanation":"The island is updated to oak while maintaining its original dimensions and other components unchanged, ensuring consistency in material choice across the kitchen space."}` Canonical proposal/approval accepted. Exact same 16 pieces, IDs, dimensions and all other properties; actual subtotal 5220.94 JOD (111.94 less), exclusions remain. Elapsed 98.106 seconds, 3355 prompt +79 generated tokens. Final evidence `local-ai-evidence.json`; no reasoning retained. The CPU runtime stopped after this bounded experiment.
* Real local inference is proven for these two constrained fictional tasks only. It selected a prepared deterministic layout and performed a genuine model-chosen structured finish action; it did not invent an entirely novel floorplan or establish live service readiness. Slow CPU response times and the initially rejected output show why production interactive voice and general reliability remain unverified. No GPT-OSS inference or online provider was run.

### Private manual review 0.102
The exact two accepted editable snapshots and final explanation strings are
included in `recorded-local-ai-data.mjs` with explicit recorded/local/not-live
provenance, actual wall-clock times, and both engine-priced subtotals.
`recorded-local-ai.test.mjs` verifies exact geometry, unchanged IDs and
all non-island properties, exact 111.94 JOD priced subtotal difference, the
four supply exclusions, and rejects a forged subtotal or live provenance.
The application opens copies through the existing validated import flow.
Raw model logs, raw evidence captures, weights and runtime binaries are not
packaged in the private Site or pushed to the repository. The exact full
local evidence SHA-256 before curation was
`7f4e65a05996461ca9377d957ec1e30b07ff93df1f7a97693f03966e139a4817`.
Neither this proof nor the new interface is a live GPT-OSS integration.
