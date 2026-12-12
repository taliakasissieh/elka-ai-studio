@echo off
rem Starts the server (if needed) and opens ELKA AI in a normal Edge window at the staff dashboard.
cd /d "%~dp0"
set PY=python
where py >nul 2>nul && set PY=py
powershell -NoProfile -Command "try{Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8787/api/health -TimeoutSec 1|Out-Null; exit 0}catch{exit 1}"
if errorlevel 1 start "ELKA AI server" /min %PY% server\elka_server.py
powershell -NoProfile -Command "for($i=0;$i -lt 40;$i++){try{Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8787/api/health -TimeoutSec 1|Out-Null; exit 0}catch{Start-Sleep -Milliseconds 500}}; exit 1"
start "" msedge "http://127.0.0.1:8787/#staff"
