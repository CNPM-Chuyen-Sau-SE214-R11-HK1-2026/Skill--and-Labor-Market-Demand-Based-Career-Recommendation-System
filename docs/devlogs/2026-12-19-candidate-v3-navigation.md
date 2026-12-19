# Đồng bộ thanh điều hướng React với preview V3

## 1. Mục tiêu
Khớp thanh tab trên Dashboard và menu ứng viên với thiết kế đã duyệt.

## 2. Thay đổi thực tế
Header ba mục có chỉ báo trang hiện tại, bảng tìm kiếm, nút hồ sơ và menu thu gọn. Sidebar bảy mục có biểu tượng, số nghề đã lưu và thông tin tài khoản.

## 3. Khu vực ảnh hưởng
Header, CandidateLayout, CSS điều hướng, trang danh mục nhận tham số q và script nghiệm thu W5-T4. Xem [hướng dẫn giao diện](../development/candidate-ui-review.md).

## 4. Quyết định
Dùng tài khoản và dữ liệu nghề thật. Menu thu gọn chứa các route ứng viên; các trang nội bộ dùng để bàn giao thiết kế chỉ thuộc preview.

## 5. Xác thực
Docker build frontend chạy thành công TypeScript và Vite. W5-T4 hoàn thành 63 kiểm tra. Chrome kiểm tra thêm tìm kiếm từ header, nền trắng khi cuộn, chiều cao 70 px và chiều rộng trang ở 375, 768, 1366 px.

## 6. Tồn đọng
Mới xác thực trên Chromium trong môi trường localhost.
