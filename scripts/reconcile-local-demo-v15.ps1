param(
    [string]$Project = 'careerrec-local-demo',
    [string]$BackupPath = (Join-Path $env:TEMP ("careerrec-local-demo-before-v15-bridge-{0}.dump" -f (Get-Date -Format 'yyyyMMdd-HHmmss-fff')))
)

$ErrorActionPreference = 'Stop'
$createdDemoPassword = $false
$createdJwtSecret = $false
if ([string]::IsNullOrWhiteSpace($env:CAREERREC_DEMO_PASSWORD)) {
    $env:CAREERREC_DEMO_PASSWORD = 'CareerRecDemo@2026'
    $createdDemoPassword = $true
}
if ([string]::IsNullOrWhiteSpace($env:CAREERREC_LOCAL_DEMO_JWT)) {
    $env:CAREERREC_LOCAL_DEMO_JWT = [Guid]::NewGuid().ToString('N') + [Guid]::NewGuid().ToString('N')
    $createdJwtSecret = $true
}

$expectedProject = 'careerrec-local-demo'
$database = 'careerrec_local_demo'
$composeFile = Join-Path $PSScriptRoot 'docker-compose.local-demo.yml'
$migrationFile = Join-Path (Split-Path $PSScriptRoot -Parent) 'backend/src/main/resources/db/migration/V15__candidate_profile_preferences.sql'
$containerSql = '/tmp/careerrec-local-demo-v15-transition.sql'
$backendStopped = $false
$transitionRecorded = $false
$hostSql = $null

function Invoke-DockerChecked([string[]]$Arguments, [string]$Failure) {
    & docker @Arguments
    if ($LASTEXITCODE -ne 0) { throw $Failure }
}

if ($Project -cne $expectedProject) { throw "Chỉ chấp nhận Compose project $expectedProject." }
if (-not (Test-Path -LiteralPath $migrationFile)) { throw "Không tìm thấy migration Candidate V15: $migrationFile" }

$pgId = (& docker compose -p $Project -f $composeFile ps -q postgres).Trim()
$backendId = (& docker compose -p $Project -f $composeFile ps -q backend).Trim()
if ($LASTEXITCODE -ne 0 -or -not $pgId -or -not $backendId) { throw 'Không xác minh được cả PostgreSQL và Backend của local demo.' }

$identity = (& docker exec $pgId psql -U careerrec_demo -d $database -At -c "select current_database() || '|' || current_user").Trim()
if ($LASTEXITCODE -ne 0 -or $identity -cne 'careerrec_local_demo|careerrec_demo') { throw "Database không khớp local demo; từ chối tiếp tục: $identity" }
$history = (& docker exec $pgId psql -U careerrec_demo -d $database -At -c "select version || '|' || description || '|' || checksum || '|' || success || '|' || (installed_rank = (select max(installed_rank) from flyway_schema_history)) from flyway_schema_history where version='15'").Trim()
if ($LASTEXITCODE -ne 0 -or $history -cne '15|data sync lifecycle|-1324002434|true|true') {
    throw "Flyway V15 không khớp chính xác bản Data Sync cũ đã xác minh; không thay đổi database. Giá trị: $history"
}

$pgEnvironment = & docker inspect --format '{{range .Config.Env}}{{println .}}{{end}}' $pgId
$dbUser = (($pgEnvironment | Where-Object { $_ -like 'POSTGRES_USER=*' } | Select-Object -First 1) -replace '^POSTGRES_USER=', '')
if (-not $dbUser) { throw 'Không đọc được tài khoản PostgreSQL nội bộ.' }
if (Test-Path -LiteralPath $BackupPath) { throw "Tệp sao lưu đã tồn tại, chọn đường dẫn mới: $BackupPath" }

