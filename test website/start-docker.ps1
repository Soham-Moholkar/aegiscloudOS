param(
  [string]$BackendUrl,
  [switch]$UseHostBackend,
  [int]$ApiHostPort = 0,
  [int]$CareFlowHostPort = 0,
  [int]$LedgerOpsHostPort = 0,
  [int]$ColorSenseHostPort = 0,
  [switch]$Foreground
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$runtimeManifest = Join-Path $repoRoot ".runtime\current-runtime.json"

function Test-PortListening {
  param([int]$Port)
  try {
    $connection = Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction Stop |
      Select-Object -First 1
    return $null -ne $connection
  } catch {
    return $false
  }
}

function Find-HostPort {
  param(
    [int]$Preferred,
    [int]$FallbackStart
  )

  if (-not (Test-PortListening -Port $Preferred)) {
    return $Preferred
  }

  for ($port = $FallbackStart; $port -lt ($FallbackStart + 100); $port += 1) {
    if (-not (Test-PortListening -Port $port)) {
      return $port
    }
  }

  throw "Unable to find a free Docker host port near $FallbackStart."
}

if (-not $BackendUrl -and $UseHostBackend) {
  if (Test-Path -LiteralPath $runtimeManifest) {
    $runtime = Get-Content -LiteralPath $runtimeManifest | ConvertFrom-Json
    $BackendUrl = $runtime.backend.url
  } else {
    $BackendUrl = "http://host.docker.internal:8101"
  }
}

if ($BackendUrl) {
  $env:AEGISCLOUD_BACKEND_URL = $BackendUrl.Replace("127.0.0.1", "host.docker.internal").Replace("localhost", "host.docker.internal")
} else {
  Remove-Item Env:\AEGISCLOUD_BACKEND_URL -ErrorAction SilentlyContinue
}

if ($ApiHostPort -le 0) {
  $ApiHostPort = Find-HostPort -Preferred 8101 -FallbackStart 18101
}
if ($CareFlowHostPort -le 0) {
  $CareFlowHostPort = Find-HostPort -Preferred 9401 -FallbackStart 19401
}
if ($LedgerOpsHostPort -le 0) {
  $LedgerOpsHostPort = Find-HostPort -Preferred 9402 -FallbackStart 19402
}
if ($ColorSenseHostPort -le 0) {
  $ColorSenseHostPort = Find-HostPort -Preferred 9403 -FallbackStart 19403
}

$env:AEGISCLOUD_API_HOST_PORT = [string]$ApiHostPort
$env:AEGISCLOUD_CAREFLOW_HOST_PORT = [string]$CareFlowHostPort
$env:AEGISCLOUD_LEDGEROPS_HOST_PORT = [string]$LedgerOpsHostPort
$env:AEGISCLOUD_COLORSENSE_HOST_PORT = [string]$ColorSenseHostPort

$composeArgs = @("compose", "-f", (Join-Path $PSScriptRoot "docker-compose.yml"), "up", "--build")
if (-not $Foreground) {
  $composeArgs += "-d"
}

docker @composeArgs

if ($LASTEXITCODE -ne 0) {
  throw "Docker Compose failed with exit code $LASTEXITCODE. Start Docker Desktop and rerun this script."
}

Write-Host ""
Write-Host "Docker stack requested." -ForegroundColor Green
Write-Host "API:        http://127.0.0.1:$ApiHostPort"
Write-Host "CareFlow:   http://127.0.0.1:$CareFlowHostPort"
Write-Host "LedgerOps:  http://127.0.0.1:$LedgerOpsHostPort"
Write-Host "ColorSense: http://127.0.0.1:$ColorSenseHostPort"
