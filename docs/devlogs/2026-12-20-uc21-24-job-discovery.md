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

## 3. Kết quả xác minh thực tế (sau chỉnh sửa hậu kiểm toán)

| Hạng mục | Thực thi | Đạt | Lỗi | Bỏ qua / Ghi chú |
|---|---:|---:|---:|---|
| Backend unit tests (`mvn -B -ntp -f backend/pom.xml test`) | 355 | 353 | 0 | 2 skipped (`ProviderParsingTest`: 1, `VersionedProviderTest`: 1) |
| Backend test compilation (`JobsPostgresIT` mở rộng) | — | PASS | — | `mvn test-compile` 172 main / 55 test files |
| JaCoCo `jobs-coverage-check` (`>= 80%`, unit-only) | 560 dòng | 519 (92,68%) | 0 | PASS |
| JaCoCo `admin-coverage-check` (`>= 80%`, unit-only) | 332 dòng | 299 (90,06%) | 0 | PASS |
| JaCoCo `profile-coverage-check` (`>= 80%`, unit-only) | 473 dòng | 330 (69,77%) | — | Cần `-Ppostgres-it` để đạt `>= 80%` |
| Frontend tests (`node --test ...`) | 56 | 56 | 0 | 0 skipped |
| Frontend build (`tsc -b && vite build`) | — | PASS | — | `built in 5.73s` |
| Python syntax check (`py_compile` `jobs-fr28-browser.py`) | — | PASS | — | — |
| PostgreSQL 16 IT (`-Ppostgres-it`), Docker E2E & trình duyệt FR-28 | **0 (chưa chạy)** | — | — | **Bị chặn:** `com.docker.service` ở trạng thái `Stopped` (`Manual`), `docker-desktop` WSL ở trạng thái `Stopped`, Docker Desktop daemon không khởi động được sau 75 giây chờ (`npipe:////./pipe/dockerDesktopLinuxEngine` không tồn tại); không có PostgreSQL cục bộ ở cổng `5432`, các bản Python hệ thống (`3.14`, `3.12`, `3.11`) chưa cài `playwright`. |

## 4. Lưu ý bàn giao
* **Không** chỉnh sửa tài liệu Google Doc báo cáo trước khi hoàn tất kiểm toán mã nguồn cuối cùng và chạy xanh PostgreSQL IT / Docker E2E / browser check trên CI hoặc máy có Docker hoạt động.
* Toàn bộ chỉnh sửa hậu kiểm toán (P1-01, P1-02, P1-03, nâng cấp `V11`, IDOR `DELETE`, rút/duyệt lại tin) đã được bổ sung vào các PR tương ứng `#45`–`#50`.
