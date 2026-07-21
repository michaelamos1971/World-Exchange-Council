@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\seed-test-data.ps1"
echo.
pause
