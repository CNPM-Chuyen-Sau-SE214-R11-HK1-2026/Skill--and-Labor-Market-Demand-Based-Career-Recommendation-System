# DevLog — Giao diện xem trước và xuất bản

Ngày 21/12/2026. Nhánh `feat/admin-publication-ux`, baseline main `1576cbe`.

## 1. Mục tiêu

Cải thiện phân cấp giao diện và cách kiểm tra nguồn gốc, xác nhận hoàn tác theo phản hồi QA.

## 2. Thay đổi thực tế

Tách ba thẻ, stepper đánh số theo trạng thái thật, bảng lịch sử responsive, metadata nguồn/phiên bản
từ API chi tiết, nút primary/neutral/destructive dùng chung, modal nguồn gốc và hoàn tác.
CSS module riêng dùng token sáng/tối. Khóa gửi thao tác trùng trong component.

## 3. Khu vực bị ảnh hưởng

- `frontend/src/features/admin/DataPublicationPanel.tsx`
- `frontend/src/features/admin/DataPublicationPanel.module.css`
- `frontend/tests/admin-review-regressions.py`
- `frontend/tests/publication-ux.py`
- `docs/development/data-sync.md`

## 4. Quyết định

Tái sử dụng ActionButton, useModalDialog và API hiện hữu.
Nguồn/phiên bản không có trong response lịch sử nên tải qua endpoint items từng lượt.
Hiển thị loading/lỗi/thử lại và thiếu metadata theo đúng dữ liệu được trả.
Ảnh React dùng fixture có nhãn QA; ảnh trước lấy từ production build hotfix #53 có cùng component trước sửa.

## 5. Kiểm tra thực tế

| Lệnh / ca kiểm tra | Kết quả |
|---|---|
| `npm.cmd run build` (TypeScript + Vite) | PASS; cảnh báo chunk >500 kB |
| `node --test tests/admin-*.test.cjs` | PASS 37/37 |
| `python -X utf8 -B tests/admin-review-regressions.py` | PASS; race ID/label, stepper, publication/KPI retry, một POST |
| `python -X utf8 -B tests/publication-ux.py --output <folder>` | PASS 1440/1280/768/390, không tràn ngang trang, nguồn gốc, Escape/focus, hủy hoàn tác không POST, 409 giả lập hiển thị lỗi, lịch sử rỗng/lỗi/thử lại |
| Dark mode qua nút chuyển theme | PASS, chụp bốn viewport |
| `git diff --check` | PASS |

Ảnh gồm before/after/dark cho bốn viewport, provenance ở 1440 và 390.
Tất cả API trong browser test được route bằng fixture. Hoàn tác thật và backend tests là NOT RUN theo phạm vi.

## 6. Tồn đọng

Người dùng đã cho phép tạo commit local và bảo toàn worktree tại
`C:\Users\Khang\OneDrive\Desktop\SE214\worktrees\admin-publication-ux`.
Chờ duyệt trước push.

Giới hạn N+1 provenance cần review sau — một GET lịch sử cộng N GET metadata cho N lượt,
vì API danh sách chưa có nguồn/phiên bản; mở modal nguồn gốc còn tải lại chi tiết.
Chưa nghiệm thu độ trễ với lịch sử lớn hoặc backend thật cho giao diện mới.
Kiểm thử hoàn tác chỉ dùng fixture; không thực hiện rollback trên database demo.
