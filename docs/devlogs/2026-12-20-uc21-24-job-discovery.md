# DevLog — Triển khai UC-21 đến UC-24 theo 7 PR xếp chồng

* **Ngày:** 2026-12-20
* **Nhánh gốc:** `origin/main` (`4732b0b`)
* **Căn cứ:** Astra Audit Revision 2 (đã phê duyệt với 4 điều chỉnh bắt buộc)

## 1. Cấu trúc 7 PR xếp chồng & Phân công thành viên

| PR | Nhánh | Base | Nội dung chính | Assignee / Co-author |
|---|---|---|---|---|
| #44 | `refactor/recruitment-shared-entities` | `main` | Di chuyển `CompanyEntity`, `JobPostingEntity`, `CompanyRepository`, `JobPostingRepository` sang `common.*` (ADR-0005). | `Pkhang16` |
| #45 | `feat/job-discovery-foundation` | `refactor/recruitment-shared-entities` | `V12`, `ClockConfig` (`Asia/Ho_Chi_Minh`), `JobVisibilityPolicy`, sửa endpoint legacy, bảo vệ xóa kỹ năng (`ON DELETE RESTRICT` + `ADM-03`), `SecurityConfig`, DTO Admin chỉ đọc. | `Zelrious` |
| #46 | `feat/uc21-22-job-discovery` | `feat/job-discovery-foundation` | API `GET /api/v1/jobs`, `/filters`, `/{id}` (UC-21, UC-22), `400 INVALID_JOB_ID`. | `vietkhang06` |
| #47 | `feat/uc23-job-recommendations` | `feat/uc21-22-job-discovery` | `JobRecommendationEngine` theo bằng chứng thực, 4 trạng thái phản hồi, chặn mặc định `HYBRID`, trần `40.0`. | `Zikenic` |
| #48 | `feat/uc24-saved-jobs` | `feat/uc23-job-recommendations` | API `/api/v1/profile/saved-jobs`, khóa lưu đồng thời, che giấu tin ẩn (`available=false`), xóa lặp idempotent `204`. | `ja-gnahk` |
| #49 | `feat/job-discovery-ui-integration` | `feat/uc24-saved-jobs` | Feature `frontend/src/features/jobs/`, luồng FR-28 hai chiều, tải lại `SavedJobsPage` khi vào trang (P1-01), bộ lọc nghề lấy từ `/jobs/filters` (P1-03), hiển thị Admin chỉ đọc, unit test frontend. | `Pkhang16` |
| #50 | `test/job-discovery-e2e` | `feat/job-discovery-ui-integration` | Cổng JaCoCo `module/jobs/** >= 80%`, `JobsPostgresIT` (gồm nâng cấp `V11 -> latest`, IDOR xóa chéo tài khoản, rút/duyệt lại tin, lương một đầu), `scripts/test-jobs-uc21-24-e2e.py`, `frontend/tests/jobs-fr28-browser.py`, cập nhật CI và tài liệu repo. | `Thongphan76` |

## 2. Phân bổ phiên bản Flyway giữa các PR đang mở

| Thứ tự nếu merge `#42 → #43 → #45` | PR | Migration |
|---|---|---|
| `V12` | `#42` | `V12__verification_cv.sql` |
| `V13` | `#42` | `V13__cv_metadata.sql` |
| `V14` | `#43` | `V12__candidate_profile_preferences.sql` (đổi tên khi rebase) |
| `V15` | `#45` | `V12__job_discovery_and_saved_jobs.sql` (đổi tên khi rebase) |

Chỉ đánh số lại migration chưa xuất bản dựa trên thứ tự merge thực tế vào `main`.

## 3. Kết quả xác minh thực tế (sau chỉnh sửa hậu kiểm toán & chạy runtime đầy đủ)

| Hạng mục | Thực thi | Đạt | Lỗi | Bỏ qua / Ghi chú |
|---|---:|---:|---:|---|
| Backend unit tests (`mvn -B -ntp -f backend/pom.xml -Ppostgres-it clean verify` — Surefire) | 355 | 353 | 0 | 2 skipped (`ProviderParsingTest`: 1, `VersionedProviderTest`: 1) |
| PostgreSQL 16 ITs (`-Ppostgres-it` trên `career_ci_test` — Failsafe) | 92 | 91 | 0 | 1 skipped (`DataSyncPostgresIT.stagesRealArchiveInFreshIsolatedSchema`: thiếu `ONET_VALIDATION_ARCHIVE`) |
| Trong đó: `JobsPostgresIT` (UC-21..24 + nâng cấp `V11 → latest` + IDOR `DELETE` + rút/duyệt lại tin + lương mở) | 6 | 6 | 0 | 0 skipped |
| JaCoCo `jobs-coverage-check` (`>= 80%`, full unit + IT) | 560 dòng | 531 (94,82%) | 0 | PASS |
| JaCoCo `admin-coverage-check` (`>= 80%`, full unit + IT) | 332 dòng | 307 (92,47%) | 0 | PASS |
| JaCoCo `profile-coverage-check` (`>= 80%`, full unit + IT) | 473 dòng | 405 (85,62%) | 0 | PASS |
| Docker Compose API E2E (`scripts/test-jobs-uc21-24-e2e.py`, `W4_DEMO_ACCOUNTS_ENABLED=on`) | 18 | 18 | 0 | 0 skipped |
| Live Browser FR-28 & `SavedJobsPage` revalidation (`http://localhost:3000`, 3 lượt SPA) | 3 lượt | PASS | 0 | FR-28 (`/occupations/6` → `/jobs?occupationId=6` → `/jobs/12` → lưu), ẩn tin → `available: false` (không lộ dữ liệu), duyệt lại → `available: true` → bỏ lưu `204` |
| Frontend tests (`node --test ...`) | 56 | 56 | 0 | 0 skipped |
| Frontend build (`tsc -b && vite build`) | — | PASS | — | `built in 5.73s` |
| Python syntax check (`py_compile` `jobs-fr28-browser.py`) | — | PASS | — | — |

## 4. Lưu ý bàn giao
* **Không** chỉnh sửa tài liệu Google Doc báo cáo trước khi hoàn tất kiểm toán mã nguồn cuối cùng và chốt thứ tự merge/đánh số Flyway giữa các PR `#42`, `#43`, `#45`.
* Toàn bộ chỉnh sửa hậu kiểm toán (P1-01, P1-02, P1-03, nâng cấp `V11`, IDOR `DELETE`, rút/duyệt lại tin) đã được bổ sung và xác minh runtime thực tế trên PostgreSQL 16, Docker Compose và trình duyệt sống.
* Ghi chú nhỏ: cấu hình CORS mặc định của `docker-compose.yml` cho phép `http://localhost:3000` (không gồm `http://127.0.0.1:3000`), và script Playwright `frontend/tests/jobs-fr28-browser.py` được giữ sẵn cho môi trường có `playwright`.
