@echo off
setlocal
cd /d "%~dp0"
title SERVE-X IT Service Management Simulator
where node >nul 2>&1
if errorlevel 1 (
  echo.
  echo ERROR: Node.js is not installed or is not on PATH.
  echo Download the LTS version from https://nodejs.org/
  echo Then close this window and double-click START-WINDOWS.bat again.
  pause
  exit /b 1
)
node -e "const [major,minor]=process.versions.node.split('.').map(Number);if(major<22||(major===22&&minor<13)){console.error('ERROR: Node.js 22.13+ is required. Install Node.js 24 LTS.');process.exit(1)}"
if errorlevel 1 (pause & exit /b 1)
if not exist "node_modules\express" (
  echo Installing application dependencies. Internet is needed for first setup...
  call npm install
  if errorlevel 1 (echo npm install failed. & pause & exit /b 1)
)
echo.
echo Starting SERVE-X...
echo Browser URL: http://localhost:3000
echo Keep this window open while using the application.
echo.
start "" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 3; Start-Process 'http://localhost:3000'"
call npm start
if errorlevel 1 pause
