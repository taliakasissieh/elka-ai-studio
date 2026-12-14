(() => {
  'use strict';
  const relay = 'https://elka-gemini-relay.talia-kasissieh.workers.dev';
  const form = document.querySelector('form');
  const input = document.getElementById('access');
  const result = document.getElementById('result');
  const button = form.querySelector('button');
  const diagnoses = {
    access: 'The Worker rejected the showroom code.',
    not_configured: 'The Worker reports missing Gemini settings.',
    key_rejected: 'Google rejected the Gemini key configured in Cloudflare.',
    model_unavailable: 'Google could not serve the configured Gemini model.',
    quota: 'Google reports that the current Gemini allowance is exhausted.',
    rate: 'The Worker is rate limiting requests. Wait before trying again.',
    region: 'The Worker blocks free Gemini access from this location.',
  };
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    const code = input.value.trim();
    input.value = '';
    if (!/^[\x20-\x7e]{1,256}$/.test(code)) {
      result.textContent = 'Enter the showroom code as configured in Cloudflare.';
      return;
    }
    button.disabled = true;
    result.textContent = 'Checking Gemini…';
    try {
      const response = await fetch(relay + '/api/agent/chat', {
        method: 'POST', credentials: 'omit', redirect: 'error', cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'X-ELKA-Access': code },
        body: JSON.stringify({ messages: [{ role: 'user', content: 'Reply with exactly: ELKA OK' }], tools: [] }),
        signal: AbortSignal.timeout(60000),
      });
      const data = await response.json();
      if (!response.ok) {
        result.textContent = diagnoses[data.code] || 'The Worker could not complete the Gemini test.';
      } else if (typeof data.model === 'string' && data.message?.content?.trim() === 'ELKA OK') {
        result.textContent = 'Gemini replied: ELKA OK (' + data.model + ').';
      } else {
        result.textContent = 'The Worker replied, but the Gemini test response did not match.';
      }
    } catch {
      result.textContent = 'The ELKA site could not reach the Worker or the request timed out.';
    } finally {
      button.disabled = false;
    }
  });
})();
