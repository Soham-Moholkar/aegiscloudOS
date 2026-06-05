param(
  [int]$PreferredWebPort = 3001,
  [int]$PreferredApiPort = 8100,
  [int]$PortSearchWindow = 20,
  [string]$HostAddress = "127.0.0.1",
  [switch]$NetworkAccess,
  [switch]$SkipTestWebsites,
  [switch]$TestWebsiteHeavy,
  [int]$CareFlowPort = 9401,
  [int]$LedgerOpsPort = 9402,
  [int]$ColorSensePort = 9403,
  [switch]$OpenBrowser
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$logsDir = Join-Path $repoRoot "logs\servers"
$runtimeDir = Join-Path $repoRoot ".runtime"
$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$runtimeManifest = Join-Path $runtimeDir "current-runtime.json"
$shellPath = (Get-Process -Id $PID).Path

if ($NetworkAccess) {
  $HostAddress = "0.0.0.0"
}

New-Item -ItemType Directory -Force -Path $logsDir | Out-Null
New-Item -ItemType Directory -Force -Path $runtimeDir | Out-Null

function Test-PortFree {
  param([int]$Port)

  $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $Port)
  try {
    $listener.Start()
    return $true
  } catch {
    return $false
  } finally {
    try {
      $listener.Stop()
    } catch {
    }
  }
}

function Get-FreePort {
  param(
    [int]$PreferredPort,
    [int]$Attempts
  )

  for ($port = $PreferredPort; $port -lt ($PreferredPort + $Attempts); $port += 1) {
    if (Test-PortFree -Port $port) {
      return $port
    }
  }

  throw "Unable to find a free port starting at $PreferredPort within $Attempts attempts."
}

