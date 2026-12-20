# DevLog · Tích hợp bản sửa review và nghiệm thu cuối bốn UC

- **Phụ trách** · Đoàn Việt Khang
- **Ngày** · 2026-12-20
- **Nhánh** · `feat/admin-uc-completion`
- **Nền đối chiếu** · PR #38 tại `010c907`. Giữ nguyên năm commit UC kết thúc ở `3e61a4a`.

## 1. Mục tiêu

Tích hợp sửa review PR #38, hoàn thiện khả năng thao tác bảng và đối chiếu số liệu trên bản tích hợp của UC-26, UC-27, UC-30 và UC-31.

## 2. Thay đổi thực tế

- Bảng lịch sử LMI và các vùng bảng có thể nhận focus hiển thị đường viền khi dùng bàn phím. Vùng lịch sử có nhãn hướng dẫn cuộn ngang.
- Khi so sánh nhiều khu vực, cột “Nghề / kỳ” hiển thị tên nghề, còn khu vực dùng cột riêng. Phần kiểm thử CSV đối chiếu đúng từng cặp vùng–ngày.
- Kịch bản Chromium thật nhập năm dòng fixture qua hai nghề và hai vùng, dùng hai mốc cho mỗi vùng của nghề so sánh. Kịch bản xác minh các cột đi theo thứ tự thời gian, điểm quan sát có thể xem bằng bàn phím, và cuộn ngang bảng lịch sử và Audit ở 390/768 px.

## 3. Khu vực ảnh hưởng

Giao diện `AdminLmiHistory`, CSS dùng chung Admin và kịch bản `frontend/tests/admin_uc_browser.py`. Các yêu cầu nguồn, rollback, RBAC và công thức gợi ý giữ hợp đồng hiện hành.

## 4. Phối hợp migration và nhánh

PR #37 có trong `main`. Merge local `e4482cf` đưa bản sửa review vào nhánh UC mà không viết lại năm commit. Thay đổi UC bổ sung 0 migration. PR #38 chứa V8–V10. PR #39 khai báo `V11__uc_profile_experience_and_moderation.sql`. Chỉ nghiệm thu Flyway của nhánh tích hợp tại phiên này.

## 5. Xác minh

- PASS · `mvn.cmd -B -ntp -Ppostgres-it -f backend/pom.xml clean verify`, 302 kiểm thử backend, 82 tích hợp. Flyway cài mới đến V10 và nâng V7 qua V8–V10. O*NET 31.1 được đọc từ ba tệp đã xác minh tại máy.
- PASS · 75 kiểm thử frontend từ các bài Admin, hồi quy và so sánh ứng viên, TypeScript, production build.
- PASS · Chromium thật 1440/768/390 với `frontend/tests/admin-publication-live.py`, dùng PostgreSQL loopback và fixture LMI. Chromium giả lập kiểm thêm 1024 px, ba chế độ so sánh, lỗi từng chuỗi, retry và CSV.
- PASS · `git diff --check`. [Ma trận 12 quy tắc](../development/admin-uc-acceptance.md).

## 6. Giới hạn

Tái sử dụng [bằng chứng TechJobs gọi thật](2026-12-20-verified-source-sync.md). Phiên này không gọi lại nhà cung cấp tuyển dụng. Cờ đồng bộ và xuất bản tự động vẫn tắt. Repository chưa có lệnh lint. V11 là phạm vi PR #39 và chưa được nhập vào nhánh này.
