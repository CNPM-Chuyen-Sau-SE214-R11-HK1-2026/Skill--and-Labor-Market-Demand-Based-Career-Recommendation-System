# DevLog nghiệm thu luồng ứng viên với API thật

- **Mã tác vụ** `W4-FE-REC-01`
- **Người thực hiện** Codex
- **Ngày thực hiện** 2026-11-29
- **Nhánh Git** `feat/w3-t4-candidate-profile-skills`

## 1. Mục tiêu

Nghiệm thu luồng đăng nhập, lưu hồ sơ và kỹ năng, xem Top 10 gợi ý và mở Skill Gap trên desktop và mobile với backend W3-T1/W3-T2 thật.

## 2. Thay đổi thực tế

- Đóng gói backend từ `origin/main` tại `6bcb5fb`. Chạy Spring Boot với PostgreSQL 16.4 riêng cho nghiệm thu và xác nhận Flyway áp dụng đủ V1–V5.
- Chạy frontend tại `http://localhost:3000` kết nối backend tại `http://localhost:8080`, dùng `VITE_ENABLE_MOCK_API=false` và đăng nhập bằng JWT thật.
- Ghi kết quả nghiệm thu trong DevLog này. Không sửa mã ứng dụng, hợp đồng API hoặc DevLog của lượt triển khai trước.

## 3. Khu vực bị ảnh hưởng

- Tài liệu bổ sung gồm DevLog này. Các khu vực được kiểm tra gồm `frontend/src/features/profile/`, `frontend/src/features/recommendations/`, `CandidateLayout` và `Header` dùng chung.
- Công cụ, ảnh và dữ liệu kiểm thử cục bộ nằm trong thư mục tạm được Git bỏ qua.

## 4. Quyết định quan trọng

- Dùng Chromium ở 1440 × 900 và Chromium mô phỏng cảm ứng ở 390 × 844. Tạo tài khoản ứng viên mới cho mỗi luồng để kiểm tra độc lập trường hợp chưa có kỹ năng.
- Kiểm tra dữ liệu hiển thị bằng cách đối chiếu với chính response HTTP của backend. Dùng trạng thái offline của trình duyệt để kiểm tra mất kết nối và thao tác thử lại.
- Kiểm tra `200 []` bằng cách tạm ẩn danh mục nghề trong cơ sở dữ liệu nghiệm thu riêng. Sau khi kiểm tra, khôi phục danh mục và xác nhận cùng tài khoản tải lại được đủ 10 kết quả.

## 5. Kiểm tra và xác thực

| Ca kiểm thử | Kết quả thực tế |
|---|---|
| Build frontend `npm run build` | PASS, mã thoát `0`, 188 module. |
| Đăng ký và đăng nhập | `201` và `200`, request Recommendation từ trình duyệt mang JWT thật. |
| Ứng viên chưa có kỹ năng | `400 NO_SKILLS_DECLARED`, hiển thị hướng dẫn và nút chuyển về `/profile`. |
| Hồ sơ và kỹ năng | `404 PROFILE_NOT_FOUND` với tài khoản mới, tạo hồ sơ trả `200` và thêm Java trả `201`. Trên mobile, phải dùng Enter để xác minh hai thao tác lưu sau khi trình duyệt mô phỏng không chạm được nút. |
| Top 10 | `200`, đủ 10 kết quả theo thứ tự response. Điểm tổng hợp, ba thanh điểm, tăng trưởng và giải thích khớp với payload. |
| Skill Gap | `200`, mở từ danh sách và tải lại URL trực tiếp. Đối chiếu trọng số và ưu tiên của kỹ năng đã có, kỹ năng cốt lõi còn thiếu và kỹ năng bổ trợ còn thiếu qua hai nghề. Xác nhận thông báo nhóm bổ trợ rỗng ở nghề đầu tiên. |
| Nghề không tồn tại | `404 RESOURCE_NOT_FOUND`, hiển thị trang lỗi và liên kết quay về danh sách hoạt động. |
| Đang tải, mất mạng và thử lại | Hiển thị loading khi request thật đang chờ. Offline hiển thị lỗi mạng, kết nối lại và thử lại tải thành công. |
| Danh sách gợi ý rỗng | Backend thật trả `200 []` và giao diện hiển thị thông báo chưa có gợi ý. Khôi phục danh mục và thử tải lại thành công. |
| Bố cục desktop | PASS tại 1440 × 900. Trang không tràn ngang. |
| Bố cục và cảm ứng mobile | Chưa đạt tại 390 × 844. Nội dung chính vừa 390 px, nhưng `Header` dùng chung làm chiều rộng cuộn của tài liệu lên 506 px và chồng lên thanh điều hướng ứng viên. Trong Chromium mô phỏng, không chạm được **Khởi tạo hồ sơ** và **Thêm kỹ năng** bằng thao tác kiểm thử. Dùng Enter để tiếp tục kiểm tra trực quan các trang sau. |

## 6. Công việc tồn đọng

- Header và hai nút lưu đã đạt khi kiểm thử lại trong Chromium mô phỏng cảm ứng ở 390 × 844. Chi tiết trong [DevLog sửa Header và nghiệm thu lại mobile](2026-11-29-w4-fe-rec-01-mobile-header-fix.md). Thiết bị vật lý chưa được kiểm thử.
