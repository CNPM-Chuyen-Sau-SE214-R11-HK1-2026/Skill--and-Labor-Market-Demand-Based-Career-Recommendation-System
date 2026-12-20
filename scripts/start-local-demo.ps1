param(
    [ValidatePattern('^[a-z0-9][a-z0-9_-]*$')]
    [string]$Project = 'careerrec-local-demo',
    [switch]$Build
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
    $composeArgs = @('compose', '-p', $Project, '-f', $composeFile, 'up', '-d', '--wait')
    if ($Build) { $composeArgs += '--build' }
    & docker @composeArgs
    if ($LASTEXITCODE -ne 0) { throw 'Không khởi động được CareerRec demo.' }
} finally {
    $random.Dispose()
    Remove-Item Env:CAREERREC_DEMO_PASSWORD -ErrorAction SilentlyContinue
    Remove-Item Env:CAREERREC_LOCAL_DEMO_JWT -ErrorAction SilentlyContinue
}
