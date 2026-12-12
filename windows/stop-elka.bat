@echo off
rem Stops the ELKA AI server. Close the kiosk window with Alt+F4.
cd /d "%~dp0"
if exist data\server.pid (for /f %%p in (data\server.pid) do taskkill /pid %%p /f) else (echo The server is not running.)
if exist data\server.pid del data\server.pid
