# Optional cloud relay (development)
Ollama remains the default. The lightweight loopback showroom relay now supports an optional Groq tool-calling adapter. This is not yet integrated into the separate full Windows server. No keys belong in GitHub. Before enabling cloud processing, obtain customer consent and verify provider terms, quota and model availability. Do not send confidential customer or factory information during testing.

PowerShell, on the showroom computer only:
```
$env:ELKA_AI_PROVIDER = 'groq'
$env:ELKA_GROQ_MODEL = 'YOUR_VERIFIED_TOOL_CALLING_MODEL'
$env:ELKA_GROQ_API_KEY = Read-Host 'API key'
python showroom/server.py
```
Use the local URL printed by the server. GitHub Pages remains static. A configured key is not proof of successful inference. No live provider call has been tested. Existing tool validation and transaction wrappers remain in place.