$containerBackup = '/tmp/careerrec-local-demo-before-v15-bridge.dump'
Invoke-DockerChecked @('exec', $pgId, 'pg_dump', '-Fc', '-U', $dbUser, '-d', $database, '-f', $containerBackup) 'Không tạo được bản sao lưu trước chuyển tiếp.'
Invoke-DockerChecked @('cp', "$($pgId):$containerBackup", $BackupPath) 'Không sao chép được bản sao lưu về máy.'
Invoke-DockerChecked @('exec', $pgId, 'rm', '-f', $containerBackup) 'Không xóa được tệp dump tạm trong container.'

Invoke-DockerChecked @('compose', '-p', $Project, '-f', $composeFile, 'stop', 'backend') 'Không dừng Backend demo an toàn.'
$backendStopped = $true
try {
    $hostSql = [IO.Path]::GetTempFileName()
    $candidateSql = [IO.File]::ReadAllText($migrationFile)
    $historyGuard = @'
DO $$
DECLARE removed_rows INTEGER;
BEGIN
    DELETE FROM flyway_schema_history
    WHERE version = '15'
      AND description = 'data sync lifecycle'
      AND checksum = -1324002434
      AND success = TRUE
      AND installed_rank = (SELECT MAX(installed_rank) FROM flyway_schema_history);
    GET DIAGNOSTICS removed_rows = ROW_COUNT;
    IF removed_rows <> 1 THEN
        RAISE EXCEPTION 'Expected exactly one latest legacy Data Sync V15 row; removed %', removed_rows;
    END IF;
END $$;
'@
    [IO.File]::WriteAllText($hostSql, $candidateSql + "`n" + $historyGuard, [Text.UTF8Encoding]::new($false))
    Invoke-DockerChecked @('cp', $hostSql, "$($pgId):$containerSql") 'Không chuyển được SQL chuyển tiếp vào container.'
    Invoke-DockerChecked @('exec', $pgId, 'psql', '-v', 'ON_ERROR_STOP=1', '-1', '-U', $dbUser, '-d', $database, '-f', $containerSql) 'Chuyển tiếp V15 thất bại; transaction PostgreSQL đã rollback.'

    $remainingLegacy = (& docker exec $pgId psql -U $dbUser -d $database -At -c "select count(*) from flyway_schema_history where version='15' and description='data sync lifecycle'").Trim()
    if ($LASTEXITCODE -ne 0 -or $remainingLegacy -cne '0') { throw "Vẫn còn hàng Flyway V15 cũ: $remainingLegacy" }
    $candidateColumns = (& docker exec $pgId psql -U $dbUser -d $database -At -c "select count(*) from information_schema.columns where table_schema='public' and table_name='candidate_profiles' and column_name in ('salary_currency','salary_period','preferred_province_code')").Trim()
    if ($LASTEXITCODE -ne 0 -or $candidateColumns -cne '3') { throw "Không xác minh đủ Candidate Preferences V15: $candidateColumns" }
    $transitionRecorded = $true
    Write-Output "Đã ghi chuyển tiếp an toàn cho local demo; schema Candidate V15 đã bổ sung. Flyway V15/V16 sẽ hoàn tất khi khởi động bằng source mới. Bản sao lưu: $BackupPath"
    Write-Output 'Backend được giữ ở trạng thái dừng. Chạy .\scripts\start-local-demo.ps1 -Build -VerifiedData để build, migrate và khởi động.'
} finally {
    & docker exec $pgId rm -f $containerSql *> $null
    if ($hostSql -and (Test-Path -LiteralPath $hostSql)) { Remove-Item -LiteralPath $hostSql -Force }
    if ($backendStopped -and -not $transitionRecorded) {
        & docker compose -p $Project -f $composeFile start backend
    }
    if ($createdDemoPassword) { Remove-Item Env:CAREERREC_DEMO_PASSWORD -ErrorAction SilentlyContinue }
    if ($createdJwtSecret) { Remove-Item Env:CAREERREC_LOCAL_DEMO_JWT -ErrorAction SilentlyContinue }
}
