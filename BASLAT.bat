@echo off
echo ============================================
echo   FlyTicket - Baslatiliyor...
echo ============================================
echo.

cd /d "%~dp0backend"

echo Paketler yukleniyor...
call npm install --silent 2>nul

echo.
echo Sunucu baslatiliyor...
echo Tarayicinizda http://localhost:5000 adresini acin
echo Kapatmak icin bu pencereyi kapatin veya CTRL+C basin
echo.

start http://localhost:5000

node server.js

pause
