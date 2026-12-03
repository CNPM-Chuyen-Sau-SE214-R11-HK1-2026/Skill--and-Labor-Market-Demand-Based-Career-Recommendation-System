# W5-T2 — Kết quả áp dụng prompt sửa finding nghiệm thu

**Kết luận: ĐẠT phạm vi FIX-01/02/03 trên local, sẵn sàng review code. Không phải chứng nhận production hoặc GitHub CI PASS.**

- Prompt đã tạo và áp dụng: [w5-t2-remediation-prompt.md](../development/w5-t2-remediation-prompt.md).
- Baseline và evidence FAIL được giữ nguyên tại [báo cáo kiểm thử độc lập](2026-12-01-w5-t2-runtime-verification.md). Báo cáo này ghi nhận trạng thái sau sửa, không thay lịch sử kiểm thử trước.
- Repo: thư mục `01.12.2026/Skill--and-Labor-Market-Demand-Based-Career-Recommendation-System` trên ổ D:.
- Branch: `feat/w5-t2-saved-occupations`; HEAD vẫn `89ab083b59a293600f4cfa416791ed2d6fd1e2d5`. Chưa commit/push; HEAD không đại diện đầy đủ cho source chưa commit. Hash ba file sửa và image thực thi nằm trong evidence.
- Skill đã dùng: Ponytail (sửa nhỏ, truy vết caller, regression trước fix), Orca CLI (preview/browser kiểm thử; phần UI đăng nhập bị tool policy chặn). Không agent phụ hay dependency mới.

## 1. Vì sao trước đây chưa đủ điều kiện?

| Finding | Nguyên nhân đã xác minh | Đã sửa | Bằng chứng sau sửa | Kết quả |
|---|---|---|---|---|
| FIX-01 / F-01 | Lỗi mở transaction/đọc User thoát khỏi JWT filter; error dispatch `/error` bị biến thành 401 | Catch riêng DataAccessException/TransactionException trong phần xác thực; clear context và trả 503 qua handler hiện có; không chạy downstream chain | Real PostgreSQL outage: Saved occupations/Admin Stats trả 503 với path gốc; JWT cũ dùng lại được sau recovery | ĐẠT local |
| FIX-02 / F-02 | Saved occupations không đọc body, nên Jackson không validate được payload ngoài contract | Ba endpoint GET/POST/DELETE từ chối body không rỗng trước service; đọc tối đa một byte, nhận diện cả chunked | HTTP/PostgreSQL test kiểm tra 36 request body sai, fixed-length/chunked; trả 400, không đổi DB; runtime owner body cũng trả 400 | ĐẠT |
| FIX-03 / F-03 | CI gọi Failsafe goals trực tiếp, bỏ qua JaCoCo check bind vào lifecycle verify | Gộp Backend thành `mvn -B -ntp -f backend/pom.xml -Ppostgres-it clean verify`; thêm W5 smoke vào Docker job với project test xác định | YAML parse và assertion cấu hình pass; lifecycle Java 17/Linux thật chạy cả hai gate; W3/W4/W5 smoke pass trên image mới | ĐẠT cấu hình/local; remote CI CHƯA XÁC MINH |

### Giới hạn có chủ đích

- F-04 không được “sửa” bằng đổi `/api/health`: contract xác định rõ đây là liveness độc lập DB. Lúc outage nó vẫn trả 200 UP; không coi đó là readiness.
- F-05 (1 high và 3 moderate advisory package từ audit trước) chưa nâng dependency trong lượt này. Không mở rộng sang nâng major Vite/Router, readiness mới, UI W5-T4 hoặc deployment cloud.
- Không có cơ sở tuyên bố hệ thống “perfect”. Các kết luận chỉ áp dụng cho phạm vi và matrix đã thực thi.

## 2. Thay đổi kỹ thuật và phạm vi ảnh hưởng

