@echo off
setlocal EnableDelayedExpansion
set "PROJECT=C:\Users\AlessandraD'Avino\Progetti\KoreFrontier"
subst K: "%PROJECT%" 2>nul

rem Gradle/Java falliscono con apostrofo nel percorso utente (D'Avino): cache e temp su K:\
set "GRADLE_USER_HOME=K:\.gradle"
set "TEMP=K:\temp"
set "TMP=K:\temp"
if not exist "K:\temp" mkdir "K:\temp"
if not exist "K:\.gradle" mkdir "K:\.gradle"

set "PATH=C:\Program Files\nodejs;%PATH%"
set "JAVA_HOME=C:\Program Files\Android\Android Studio\jbr"
set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
set "PATH=%JAVA_HOME%\bin;%ANDROID_HOME%\platform-tools;%ANDROID_HOME%\emulator;%PATH%"

cd /d K:\
echo ========================================
echo   KORe - Build e avvio app Android
echo ========================================
echo JAVA_HOME=%JAVA_HOME%
echo ANDROID_HOME=%ANDROID_HOME%
echo.

echo [1/3] Verifica emulatore collegato...
adb devices
adb devices | findstr /R "device$" | findstr /V "List" >nul
if errorlevel 1 (
  echo.
  echo Nessun emulatore attivo. Cerco un AVD installato...
  set "AVD_NAME="
  for /f "usebackq delims=" %%A in (`emulator -list-avds 2^>nul`) do (
    if not defined AVD_NAME set "AVD_NAME=%%A"
  )
  if not defined AVD_NAME (
    echo.
    echo ERRORE: Nessun emulatore virtuale ^(AVD^) trovato.
    echo Crea un dispositivo in Android Studio ^(Device Manager^) e riprova.
    echo.
    pause
    exit /b 1
  )
  echo Avvio emulatore: !AVD_NAME!
  start "KORe Emulator" /MIN emulator -avd !AVD_NAME! -no-snapshot-load
  echo Attendo che l'emulatore si avvii ^(1-3 minuti^)...
  adb wait-for-device
  set /a WAIT=0
  :wait_boot
  for /f "delims=" %%B in ('adb shell getprop sys.boot_completed 2^>nul') do set "BOOT=%%B"
  if "!BOOT!"=="1" goto boot_ok
  if !WAIT! GEQ 180 (
    echo.
    echo ERRORE: emulatore avviato ma non pronto dopo 3 minuti.
    echo Chiudi l'emulatore, riapri Android Studio e riprova.
    echo.
    pause
    exit /b 1
  )
  set /a WAIT+=5
  timeout /t 5 /nobreak >nul
  goto wait_boot
  :boot_ok
  echo Emulatore pronto.
  adb devices
)

echo.
echo [2/3] Build e installazione app ^(10-20 min la prima volta^)...
call npm.cmd run android
set EXITCODE=%ERRORLEVEL%

echo.
if %EXITCODE%==0 (
  echo SUCCESSO: app installata sull'emulatore.
  echo Ora apri KORe e tocca "Chiama KORe".
  echo Assicurati che avvia-proxy.bat sia ancora aperto.
) else (
  echo ERRORE build ^(codice %EXITCODE%^). Leggi i messaggi sopra.
)
echo.
pause
endlocal
exit /b %EXITCODE%
