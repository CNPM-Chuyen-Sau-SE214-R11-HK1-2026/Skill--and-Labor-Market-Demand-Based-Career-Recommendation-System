# DevLog: Sửa finding nghiệm thu W5-T2

* **Task ID:** W5-T2-remediation / FIX-01–03
* **Người thực hiện:** Codex theo yêu cầu Phạm Ngọc Gia Khang
* **Ngày:** 2026-12-01
* **Branch:** feat/w5-t2-saved-occupations

## 1. Mục tiêu

Tạo prompt sửa các phần chưa đạt và áp dụng ngay, giữ thay đổi nhỏ, có regression/runtime evidence, không tự nhận “perfect”. Nguồn finding là báo cáo kiểm thử độc lập và source thực tế.

## 2. Thay đổi thực tế

- Tạo và thực thi [prompt remediation](../development/w5-t2-remediation-prompt.md).
- Phân biệt lỗi DB/transaction tại JWT User lookup với JWT sai: 503 an toàn qua SecurityErrorHandler; không đổi token hoặc SecurityConfig.
- Saved occupations từ chối body không rỗng trước service, đọc một byte và hỗ trợ phát hiện chunked.
- CI gọi Maven clean verify postgres-it và chạy thêm W5 smoke; giữ W3/W4 và ba job.
- Thêm regression filter và body HTTP/PostgreSQL, thắt chặt runtime assertion, cập nhật tài liệu hiện hành.
- Build image từ source mới, chạy full Java 17/Linux và Docker runtime; cập nhật Backend demo local, giữ DB/volume.

## 3. Khu vực bị ảnh hưởng

- common/security/JwtAuthenticationFilter.java, SecurityErrorHandler.java
- module/profile/controller/SavedOccupationController.java
- common/security/JwtAuthenticationFilterTest.java (mới)
- module/profile/SavedOccupationPostgresIT.java; backend/src/test/runtime/w5t2-verification.py
- .github/workflows/ci.yml
- docs/api/api-contract.md, docs/api/profile.md, docs/architecture/system-architecture.md
- docs/development/w5-t2-validation.md, w5-t2-remediation-prompt.md
- docs/audit/2026-12-01-w5-t2-remediation.md và w5t2-remediation-evidence/
- DevLog này; giữ nguyên các báo cáo/DevLog lịch sử.

## 4. Quyết định và lý do

- Sửa hai file shared vì lỗi DB xảy ra trước MVC; không mở public /error hoặc bắt lỗi downstream bằng catch xác thực.
- Dùng ErrorResponse/writer có sẵn; không framework, dependency, schema hay abstraction mới.
- Guard body dùng một byte thay vì buffer hoặc chỉ kiểm tra Content-Length.
- Chạy Maven xong mới ngắt DB test; không ngắt DB demo. PostgreSQL test/runtime dùng các DB cô lập.
- Dùng Ponytail và Orca CLI; không agent phụ. UI fault test bị tool policy chặn được ghi CHƯA XÁC MINH, không né Security.

## 5. Kiểm tra và xác thực

| Kiểm tra | Kết quả thực tế |
|---|---|
| RED filter, code cũ | 5 ca: 3 pass, 2 error đúng nguyên nhân |
| RED body HTTP/PostgreSQL | 1 failure, body bị bỏ qua trả 200 |
| Targeted filter/Auth sau sửa | 11/11 pass |
| SavedOccupationPostgresIT sau sửa | 15/15 pass, 0 skip; test mới gồm 36 bad-body requests |
| Full clean verify Java 17.0.20.1/Linux + PostgreSQL 16.15 | BUILD SUCCESS, 11:03; 229 unit/controller + 74 IT, 0 fail/error/skip; package và hai gate pass |
| Coverage | Profile 178/180 = 98,89%; Admin 90/91 = 98,90% |
| Frontend tests/build | 30/30 pass; tsc/Vite pass; preview output đã build lại mặc định |
| YAML/lifecycle | Parse và assertion ba job/verify/project/W3-W5 paths pass; không phải check GitHub |
| Docker image mới | Build pass; 8080 và 8183 đều chạy sha256:649fc2287b816e93fa50437f2c2ae78e67a8ef6ed4808dc9b111d4250b4b0d21 |
| Runtime fault/restart/recovery | 63/63 checks pass; protected outage 503 path gốc, public 500, body sai 400; JWT cũ và dữ liệu giữ nguyên sau recovery |
| Smoke W3/W4/W5 | 42/42, 28/28, 33/33 checks pass trên image mới |
| Git/scope | diff --check pass; chỉ ba file production thay đổi so với snapshot trước lượt sửa; không commit/push |

Lệnh, bảng finding, file và evidence đầy đủ: [báo cáo remediation](../audit/2026-12-01-w5-t2-remediation.md).

## 6. Công việc tồn đọng

- GitHub CI và conflict với main mới nhất cần kiểm tra sau khi được phép commit/push; chưa xác minh remote.
- UI giữ phiên trong lúc 503 chưa thực thi được do tool policy chặn fixture/login. Không coi là PASS; API recovery bằng JWT cũ đã pass.
- Health vẫn là liveness đúng contract, không phải readiness DB. Dependency advisory, W5-T4 UI, tải production/cloud deployment chưa giải quyết trong phạm vi này.
- Fixture được dọn đúng owner; test containers tạm được gỡ/stop, giữ volume; bản demo 3000/8080 vẫn chạy.

**Kết luận:** đạt phạm vi sửa lỗi trên local và sẵn sàng review; không tuyên bố toàn hệ thống/remote CI/production đã được xác minh.
