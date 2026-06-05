@echo off
setlocal
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\run-project.ps1" -NetworkAccess
if errorlevel 1 (
  echo.
  echo AegisCloud failed to start.
  pause
  exit /b %errorlevel%
)
endlocal
