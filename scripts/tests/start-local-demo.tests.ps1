# Regression harness cho Windows PowerShell 5.1; Docker/HTTP giả lập, không thay runtime.
$ErrorActionPreference = 'Stop'
$startup = Join-Path $PSScriptRoot '../start-local-demo.ps1'
function Assert([bool]$Condition, [string]$Message) { if (-not $Condition) { throw $Message } }
function docker {
    $parts = @($args)
    $global:Calls.Add(($parts -join ' ')) | Out-Null
    $global:LASTEXITCODE = 0
    if ($parts[0] -eq 'info') {
        if ($global:EngineFailure) { $global:LASTEXITCODE = 1; return }
        return '28.0'
    }
    if ($parts[0] -eq 'ps') { return }
    if ($parts[0] -eq 'image' -and $parts[1] -eq 'ls') {
        if ($global:ProbeFailure) { $global:LASTEXITCODE = 7; return 'Docker Engine query failed' }
        $reference = ([string]$parts[-1]).Substring('reference='.Length)
        if (($global:MissingApps -and $reference -match '-(backend|frontend):latest$') -or
            ($global:MissingServices -and $reference -in @('postgres:16-alpine', 'axllent/mailpit:v1.30.4'))) { return }
        return 'fixture-image-id'
    }
    if ($parts[0] -eq 'compose') { $global:ComposePort = $env:CAREERREC_DEMO_MAILPIT_PORT; $global:CollectorFlags = @($env:CAREERREC_DEMO_SYNC, $env:CAREERREC_DEMO_ONET, $env:CAREERREC_DEMO_TECHJOBS, $env:CAREERREC_DEMO_PUBLICATION, $env:CAREERREC_DEMO_SAMPLE_READ); return }
    if ($parts[0] -eq 'pull') { return }
    throw "Docker command không mong đợi: $($parts -join ' ')"
}
function Get-NetTCPConnection {
    param($State, $LocalPort, $ErrorAction)
    if ($global:Occupied -and $LocalPort -eq 18025) { return [pscustomobject]@{ LocalPort = $LocalPort } }
}
function Invoke-WebRequest {
    param([switch]$UseBasicParsing, $Uri, $TimeoutSec)
    $global:Urls.Add([string]$Uri) | Out-Null
    return [pscustomobject]@{ StatusCode = 200 }
}
function Run-Case([string]$Name, [hashtable]$Options, [scriptblock]$Check, [string]$ExpectedError = '') {
    $global:Calls = New-Object 'System.Collections.Generic.List[string]'
    $global:Urls = New-Object 'System.Collections.Generic.List[string]'
    $global:MissingApps = $false; $global:MissingServices = $false
    $global:ProbeFailure = $false; $global:EngineFailure = $false; $global:Occupied = $false
    $global:ComposePort = ''
    foreach ($flag in @('MissingApps','MissingServices','ProbeFailure','EngineFailure','Occupied')) {
        if ($Options.ContainsKey($flag)) { Set-Variable -Name $flag -Value $Options[$flag] -Scope Global; $Options.Remove($flag) }
    }
    $before = $env:CAREERREC_DEMO_MAILPIT_PORT
    $env:CAREERREC_DEMO_MAILPIT_PORT = 'restoration-marker'
    try {
        $caught = ''
        try { & $startup -Project qa-pr54 @Options } catch { $caught = $_.Exception.Message }
        if ($ExpectedError) { Assert ($caught -like "*$ExpectedError*") "Sai lỗi: $caught" }
        else { Assert (-not $caught) $caught }
        Assert ($env:CAREERREC_DEMO_MAILPIT_PORT -eq 'restoration-marker') 'Không phục hồi environment'
        & $Check
        Write-Host "PASS $Name"
    } finally { $env:CAREERREC_DEMO_MAILPIT_PORT = $before }
}
Run-Case 'missing app/PostgreSQL/Mailpit images' @{MissingApps=$true;MissingServices=$true} {
    Assert ([bool]($Calls -match 'up .*--build')) 'Thiếu auto-build'
    Assert ($Calls.Contains('pull postgres:16-alpine')) 'Thiếu pull PostgreSQL'
    Assert ($Calls.Contains('pull axllent/mailpit:v1.30.4')) 'Thiếu pull Mailpit'
}
Run-Case 'explicit Build skips app probes' @{Build=$true;MissingApps=$true;MissingServices=$true} {
    Assert (-not ($Calls -match 'image ls.*(backend|frontend)')) 'Build vẫn dò app image'
    Assert ([bool]($Calls -match '--build')) 'Thiếu explicit build'
}
Run-Case 'prepared images offline path' @{} {
    Assert (-not ($Calls -match '^pull ')) 'Pull không cần thiết'
    Assert ([bool]($Calls -match '--no-build --pull never')) 'Sai đường đi offline'
    Assert ($Urls.Count -eq 3) 'Thiếu readiness URL'
}
Run-Case 'Stop' @{Action='Stop'} { Assert (-not ($Calls -match 'image ls|up -d')) 'Stop đã dò/build image' }
Run-Case 'Restart' @{Action='Restart'} { Assert ([bool]($Calls -match ' stop$')) 'Thiếu stop khi restart' }
Run-Case 'alternative Mailpit port' @{MailpitPort=18026} {
    Assert ($ComposePort -eq '18026') 'Compose port không đồng bộ'
    Assert ($Urls.Contains('http://127.0.0.1:18026/readyz')) 'Sai Mailpit health URL'
}
Run-Case 'occupied default port' @{Occupied=$true} {} '18025'
Run-Case 'image query daemon failure' @{ProbeFailure=$true} {} 'Không kiểm tra được Docker image'
Run-Case 'engine unavailable' @{EngineFailure=$true} {} 'Docker Desktop'
Write-Host 'PASS 9 startup regression cases'

Run-Case 'collectors default off' @{} {
    Assert (($CollectorFlags -join ',') -eq 'false,false,false,false,false') 'Default collectors/publication must be off'
}
Run-Case 'ONET alone' @{Onet=$true} {
    Assert (($CollectorFlags -join ',') -eq 'true,true,false,false,false') 'ONET must not enable TechJobs/publication/sample read'
}
Run-Case 'TechJobs alone' @{TechJobs=$true} {
    Assert (($CollectorFlags -join ',') -eq 'true,false,true,true,true') 'Preserve TechJobs opt-in behavior'
}
Run-Case 'both collectors' @{TechJobs=$true;Onet=$true} {
    Assert (($CollectorFlags -join ',') -eq 'true,true,true,true,true') 'Both providers must be independent'
}
Run-Case 'ONET with read samples' @{Onet=$true;ReadPublishedSamples=$true} {
    Assert (($CollectorFlags -join ',') -eq 'true,true,false,false,true') 'Read samples must not enable publication'
}
Run-Case 'ONET with verified publication' @{Onet=$true;VerifiedData=$true} {
    Assert (($CollectorFlags -join ',') -eq 'true,true,false,true,false') 'Preserve explicit VerifiedData flag'
}
Write-Host 'PASS 6 collector flag combinations (15 cases total)'
