@echo off
setlocal EnableDelayedExpansion
set "PROJECT=C:\Users\AlessandraD'Avino\Progetti\KoreFrontier"
subst K: "%PROJECT%" 2>nul

set "PATH=C:\Program Files\nodejs;%PATH%"
cd /d K:\

echo ========================================
echo   KORə - Avvio client web (demo)
echo ========================================
echo.

echo [1/3] Avvio proxy + Vite...
start "KORə Web" powershell -NoProfile -ExecutionPolicy Bypass -File "K:\scripts\start-web.ps1"

echo [2/3] Attendo proxy sulla porta 8787...
set /a WAIT=0
:wait_proxy
netstat -ano | findstr ":8787" | findstr "LISTENING" >nul
if not errorlevel 1 goto proxy_ok
if !WAIT! GEQ 30 (
  echo.
  echo ERRORE: proxy non avviato dopo 30 secondi.
  echo Controlla la finestra "KORə Web" per errori API key.
  echo.
  pause
  exit /b 1
)
set /a WAIT+=1
timeout /t 1 /nobreak >nul
goto wait_proxy

:proxy_ok
echo Proxy attivo su porta 8787.

echo [3/3] Attendo Vite sulla porta 5173...
set /a VITE_WAIT=0
:wait_vite
netstat -ano | findstr ":5173" | findstr "LISTENING" >nul
if not errorlevel 1 goto vite_ok
if !VITE_WAIT! GEQ 20 (
  echo ATTENZIONE: Vite non ancora pronto. Apri manualmente http://127.0.0.1:5173
  goto done
)
set /a VITE_WAIT+=1
timeout /t 1 /nobreak >nul
goto wait_vite

:vite_ok
echo Apertura browser (una sola scheda)...
start "" http://127.0.0.1:5173

:done
echo.
echo PRONTO: usa SOLO http://127.0.0.1:5173 (non localhost).
echo Tocca "Chiama KORə" quando vedi "Proxy attivo".
echo Tieni aperta la finestra "KORə Web".
echo.
pause
endlocal
