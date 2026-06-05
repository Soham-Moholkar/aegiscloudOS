param(
  [string]$BackendUrl,
  [int]$CareFlowPort = 9401,
  [int]$LedgerOpsPort = 9402,
  [int]$ColorSensePort = 9403,
  [string]$HostAddress = "0.0.0.0",
  [switch]$Heavy,
  [switch]$NoStopExisting
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$runtimePath = Join-Path $repoRoot ".runtime\current-runtime.json"
$manifestPath = Join-Path $repoRoot ".runtime\test-websites.json"
$logsDir = Join-Path $repoRoot "logs\servers"
$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$shellPath = (Get-Process -Id $PID).Path

New-Item -ItemType Directory -Force -Path $logsDir | Out-Null
New-Item -ItemType Directory -Force -Path (Split-Path $manifestPath -Parent) | Out-Null

if (-not $BackendUrl -and (Test-Path -LiteralPath $runtimePath)) {
  $runtime = Get-Content -LiteralPath $runtimePath -Raw | ConvertFrom-Json
  $BackendUrl = [string]$runtime.backend.url
}
if (-not $BackendUrl) {
  $BackendUrl = "http://127.0.0.1:8101"
}

function Stop-TestWebsiteProcessOnPort {
  param([int]$Port)
  try {
    $connection = Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction Stop | Select-Object -First 1
    if (-not $connection) {
      return
    }
    $process = Get-CimInstance Win32_Process -Filter "ProcessId=$($connection.OwningProcess)"
    if ($process.CommandLine -and $process.CommandLine -like "*test website*server.mjs*") {
      Stop-Process -Id $connection.OwningProcess -Force -ErrorAction SilentlyContinue
    }
  } catch {
  }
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

function Get-LanAddress {
  $preferred = Get-NetIPConfiguration |
    Where-Object { $_.IPv4Address -and $_.NetAdapter.Status -eq "Up" -and $_.IPv4DefaultGateway } |
    Sort-Object { if ($_.InterfaceAlias -match "Wi-?Fi|Wireless") { 0 } else { 1 } } |
    Select-Object -First 1
  if ($preferred) {
    return [string]$preferred.IPv4Address.IPAddress
  }
  $fallback = Get-NetIPConfiguration |
    Where-Object { $_.IPv4Address -and $_.NetAdapter.Status -eq "Up" } |
    Select-Object -First 1
  if ($fallback) {
    return [string]$fallback.IPv4Address.IPAddress
  }
  return "127.0.0.1"
}

if (-not $NoStopExisting) {
  Stop-TestWebsiteProcessOnPort -Port $CareFlowPort
  Stop-TestWebsiteProcessOnPort -Port $LedgerOpsPort
  Stop-TestWebsiteProcessOnPort -Port $ColorSensePort
  Start-Sleep -Milliseconds 500
}

$stdoutPath = Join-Path $logsDir "test-websites-$timestamp.log"
$stderrPath = Join-Path $logsDir "test-websites-$timestamp.err"
$serverPath = Join-Path $PSScriptRoot "server.mjs"
$lanAddress = Get-LanAddress

$command = "& { " +
  '$env:AEGISCLOUD_BACKEND_URL=''' + $BackendUrl + '''; ' +
  '$env:AEGISCLOUD_TEST_WEBSITE_HOST=''' + $HostAddress + '''; ' +
  '$env:AEGISCLOUD_CAREFLOW_PORT=''' + $CareFlowPort + '''; ' +
  '$env:AEGISCLOUD_LEDGEROPS_PORT=''' + $LedgerOpsPort + '''; ' +
  '$env:AEGISCLOUD_COLORSENSE_PORT=''' + $ColorSensePort + '''; ' +
  '$env:AEGISCLOUD_TEST_WEBSITE_HEAVY=''' + ($(if ($Heavy) { "1" } else { "0" })) + '''; ' +
  '$env:AEGISCLOUD_TEST_WEBSITE_CYCLE_MS=''' + ($(if ($Heavy) { "1800" } else { "6500" })) + '''; ' +
  '$env:AEGISCLOUD_TEST_WEBSITE_BURST_MULTIPLIER=''' + ($(if ($Heavy) { "5" } else { "1" })) + '''; ' +
  "node '$serverPath' " +
  "}"

$process = Start-Process `
  -FilePath $shellPath `
  -ArgumentList @("-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", $command) `
  -WorkingDirectory $repoRoot `
  -RedirectStandardOutput $stdoutPath `
  -RedirectStandardError $stderrPath `
  -WindowStyle Hidden `
  -PassThru

$careReady = Wait-HttpReady -Url "http://127.0.0.1:$CareFlowPort/__health"
$ledgerReady = Wait-HttpReady -Url "http://127.0.0.1:$LedgerOpsPort/__health"
$colorReady = Wait-HttpReady -Url "http://127.0.0.1:$ColorSensePort/__health"

if (-not ($careReady -and $ledgerReady -and $colorReady)) {
  if (-not $process.HasExited) {
    Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue
  }
  $errorTail = if (Test-Path -LiteralPath $stderrPath) {
    (Get-Content -LiteralPath $stderrPath -Tail 80) -join [Environment]::NewLine
  } else {
    "(no stderr log)"
  }
  throw "Test websites failed to become ready.`n$errorTail"
}

$listener = Get-NetTCPConnection -State Listen -LocalPort $CareFlowPort -ErrorAction SilentlyContinue | Select-Object -First 1
$serverPid = if ($listener) { [int]$listener.OwningProcess } else { $process.Id }

$manifest = [ordered]@{
  started_at = (Get-Date).ToString("o")
  backend_url = $BackendUrl
  listen_host = $HostAddress
  heavy_mode = [bool]$Heavy
  process_id = $serverPid
  launcher_pid = $process.Id
  log = $stdoutPath
  err = $stderrPath
  sites = @(
    [ordered]@{
      name = "CareFlow Clinics"
      industry = "Healthcare access platform"
      url = "http://127.0.0.1:$CareFlowPort"
      network_url = "http://${lanAddress}:$CareFlowPort"
      health_url = "http://127.0.0.1:$CareFlowPort/__health"
      burst_url = "http://127.0.0.1:$CareFlowPort/__burst"
      database = (Join-Path $PSScriptRoot "data\careflow-site-db.json")
      user = "careflow@aegiscloud.demo"
      project_slug = "storefront-pulse"
    },
    [ordered]@{
      name = "LedgerOps Exchange"
      industry = "Fintech settlement and risk platform"
      url = "http://127.0.0.1:$LedgerOpsPort"
      network_url = "http://${lanAddress}:$LedgerOpsPort"
      health_url = "http://127.0.0.1:$LedgerOpsPort/__health"
      burst_url = "http://127.0.0.1:$LedgerOpsPort/__burst"
      database = (Join-Path $PSScriptRoot "data\ledgerops-site-db.json")
      user = "ledgerops@aegiscloud.demo"
      project_slug = "cloud-autopilot"
    },
    [ordered]@{
      name = "ColorSense Studio"
      industry = "Color preference recommendation engine"
      url = "http://127.0.0.1:$ColorSensePort"
      network_url = "http://${lanAddress}:$ColorSensePort"
      health_url = "http://127.0.0.1:$ColorSensePort/__health"
      burst_url = "http://127.0.0.1:$ColorSensePort/__burst"
      database = (Join-Path $PSScriptRoot "data\colorsense-site-db.json")
      account_database = (Join-Path $PSScriptRoot "data\color-recommender-db.json")
      user = "colorsense@aegiscloud.demo"
      project_slug = "model-concierge"
    }
  )
}

$manifest | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $manifestPath -Encoding utf8

Write-Host "Test websites are running."
Write-Host "CareFlow Clinics:  http://127.0.0.1:$CareFlowPort"
Write-Host "LedgerOps Exchange: http://127.0.0.1:$LedgerOpsPort"
Write-Host "ColorSense Studio:  http://127.0.0.1:$ColorSensePort"
Write-Host "Network ColorSense: http://${lanAddress}:$ColorSensePort"
Write-Host "Manifest:          $manifestPath"
Write-Host "Log:               $stdoutPath"
