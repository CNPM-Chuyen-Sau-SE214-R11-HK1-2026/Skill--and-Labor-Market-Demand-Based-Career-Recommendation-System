# DevLog · Xử lý review PR #38

- **Phụ trách** · Đoàn Việt Khang
- **Ngày** · 2026-12-20
- **Nhánh** · `feat/automated-data-ingestion`, checkpoint `f8b1766`

## 1. Mục tiêu

Khắc phục cách bố trí nguồn dữ liệu LMI trong trang so sánh nghề theo góp ý của reviewer PR #38.

## 2. Thay đổi thực tế

Tách hai cặp nhãn và giá trị của “Cập nhật” và “Nguồn và phạm vi” thành hai hàng. Hàng nguồn và đoạn giải thích ở thẻ gợi ý ngắt dòng được khi gặp nhãn dài. Giữ các điều khiển của thẻ gợi ý từ PR #37.

## 3. Khu vực ảnh hưởng

Trang so sánh, CSS dùng chung của công cụ ứng viên, CSS thẻ gợi ý, kịch bản Chromium và [đặc tả dữ liệu nguồn](../api/admin-data-sync.md).

## 4. Quyết định kỹ thuật

`origin/main` tại lần fetch là `615b634`, đã nằm trong lịch sử PR #38. TechJobs.vn hiện là nguồn duy nhất của chuỗi `SAMPLE`. Mở rộng nguồn sau này cần tên provider đã xác minh trong hợp đồng. PR #39 có V11, phần này giữ nguyên V8–V10.

## 5. Xác minh

- PASS · 4 ca `occupation-comparison-hook.test.cjs`, TypeScript và Vite build.
- PASS · Chromium với Spring Boot và PostgreSQL cô lập ở 1440/768/390 px. Kiểm tra hai hàng thông tin riêng trong `dl`, nội dung ngắt dòng, thẻ nghề còn nút lưu và không tràn trang.
- PASS · Hồi quy xuất bản, hoàn tác, hồ sơ, nghề đã lưu, lịch sử và Skill Gap bằng fixture LMI. Nhãn dài trên thẻ được chèn riêng trong kiểm thử hiển thị. Minh chứng TechJobs gọi thật giữ ở [DevLog nguồn](2026-12-20-verified-source-sync.md).

## 6. Công việc còn lại

Nhóm giữ quy trình review độc lập. Không thay đổi công thức gợi ý, lịch chạy hoặc cơ chế throttling trong bản sửa giao diện này.
