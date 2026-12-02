# DevLog: W5-T2 — Lưu nghề quan tâm và kiểm chứng tích hợp

* **Mã tác vụ:** W5-T2 / FR-19 / UC-20
* **Người thực hiện:** Phạm Ngọc Gia Khang, hỗ trợ Codex
* **Ngày:** 2026-12-01
* **Nhánh:** feat/w5-t2-saved-occupations
* **Baseline HEAD:** 89ab083b59a293600f4cfa416791ed2d6fd1e2d5

## 1. Mục tiêu

Triển khai saved occupations, kiểm chứng lỗi tham số Admin đã được vá ở W4-T2,
đo coverage Profile/Admin ≥80% và chạy tích hợp Docker local theo yêu cầu người dùng.
Backlog được đọc trực tiếp từ Google Sheet, dòng W5-T2, hạn 2026-12-02.

## 2. Thay đổi thực tế

- Thêm migration V6, entity/repository/service/controller/DTO saved occupations trong module.profile.
- API GET chính chủ, POST idempotent 200, DELETE 204/404; role Candidate và owner từ JWT.
- Dùng pessimistic lock trên User để tuần tự hóa ghi của cùng tài khoản và unique constraint trong DB.
- Timestamp tạo được chuẩn hóa microseconds sau khi PostgreSQL test phát hiện POST/GET khác độ chính xác.
- Thêm unit và PostgreSQL HTTP tests; bổ sung negative tests Admin mà không sửa handler đã hoạt động.
- Thêm Maven JaCoCo plugin, report và hai gate line coverage 80% độc lập cho Profile/Admin.
- Thêm smoke script W5-T2 tại backend/src/test/runtime; tái sử dụng helper E2E W4.
- Cập nhật assertion schema trong AuthPostgresIT: kiểm tra 11 bảng bắt buộc và Flyway V6 thay vì hardcode tổng 10 bảng cũ.
- Runtime UI phát hiện bộ lọc email Admin gửi query parameter query thay vì email; sửa một mapping trong adminApi.ts theo contract W4-T2.
- Tạo prompt thực thi và hướng dẫn kiểm chứng; đồng bộ profile/API/database docs.

## 3. Khu vực bị ảnh hưởng

- backend/src/main/java/com/cnpm/careerrecommendation/module/profile/**
- backend/src/main/resources/db/migration/V6__add_saved_occupations.sql
- backend/src/test/java/com/cnpm/careerrecommendation/module/profile/**
- backend/src/test/java/com/cnpm/careerrecommendation/module/admin/**
- backend/src/test/java/com/cnpm/careerrecommendation/module/auth/AuthPostgresIT.java (assertion schema bị ảnh hưởng trực tiếp bởi V6)
- backend/src/test/runtime/w5t2-smoke.py
- backend/pom.xml
- frontend/src/features/admin/adminApi.ts (sửa mapping tích hợp được chứng minh qua browser network)
- docs/development/w4-t5-admin-portal.md
- docs/api/profile.md, docs/api/api-contract.md, docs/database/database-design.md
- docs/architecture/system-architecture.md
- docs/development/w5-t2-execution-prompt.md, docs/development/w5-t2-validation.md

## 4. Quyết định và căn cứ

- Nguồn task: https://docs.google.com/spreadsheets/d/1dizSFMGlqr8dgqOHvWB4YOrHduYC841AQ-VOrXDy-3M/edit?gid=77479277
- Không yêu cầu CandidateProfile trước khi bookmark; ownership theo tài khoản giống kỹ năng hiện tại.
- Lưu lại trả 200 và giữ savedAt; không tạo thêm row. Chốt rõ trong profile.md để W5-T4 tích hợp.
- JOIN FETCH occupation trong query chính chủ tránh N+1 và lazy loading ngoài transaction.
- Không sửa V1–V5, JWT/SecurityConfig hoặc Docker Compose gốc. Override và .env local được gitignore.
- User chọn Docker trên máy này; không triển khai lên cloud.

## 5. Kiểm tra và xác thực

| Kiểm tra | Kết quả đã quan sát |
|---|---|
| Baseline mvn clean test | 206 tests, 0 failure/error/skipped |
| Targeted Profile/Admin unit trước bổ sung ca âm cuối | 71 tests pass |
| SavedOccupationPostgresIT lần đầu | 3 failures do timestamp nanosecond/microsecond, đã sửa nguyên nhân |
| SavedOccupationPostgresIT sau sửa | 9/9 pass, 0 skipped |
| Coverage trước clean verify cuối | Profile 98.85%; Admin 96.70% |
| Full verify lần đầu | 68 IT, 1 failure: AuthPostgresIT giả định 10 bảng; đã cập nhật schema assertion, đang xác minh lại |
| JaCoCo gate lần đầu | Cả hai gate 80% pass; Profile line 98.85% / branch 93.75%; Admin line 98.90% / branch 88.89% |
| mvn -B -ntp -f backend/pom.xml -Ppostgres-it verify sau sửa schema assertion | BUILD SUCCESS; 224 unit + 68 IT, 0 failure/error/skipped; cả hai coverage gate pass |
| Docker build backend/frontend | Thành công; backend Java 17, frontend tsc và Vite build pass |
| Docker scripts/test-week3-integration.ps1 | 42/42 checks pass, fixture được dọn |
| Docker scripts/test-week4-e2e.py | 28/28 checks pass; script cũ vẫn ghi Admin pending, được kiểm chứng bổ sung bởi W5-T2 smoke |
| Docker backend/src/test/runtime/w5t2-smoke.py | 33/33 checks pass, gồm saved occupation/IDOR/Admin validation và 6 stats đối chiếu SQL |
| Browser Candidate | Login, cập nhật/khôi phục headline, Skills, Top 10, Skill Gap pass; History 200, bookmark POST/GET/DELETE từ frontend origin pass |
| Browser Admin sau sửa adapter | Request email=w4-demo-candidate trả 200, UI còn đúng 1 tài khoản; console không có error |
| Frontend node frontend/scripts/test-w4-t5.cjs | 30/30 tests pass |
| npm audit | 4 advisory packages: Vite high; esbuild/react-router/react-router-dom moderate; npm đề xuất nâng major, chưa thực hiện trong W5-T2 |
| Restart backend và kiểm tra JSON/SQL | Bookmark occupationId=7 giữ nguyên savedAt=2026-12-01T09:33:57.593982Z; JWT trước restart vẫn được chấp nhận; fixture đã xóa |

Full verify cuối: 292 backend tests pass (224 unit + 68 IT); 30 frontend tests và 103 Docker HTTP checks pass.
Line coverage là metric nghiệm thu; branch coverage được báo cáo bổ sung.
Browser console không ghi nhận error trong các luồng đã kiểm tra.

## 6. Công việc tồn đọng

- Backend full regression, package và coverage gate đã pass; DB test Maven cô lập đã được drop.
- Docker local tại localhost:3000 và localhost:8080, volume riêng được giữ để người dùng chạy thử.
- Persistence sau restart đã pass. Hai lỗi harness trước đó (watch container cũ và PowerShell nested array) đã được xác định và phép kiểm tra được chạy lại tuần tự với JSON parsing đúng.
- UI nút lưu/nghề đã lưu thuộc W5-T4; W5-T2 chỉ cung cấp backend contract và API.
- Dependency audit frontend cần task nâng Vite/React Router major riêng; bản Docker phục vụ static build qua Nginx, không chạy Vite dev server.
- Chưa commit/push hoặc chạy GitHub CI cho W5-T2; không dùng kết quả CI PR #17 trước đây làm bằng chứng cho thay đổi mới.
