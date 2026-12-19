@echo off
title FTA General Ledger - online
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Node.js is not installed on this computer. Install the LTS version from https://nodejs.org
  echo then restart the computer and double-click this file again.
  goto fail
)

set "CF="
if exist "%~dp0cloudflared.exe" set "CF=%~dp0cloudflared.exe"
if not defined CF (
  where cloudflared >nul 2>nul
  if not errorlevel 1 set "CF=cloudflared"
)
if not defined CF (
  echo.
  echo cloudflared.exe was not found.
  echo Download "cloudflared-windows-amd64.exe" from Cloudflare's download page,
  echo rename it to cloudflared.exe and put it in this folder:
  echo   %~dp0
  echo See GO-LIVE-FREE.md for the steps.
  goto fail
)

set "PORT=3000"
if exist .env for /f "tokens=2 delims==" %%p in ('findstr /r /c:"^PORT=[0-9][0-9]*" .env') do set "PORT=%%p"

curl -s -f -o nul http://localhost:%PORT%/api/health
if errorlevel 1 (
  echo Starting the ledger in its own window. Keep that window open too.
  start "FTA General Ledger" cmd /k start-ledger.bat
)

echo Waiting for the ledger to be ready (the first time can take several minutes)...
set /a TRIES=0
:waitledger
curl -s -f -o nul http://localhost:%PORT%/api/health
if not errorlevel 1 goto ledgerready
set /a TRIES+=1
if %TRIES% GEQ 200 (
  echo.
  echo The ledger did not start. Look at the "FTA General Ledger" window for the reason.
  goto fail
)
ping -n 4 127.0.0.1 >nul
goto waitledger
:ledgerready

echo The ledger is running. Opening the Cloudflare tunnel...
if exist tunnel.log del tunnel.log
start "Cloudflare tunnel - keep this open" /min "%CF%" tunnel --no-autoupdate --url http://localhost:%PORT% --logfile "%~dp0tunnel.log"

set "URL="
set /a TRIES=0
:waiturl
ping -n 3 127.0.0.1 >nul
if exist tunnel.log for /f "usebackq delims=" %%u in (`powershell -NoProfile -Command "$m = Select-String -Path tunnel.log -Pattern https://[a-z0-9-]+.trycloudflare.com | Select-Object -First 1; if ($m) { $m.Matches[0].Value }"`) do set "URL=%%u"
if defined URL goto online
set /a TRIES+=1
if %TRIES% GEQ 30 (
  echo.
  echo No online address yet. Check the internet connection, and look at the "Cloudflare tunnel" window.
  goto fail
)
goto waiturl

:online
echo.
echo ==============================================================
echo   YOUR LEDGER IS ONLINE AT:
echo.
echo   %URL%
echo.
echo   Send this address to your staff and clients.
echo   It works only while this computer is on and these windows are open.
echo   It changes every time you run this file again.
echo ==============================================================
echo %URL%> online-address.txt
start "" "%URL%"
echo.
echo To stop: close the "Cloudflare tunnel" and "FTA General Ledger" windows.
:fail
echo.
pause
