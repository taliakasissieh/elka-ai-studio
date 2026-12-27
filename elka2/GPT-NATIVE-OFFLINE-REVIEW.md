# GPT-OSS native response experiment (offline only)
 
The existing compatibility test attempted the non-streaming Responses API with
a forced function. Its lifetime marker remains spent. This experiment does
not retry that operation, delete the marker, create a production route or add
any activation flag. Its two modules are not imported by the deployed server.

A different question tests a living-room material coordination decision. The
candidate uses the native messages interface documented for GPT-OSS-120B,
with `max_tokens: 1024`, no streaming, no external tools and an immutable,
fictional project. It asks for text containing one exact JSON proposal. It
does not assume JSON Mode is supported: GPT-OSS is not explicitly included in
the documented JSON Mode model list. Output is parsed locally; malformed
responses, unsafe edits, extra fields, duplicate actions and changed geometry
fail closed. The same ELKA proposal contract validates canonical editable
geometry, provisional quote and approval. It never directly applies an edit.

Run `node --test gpt-native-review.test.mjs gpt-oss-responses.test.mjs`.
All test responses are simulated. No inference took place, provider identity
or usage is not proven, and native text format compatibility remains
unverified. This is not ready for online activation. Before any distinct
adult-operated verification, carry out an independent review of the exact
request and provider's usage/billing evidence and preserve every existing
quota/consent control. No new Worker or ledger reset.

Official sources:
- https://developers.cloudflare.com/workers-ai/models/gpt-oss-120b/
- https://developers.cloudflare.com/workers-ai/features/json-mode/
- https://developers.cloudflare.com/workers-ai/platform/pricing/
