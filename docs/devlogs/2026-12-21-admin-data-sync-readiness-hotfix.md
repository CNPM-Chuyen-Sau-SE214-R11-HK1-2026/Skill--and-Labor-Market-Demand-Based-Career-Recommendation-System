# DevLog: Data Sync readiness

* **Task ID:** admin-data-sync-readiness
* **Agent:** Codex
* **Date:** 2026-12-21
* **Branch:** fix/admin-data-sync-readiness

## 1. Mục tiêu (Objective)

Phân biệt việc lưu lịch với khả năng thực thi thực tế, tránh diễn giải sai KPI xuất bản.

## 2. Thay đổi thực tế (Changes)

- UI hiển thị cờ tổng, số nguồn khả dụng, lịch lưu, cron gốc/diễn giải, lịch có hiệu lực và trạng thái bận.
- Nút đồng bộ có lý do khóa hiển thị và mô tả hỗ trợ truy cập; lỗi cron vẫn do máy chủ xác thực.
- KPI đổi thành “Đã từng xuất bản”, giải thích quan sát đã hoàn tác vẫn có thể được tính.
- Launcher thêm `-Onet` độc lập, Compose thêm cờ O*NET và cờ tổng riêng. Không đổi hành vi các cờ cũ.
- Cập nhật hướng dẫn demo, tài liệu vận hành và ghi chú môi trường.

## 3. Khu vực bị ảnh hưởng (Affected Areas)

- `frontend/src/features/admin/DataSyncPage.tsx`, `dataSyncReadiness.ts`
- `frontend/tests/admin-data-sync-readiness.test.cjs`, `admin-data-sync-readiness.py`
- `scripts/start-local-demo.ps1`, `scripts/docker-compose.local-demo.yml`, `scripts/tests/start-local-demo.tests.ps1`
- `.env.example`, `DEMO_QUICKSTART.md`, [hướng dẫn vận hành](../development/data-sync.md)

## 4. Quyết định quan trọng (Decisions)

Dùng overview hiện có, không sửa API hay backend. Provider.enabled trong overview là khả dụng
có tính cờ tổng, không suy diễn đó là cờ provider thô. Lịch kế tiếp không chứng minh đang chạy.
Cron tùy chỉnh được chuyển nguyên văn tới validator máy chủ. Không tự bật publication khi dùng O*NET.
Giữ launcher tắt collector mặc định; cấu hình mới chỉ áp dụng khi người vận hành chủ động dùng switch.

## 5. Kiểm tra & Xác thực (Validation)

- `node frontend/node_modules/typescript/bin/tsc -b frontend`: PASS.
- Node tests readiness + admin-pr54 + admin-preferences-feedback: 10/10 PASS.
- Vite production build: PASS, có cảnh báo bundle size hiện hữu.
- `python -X utf8 -B frontend/tests/admin-data-sync-readiness.py`: PASS cờ tổng tắt,
  lịch bật/nguồn tắt, nguồn khả dụng, bận, lưu lịch, cron không hợp lệ, KPI lịch sử và bốn độ rộng.
- Regression `admin-data-sync-browser.py`: PASS với API mock; session fixture thay token cũ
  bằng token có exp trong bộ nhớ khi chạy, không sửa file regression. Bao gồm tìm kiếm,
  phân trang, lựa chọn, duyệt, xuất bản và hoàn tác giả lập.
- `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/tests/start-local-demo.tests.ps1`:
  15/15 PASS, Docker/HTTP đều được giả lập.
- `docker compose ... config --format json`: PASS nội suy cờ cho default/Onet/TechJobs/both;
  không gọi up/restart hoặc daemon mutation.
- `git diff --check`: PASS.

## 6. Công việc tồn đọng (Outstanding Work)

Không chạy collector/publication/rollback/scheduler thật hoặc restart demo. Kiểm thử UI dùng
API mock, chưa xác minh kết nối provider bên ngoài; không cần thay đổi backend, RBAC, schema
hay safeguard. CI remote được báo riêng trong PR. Không thay đổi nhánh/tệp LMI preview hotfix.
