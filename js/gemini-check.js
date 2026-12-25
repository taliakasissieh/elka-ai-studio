(() => {
  'use strict';
  const relay = window.ELKA?.AI_CONFIG?.relay || '';
  const form = document.querySelector('form');
  const result = document.getElementById('result');
  const button = form.querySelector('button');
  const configured = window.ELKA?.AI_CONFIG?.isolated === true &&
    /^https:\/\/elka-gemini-v(?:14|15)\.[a-z0-9-]+\.workers\.dev$/.test(relay);
  const diagnoses = {
    not_configured: 'The isolated Worker reports missing AI settings.',
    key_rejected: 'A configured provider key was rejected.',
    model_unavailable: 'A configured provider model is not available.',
    quota: 'The free public allowance is exhausted.',
    rate: 'The Worker is rate limiting requests. Wait before trying again.',
    region: 'The Worker blocks free provider access from this location.',
    origin: 'This review origin is not allowed by the isolated Worker.',
    session: 'The anonymous session could not be verified.',
    access: 'The Worker requested staff access; this is not a code-free public session.',
  };
  if (!configured) {
    button.disabled = true;
    result.textContent = 'Isolated online AI is not configured. The studio remains in guided mode.';
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!configured || button.disabled) return;
    button.disabled = true;
    result.textContent = 'Checking isolated relay…';
    const safe = { credentials: 'omit', redirect: 'error', cache: 'no-store' };
    try {
      const issued = await fetch(relay + '/api/session', {
        ...safe, method: 'POST', signal: AbortSignal.timeout(9000),
      });
      const lease = await issued.json().catch(() => ({}));
      if (!issued.ok || typeof lease.token !== 'string' || !Number.isFinite(lease.expiresAt) || lease.expiresAt <= Date.now()) {
        result.textContent = diagnoses[lease.code] || 'The Worker could not issue a valid public session.';
        return;
      }
      const response = await fetch(relay + '/api/health', {
        ...safe, headers: { 'X-ELKA-Session': lease.token }, signal: AbortSignal.timeout(9000),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.ok !== true || data.platform !== true) {
        result.textContent = diagnoses[data.code || data.reason] || 'The isolated public AI platform did not report ready.';
      } else {
        const providers = Array.isArray(data.providers) ? data.providers.filter(p => ['gemini','groq','workers-ai'].includes(p)) : [];
        result.textContent = 'The isolated relay reports available providers: ' + (providers.join(', ') || 'none declared') + '. No AI inference was run or verified.';
      }
    } catch {
      result.textContent = 'The ELKA site could not reach the isolated Worker or the request timed out.';
    } finally {
      button.disabled = false;
    }
  });
})();
