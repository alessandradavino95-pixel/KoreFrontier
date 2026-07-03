@echo off
setlocal EnableDelayedExpansion
set "PROJECT=%~dp0"
if "%PROJECT:~-1%"=="\" set "PROJECT=%PROJECT:~0,-1%"
set "REMOTE=https://github.com/alessandradavino95-pixel/KoreFrontier.git"

subst K: "%PROJECT%" 2>nul
set "PATH=C:\Program Files\Git\cmd;C:\Program Files\nodejs;%PATH%"
cd /d K:\

echo ========================================
echo   KORə - Push su GitHub
echo   %REMOTE%
echo ========================================
echo.

where git >nul 2>&1
if errorlevel 1 (
  echo ERRORE: Git non trovato. Installalo da https://git-scm.com/download/win
  pause
  exit /b 1
)

echo [1/6] Verifica .env ignorato...
git check-ignore -v .env >nul 2>&1
if errorlevel 1 (
  echo ERRORE: .env non e' in .gitignore. Non procedere.
  pause
  exit /b 1
)
echo OK: .env escluso da git.

if not exist ".git" (
  echo [2/6] Inizializzazione repository...
  git init -b main
) else (
  echo [2/6] Repository git gia' presente.
)

echo [3/6] Staging file...
git add .

echo [4/6] Controllo che .env NON sia staged...
git diff --cached --name-only | findstr /i /x ".env" >nul
if not errorlevel 1 (
  echo ERRORE: .env risulta staged. Push annullato.
  git reset HEAD .env 2>nul
  pause
  exit /b 1
)

git status --short
echo.

echo [5/6] Commit...
git diff --cached --quiet
if errorlevel 1 (
  git commit -m "Initial commit: KORə voice agent PoC (web demo + Gemini Live)"
) else (
  echo Nessuna modifica da committare.
)

git remote remove origin 2>nul
git remote add origin "%REMOTE%"

echo [6/6] Push su GitHub...
git pull origin main --rebase 2>nul
git push -u origin main
if errorlevel 1 (
  echo.
  echo Push fallito. Possibili cause:
  echo - Non autenticato: esegui "gh auth login" oppure usa un Personal Access Token
  echo - Repo remoto non accessibile
  echo.
  pause
  exit /b 1
)

echo.
echo Push completato: %REMOTE%
git rev-parse HEAD
echo.
echo Verifica: .env NON deve essere nel repo
git ls-files | findstr /i "\.env$" | findstr /v "example"
if not errorlevel 1 (
  echo ATTENZIONE: file .env tracciati da git!
) else (
  echo OK: solo .env.example puo' essere tracciato.
)
echo.
pause
endlocal