| File | Thay đổi và lý do |
|---|---|
| `common/security/JwtAuthenticationFilter.java` | Thêm catch lỗi truy cập DB/transaction khi kiểm tra User. Cần sửa shared vì lỗi xảy ra trước MVC; controller không chữa được nguyên nhân. `chain.doFilter` vẫn ở ngoài try/catch. |
| `common/security/SecurityErrorHandler.java` | Thêm response 503 an toàn, tái sử dụng writer/ErrorResponse chung; không thêm WWW-Authenticate hoặc nội dung SQL/credential. |
| `module/profile/controller/SavedOccupationController.java` | No-body guard cho GET/POST/DELETE. Không buffer toàn payload, không chỉ tin Content-Length, không gọi service khi body có dữ liệu. |
| `common/security/JwtAuthenticationFilterTest.java` (mới) | Hai nhánh lỗi DB/transaction; context có authentication cũ được xóa; chain không chạy; JSON/path/header/sanitization; token sai vẫn 401; request hợp lệ và downstream exception không bị nuốt. |
| `module/profile/SavedOccupationPostgresIT.java` | Thêm một test HTTP/PostgreSQL thật: owner ID, object, null, array, JSON sai và whitespace trên ba method, hai kiểu framing. Kiểm tra ErrorResponse và state hai owner. |
| `backend/src/test/runtime/w5t2-verification.py` | Thắt chặt ca body thành 400 + error code; protected DB outage phải chính xác 503/path gốc, public error 500. Không nới expectation để test xanh. |
| `.github/workflows/ci.yml` | Giữ đủ ba job và W3/W4 tests; chạy đúng Maven lifecycle và thêm W5 smoke. Không đổi trigger/permission hoặc bỏ test. |
| `docs/api/api-contract.md`, `docs/api/profile.md` | Mô tả 503 trong bước JWT User lookup và policy no-body/error code đã thực thi. Không đổi thành chấp nhận payload sai để che finding. |
| `docs/architecture/system-architecture.md`, `docs/development/w5-t2-validation.md` | Đồng bộ ranh giới xử lý lỗi, body guard, coverage/CI và cách tái lập. |
| Prompt, báo cáo này, DevLog mới, evidence | Lưu task/tiêu chí, kết quả và giới hạn độc lập với lịch sử trước. |

So với snapshot trước lượt sửa, chỉ **ba file code chức năng** thay đổi. SecurityConfig, JWT claims/algorithm/TTL, service nghiệp vụ, repository, User Entity, migration/schema và Frontend source không bị sửa trong lượt này. Những thay đổi W5-T2 đã có trong working tree được giữ nguyên, không reset/stash/ghi đè.

Về hiệu suất: không thêm query vào happy path; no-body guard đọc một byte thay vì buffer body; CI dùng một lifecycle thay hai lệnh compile/test riêng. Không bổ sung retry, async hoặc framework. Chưa benchmark throughput/p95/p99 hoặc tải production, không suy diễn tốc độ từ thời gian test hai môi trường.

## 3. Regression trước khi sửa (RED)

- `JwtAuthenticationFilterTest`: 5 ca chạy, 3 pass, **2 error** do DataAccessResourceFailureException/CannotCreateTransactionException thoát ra, đúng finding. Marker SQL/password trong log là chuỗi giả của test, không phải secret.
- Test body mới trên code cũ: **1 failure**, GET có body trả 200 thay vì 400; baseline runtime trước đó đã chứng minh POST owner body cũng trả 200.
- Sau đó mới sửa production code. Không sửa assertion từ 400 xuống 200 hoặc từ 5xx xuống 401.

Xem [red-filter.log](w5t2-remediation-evidence/red-filter.log), [red-body.log](w5t2-remediation-evidence/red-body.log), [green-filter.log](w5t2-remediation-evidence/green-filter.log), [green-body.log](w5t2-remediation-evidence/green-body.log).

## 4. Test/build sau sửa

| Suite/check | Total | Pass | Fail | Error | Skip |
|---|---:|---:|---:|---:|---:|
| Full Surefire — Java 17/Linux | 229 | 229 | 0 | 0 | 0 |
| Full PostgreSQL Failsafe — Java 17/Linux | 74 | 74 | 0 | 0 | 0 |
| Trong 74 IT: SavedOccupationPostgresIT | 15 | 15 | 0 | 0 | 0 |
| Targeted JWT filter + Auth Security (host) | 11 | 11 | 0 | 0 | 0 |
| Frontend model tests | 30 | 30 | 0 | 0 | 0 |
| Docker W3 checks, image sau sửa | 42 | 42 | 0 | 0 | 0 |
| Docker W4 checks, image sau sửa | 28 | 28 | 0 | 0 | 0 |
| Docker W5 smoke, image sau sửa | 33 | 33 | 0 | 0 | 0 |
| Independent runtime/fault checks | 63 | 63 | 0 | 0 | 0 |

