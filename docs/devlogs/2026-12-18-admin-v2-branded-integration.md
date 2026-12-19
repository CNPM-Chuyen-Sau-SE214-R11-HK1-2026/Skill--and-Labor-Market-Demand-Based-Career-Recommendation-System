# DevLog tích hợp nhận diện Admin V2

Ngày 2026-12-18. Nhánh `feature/admin-redesign`. Người thực hiện Codex.

## 1. Mục tiêu

Áp dụng nhận diện xanh dương và xanh đậm cho Admin từ mẫu đã duyệt và tiếp tục các luồng thật tại checkpoint.

## 2. Thay đổi thực tế

| Màn hình | Tích hợp | Nguồn và luồng được giữ |
|---|---|---|
| A01 | Sáu thẻ xanh, bộ chọn chỉ số biểu đồ, lời chào đúng khung giờ | Stats, activity, audit và lịch sử LMI thật. Refresh theo chu kỳ 30 giây khi trang hiển thị. |
| A02–A03 | Tab theo URL, tiêu đề theo tab, nhận truy vấn nghề từ header | Bộ lọc, phân trang, sửa danh mục và ánh xạ kỹ năng. |
| A04 | Cùng token bảng, bộ lọc và hộp thoại | API người dùng, vai trò và trạng thái tài khoản. |
| A05 | Dải tiến độ, vùng thả tệp, trình soạn JSON và preview | Xác thực snapshot, xác nhận tường minh và một yêu cầu nhập. Tệp mới xóa nội dung cũ ngay khi chọn. |
| A06 | Cùng token bảng và bộ lọc | Audit từ API phân trang, ghi cùng giao dịch như checkpoint V7. |

## 3. Khu vực bị ảnh hưởng

`frontend/index.html`, `frontend/public/careerrec-brand.png`, `frontend/src/layouts/AdminLayout*`, `frontend/src/features/admin/` và [checkpoint Admin](../development/admin-redesign-progress.md).

## 4. Quyết định kỹ thuật

Dùng PNG gốc từ HTML cho header và favicon. Header React đưa tìm kiếm đến danh mục quản trị cùng tham số URL. Lịch sử LMI có một luồng tải theo cặp nghề và vùng. Các chỉ số khác dùng kết quả độc lập để lỗi audit không chặn thống kê.

## 5. Kiểm tra và xác thực

| Kiểm tra | Kết quả |
|---|---|
| `npm.cmd run build` trong frontend | PASS, Vite 5.4.21, 213 module. |
| `node node_modules/typescript/bin/tsc -b --pretty false` trong frontend | PASS. |
| `node --test tests/admin-api.test.cjs tests/admin-lmi-preview.test.cjs tests/w4-t5-model.test.cjs` với `W4_MODEL_PATH` trỏ đến model Admin | PASS 38/38. |
| `mvn -B -ntp -f backend/pom.xml test` | BLOCKED ở Spring Boot parent 3.3.4. Maven Central trả `Permission denied: getsockopt`. |
| Kiểm tra trực quan Admin có xác thực tại 1440/768/390 px và zoom 200% | BLOCKED, chưa có phiên Admin với backend kiểm thử đã xác nhận. |
| Migration V7, ghi DB, RBAC và rollback trên PostgreSQL cô lập | NOT RUN. |

## 6. Công việc tồn đọng

Nghiệm thu tiếp theo gồm mở A01–A06 tại 1440/768/390 px và zoom 200%, kiểm tra header khi cuộn qua 66/22 px, phím Escape và trả focus, drawer mobile, rail kéo qua 168/200 px, reduced motion, truy vấn theo URL và nút Back/Forward. Kiểm tra đổi nghề và vùng liên tiếp, refresh 30 giây khi ẩn/hiện tab, và tệp lỗi hoặc đọc chậm. Sau đó chạy backend và kiểm tra RBAC, Flyway, CRUD, audit rollback trên PostgreSQL cô lập.

Bảng xếp hạng và chất lượng toàn danh mục còn chờ hợp đồng API tổng hợp. Retention audit và chính sách cửa sổ hoạt động vẫn cần chủ sản phẩm chốt. Kiểm tra hồi quy frontend hiện có chưa bao phủ các tương tác header, lời chào và cuộc đua bộ lọc bằng bài kiểm thử tự động. Chưa đủ bằng chứng để xác nhận sẵn sàng PR.
