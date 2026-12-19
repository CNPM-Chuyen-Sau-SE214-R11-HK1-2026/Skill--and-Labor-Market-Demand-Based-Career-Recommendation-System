# DevLog PR #37 — Xử lý góp ý giao diện ứng viên

- **Mã tác vụ** PR #37
- **Người thực hiện** Codex
- **Ngày** 2026-12-19
- **Nhánh** feat/ui-v2-candidate-darkmode

## 1. Mục tiêu

Xử lý các lỗi được nêu trong review PR #37 và xác minh thay đổi với PostgreSQL và giao diện.

## 2. Thay đổi thực tế

- Dashboard lấy gợi ý từ endpoint xem trước chỉ đọc. Endpoint gợi ý hiện tại vẫn ghi lịch sử.
- Danh mục lấy nhóm nghề, từ khóa, sắp xếp và số trang từ URL. Cả hai nhánh truy vấn danh mục hỗ trợ mã nghề.
- Token tối áp dụng trong layout ứng viên. Bảng so sánh và lịch sử dùng token cho nền tiêu đề và hàng xen kẽ.
- Header có menu tài khoản và đăng xuất trên desktop. Trang chủ dùng lại các hook hồ sơ và kỹ năng để hiện trạng thái tải, rỗng và lỗi riêng.
- So với main, PR thêm một request chi tiết nghề cho mỗi thẻ đã lưu. API nghề đã lưu giờ trả điểm nhu cầu trong DTO và lấy dữ liệu thị trường bằng một truy vấn theo lô.

## 3. Khu vực bị ảnh hưởng

- Backend recommendation, profile, taxonomy và kiểm thử PostgreSQL tương ứng.
- Frontend Candidate, Header, trang chủ, danh mục và nghề đã lưu.
- [Hợp đồng gợi ý](../api/api-contract.md), [API hồ sơ](../api/profile.md) và [API danh mục](../api/taxonomy.md).
- [Kiểm thử hồi quy trên trình duyệt](../../frontend/scripts/test-pr37-review.cjs).

## 4. Quyết định kỹ thuật

- Tách đường dẫn xem trước để truy cập Dashboard không tạo dữ liệu nghiệp vụ. Cả hai đường dẫn dùng cùng thuật toán xếp hạng.
- Điểm nhu cầu trong nghề đã lưu là null khi thiếu dữ liệu, để phân biệt với điểm thực tế bằng 0.
- Theme ứng viên lưu lựa chọn theo trình duyệt và giới hạn selector cấp layout để giao diện quản trị giữ bảng màu riêng.

## 5. Kiểm tra và xác thực

- Frontend build thành công. Bộ test Admin API và comparison hook đạt 7/7. Bộ kiểm thử mô hình Admin LMI đạt 30/30.
- Maven `-Ppostgres-it clean verify` thành công trên PostgreSQL 16 riêng. Có 272 unit test và 79 test tích hợp đạt, bao gồm xem trước không ghi lịch sử và tìm mã nghề theo hai kiểu sắp xếp.
- Chrome kiểm tra luồng thật cho Dashboard, nghề đã lưu, lỗi hồ sơ và kỹ năng, bảng so sánh, lịch sử và đăng xuất desktop. Ca kiểm tra danh mục dùng dữ liệu hai trang để xác minh URL, reload và Back/Forward.
- Kiểm tra riêng phạm vi theme bằng cách chạy giao diện Admin Studio V2 từ origin/main trong bản QA tạm. Màu nền và màu chữ Admin không đổi khi chuyển theme ứng viên.

## 6. Công việc tồn đọng

- Kiểm tra hợp nhất với origin/main tại c32eb16 báo xung đột tại RecommendationCard và hai file Dashboard. Admin Studio V2 nằm trên origin/main.
