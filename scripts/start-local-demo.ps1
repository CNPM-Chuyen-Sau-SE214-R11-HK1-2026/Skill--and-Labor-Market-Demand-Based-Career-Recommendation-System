param(
    [ValidatePattern('^[a-z0-9][a-z0-9_-]*$')]
    [string]$Project = 'careerrec-local-demo',
    [switch]$Build,
    [switch]$VerifiedData,
    [switch]$TechJobs
)

$ErrorActionPreference = 'Stop'
$composeFile = Join-Path $PSScriptRoot 'docker-compose.local-demo.yml'
$random = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$secret = New-Object byte[] 48
try {
    $random.GetBytes($secret)
    # Thông tin đăng nhập công khai, chỉ dùng trong Compose demo.
    $env:CAREERREC_DEMO_PASSWORD = 'CareerRecDemo@2026'
    $env:CAREERREC_LOCAL_DEMO_JWT = [Convert]::ToBase64String($secret)
    $env:CAREERREC_DEMO_PUBLICATION = if ($VerifiedData -or $TechJobs) { 'true' } else { 'false' }
    $env:CAREERREC_DEMO_TECHJOBS = if ($TechJobs) { 'true' } else { 'false' }
    $env:CAREERREC_DEMO_SAMPLE_SCOPE = ''
    if ($TechJobs) {
        $sha = [System.Security.Cryptography.SHA256]::Create()
        try {
            $bytes = [Text.Encoding]::UTF8.GetBytes('[full stack developer, software developer]')
            $digest = [BitConverter]::ToString($sha.ComputeHash($bytes)).Replace('-', '').ToLowerInvariant()
            $env:CAREERREC_DEMO_SAMPLE_SCOPE = "6:hcm:6:7:${digest}:Software Developer"
        } finally { $sha.Dispose() }
    }
    $composeArgs = @('compose', '-p', $Project, '-f', $composeFile, 'up', '-d', '--wait')
    if ($Build) { $composeArgs += '--build' }
    & docker @composeArgs
    if ($LASTEXITCODE -ne 0) { throw 'Không khởi động được CareerRec demo.' }
} finally {
    $random.Dispose()
    Remove-Item Env:CAREERREC_DEMO_PASSWORD -ErrorAction SilentlyContinue
    Remove-Item Env:CAREERREC_LOCAL_DEMO_JWT -ErrorAction SilentlyContinue
    Remove-Item Env:CAREERREC_DEMO_PUBLICATION -ErrorAction SilentlyContinue
    Remove-Item Env:CAREERREC_DEMO_TECHJOBS -ErrorAction SilentlyContinue
    Remove-Item Env:CAREERREC_DEMO_SAMPLE_SCOPE -ErrorAction SilentlyContinue
}
