@echo off
title Aveniq DataViz - Full Stack Launcher
echo ============================================================
echo   Starting Aveniq DataViz Platform (Backend + Frontend)
echo ============================================================
echo.
start "Aveniq DataViz - Backend Service" cmd /k "%~dp0start-backend.bat"
timeout /t 2 /nobreak >nul
start "Aveniq DataViz - Frontend App" cmd /k "%~dp0start-frontend.bat"
echo Services launched! Backend on http://127.0.0.1:8000, Frontend on http://localhost:5173
