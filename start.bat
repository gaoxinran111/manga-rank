@echo off
cd /d "%~dp0"
echo ============================================
echo   Manga Rank - Local Dev Launcher
echo ============================================
echo.
echo Starting MySQL + backend + frontend...
echo.
powershell -ExecutionPolicy Bypass -NoProfile -File "%~dp0scripts\dev.ps1"
echo.
echo Done. Two PowerShell windows should be running.
echo  - Backend : http://localhost:3000/api/health
echo  - Frontend: http://localhost:3001
echo.
pause
