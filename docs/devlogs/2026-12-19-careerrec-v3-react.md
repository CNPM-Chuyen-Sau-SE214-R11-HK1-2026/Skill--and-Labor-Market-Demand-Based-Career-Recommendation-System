# Tích hợp CareerRec V3 vào giao diện ứng viên

## 1. Mục tiêu

Đưa thiết kế ứng viên đã duyệt vào các route React hiện có và sử dụng dữ liệu của ứng viên đang đăng nhập.

## 2. Thay đổi thực tế

Đổi header, điều hướng, trang chủ, form xác thực, Dashboard và giao diện của các luồng khám phá, gợi ý, phân tích kỹ năng, lịch sử, lưu và so sánh nghề. Dashboard đọc kỹ năng, nghề đã lưu và hai gợi ý đầu. Bổ sung thanh chọn nghề dùng chung, bộ lọc nhóm nghề và sắp xếp nhu cầu có phân trang.

## 3. Khu vực bị ảnh hưởng

- Frontend: `frontend/src/layouts/`, `components/`, `pages/`, các feature `auth`, `occupations`, `profile`, `recommendations` trong `frontend/src/features/` và logo trong `frontend/public/`.
- Backend: TaxonomyController, TaxonomyService, OccupationRepository và MarketDemandIndicatorRepository.
- Tài liệu: [Giao diện ứng viên](../development/candidate-ui-review.md) và [API danh mục](../api/taxonomy.md).

## 4. Quyết định

Tách bản review HTML khỏi mã React. Dùng các hook hiện có, giữ validation, xử lý lỗi và bảo vệ route. Lựa chọn so sánh thuộc phiên điều hướng của tài khoản; trang so sánh cho phép mở lại lựa chọn qua URL. Truy vấn nhu cầu sử dụng bản ghi LMI mới nhất trước khi phân trang; khi trùng ngày thì dùng ID để phân định. Không thêm migration.

## 5. Kiểm tra và xác thực

- Frontend: `npm run build` hoàn tất (TypeScript và Vite).
- Build và chạy hai image frontend, backend bằng Docker Compose. Kiểm tra API nhóm nghề, bộ lọc và sắp xếp điểm trên PostgreSQL cục bộ.
- W4-T4: 52 kiểm tra live. W5-T4: 63 kiểm tra live. Bao gồm đăng nhập, hồ sơ, kỹ năng, Top 10, Skill Gap, lịch sử, lưu nghề, so sánh, các trạng thái lỗi và responsive.
- Kiểm tra riêng Dashboard, chuyển poster, chọn nghề từ danh mục, mở bảng so sánh với dữ liệu thật tại 375, 768 và 1366 px.

## 6. Công việc tồn đọng

Chưa chạy toàn bộ bộ kiểm thử Maven. Dockerfile hiện đóng gói backend với `-DskipTests`. Phạm vi nghiệm thu là môi trường Docker localhost; các tài khoản có tên kiểm thử được tạo bởi luồng live.
