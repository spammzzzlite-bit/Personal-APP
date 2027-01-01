@echo off
title Personal App on your phone
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed.
  echo Install the LTS version from https://nodejs.org and double-click online.bat again.
  pause
  exit /b 1
)
if not exist "node_modules\.bin\vite.cmd" (
  echo First run: installing. This needs the internet once.
  call npm install
)
node online\put.mjs
echo.
pause