function Wait-HttpReady {
  param(
    [string]$Url,
    [int]$TimeoutSeconds = 90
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

function Get-ListeningProcessId {
  param(
    [int]$Port,
    [int]$TimeoutSeconds = 20
  )

  $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
  while ((Get-Date) -lt $deadline) {
    try {
      $connection = Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction Stop |
        Select-Object -First 1
      if ($connection) {
        return [int]$connection.OwningProcess
      }
    } catch {
    }

    Start-Sleep -Milliseconds 500
  }

  return $null
}

function Get-LogTail {
  param([string]$Path)

  if (-not (Test-Path -LiteralPath $Path)) {
    return "(log file not created yet)"
  }

  $content = Get-Content -LiteralPath $Path -Tail 20 -ErrorAction SilentlyContinue
  if (-not $content) {
    return "(log file is empty)"
  }

  return ($content -join [Environment]::NewLine)
}

function Start-BackgroundPowerShell {
  param(
    [string]$Command,
    [string]$StdOutPath,
    [string]$StdErrPath
  )

  return Start-Process `
    -FilePath $shellPath `
    -ArgumentList @("-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", $Command) `
    -WorkingDirectory $repoRoot `
    -RedirectStandardOutput $StdOutPath `
    -RedirectStandardError $StdErrPath `
    -WindowStyle Hidden `
    -PassThru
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

$pythonCommand = (Get-Command python -ErrorAction Stop).Source
$pnpmCommand = (Get-Command pnpm -ErrorAction Stop).Source
$testWebsiteManifest = Join-Path $runtimeDir "test-websites.json"

$apiPort = Get-FreePort -PreferredPort $PreferredApiPort -Attempts $PortSearchWindow
$webPort = Get-FreePort -PreferredPort $PreferredWebPort -Attempts $PortSearchWindow
if ($webPort -eq $apiPort) {
  $webPort = Get-FreePort -PreferredPort ($PreferredWebPort + 1) -Attempts $PortSearchWindow
}

$apiLog = Join-Path $logsDir "server-api-$apiPort-$timestamp.log"
$apiErr = Join-Path $logsDir "server-api-$apiPort-$timestamp.err"
$webLog = Join-Path $logsDir "server-web-$webPort-$timestamp.log"
$webErr = Join-Path $logsDir "server-web-$webPort-$timestamp.err"
$webDistDir = ".next-web-dev-$webPort"
$lanAddress = Get-LanAddress

$apiCommand = "& { " +
  '$env:PYTHONUTF8=''1''; ' +
  '$env:AEGISCLOUD_ENVIRONMENT=''development''; ' +
  '$env:AEGISCLOUD_DOCS_ENABLED=''true''; ' +
  '$env:AEGISCLOUD_PORTAL_DEMO_MODE=''true''; ' +
  '$env:AEGISCLOUD_ENABLE_DEMO_SEEDING=''true''; ' +
  '$env:AEGISCLOUD_AUTO_CREATE_TABLES=''true''; ' +
  "& '$pythonCommand' -m uvicorn app.main:app --app-dir apps/api --host 127.0.0.1 --port $apiPort --reload --reload-dir apps/api --reload-dir services " +
  "}"

$webCommand = "& { " +
  '$env:NEXT_DIST_DIR=''' + $webDistDir + '''; ' +
  '$env:NODE_ENV=''development''; ' +
  '$env:AEGISCLOUD_BACKEND_URL=''http://127.0.0.1:' + $apiPort + '''; ' +
  "& '$pnpmCommand' exec next dev --hostname $HostAddress --port $webPort " +
  "}"

$apiProcess = Start-BackgroundPowerShell -Command $apiCommand -StdOutPath $apiLog -StdErrPath $apiErr

if (-not (Wait-HttpReady -Url "http://127.0.0.1:$apiPort/health" -TimeoutSeconds 90)) {
  $apiOutput = Get-LogTail -Path $apiErr
  if ($apiOutput -eq "(log file is empty)") {
    $apiOutput = Get-LogTail -Path $apiLog
  }
  throw "API failed to become ready on port $apiPort.`n$apiOutput"
}

$webProcess = Start-BackgroundPowerShell -Command $webCommand -StdOutPath $webLog -StdErrPath $webErr

if (-not (Wait-HttpReady -Url "http://127.0.0.1:$webPort/login" -TimeoutSeconds 180)) {
  try {
    if (-not $webProcess.HasExited) {
      Stop-Process -Id $webProcess.Id -Force -ErrorAction SilentlyContinue
    }
  } catch {
  }
  try {
    if (-not $apiProcess.HasExited) {
      Stop-Process -Id $apiProcess.Id -Force -ErrorAction SilentlyContinue
    }
  } catch {
  }
  $webOutput = Get-LogTail -Path $webErr
  if ($webOutput -eq "(log file is empty)") {
    $webOutput = Get-LogTail -Path $webLog
  }
  throw "Web app failed to become ready on port $webPort.`n$webOutput"
}

$apiListenerPid = Get-ListeningProcessId -Port $apiPort
$webListenerPid = Get-ListeningProcessId -Port $webPort

$resolvedWebPid = if ($null -ne $webListenerPid) { $webListenerPid } else { $webProcess.Id }
$resolvedApiPid = if ($null -ne $apiListenerPid) { $apiListenerPid } else { $apiProcess.Id }

$runtime = [ordered]@{
  started_at = (Get-Date).ToString("o")
  frontend = [ordered]@{
    pid = $resolvedWebPid
    launcher_pid = $webProcess.Id
    port = $webPort
    url = "http://127.0.0.1:$webPort"
    network_url = "http://${lanAddress}:$webPort"
    login_url = "http://127.0.0.1:$webPort/login"
    network_login_url = "http://${lanAddress}:$webPort/login"
    app_url = "http://127.0.0.1:$webPort/app"
    network_app_url = "http://${lanAddress}:$webPort/app"
    log = $webLog
    err = $webErr
  }
  backend = [ordered]@{
    pid = $resolvedApiPid
    launcher_pid = $apiProcess.Id
    port = $apiPort
    url = "http://127.0.0.1:$apiPort"
    health_url = "http://127.0.0.1:$apiPort/health"
    docs_url = "http://127.0.0.1:$apiPort/docs"
    log = $apiLog
    err = $apiErr
  }
  network = [ordered]@{
    host = $HostAddress
    lan_ip = $lanAddress
    enabled = [bool]($HostAddress -eq "0.0.0.0")
  }
  demo_accounts = @(
    [ordered]@{ email = "client@acme.demo"; password = "demo-client-123" },
    [ordered]@{ email = "ops@aegiscloud.demo"; password = "demo-ops-123" },
    [ordered]@{ email = "careflow@aegiscloud.demo"; password = "careflow-demo-123" },
    [ordered]@{ email = "ledgerops@aegiscloud.demo"; password = "ledgerops-demo-123" },
    [ordered]@{ email = "colorsense@aegiscloud.demo"; password = "colorsense-demo-123" },
    [ordered]@{ email = "synthetic@aegiscloud.demo"; password = "synthetic-demo-123" }
  )
}

$runtime | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $runtimeManifest -Encoding utf8

try {
  $schemaMonitorScript = Join-Path $repoRoot "scripts\start-schema-ai-monitor.ps1"
  if (Test-Path -LiteralPath $schemaMonitorScript) {
    & $schemaMonitorScript | Out-Null
  }
} catch {
  Write-Warning "Local AI schema monitor did not start automatically: $($_.Exception.Message)"
}

foreach ($account in $runtime.demo_accounts) {
  try {
    $loginBody = @{
      email = $account.email
      password = $account.password
    } | ConvertTo-Json
    $loginResponse = Invoke-RestMethod `
      -Method Post `
      -Uri "http://127.0.0.1:$apiPort/api/v1/portal-auth/login" `
      -ContentType "application/json" `
      -Body $loginBody `
      -TimeoutSec 15

    $scope = $loginResponse.current_context
    $trainBody = @{
      tenant_id = $scope.tenant_id
      workspace_id = $scope.workspace_id
      project_id = $scope.project_id
      environment_id = $scope.environment_id
      persist_artifact = $true
    } | ConvertTo-Json

    Invoke-RestMethod `
      -Method Post `
      -Uri "http://127.0.0.1:$apiPort/api/v1/billing/ml-pipeline/train" `
      -Headers @{ "X-Session-Token" = $loginResponse.session_token } `
      -ContentType "application/json" `
      -Body $trainBody `
      -TimeoutSec 30 | Out-Null
  } catch {
    Write-Warning "Finance ML pretraining skipped for $($account.email): $($_.Exception.Message)"
  }
}

if (-not $SkipTestWebsites) {
  $testWebsiteScript = Join-Path $repoRoot "test website\start.ps1"
  if (Test-Path -LiteralPath $testWebsiteScript) {
    $testWebsiteArgs = @(
      "-BackendUrl", "http://127.0.0.1:$apiPort",
      "-HostAddress", $HostAddress,
      "-CareFlowPort", $CareFlowPort,
      "-LedgerOpsPort", $LedgerOpsPort,
      "-ColorSensePort", $ColorSensePort
    )
    if ($TestWebsiteHeavy) {
      $testWebsiteArgs += "-Heavy"
    }
    & $testWebsiteScript @testWebsiteArgs
    if (Test-Path -LiteralPath $testWebsiteManifest) {
      try {
        $runtime["test_websites"] = Get-Content -LiteralPath $testWebsiteManifest | ConvertFrom-Json
        $runtime | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $runtimeManifest -Encoding utf8
      } catch {
        Write-Warning "Test website manifest could not be attached to runtime manifest: $($_.Exception.Message)"
      }
    }
  } else {
    Write-Warning "Test website launcher was not found at $testWebsiteScript"
  }
}

if ($OpenBrowser) {
  Start-Process "http://127.0.0.1:$webPort/login" | Out-Null
}

Write-Host ""
Write-Host "AegisCloud is running." -ForegroundColor Green
Write-Host "Frontend: http://127.0.0.1:$webPort"
if ($HostAddress -eq "0.0.0.0") {
  Write-Host "Network:  http://${lanAddress}:$webPort"
}
Write-Host "Login:    http://127.0.0.1:$webPort/login"
Write-Host "App:      http://127.0.0.1:$webPort/app"
Write-Host "Backend:  http://127.0.0.1:$apiPort"
Write-Host "Docs:     http://127.0.0.1:$apiPort/docs"
Write-Host ""
Write-Host "Demo accounts:"
Write-Host "  client@acme.demo / demo-client-123"
Write-Host "  ops@aegiscloud.demo / demo-ops-123"
Write-Host "  careflow@aegiscloud.demo / careflow-demo-123"
Write-Host "  ledgerops@aegiscloud.demo / ledgerops-demo-123"
Write-Host "  colorsense@aegiscloud.demo / colorsense-demo-123"
Write-Host "  synthetic@aegiscloud.demo / synthetic-demo-123"
if (-not $SkipTestWebsites) {
  Write-Host ""
  Write-Host "Test websites:"
  Write-Host "  CareFlow:   http://127.0.0.1:$CareFlowPort"
  Write-Host "  LedgerOps:  http://127.0.0.1:$LedgerOpsPort"
  Write-Host "  ColorSense: http://127.0.0.1:$ColorSensePort"
  if ($HostAddress -eq "0.0.0.0") {
    Write-Host "  Network ColorSense: http://${lanAddress}:$ColorSensePort"
  }
}
Write-Host ""
Write-Host "Runtime manifest: $runtimeManifest"
Write-Host "Web log:           $webLog"
Write-Host "API log:           $apiLog"
