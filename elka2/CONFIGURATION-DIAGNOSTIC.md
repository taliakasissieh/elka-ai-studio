# Private review configuration diagnostic

Candidate based on deployed reliability repair ffd5240845c887704733dbc4eeec914215580b28.
The current private Worker was returning HTTP 503 `not_configured` although
its active version, displayed mode flags, model, origin and four resource
bindings appeared correct. The adult account owner confirmed secret requirements
without sharing values.

This candidate keeps the existing authorization gate and unchanged public error.
Only a plain GET of the exact private review root emits a fixed-vocabulary
`elka2_configuration_unavailable` warning with the generated request ID and
failed checks. The warning contains no environment values, credentials, model
output, request data, or customer information. No provider or storage call is
made. Persisted logs and traces remain disabled.

After an explicitly approved private deployment, the adult account owner can
open the Worker dashboard's real-time Live logs, visit the private root once,
and share only the `checks` labels and request ID from that warning. Cloudflare
documents that its dashboard live view works without activating persistent
Workers Logs:
https://developers.cloudflare.com/workers/observability/logs/real-time-logs/
https://developers.cloudflare.com/workers/observability/logs/workers-logs/

Do not deploy to the permanent ELKA site. Deployment defaults remain disabled.
The adult account owner must independently verify Free-plan quota and approval
before any configuration change or live model request. Never reset previous
one-off reservations. No live AI call is required for this diagnostic. GPT resource checks also run with adult approval disabled, so the account owner can inspect resource prerequisites before authorizing any inference.
