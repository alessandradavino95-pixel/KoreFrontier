param(
  [switch]$NoKillExisting
)

$ErrorActionPreference = 'Stop'

$ProjectRoot = 'C:\Users\AlessandraD''Avino\Progetti\KoreFrontier'
if (-not (Test-Path 'K:\')) {
  subst K: $ProjectRoot | Out-Null
  if (-not (Test-Path 'K:\')) {
    throw "Could not map K: to $ProjectRoot. Run: subst K: `"$ProjectRoot`""
  }
}

$env:PATH = 'C:\Program Files\nodejs;' + $env:PATH
Set-Location 'K:\'

if (-not (Test-Path 'K:\agent')) {
  throw 'Unita K: non disponibile. Esegui avvia-web.bat o: subst K: "' + $ProjectRoot + '"'
}

function Get-EnvValue([string]$Name) {
  $line = Get-Content 'K:\.env' -ErrorAction SilentlyContinue |
    Where-Object { $_ -match "^\s*$([regex]::Escape($Name))\s*=" } |
    Select-Object -First 1
  if (-not $line) { return $null }
  ($line -replace "^\s*$([regex]::Escape($Name))\s*=\s*", '').Trim().Trim('"').Trim("'")
}

$key = Get-EnvValue 'GEMINI_API_KEY'
if ([string]::IsNullOrWhiteSpace($key) -or $key -eq 'your_api_key_here') {
  Write-Host ''
  Write-Host 'ERRORE: GEMINI_API_KEY mancante o placeholder in K:\.env' -ForegroundColor Red
  Write-Host '1. Apri K:\.env in Cursor'
  Write-Host '2. Sostituisci your_api_key_here con la tua chiave Gemini'
  Write-Host '3. Salva il file (Ctrl+S) - fondamentale!'
  Write-Host '4. Rilancia: avvia-web.bat'
  Write-Host ''
  exit 1
}

$portText = Get-EnvValue 'PROXY_PORT'
$port = if ($portText) { [int]$portText } else { 8787 }
$vitePort = 5173
$proxyProc = $null

function Test-PortListening([int]$PortNum) {
  return [bool](netstat -ano | Select-String ":$PortNum\s" | Select-String 'LISTENING')
}

function Stop-PortProcess([int]$PortNum) {
  $listeners = netstat -ano | Select-String ":$PortNum\s" | Select-String 'LISTENING'
  if (-not $listeners) { return }
  $listenPid = ($listeners.ToString().Trim() -split '\s+')[-1]
  Write-Host "Arresto processo su porta ${PortNum} (PID $listenPid)..."
  Stop-Process -Id ([int]$listenPid) -Force -ErrorAction SilentlyContinue
  Start-Sleep -Seconds 1
}

if (Test-PortListening $port) {
  if ($NoKillExisting) {
    throw "Porta $port gia in uso. Chiudi il processo esistente o rilancia senza -NoKillExisting."
  }
  Stop-PortProcess $port
}

if (Test-PortListening $vitePort) {
  Stop-PortProcess $vitePort
}

Write-Host 'Avvio proxy Gemini (porta 8787)...'
$proxyProc = Start-Process -FilePath 'npm.cmd' `
  -ArgumentList 'run', 'server' `
  -WorkingDirectory 'K:\' `
  -PassThru `
  -WindowStyle Hidden

$deadline = (Get-Date).AddSeconds(25)
$proxyUp = $false
while ((Get-Date) -lt $deadline) {
  if ($proxyProc.HasExited) {
    Write-Host ''
    Write-Host 'ERRORE: il proxy si e chiuso subito. Controlla GEMINI_API_KEY in .env' -ForegroundColor Red
    Write-Host ''
    exit 1
  }
  if (Test-PortListening $port) {
    $proxyUp = $true
    break
  }
  Start-Sleep -Milliseconds 500
}

if (-not $proxyUp) {
  if ($proxyProc -and -not $proxyProc.HasExited) {
    Stop-Process -Id $proxyProc.Id -Force -ErrorAction SilentlyContinue
  }
  Write-Host ''
  Write-Host "ERRORE: proxy non in ascolto sulla porta $port dopo 25s." -ForegroundColor Red
  Write-Host ''
  exit 1
}

Write-Host "Proxy PRONTO su ws://127.0.0.1:${port}/ws" -ForegroundColor Green
Write-Host "Avvio client web su http://127.0.0.1:${vitePort} ..."
Write-Host 'Lascia questa finestra APERTA. Chiudila per fermare proxy e Vite.'
Write-Host ''

try {
  npm.cmd run web:dev
} finally {
  if ($proxyProc -and -not $proxyProc.HasExited) {
    Write-Host 'Arresto proxy...'
    Stop-Process -Id $proxyProc.Id -Force -ErrorAction SilentlyContinue
  }
}
