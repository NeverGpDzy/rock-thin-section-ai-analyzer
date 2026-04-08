param(
  [string]$BindHost = "127.0.0.1",
  [int]$Port = 8000,
  [switch]$NoReload,
  [switch]$SkipInit
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendRoot = Join-Path $RepoRoot "backend\backend"
$PythonExe = Join-Path $RepoRoot ".venv\Scripts\python.exe"

function Assert-LastExitCode {
  param(
    [string]$StepName
  )

  if ($LASTEXITCODE -ne 0) {
    throw "$StepName failed with exit code $LASTEXITCODE."
  }
}

if (-not (Test-Path $PythonExe)) {
  throw "Virtual environment not found. Run .\setup-dev.ps1 first."
}

Push-Location $BackendRoot
try {
  if (-not $SkipInit) {
    Write-Host "Initializing database and storage directories..."
    & $PythonExe "scripts/init_db.py"
    Assert-LastExitCode -StepName "Backend initialization"
  }

  $UvicornArgs = @(
    "-m", "uvicorn",
    "app.main:app",
    "--host", $BindHost,
    "--port", "$Port"
  )

  if (-not $NoReload) {
    $UvicornArgs += "--reload"
  }

  Write-Host "Starting backend server at http://$BindHost`:$Port"
  & $PythonExe @UvicornArgs
  Assert-LastExitCode -StepName "Backend server"
}
finally {
  Pop-Location
}
