@echo off
setlocal
set "PROJECT=C:\Users\AlessandraD'Avino\Progetti\KoreFrontier"
subst K: "%PROJECT%" 2>nul
set "PATH=C:\Program Files\nodejs;%PATH%"
cd /d K:\
echo ========================================
echo   KORe - Proxy Gemini Live API
echo ========================================
echo Lascia questa finestra APERTA durante l'uso dell'app.
echo.
call npm.cmd run start-proxy
echo.
echo Proxy terminato.
pause
endlocal
