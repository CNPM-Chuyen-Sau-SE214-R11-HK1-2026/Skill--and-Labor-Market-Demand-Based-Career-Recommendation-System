# W5-T2: chạy và kiểm chứng tích hợp

## Backend và coverage

Sử dụng PostgreSQL test cô lập; không trỏ biến sau vào DB production:

```powershell
$env:AUTH_TEST_DATABASE_URL = 'jdbc:postgresql://localhost:5432/<isolated_test_db>'
$env:AUTH_TEST_DATABASE_USER = '<test_user>'
$env:AUTH_TEST_DATABASE_PASSWORD = '<private_test_password>'
mvn -B -ntp -f backend/pom.xml -Ppostgres-it clean verify
```

JaCoCo 0.8.12 được thêm dưới dạng Maven plugin (không phải dependency runtime).
Surefire và Failsafe ghi chung execution data trong một lần clean verify.
Hai gate độc lập kiểm tra LINE COVEREDRATIO ≥ 0.80 cho toàn bộ `module.profile/**`
và `module.admin/**`. Không exclude DTO/entity/service khỏi ngưỡng.
Báo cáo: `backend/target/site/jacoco/index.html`, `jacoco.xml`.
Job Backend trong CI chạy cùng lệnh `-Ppostgres-it clean verify` để thực thi unit, PostgreSQL IT,
package và cả hai coverage gate trong một lifecycle, không chỉ gọi trực tiếp Failsafe goals.
Job Docker giữ các smoke W3/W4 và gọi thêm W5 smoke với `COMPOSE_PROJECT_NAME=career-w5t2`.
Workflow đã cấu hình không có nghĩa check GitHub đã PASS; cần đối chiếu commit/check thực tế sau push.

## Bản Docker local

Phiên triển khai ngày 01.12 dùng project `career-w5t2`, volume/network riêng,
backend `127.0.0.1:8080`, frontend `127.0.0.1:3000`, PostgreSQL `127.0.0.1:5542`.
Không dùng chung container/volume với project cũ.

`scripts/init-env.ps1` tạo `.env` riêng với secret ngẫu nhiên; không in hoặc commit secret.
`docker-compose.override.yml` local (đã được gitignore) đổi container names thành
`career-w5t2-postgres/backend/frontend` và override port PostgreSQL sang 5542.
Các port local đều bind 127.0.0.1. Trên máy khác cần tạo override tương ứng nếu cổng/container bị trùng.

```powershell
powershell -NoProfile -File scripts/init-env.ps1
$env:COMPOSE_PROJECT_NAME = 'career-w5t2'
$env:W4_DEMO_ACCOUNTS_ENABLED = 'on'
docker compose config --quiet
docker compose up -d --build --wait
docker compose ps
```

Demo accounts chỉ được bật trên DB demo mới, không bật trên production.
V1–V6 chạy qua Flyway; không sửa checksum migration cũ.
Để giữ dữ liệu, dùng `docker compose stop/start` hoặc `restart`, không dùng `down -v`.

## Luồng kiểm thử thực tế

- Chạy `scripts/test-week3-integration.ps1` trên Docker local.
- Chạy `scripts/test-week4-e2e.py` với biến mật khẩu demo theo cấu hình CI hiện có.
- Chạy `python backend/src/test/runtime/w5t2-smoke.py` với cùng COMPOSE_PROJECT_NAME và W4_DEMO_ADMIN_PASSWORD.
- Script W5-T2 tạo hai tài khoản test qua Auth thật, kiểm tra save/list/delete/idempotency/IDOR,
  Admin validation/self-protection và đối chiếu sáu thống kê với SQL COUNT.
- Script xóa chỉ fixture của chính nó trong finally; không xóa seed hoặc volume.
- Kiểm tra trình duyệt thật: đăng nhập → Profile/Skills → Occupations → Recommendations,
  Admin Users/Stats; kiểm tra network/CORS và console.
- Khi nhập email ở Admin Users, Network phải gửi `email=...`, không phải `query=...`.
  Với email demo candidate, kết quả phải thu hẹp còn đúng tài khoản đó.
- Nút lưu nghề và màn hình saved occupations thuộc W5-T4. W5-T2 cung cấp API thật theo
  [profile.md](../api/profile.md#3-lưu-nghề-quan-tâm--fr-19--uc-20-w5-t2).

Kết quả thực thi của phiên làm việc được ghi riêng trong DevLog; tài liệu này là hướng dẫn chạy lại.

## Regression các finding nghiệm thu

- `JwtAuthenticationFilterTest`: lỗi DataAccess/Transaction trả 503 an toàn tại path gốc,
  không challenge Bearer, context sạch và không chạy chain; JWT sai vẫn 401.
- `SavedOccupationPostgresIT`: mọi body không rỗng trên GET/POST/DELETE bị 400 trước service,
  bao gồm fixed-length/chunked, JSON owner ID/null/object/array, whitespace và JSON sai;
  database không đổi. Request không body giữ nguyên contract CRUD.
- Runtime `backend/src/test/runtime/w5t2-verification.py` dùng project test riêng
  `career-w5t2-verify`, Backend 8183 và PostgreSQL 5543. Dùng override mẫu tại
  `docs/audit/w5t2-verification-evidence/compose.verify.yml`, nhưng phải build image mới
  sau khi sửa source; không dùng image cũ để nghiệm thu bản sửa.
- Ngắt chỉ PostgreSQL của project test: Saved occupations/Admin Stats có JWT hợp lệ
  phải trả 503 với path gốc; public occupations trả 500; bật lại DB phải dùng được JWT cũ
  và giữ nguyên bookmark, thứ tự/savedAt. Không ngắt project demo hoặc database thật.
- `/api/health` vẫn là liveness độc lập DB theo API contract; không dùng status UP này
  để tuyên bố database sẵn sàng hoặc thay thế phép kiểm tra nghiệp vụ sau recovery.
