param(
  [int]$IntervalSeconds = 20,
  [string]$Model = "qwen2.5-coder:7b"
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
$RuntimeDir = Join-Path $RepoRoot ".runtime\schema-ai-monitor"
$LogPath = Join-Path $RuntimeDir "monitor.log"
$ErrorLogPath = Join-Path $RuntimeDir "monitor-error.log"
$PidPath = Join-Path $RuntimeDir "monitor.pid"
$ManifestPath = Join-Path $RepoRoot ".runtime\schema-ai-monitor.json"

New-Item -ItemType Directory -Force -Path $RuntimeDir | Out-Null

if (Test-Path $PidPath) {
  $ExistingPid = Get-Content $PidPath -ErrorAction SilentlyContinue
  if ($ExistingPid) {
    $ExistingProcess = Get-Process -Id ([int]$ExistingPid) -ErrorAction SilentlyContinue
    if ($ExistingProcess) {
      Stop-Process -Id $ExistingProcess.Id -Force
    }
  }
}

$env:AEGISX_SCHEMA_MONITOR_INTERVAL_SECONDS = "$IntervalSeconds"
$env:AEGISX_SCHEMA_MONITOR_MODEL = $Model

$Node = (Get-Command node -ErrorAction Stop).Source
$ScriptPath = Join-Path $RepoRoot "scripts\aegisx-schema-monitor.mjs"
$Arguments = "`"$ScriptPath`" --watch --baseline"

$process = Start-Process -FilePath $Node `
  -ArgumentList $Arguments `
  -WorkingDirectory $RepoRoot `
  -WindowStyle Hidden `
  -RedirectStandardOutput $LogPath `
  -RedirectStandardError $ErrorLogPath `
  -PassThru

Set-Content -Path $PidPath -Value $process.Id

$manifest = [ordered]@{
  name = "AegisX Schema AI Monitor"
  pid = $process.Id
  model = $Model
  intervalSeconds = $IntervalSeconds
  startedAt = (Get-Date).ToUniversalTime().ToString("o")
  report = ".runtime/schema-ai-monitor/latest-report.md"
  reportJson = ".runtime/schema-ai-monitor/latest-report.json"
  log = ".runtime/schema-ai-monitor/monitor.log"
  errorLog = ".runtime/schema-ai-monitor/monitor-error.log"
  safetyMode = "review-only"
}

$manifest | ConvertTo-Json -Depth 3 | Set-Content -Path $ManifestPath

Write-Host "AegisX Schema AI Monitor started."
Write-Host "PID: $($process.Id)"
Write-Host "Model: $Model"
Write-Host "Report: .runtime/schema-ai-monitor/latest-report.md"
