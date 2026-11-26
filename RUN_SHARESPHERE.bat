@echo off
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0run_sharesphere.ps1"
echo.
echo ShareSphere processes continue running after this window closes.
pause
