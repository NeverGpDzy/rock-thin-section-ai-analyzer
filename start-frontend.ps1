param(
  [string]$BindHost = "127.0.0.1",
  [int]$Port = 5173
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$FrontendRoot = Join-Path $RepoRoot "frontend"
$NodeModules = Join-Path $FrontendRoot "node_modules"

function Assert-LastExitCode {
  param(
    [string]$StepName
  )

  if ($LASTEXITCODE -ne 0) {
    throw "$StepName failed with exit code $LASTEXITCODE."
  }
}

if (-not (Test-Path $NodeModules)) {
  throw "Frontend dependencies not found. Run .\setup-dev.ps1 first."
}

Push-Location $FrontendRoot
try {
  Write-Host "Starting frontend server at http://$BindHost`:$Port"
  & npm.cmd run dev -- "--host=$BindHost" "--port=$Port"
  Assert-LastExitCode -StepName "Frontend server"
}
finally {
  Pop-Location
}
