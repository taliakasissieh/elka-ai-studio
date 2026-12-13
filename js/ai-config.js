/* ELKA AI Studio — public AI configuration. Nothing here is secret.
   relay: the address of the private Gemini relay (Cloudflare Worker), e.g. 'https://elka-gemini.example.workers.dev'.
   The Google AI Studio key is stored only on that relay, as the secret GEMINI_API_KEY. Never put a key in this file.
   Leave relay empty to run the offline guided assistant only. Staff can also set the relay for one device in
   Management → Genuine AI, which is useful for testing before this file is changed. */
window.ELKA = window.ELKA || {};
window.ELKA.AI_CONFIG = { relay: '', provider: 'gemini' };
