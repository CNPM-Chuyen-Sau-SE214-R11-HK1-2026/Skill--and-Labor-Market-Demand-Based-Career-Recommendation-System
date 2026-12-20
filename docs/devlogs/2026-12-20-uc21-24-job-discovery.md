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
| #49 | `feat/job-discovery-ui-integration` | `feat/uc24-saved-jobs` | Feature `frontend/src/features/jobs/`, luồng FR-28 hai chiều, navigation, hiển thị Admin chỉ đọc, unit test frontend. | `Pkhang16` |
| PR 7 | `test/job-discovery-e2e` | `feat/job-discovery-ui-integration` | Cổng JaCoCo `module/jobs/** >= 80%`, `JobsPostgresIT`, `scripts/test-jobs-uc21-24-e2e.py`, cập nhật CI và tài liệu repo. | `Thongphan76` |

## 2. Lưu ý bàn giao
* **Không** chỉnh sửa tài liệu Google Doc báo cáo trước khi hoàn tất kiểm toán mã nguồn cuối cùng và CI xanh trên PostgreSQL thật.
* **Cảnh báo migration:** PR #42 và PR #43 đang mở cũng đề xuất `V12`; cần kiểm tra lại số phiên bản khi gộp vào `main`.
* Chưa chạy được PostgreSQL IT và Docker E2E cục bộ do Docker daemon không bật trên máy phát triển; kịch bản đầy đủ đã tích hợp vào `ci.yml` để chạy tự động trên GitHub Actions.