Các hàng targeted/tập con không được cộng lại vào tổng JUnit. **303 JUnit tests** là 229 + 74. HTTP checks là đơn vị riêng, không tạo tổng số test giả.

- Full verify trong container: **BUILD SUCCESS**, 11:03 phút; Java **17.0.20.1**, Linux, PostgreSQL **16.15** qua Docker network riêng. Đây là lần full regression mới, không sử dụng kết quả Java 21 cũ để thay thế.
- JaCoCo Profile **178/180 line = 98,89%**; Admin **90/91 line = 98,90%**. Hai gate 80% đều thực thi và pass; không exclude code nghiệp vụ.
- Frontend 30 tests và `tsc -b && vite build` pass. Preview build dùng API relative chỉ để thử UI; output đã build lại về cấu hình mặc định sau khi dừng preview. Không sửa source/lockfile Frontend.
- Builder/runtime Docker build thành công từ source sau sửa. `-DskipTests` là bước package của Dockerfile hiện hữu, **không** được tính là bằng chứng tests pass; full verify riêng ở trên mới là test gate.
- YAML được parse bằng SnakeYaml có sẵn, kiểm tra ba job, lifecycle, project guard và đường dẫn W3/W4/W5. Đây không phải GitHub Actions runner hoặc xác nhận check remote.

Xem [test-summary.txt](w5t2-remediation-evidence/test-summary.txt), [java17-full-verify.log](w5t2-remediation-evidence/java17-full-verify.log), [workflow-check.log](w5t2-remediation-evidence/workflow-check.log), các log build/smoke trong [evidence](w5t2-remediation-evidence/).

## 5. Bằng chứng runtime trước/sau

| Scenario | Trước sửa | Sau sửa |
|---|---|---|
| Saved occupations có JWT khi DB ngừng | 401, path `/error` | **503**, path `/api/v1/profile/saved-occupations` |
| Admin Stats có JWT khi DB ngừng | 401, path `/error` | **503**, path `/api/v1/admin/stats` |
| Public occupations khi DB ngừng | 500 | 500, ErrorResponse an toàn, không đổi hành vi |
| Body `{"userId": ...}` | 200, bị bỏ qua | **400 INVALID_SAVED_OCCUPATION_REQUEST**, không ghi bookmark |
| JWT sai/anonymous/wrong role | 401/403 | Vẫn 401/403 qua Security thật |
| Restart Backend/DB, dùng JWT đã cấp | Dữ liệu giữ nguyên | Vẫn đúng danh sách/thứ tự/savedAt; JWT cũ dùng được; DELETE 204 sau recovery |
| Bộ runtime độc lập | 60/63, ba assertion fail | **63/63**, 0 fail |

HTTP response thực tế khi ngắt **chỉ DB kiểm thử**:

```json
{
  "timestamp": "2026-12-01T10:37:04.963210676Z",
  "status": 503,
  "error": "Service Unavailable",
  "message": "Dịch vụ xác thực tạm thời gián đoạn. Vui lòng thử lại sau.",
  "path": "/api/v1/profile/saved-occupations",
  "errors": []
}
```

Không chứa SQL/stack trace/credential. Unit test xác minh không có WWW-Authenticate. Recovery giữ bookmark `savedAt=2026-12-01T10:33:58.554383Z`; runtime vẫn kiểm tra duplicate, tám request đồng thời, IDOR, dữ liệu sai, role/status/self-protection và sáu COUNT SQL. Xem [runtime-results.json](w5t2-remediation-evidence/runtime-results.json), [runtime-fixed.log](w5t2-remediation-evidence/runtime-fixed.log).

## 6. Môi trường, lệnh và dữ liệu

- Prompt được áp dụng theo thứ tự: audit → RED → fix → targeted GREEN → Java 17 full verify → image mới → outage/recovery → smoke → review/documentation.
- Docker test project: `career-w5t2-verify`; Backend 8183, PostgreSQL 5543; Maven DB `w5t2_verification_it` và DB runtime tách nhau. Đợi Maven kết thúc trước khi stop PostgreSQL để không làm sai regression.
- Docker image mới: `sha256:649fc2287b816e93fa50437f2c2ae78e67a8ef6ed4808dc9b111d4250b4b0d21`. Bản demo 8080 và bản test 8183 đều xác nhận chạy đúng image này, không kiểm thử nhầm image cũ. Xem [deployed-images.txt](w5t2-remediation-evidence/deployed-images.txt).
- Bản local đã cập nhật Backend và giữ volume: Frontend `http://localhost:3000`, Backend `http://localhost:8080`. Không deploy công khai.
- Fixture UUID/test.invalid, cleanup đúng fixture trong finally; runner xác nhận còn 0. Không đổi schema, drop DB thật, xóa volume hoặc stop Docker project khác.
- Test Maven/preview container tạm đã được gỡ sau khi lưu evidence; Backend/PostgreSQL test stop và giữ volume. Bản demo vẫn chạy. Không xóa dữ liệu người dùng hoặc thay đổi Git history.

