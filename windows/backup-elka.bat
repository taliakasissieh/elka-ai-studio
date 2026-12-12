@echo off
rem Copies the customer database to the backups folder. Keep backups somewhere safe and private.
cd /d "%~dp0"
set PY=python
where py >nul 2>nul && set PY=py
%PY% server\elka_server.py --backup
pause
