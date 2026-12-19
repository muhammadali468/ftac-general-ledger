@echo off
title FTA General Ledger
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Node.js is not installed on this computer, so the ledger cannot start.
  echo Install the LTS version from https://nodejs.org , then double-click this file again.
  echo If you just installed it, restart the computer first.
  goto fail
)
for /f "tokens=1 delims=v." %%a in ('node -v') do set NODEMAJOR=%%a
if %NODEMAJOR% LSS 22 (
  echo.
  echo Your Node.js is too old. Install the LTS version 22 or newer from https://nodejs.org
  goto fail
)

if not exist package.json (
  echo.
  echo This file must stay inside the unzipped ledger folder, next to package.json.
  echo Unzip the whole zip first, then double-click start-ledger.bat inside that folder.
  goto fail
)

if not exist .env (
  copy .env.example .env >nul
  echo Type a password after ADMIN_PASSWORD= in the Notepad window, save it, and close Notepad.
  notepad .env
)

if not exist data\ledger.sqlite (
  findstr /r /c:"^ADMIN_PASSWORD=.........*" .env >nul
  if errorlevel 1 (
    echo.
    echo The first admin password is missing or shorter than 8 characters.
    echo Type it after ADMIN_PASSWORD= in Notepad, save, close Notepad, then double-click this file again.
    notepad .env
    goto fail
  )
)

if not exist node_modules\@nestjs\core (
  echo Installing, this takes a few minutes the first time. Internet is needed.
  call npm install
  if errorlevel 1 (
    echo.
    echo Installing failed. Check the internet connection and try again.
    goto fail
  )
)

if not exist dist\main.js (
  call npm run build
  if errorlevel 1 (
    echo.
    echo Building failed. Send a photo of this window to Claude.
    goto fail
  )
)

echo.
echo Starting. When it says "General Ledger is running", open http://localhost:3000 in Chrome.
echo Keep this window open while you use the ledger.
echo.
start "" /min cmd /c "ping -n 7 127.0.0.1 >nul & start http://localhost:3000"
call npm start
echo.
echo The ledger stopped. If you see an error above, send a photo of this window to Claude.
echo If it says EADDRINUSE, the ledger is already running in another window, or change PORT in .env.
:fail
echo.
pause
