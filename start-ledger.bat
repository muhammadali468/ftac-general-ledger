@echo off
cd /d "%~dp0"
if not exist .env (
  copy .env.example .env >nul
  echo Fill in ADMIN_PASSWORD in the file that opens, save it, close Notepad.
  notepad .env
)
if not exist node_modules (
  echo Installing, this takes a few minutes the first time...
  call npm install
)
if not exist dist\main.js call npm run build
call npm start
pause
