@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Falta o Node.js neste computador. Vou abrir a pagina de download.
  echo  Instale a versao LTS e abra este arquivo de novo.
  start https://nodejs.org/pt
  pause
  exit /b
)
start "" /min cmd /c "timeout /t 2 >nul & start http://localhost:3000"
node server.js
pause
