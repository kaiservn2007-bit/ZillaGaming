@echo off
title He Thong Cham Soc Khach Hang AI
echo ===================================================
echo   KHOI DONG DU AN CHAM SOC KHACH HANG TICH HOP AI
echo ===================================================

SET "NODE_PATH=%~dp0tools\node-v20.11.1-win-x64"
SET "PATH=%NODE_PATH%;%PATH%"

echo.
echo [1/2] Dang khoi dong Backend Server...
cd /d "%~dp0backend"
start "Backend Server (Port 5000)" cmd /k "npm run dev"

echo.
echo [2/2] Dang khoi dong Frontend Server...
cd /d "%~dp0frontend"
start "Frontend Server (Port 5173)" cmd /k "npm run dev"

echo.
echo Hoan tat! Hai cua so Server da duoc mo.
echo Ban co the truy cap du an tai: http://localhost:5173
echo.
pause
