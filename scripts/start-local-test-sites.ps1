param(
  [string]$BackendUrl,
  [int]$RetailPort = 9301,
  [int]$OpsPort = 9302
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$runtimePath = Join-Path $repoRoot ".runtime\current-runtime.json"
$sitesManifest = Join-Path $repoRoot ".runtime\local-test-sites.json"
$logsDir = Join-Path $repoRoot "logs\servers"
$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$shellPath = (Get-Process -Id $PID).Path

New-Item -ItemType Directory -Force -Path $logsDir | Out-Null
New-Item -ItemType Directory -Force -Path (Split-Path $sitesManifest -Parent) | Out-Null

if (-not $BackendUrl) {
  if (Test-Path -LiteralPath $runtimePath) {
    $runtime = Get-Content -LiteralPath $runtimePath -Raw | ConvertFrom-Json
    $BackendUrl = [string]$runtime.backend.url
  }
}

if (-not $BackendUrl) {
  $BackendUrl = "http://127.0.0.1:8101"
}

function Wait-HttpReady {
  param(
    [string]$Url,
    [int]$TimeoutSeconds = 45
  )
  $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
  while ((Get-Date) -lt $deadline) {
    try {
      $response = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 5
      if ($response.StatusCode -ge 200 -and $response.StatusCode -lt 500) {
        return $true
      }
    } catch {
    }
    Start-Sleep -Seconds 1
  }
  return $false
}

$stdoutPath = Join-Path $logsDir "local-test-sites-$timestamp.log"
$stderrPath = Join-Path $logsDir "local-test-sites-$timestamp.err"
$command = "& { " +
  '$env:AEGISCLOUD_BACKEND_URL=''' + $BackendUrl + '''; ' +
  '$env:AEGISCLOUD_RETAIL_PORT=''' + $RetailPort + '''; ' +
  '$env:AEGISCLOUD_OPS_PORT=''' + $OpsPort + '''; ' +
  "node demo/local-test-sites/server.mjs " +
  "}"

$process = Start-Process `
  -FilePath $shellPath `
  -ArgumentList @("-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", $command) `
  -WorkingDirectory $repoRoot `
  -RedirectStandardOutput $stdoutPath `
  -RedirectStandardError $stderrPath `
  -WindowStyle Hidden `
  -PassThru

$retailReady = Wait-HttpReady -Url "http://127.0.0.1:$RetailPort/__health"
$opsReady = Wait-HttpReady -Url "http://127.0.0.1:$OpsPort/__health"

if (-not ($retailReady -and $opsReady)) {
  if (-not $process.HasExited) {
    Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue
  }
  $errorTail = if (Test-Path -LiteralPath $stderrPath) {
    (Get-Content -LiteralPath $stderrPath -Tail 40) -join [Environment]::NewLine
  } else {
    "(no stderr log)"
  }
  throw "Local test sites failed to become ready.`n$errorTail"
}

$manifest = [ordered]@{
  started_at = (Get-Date).ToString("o")
  backend_url = $BackendUrl
  process_id = $process.Id
  log = $stdoutPath
  err = $stderrPath
  sites = @(
    [ordered]@{
      name = "Retail Storefront Test Site"
      url = "http://127.0.0.1:$RetailPort"
      health_url = "http://127.0.0.1:$RetailPort/__health"
      load_url = "http://127.0.0.1:$RetailPort/__load?mode=full"
      user = "client@acme.demo"
      project_slug = "storefront-pulse"
    },
    [ordered]@{
      name = "Operations Control Test Site"
      url = "http://127.0.0.1:$OpsPort"
      health_url = "http://127.0.0.1:$OpsPort/__health"
      load_url = "http://127.0.0.1:$OpsPort/__load?mode=full"
      user = "ops@aegiscloud.demo"
      project_slug = "cloud-autopilot"
    }
  )
}

$manifest | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $sitesManifest -Encoding utf8

Write-Host "Local test sites are running."
Write-Host "Retail:     http://127.0.0.1:$RetailPort"
Write-Host "Operations: http://127.0.0.1:$OpsPort"
Write-Host "Manifest:   $sitesManifest"
Write-Host "Log:        $stdoutPath"
