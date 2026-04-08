param(
  [switch]$ForceFrontendInstall
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendRoot = Join-Path $RepoRoot "backend\backend"
$FrontendRoot = Join-Path $RepoRoot "frontend"
$VenvRoot = Join-Path $RepoRoot ".venv"
$PythonExe = Join-Path $VenvRoot "Scripts\python.exe"

function Assert-LastExitCode {
  param(
    [string]$StepName
  )

  if ($LASTEXITCODE -ne 0) {
    throw "$StepName failed with exit code $LASTEXITCODE."
  }
}

function New-ProjectVenv {
  if (Get-Command python -ErrorAction SilentlyContinue) {
    & python -m venv $VenvRoot
    Assert-LastExitCode -StepName "Virtual environment creation"
    return
  }

  if (Get-Command py -ErrorAction SilentlyContinue) {
    & py -3 -m venv $VenvRoot
    Assert-LastExitCode -StepName "Virtual environment creation"
    return
  }

  throw "Python 3.11+ is required. Install Python first."
}

if (-not (Test-Path $PythonExe)) {
  Write-Host "Creating project virtual environment: $VenvRoot"
  New-ProjectVenv
}
else {
  Write-Host "Using existing virtual environment: $VenvRoot"
}

Write-Host "Installing backend dependencies..."
& $PythonExe -m pip install -r (Join-Path $BackendRoot "requirements-dev.txt")
Assert-LastExitCode -StepName "Backend dependency installation"

$FrontendNodeModules = Join-Path $FrontendRoot "node_modules"
if ($ForceFrontendInstall -or -not (Test-Path $FrontendNodeModules)) {
  Write-Host "Installing frontend dependencies..."
  Push-Location $FrontendRoot
  try {
    & npm install
    Assert-LastExitCode -StepName "Frontend dependency installation"
  }
  finally {
    Pop-Location
  }
}
else {
  Write-Host "frontend/node_modules already exists. Skipping npm install. Use -ForceFrontendInstall to reinstall."
}

Write-Host ""
Write-Host "Setup complete."
Write-Host "Backend: powershell -ExecutionPolicy Bypass -File .\start-backend.ps1"
Write-Host "Frontend: powershell -ExecutionPolicy Bypass -File .\start-frontend.ps1"
Write-Host "All in one: powershell -ExecutionPolicy Bypass -File .\start-dev.ps1"
