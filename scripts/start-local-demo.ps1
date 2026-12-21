param(
    [ValidatePattern('^[a-z0-9][a-z0-9_-]*$')]
    [string]$Project = 'careerrec-local-demo',
    [ValidateSet('Start', 'Stop', 'Restart')]
    [string]$Action = 'Start',
    [ValidateRange(1024, 65535)]
    [int]$MailpitPort = 18025,
    [switch]$Build,
    [switch]$ReadPublishedSamples,
    [switch]$VerifiedData,
    [switch]$TechJobs,
    [switch]$Onet
)

$ErrorActionPreference = 'Stop'
if ($MailpitPort -in @(13077, 18077)) { throw 'Cổng Mailpit trùng cổng frontend/backend demo.' }
function Test-DockerImage([string]$Reference) {
    $imageIds = & docker image ls --quiet --filter "reference=$Reference"
    if ($LASTEXITCODE -ne 0) { throw "Không kiểm tra được Docker image $Reference. Kiểm tra Docker Engine và quyền truy cập." }
    return -not [string]::IsNullOrWhiteSpace(($imageIds -join ''))
}
$composeFile = Join-Path $PSScriptRoot 'docker-compose.local-demo.yml'
$envNames = @('CAREERREC_DEMO_MAILPIT_PORT', 'CAREERREC_DEMO_PASSWORD', 'CAREERREC_LOCAL_DEMO_JWT', 'CAREERREC_DEMO_SAMPLE_READ', 'CAREERREC_DEMO_PUBLICATION',
    'CAREERREC_DEMO_TECHJOBS', 'CAREERREC_DEMO_ONET', 'CAREERREC_DEMO_SYNC', 'CAREERREC_DEMO_SAMPLE_SCOPE')
$savedEnvironment = @{}
foreach ($name in $envNames) { $savedEnvironment[$name] = [Environment]::GetEnvironmentVariable($name, 'Process') }
try {
    & docker info --format '{{.ServerVersion}}' | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Docker Engine trả về lỗi.' }
} catch {
    throw "Docker Desktop chưa sẵn sàng. Kiểm tra Linux Engine và Docker CLI. Chi tiết: $($_.Exception.Message)"
}
$random = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$secret = New-Object byte[] 48
try {
    $random.GetBytes($secret)
    # Thông tin đăng nhập công khai, chỉ dùng trong Compose demo.
    $env:CAREERREC_DEMO_PASSWORD = 'CareerRecDemo@2026'
    $env:CAREERREC_DEMO_MAILPIT_PORT = [string]$MailpitPort
    $env:CAREERREC_LOCAL_DEMO_JWT = [Convert]::ToBase64String($secret)
    # Tái sử dụng secret của container hiện có để khởi động lặp lại không đổi phiên đăng nhập.
    $backendId = & docker ps -aq --filter "name=^/$Project-backend-1$" --filter "label=com.docker.compose.project=$Project"
    if ($backendId) {
        $containerEnv = & docker inspect $backendId --format '{{json .Config.Env}}' | ConvertFrom-Json
        $jwt = $containerEnv | Where-Object { $_.StartsWith('JWT_SECRET=') } | Select-Object -First 1
        if ($jwt) { $env:CAREERREC_LOCAL_DEMO_JWT = $jwt.Substring(11) }
    }
    $env:CAREERREC_DEMO_PUBLICATION = if ($VerifiedData -or $TechJobs) { 'true' } else { 'false' }
    $env:CAREERREC_DEMO_ONET = if ($Onet) { 'true' } else { 'false' }
    $env:CAREERREC_DEMO_SYNC = if ($Onet -or $TechJobs) { 'true' } else { 'false' }
    $env:CAREERREC_DEMO_TECHJOBS = if ($TechJobs) { 'true' } else { 'false' }
    $env:CAREERREC_DEMO_SAMPLE_READ = if ($ReadPublishedSamples -or $TechJobs) { 'true' } else { 'false' }
    $env:CAREERREC_DEMO_SAMPLE_SCOPE = ''
    if ($TechJobs) {
        $sha = [System.Security.Cryptography.SHA256]::Create()
        try {
            $bytes = [Text.Encoding]::UTF8.GetBytes('[full stack developer, software developer]')
            $digest = [BitConverter]::ToString($sha.ComputeHash($bytes)).Replace('-', '').ToLowerInvariant()
            $env:CAREERREC_DEMO_SAMPLE_SCOPE = "6:hcm:6:7:${digest}:Software Developer"
        } finally { $sha.Dispose() }
    }
    $common = @('compose', '-p', $Project, '-f', $composeFile)
    if ($Action -eq 'Stop') {
        & docker @common stop
        if ($LASTEXITCODE -ne 0) { throw 'Không dừng được môi trường demo.' }
        Write-Host 'Đã dừng demo; dữ liệu được giữ trong volume.'
        return
    }
    foreach ($port in @(13077, 18077, $MailpitPort)) {
        $listener = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue
        if ($listener) {
            $owner = & docker ps -q --filter "label=com.docker.compose.project=$Project" --filter "publish=$port"
            if (-not $owner) { throw "Cổng $port đang được dịch vụ khác sử dụng. Hãy giải phóng cổng hoặc kiểm tra dự án sở hữu." }
        }
    }
    & docker @common config --quiet
    if ($LASTEXITCODE -ne 0) { throw 'Cấu hình Compose không hợp lệ.' }
    if ($Action -eq 'Restart') {
        & docker @common stop
        if ($LASTEXITCODE -ne 0) { throw 'Không dừng được demo trước khi khởi động lại.' }
    }
    if (-not $Build) {
        foreach ($image in @("$Project-backend:latest", "$Project-frontend:latest")) {
            if (-not (Test-DockerImage $image)) { $Build = $true }
        }
    }
    foreach ($image in @('postgres:16-alpine', 'axllent/mailpit:v1.30.4')) {
        if (-not (Test-DockerImage $image)) {
            Write-Host "Chuẩn bị image dịch vụ $image…"
            & docker pull $image
            if ($LASTEXITCODE -ne 0) { throw "Không tải được image $image. Cần chuẩn bị image khi có mạng." }
        }
    }
    $composeArgs = $common + @('up', '-d', '--wait', '--wait-timeout', '180')
    if ($Build) {
        Write-Host 'Chuẩn bị image từ source (lần đầu hoặc theo yêu cầu -Build)…'
        $composeArgs += '--build'
    } else {
        Write-Host 'Khởi động bằng image hiện có…'
        $composeArgs += @('--no-build', '--pull', 'never')
    }
    & docker @composeArgs
    if ($LASTEXITCODE -ne 0) { throw 'Không khởi động được CareerRec demo.' }
    foreach ($url in @('http://127.0.0.1:18077/api/health', 'http://127.0.0.1:13077', "http://127.0.0.1:$MailpitPort/readyz")) {
        $response = Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 15
        if ($response.StatusCode -ne 200) { throw "Dịch vụ chưa sẵn sàng: $url" }
    }
    Write-Host 'Frontend: http://127.0.0.1:13077'
    Write-Host 'Backend:  http://127.0.0.1:18077/api/health'
    Write-Host "Mailpit:  http://127.0.0.1:$MailpitPort"
} finally {
    $random.Dispose()
    foreach ($name in $envNames) { [Environment]::SetEnvironmentVariable($name, $savedEnvironment[$name], 'Process') }
}
