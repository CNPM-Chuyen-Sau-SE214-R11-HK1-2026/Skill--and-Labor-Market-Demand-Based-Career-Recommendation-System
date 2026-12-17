param(
    [switch]$Clean,
    [switch]$ConfirmDataLoss,
    [switch]$CheckOnly,
    [switch]$IsolatedVerify
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot

$hadDemoFlag = Test-Path Env:W4_DEMO_ACCOUNTS_ENABLED
$originalDemoFlag = if ($hadDemoFlag) {
    $env:W4_DEMO_ACCOUNTS_ENABLED
} else {
    $null
}

function Invoke-Docker {
    param([string[]]$DockerArgs)

    & docker @DockerArgs

    if ($LASTEXITCODE -ne 0) {
        throw "Docker command failed: docker $($DockerArgs -join ' ')"
    }
}

# Khong cho xoa database cua moi truong chinh.
if ($Clean -and -not $IsolatedVerify) {
    throw "Clean chi duoc phep khi dung -IsolatedVerify."
}

if ($Clean -and -not $ConfirmDataLoss) {
    throw "Can them -ConfirmDataLoss de xac nhan xoa du lieu test."
}

if ($CheckOnly -and ($Clean -or $ConfirmDataLoss)) {
    throw "CheckOnly khong duoc ket hop voi Clean."
}

if ($ConfirmDataLoss -and -not $Clean) {
    throw "ConfirmDataLoss chi su dung cung Clean."
}

$composeArgs = @("compose")

if ($IsolatedVerify) {
    $composeArgs += @(
        "--project-name", "career-w5t6-cleanverify",
        "--env-file", ".env",
        "-f", "scripts/docker-compose.clean-verify.yml"
    )
}

if ($CheckOnly -and -not (
    Test-Path -LiteralPath (Join-Path $root ".env") -PathType Leaf
)) {
    throw "Missing .env. Run without -CheckOnly to initialize it."
}

Push-Location $root

try {
    Write-Host "===== W5-T6 DEMO ENVIRONMENT ====="

    if ($IsolatedVerify) {
        Write-Host "Mode: ISOLATED VERIFICATION"
    }
    else {
        Write-Host "Mode: MAIN DEVELOPMENT"
    }

    if (-not $CheckOnly) {
        & (Join-Path $PSScriptRoot "init-env.ps1")

        if (-not $?) {
            throw "Environment initialization failed."
        }
    }

    Invoke-Docker -DockerArgs (
        $composeArgs + @("config", "--quiet")
    )

    if ($CheckOnly) {
        Write-Host "Configuration valid. No data changed."

        Invoke-Docker -DockerArgs (
            $composeArgs + @("ps")
        )

        return
    }

    $env:W4_DEMO_ACCOUNTS_ENABLED = "on"

    if ($Clean) {
        Write-Warning "Deleting ONLY the isolated test database volume."

        Invoke-Docker -DockerArgs (
            $composeArgs + @("down", "-v")
        )
    }

    Write-Host "===== STARTING SERVICES ====="

    Invoke-Docker -DockerArgs (
        $composeArgs + @("up", "-d", "--build", "--wait")
    )

    Write-Host "===== SERVICE STATUS ====="

    Invoke-Docker -DockerArgs (
        $composeArgs + @("ps")
    )

    Write-Host "===== DEMO READY ====="

    if ($IsolatedVerify) {
        Write-Host "Frontend: http://localhost:13000"
        Write-Host "Backend:  http://localhost:18080"
    }
    else {
        Write-Host "Frontend: http://localhost:3000"
        Write-Host "Backend:  http://localhost:8080"
    }
}
finally {
    if ($hadDemoFlag) {
        $env:W4_DEMO_ACCOUNTS_ENABLED = $originalDemoFlag
    }
    else {
        Remove-Item Env:W4_DEMO_ACCOUNTS_ENABLED `
            -ErrorAction SilentlyContinue
    }

    Pop-Location
}
