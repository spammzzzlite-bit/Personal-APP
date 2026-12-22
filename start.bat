@echo off
title Personal App
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed.
  echo Install the LTS version from https://nodejs.org and double-click start.bat again.
  pause
  exit /b 1
)

if not exist "node_modules\.bin\vite.cmd" (
  echo First run: installing. This needs the internet once.
  call npm install
  if errorlevel 1 (
    echo.
    echo Install failed. Check your internet connection and try again.
    pause
    exit /b 1
  )
)

echo Opening Personal App in your browser. Close this window to stop it.
call npm start
if errorlevel 1 pause
