# Genuine AI providers

## V13: Google Gemini is the primary provider (owner's decision, 13 December 2026)

- **Public site.** The site talks to a free Cloudflare Worker relay (`relay/gemini-worker`). The relay holds `GEMINI_API_KEY` as a secret and checks every request and reply.
- **Showroom PC.** The same Gemini adapter runs in the Windows server and in `showroom/server.py` with `ELKA_AI_PROVIDER=gemini`.
- **Ollama.** Stays available as a local alternative.
- **Fallback.** The scripted guided assistant is a labelled emergency fallback only.
- **Activation.** See [GEMINI-ACTIVATION.md](GEMINI-ACTIVATION.md).

**Free-tier data terms.** Google may use content sent to unpaid services to improve its products, and human reviewers may read it. Google asks users not to submit sensitive, confidential or personal information. So V13 does the following:
- shows a notice and asks for consent before the first Gemini message;
- removes e-mail addresses and phone numbers in the page and again in the relay;
- never sends customer contact details;
- refuses EEA, Swiss and UK traffic, where Google requires paid services.

Treat this as demonstration and design use until a paid or contractual option is approved.

# Private showroom inference

Use Ollama on an existing showroom computer for the first trial. The static site has no private credentials or live inference endpoint. Do not place secrets in Git, a customer file, a browser, a screenshot or a support message.

## Activate the loopback edition

