param(
  [switch]$NoKillExisting
)

$ErrorActionPreference = "Stop"

$ProjectRoot = 'C:\Users\AlessandraD''Avino\Progetti\KoreFrontier'
if (-not (Test-Path 'K:\')) {
  subst K: $ProjectRoot | Out-Null
  if (-not (Test-Path 'K:\')) {
    throw "Could not map K: to $ProjectRoot. Run: subst K: `"$ProjectRoot`""
  }
}

$env:PATH = 'C:\Program Files\nodejs;' + $env:PATH
Set-Location 'K:\'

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
  Write-Host '4. Rilancia: npm run start-proxy'
  Write-Host ''
  exit 1
}

$portText = Get-EnvValue 'PROXY_PORT'
$port = if ($portText) { [int]$portText } else { 8787 }

$listeners = netstat -ano | Select-String ":$port\s" | Select-String 'LISTENING'
if ($listeners) {
  $listenPid = ($listeners.ToString().Trim() -split '\s+')[-1]
  if (-not $NoKillExisting) {
    Write-Host "Stopping process on port ${port} (PID $listenPid)..."
    Stop-Process -Id ([int]$listenPid) -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 1
  } else {
    throw "Port $port is already in use (PID $listenPid). Re-run without -NoKillExisting or stop that process manually."
  }
}

Write-Host "Starting KOR proxy on port $port..."
npm.cmd run server
