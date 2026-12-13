@echo off
setlocal
cd /d "%~dp0"
echo ========================================
echo       NEXORA 0.10.0 - INSTALL / TEST
echo ========================================
call npm install
if errorlevel 1 goto failed
call npm run check
if errorlevel 1 goto failed
echo.
echo All available project checks passed.
pause
exit /b 0
:failed
echo.
echo Install or verification failed. Read the error above.
pause
exit /b 1
