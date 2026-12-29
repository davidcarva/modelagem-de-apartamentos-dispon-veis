@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Falta o Node.js neste computador. Abra o iniciar.bat para instalar.
  pause
  exit /b
)
set "REVISAO=1"
set "PORT=3001"
set "HOST=127.0.0.1"
start "" /min cmd /c "timeout /t 2 >nul & start http://localhost:3001/revisar"
node server.js
pause