Lệnh chính đã thực thi (credential nạp qua environment, không in/ghi secret):

```powershell
mvn -B -ntp -f backend/pom.xml '-Dtest=JwtAuthenticationFilterTest' test
mvn -B -ntp -f backend/pom.xml '-Dtest=JwtAuthenticationFilterTest,AuthSecurityTest' test
mvn -B -ntp -f backend/pom.xml -Ppostgres-it '-Dit.test=SavedOccupationPostgresIT' test-compile failsafe:integration-test failsafe:verify
docker build --target build -t career-w5t2-verify-builder backend
docker run --name career-w5t2-verify-maven --memory=3g --network career-w5t2-verify_app-network -e AUTH_TEST_DATABASE_URL=jdbc:postgresql://postgres:5432/w5t2_verification_it -e AUTH_TEST_DATABASE_USER -e AUTH_TEST_DATABASE_PASSWORD -e MAVEN_OPTS=-Xmx256m career-w5t2-verify-builder mvn -B -ntp -Ppostgres-it clean verify
docker build -t career-w5t2-fixed-backend -t career-w5t2-backend backend
node frontend/scripts/test-w4-t5.cjs
# Trong frontend/: npm run build
# COMPOSE_PROJECT_NAME/COMPOSE_FILE/W5_VERIFY_OUTPUT cấu hình cho project test riêng.
python backend/src/test/runtime/w5t2-verification.py
docker compose -p career-w5t2 -f docker-compose.yml -f docker-compose.override.yml up -d --no-build --wait backend
powershell -NoProfile -NonInteractive -File scripts/test-week3-integration.ps1
python scripts/test-week4-e2e.py
python backend/src/test/runtime/w5t2-smoke.py
git diff --check
```

Các lệnh red, compose test và build có log trong evidence. Smoke W3/W4/W5 dùng `COMPOSE_PROJECT_NAME=career-w5t2` và mật khẩu demo test theo workflow, không dùng tài khoản thật. Một số log PowerShell có BOM UTF-16, không phải log trống.

## 7. Chưa xác minh và việc còn lại

1. **GitHub CI: CHƯA XÁC MINH.** Chưa commit/push nên không có check remote trên commit mới; không gọi cấu hình workflow hoặc lifecycle local là GitHub CI PASS. Sau khi được phép push phải kiểm tra đúng SHA, checks và conflict với main mới nhất.
2. **UI trong lúc 503: CHƯA XÁC MINH.** Đã dựng preview 3103 nhưng công cụ hai lần từ chối tạo process cho thao tác fixture/đăng nhập (`rejected: blocked by policy`). Không tắt Security/đổi quyền hoặc thử cách né chặn. Không có fixture UI được tạo; tab/profile/preview test đã dọn. Không tuyên bố đã quan sát UI giữ phiên; backend recovery với JWT cũ và nhánh Frontend chỉ clearSession khi 401 là những phần đã kiểm tra.
3. UI Saved occupations W5-T4, tải lớn/p95/p99, readiness DB mới và cloud deployment vẫn ngoài phạm vi/chưa xác minh. `/api/health` tiếp tục đúng contract liveness, không thay cho readiness.
4. Advisory dependency từ audit trước còn tồn tại, cần task nâng cấp/đánh giá tương thích riêng trước production. Không tuyên bố đã loại bỏ mọi rủi ro bảo mật.

**Đánh giá bàn giao:** hai lỗi chặn nghiệm thu đã được khắc phục và chứng minh bằng HTTP/PostgreSQL thật; cấu hình CI đã bảo vệ coverage và smoke W5. Có thể chuyển bản sửa để review. Việc merge/deploy production vẫn cần CI remote và xử lý các rủi ro ngoài phạm vi nêu trên.
