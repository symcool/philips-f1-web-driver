@echo off
rem Philips F1 Web Driver - Windows launcher.
rem Tries Node.js first, then falls back to the bundled PowerShell server,
rem so a fresh Windows 10/11 machine needs nothing installed.
setlocal
cd /d "%~dp0"
title Philips F1 Web Driver - SPK9418

where node >nul 2>nul
if errorlevel 1 goto :powershell

node "%~dp0serve.js" %*
goto :done

:powershell
echo.
echo   Node.js not found - using the built-in PowerShell server.
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\serve.ps1"
goto :done

:done
if errorlevel 1 (
  echo.
  echo   The local server exited with an error.
  echo   You can also open index.html in Chrome or Edge manually.
  echo.
  pause
)
endlocal
