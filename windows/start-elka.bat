@echo off
rem Starts the ELKA AI server (if not running) and opens the full-screen showroom kiosk in Microsoft Edge.
cd /d "%~dp0"
set PY=python
where py >nul 2>nul && set PY=py
powershell -NoProfile -Command "try{Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8787/api/health -TimeoutSec 1|Out-Null; exit 0}catch{exit 1}"
if errorlevel 1 start "ELKA AI server" /min %PY% server\elka_server.py
powershell -NoProfile -Command "for($i=0;$i -lt 40;$i++){try{Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8787/api/health -TimeoutSec 1|Out-Null; exit 0}catch{Start-Sleep -Milliseconds 500}}; exit 1"
if errorlevel 1 (echo The ELKA AI server did not start. See docs\TROUBLESHOOTING.md & pause & exit /b 1)
start "" msedge --kiosk "http://127.0.0.1:8787/#welcome" --edge-kiosk-type=fullscreen --no-first-run
