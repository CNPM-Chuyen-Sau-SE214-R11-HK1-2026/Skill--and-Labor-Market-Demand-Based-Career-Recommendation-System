# DevLog MAN-UX-01 — thẻ tài khoản sidebar

## 1. Mục tiêu

Tiếp tục chỉ dẫn comprehensive từ gói release-candidate 2154. Hoàn thành một phần giao diện độc lập, có thể biên dịch và bàn giao.

## 2. Thay đổi thực tế

Thẻ tài khoản có nền trắng, viền và avatar tương phản. Chữ viết tắt lấy đầu và cuối tên thật, dự phòng email khi thiếu tên. Tên đầy đủ qua title và nhãn nhóm hỗ trợ công nghệ trợ giúp. Vai trò lấy từ tài khoản hiện tại. Giữ handler logout, bổ sung bố cục riêng cho rail và drawer để nút logout không giãn toàn chiều rộng trong drawer.

## 3. Khu vực ảnh hưởng

`frontend/src/layouts/AdminLayout.tsx`, `frontend/src/layouts/AdminLayout.module.css`, checkpoint và DevLog này. Không đổi API, schema, dữ liệu hay cấu hình triển khai.

## 4. Quyết định

Tái sử dụng avatar, nút và token màu hiện có. Không thêm dependency hoặc kiểm thử mô phỏng CSS. Phạm vi phiên là MAN-UX-01; các yêu cầu khác trong prompt mới chưa hoàn thành.

## 5. Xác minh

- PASS TypeScript: `node node_modules/typescript/bin/tsc -b --pretty false` tại frontend.
- PASS build production: `npm.cmd run build`, 215 modules. Lần đầu sandbox chặn esbuild; lần ngoài sandbox thành công.
- PASS 47/47 kiểm thử frontend hiện có, sáu tệp admin-api, admin-lmi-preview, w4-t5-model, admin-read-scope, admin-combobox, admin-audit-labels; W4_MODEL_PATH trỏ model.ts.
- PASS `git diff --check`, chỉ cảnh báo chuẩn hóa LF/CRLF kế thừa.
- PASS `git ls-remote origin refs/heads/main`: remote vẫn là 324496bd69a6d95dc19fdb32c51d5750851f4c37; lần trong sandbox không kết nối, ngoài sandbox thành công.
- NOT RUN trình duyệt cho thay đổi này, zoom thật 200%, Maven, Docker và kiểm thử ghi DB. Không dùng kết quả lịch sử thay thế.

## 6. Tồn đọng và bước tiếp theo

MAN-UX-01 mới hoàn tất mã và build, cần nghiệm thu tên dài, rail/drawer và zoom. MAN-UX-02 đến 08 cùng ADM-GAP-01 đến 07 NOT RUN theo prompt mới. Bắt đầu tiếp theo bằng activity-feed responsive dùng formatter audit hiện có, sau đó dropdown và Settings. Hướng analytics đã được người dùng duyệt trong prompt mới; cần xác minh hợp đồng và ranh giới sở hữu trước triển khai. Giữ các release gate mạng/401/pending và end-to-end nghề nghiệp chưa chạy. Chưa sẵn sàng merge.
