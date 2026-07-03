@echo off
setlocal EnableDelayedExpansion
set "PROJECT=C:\Users\AlessandraD'Avino\Progetti\KoreFrontier"
subst K: "%PROJECT%" 2>nul

set "PATH=C:\Program Files\nodejs;%PATH%"
cd /d K:\

where cloudflared >nul 2>&1
if errorlevel 1 (
  echo.
  echo ERRORE: cloudflared non trovato nel PATH.
  echo Installalo da: https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/
  echo Poi riavvia il terminale e rilancia avvia-tunnel.bat
  echo.
  pause
  exit /b 1
)

echo ========================================
echo   KORə - Tunnel HTTPS (PC + mobile)
echo ========================================
echo.

echo [1/3] Avvio proxy + Vite...
start "KORə Web" powershell -NoProfile -ExecutionPolicy Bypass -File "K:\scripts\start-web.ps1"

echo Attendo avvio server (5 secondi)...
timeout /t 5 /nobreak >nul

echo [2/3] Avvio tunnel Cloudflare verso http://localhost:5173
echo Copia l'URL HTTPS mostrato da cloudflared e aprilo su PC o smartphone.
echo.
start "KORə Tunnel" cloudflared tunnel --url http://localhost:5173

echo.
echo Tunnel avviato. Usa l'URL HTTPS per demo vocale su mobile.
echo Chiudi le finestre "KORə Web" e "KORə Tunnel" per fermare tutto.
echo.
pause
endlocal
