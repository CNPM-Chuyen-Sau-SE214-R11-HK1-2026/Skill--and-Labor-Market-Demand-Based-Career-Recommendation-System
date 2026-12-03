
param(
    [switch]$Clean,
    [switch]$ConfirmDataLoss,
    [switch]$CheckOnly
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot

function Invoke-Docker {
    param([string[]]$DockerArgs)

    & docker @DockerArgs

    if ($LASTEXITCODE -ne 0) {
        throw "Docker command failed: docker $($DockerArgs -join ' ')"
    }
}

if ($CheckOnly -and ($Clean -or $ConfirmDataLoss)) {
    throw "CheckOnly cannot be combined with Clean."
}

if ($Clean -and -not $ConfirmDataLoss) {
    throw "Clean deletes PostgreSQL data. Add -ConfirmDataLoss to confirm."
}

Push-Location $root

try {
    Write-Host "===== W5-T6 DEMO ENVIRONMENT ====="

    if (-not $CheckOnly) {
        & powershell.exe -NoProfile -ExecutionPolicy Bypass `
            -File (Join-Path $PSScriptRoot "init-env.ps1")

        if ($LASTEXITCODE -ne 0) {
            throw "Environment initialization failed."
        }
    }

    Invoke-Docker -DockerArgs @("compose", "config", "--quiet")

    if ($CheckOnly) {
        Write-Host "Configuration valid. No data changed."
        Invoke-Docker -DockerArgs @("compose", "ps")
        return
    }

    $env:W4_DEMO_ACCOUNTS_ENABLED = "on"

    if ($Clean) {
        Write-Warning "Deleting the current Compose project's database volume."
        Invoke-Docker -DockerArgs @("compose", "down", "-v")
    }

    Write-Host "===== STARTING DEMO SERVICES ====="

    Invoke-Docker -DockerArgs @(
        "compose", "up", "-d", "--build", "--wait"
    )

    Write-Host "===== SERVICE STATUS ====="
    Invoke-Docker -DockerArgs @("compose", "ps")

    Write-Host "===== DEMO READY ====="
    Write-Host "Frontend: http://localhost:3000"
    Write-Host "Backend:  http://localhost:8080"
}
finally {
    Pop-Location
}
