@echo off
chcp 65001 >nul
title Permesso!
cd /d "%~dp0"
set "NODE=node"
for /d %%D in ("tools\node\node-v*-win-x64") do set "NODE=%%~fD\node.exe"
if exist "dist\index.html" goto gioca
echo.
echo   Preparo il gioco, un attimo...
"%NODE%" "node_modules\vite\bin\vite.js" build
if errorlevel 1 goto male
:gioca
"%NODE%" "scripts\serve.mjs" --apri
if not errorlevel 1 goto fine
:male
echo.
echo   Qualcosa non va: serve Node.js (nodejs.org) e, la prima volta, "npm install".
:fine
pause
