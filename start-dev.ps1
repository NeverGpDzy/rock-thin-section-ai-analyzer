param(
  [switch]$EnsureSetup,
  [switch]$NoReload,
  [int]$BackendPort = 8000,
  [int]$FrontendPort = 5173
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$SetupScript = Join-Path $RepoRoot "setup-dev.ps1"
$BackendScript = Join-Path $RepoRoot "start-backend.ps1"
$FrontendScript = Join-Path $RepoRoot "start-frontend.ps1"
$PowerShellExe = "powershell.exe"

if ($EnsureSetup) {
  & $SetupScript
}

if (-not (Test-Path (Join-Path $RepoRoot ".venv\Scripts\python.exe"))) {
  throw "Virtual environment not found. Run .\setup-dev.ps1 first or use .\start-dev.ps1 -EnsureSetup."
}

if (-not (Test-Path (Join-Path $RepoRoot "frontend\node_modules"))) {
  throw "Frontend dependencies not found. Run .\setup-dev.ps1 first or use .\start-dev.ps1 -EnsureSetup."
}

$BackendArgs = @(
  "-NoExit",
  "-ExecutionPolicy", "Bypass",
  "-File", $BackendScript,
  "-Port", "$BackendPort"
)
if ($NoReload) {
  $BackendArgs += "-NoReload"
}

$FrontendArgs = @(
  "-NoExit",
  "-ExecutionPolicy", "Bypass",
  "-File", $FrontendScript,
  "-Port", "$FrontendPort"
)

Start-Process -FilePath $PowerShellExe -WorkingDirectory $RepoRoot -ArgumentList $BackendArgs | Out-Null
Start-Sleep -Seconds 2
Start-Process -FilePath $PowerShellExe -WorkingDirectory $RepoRoot -ArgumentList $FrontendArgs | Out-Null

Write-Host "Development windows started."
Write-Host "Frontend URL: http://127.0.0.1:$FrontendPort"
Write-Host "Backend URL: http://127.0.0.1:$BackendPort"
