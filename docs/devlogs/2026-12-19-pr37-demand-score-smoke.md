# DevLog PR #37 — Cập nhật smoke test nghề đã lưu

- **Mã tác vụ** PR #37
- **Người thực hiện** Codex
- **Ngày** 2026-12-19
- **Nhánh** feat/ui-v2-candidate-darkmode

## 1. Mục tiêu

Sửa kiểm tra hợp đồng W5-T2 sau khi API nghề đã lưu bổ sung điểm nhu cầu.

## 2. Thay đổi thực tế

- Thêm `demandScore` vào danh sách trường được phép trong response smoke test.
- Kiểm tra giá trị là `null` hoặc số từ 0 đến 100.

## 3. Khu vực bị ảnh hưởng

- [Smoke test W5-T2](../../backend/src/test/runtime/w5t2-smoke.py).
- Hợp đồng hiện tại được ghi trong [API hồ sơ](../api/profile.md#31-get-apiv1profilesaved-occupations).

## 4. Quyết định kỹ thuật

Giữ kiểm tra tập trường chính xác để phát hiện dữ liệu ngoài hợp đồng. Các kiểm tra lưu lại cùng nghề, quyền sở hữu và đối soát số liệu Admin tiếp tục dùng response đầy đủ.

## 5. Kiểm tra và xác thực

Docker integration chạy trên project riêng với PostgreSQL 16 và hai image build từ nhánh PR. W3-T6 đạt 42 kiểm tra, W4-T6 đạt 89 kiểm tra, smoke W5-T2 đạt 34 kiểm tra và W5-T6 mở rộng đạt 114 kiểm tra.

## 6. Công việc tồn đọng

PR chờ reviewer kiểm tra lại sau khi GitHub Actions hoàn tất.
