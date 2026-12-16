@echo off
setlocal
cd /d "%~dp0"

echo ========================================
echo          NEXORA 0.11.0 - START
echo ========================================

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 22.13+ is required. Install Node.js 22 LTS first.
  pause
  exit /b 1
)

node -e "const v=process.versions.node.split('.').map(Number); if(v[0]<22||(v[0]===22&&v[1]<13)){console.error('Detected Node.js '+process.versions.node+'. Required: 22.13+');process.exit(1)}"
if errorlevel 1 (
  pause
  exit /b 1
)

if not exist "node_modules\three\package.json" (
  echo Installing pinned project dependencies...
  call npm ci --no-audit
  if errorlevel 1 (
    echo Dependency installation failed. Check internet access and Node/npm versions.
    pause
    exit /b 1
  )
)

echo Starting NEXORA client and multiplayer server...
start "NEXORA Local Services" /D "%~dp0" cmd /k "npm run dev"
timeout /t 5 /nobreak >nul
start "" "http://localhost:5173"
echo.
echo NEXORA should open at http://localhost:5173
 echo Close the NEXORA Local Services window to stop both local services.
endlocal