Use Windows PowerShell in the repository root with Python 3.10+ and [Ollama](https://ollama.com/download) installed. Allow disk space beyond the 5.2 GB model download. Start with 16 GB system RAM for testing. For longer conversations, try 32 GB or an existing GPU with room for model and context. These are planning estimates. Speed and capacity require a test on site.

1. Start Ollama and run the following. Use an existing PC. No subscription or billing is required.

```powershell
ollama pull qwen3:8b
ollama list
$env:ELKA_AI_PROVIDER = 'ollama'
$env:ELKA_OLLAMA_MODEL = 'qwen3:8b'
python showroom/server.py
```

2. In another window run the following. Check that the correct model is listed and ok is true. This checks availability only.

```powershell
Invoke-RestMethod http://127.0.0.1:8765/api/health | ConvertTo-Json
```

3. Open http://127.0.0.1:8765/#welcome and wait for the local mode indicator in the studio. Reload after changing providers. Try “Create a hinged wardrobe 240 cm wide, 250 cm high, 60 cm deep.” Check the editable dimensions and the tool result. Then try “بدي مساحة للفساتين الطويلة وخلي الأدراج زي ما هي”. Count drawers before and after, undo and redo. Test the other scenarios in DELIVERY.md. A reply alone proves no edit. If tools truncate, increase the local context setting and measure RAM usage. Use a fresh test profile without customer data.

The lightweight relay uses browser storage. For the separate Windows package, run windows/install.bat from a trusted checkout, follow local setup prompts and run windows/start-elka.bat. The installer stages this checkout's web assets and runs tests. Use the printed local URL, normally port 8787. Set the installed model in windows/config.json using config.template.json for keys. The full server retains its own Ollama, local voice, database, staff and rendering routes. The Groq switch applies only to showroom/server.py. Never run these two editions against the same customer expecting their records to synchronize.

## Optional Groq test

Only after an adult business owner verifies applicable terms, regional availability, current free limits and customer consent, choose a tool-capable free model in the console. Leave billing off. Use an isolated Windows account. The example file is a variable list, not an automatically loaded dotenv file.

```powershell
$env:ELKA_AI_PROVIDER = 'groq'
$env:ELKA_GROQ_MODEL = Read-Host 'Verified free model ID'
$secret = Read-Host 'Groq key' -AsSecureString
$env:ELKA_GROQ_API_KEY = [System.Net.NetworkCredential]::new('', $secret).Password
try { python showroom/server.py } finally {
  Remove-Item Env:ELKA_GROQ_API_KEY
  Remove-Variable secret
}
```

The server queries the provider's model list. Model listing does not verify quota or tool quality. Consent is requested per cloud turn. Keep identifying, commercially sensitive and factory data out of cloud prompts. The relay checks Host, Origin, MIME, JSON envelope and size. It binds to loopback, limits concurrent calls to two and applies timeouts. Other local processes can still reach it. Do not expose this listener to the internet.

## Provider assessment

| Option | Capacity and capabilities | Operational decision |
| --- | --- | --- |
| [Ollama Qwen3 8B](https://ollama.com/library/qwen3:8b) | [Apache 2.0 model](https://huggingface.co/Qwen/Qwen3-8B), multilingual text, tool use, reasoning. Native 32K context class, runtime allocation can be lower. No image analysis in this path. | Default. Runs locally with no metered cloud quota. CPU speed, Arabic dialect quality and structured output fidelity unmeasured. Preserve licence notices if redistributing weights. |
| [Groq free plan](https://console.groq.com/docs/rate-limits) | Published example for gpt-oss-20b was 30 requests/min, 1,000/day, 8,000 tokens/min, 200,000/day. [Text and tools](https://console.groq.com/docs/model/openai/gpt-oss-20b). Large context does not override rate limits. | Optional adapter. A single long tool prompt may exhaust the minute allowance. No speed guarantee. Check [data policy](https://console.groq.com/docs/your-data) and account conditions. |
| [Gemini API](https://aistudio.google.com/docs/pricing) | Free models in December 2026: `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-3.6-flash`, `gemini-3.8-flash`, `gemini-4-hydrogen` (Pro/Argon/Carbon/Neon are paid only). Function calling is supported. Published third-party readings of AI Studio: Flash-Lite about 15 requests/min and 500/day; Flash about 5/min and 20/day. Limits apply per project and reset at midnight Pacific time. | **V13 primary**, through the relay. Default `gemini-3.5-flash-lite`, fallback `gemini-3.1-flash-lite`. [Unpaid service terms](https://ai.google.dev/gemini-api/terms): demonstration use, consent, no personal data. Check the exact limits in AI Studio after activation. |
| [Hugging Face Inference Providers](https://huggingface.co/docs/inference-providers/en/pricing) | Free account allocation listed as USD 0.10 monthly, subject to change. Model licence, language, tools, vision, data processing and context vary by provider. | Insufficient predictable capacity for repeated showroom conversations. No integration or purchase. |

Cloud options reduce local hardware needs. No cloud model has been benchmarked here for English, Jordanian Arabic, reliability or latency. No unlimited free commercial service is assumed. Review provider contracts and model licensing before use.

## Data path and limitations

The local path passes the last 12 eligible chat turns, project summary, budget, brief, module IDs/poses and furniture details to the provider. It accepts up to six rounds. The model proposes named tools. A draft is swapped in synchronously for calls and the live state is restored while waiting. Promotion checks current state, shape, allowed fields, identifiers, furniture and kitchen validation. A failed turn does not rerun the request through a scripted mutation. A declined confirmation cancels the proposal. Inspection controls change the view only. Examples of tool inputs follow.

```json
{"name":"position_module","arguments":{"id":"<actual module id>","x":150,"y":120,"rotation":90}}
{"name":"wardrobe_edit","arguments":{"ops":"[{\"op\":\"setItemY\",\"id\":\"<actual shelf id>\",\"y\":1250}]"}}
{"name":"inspect_storage","arguments":{"kind":"drawer","open":true}}
```

Positions are in cm for kitchen modules and mm for furniture internals. Read wardrobe_get first. Never invent IDs. The current editor, saved record and project bill are distinct until the item is added or updated. Use Update and Save before handoff. The transaction protects design data on this path. Legacy Claude tools and manual workflows retain their own guards. Approval state and model-generated explanations still need human checking.

For public access keep Pages static. A possible separate deployment uses an existing always-on PC with a business-controlled HTTPS gateway in front of a restricted inference service, authenticated sessions, per-user quotas, customer consent, strict origin policy and monitoring. Do not publish staff, file, factory or database routes. This requires existing networking, identity and certificate facilities. No public relay was provisioned. Network, hardware, electricity and support are outside the software budget.
