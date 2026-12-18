# DevLog nghiệm thu runtime Admin V2

Ngày 2026-12-18. Nhánh `feature/admin-redesign`. Người thực hiện Codex.

## 1. Mục tiêu

Khôi phục môi trường xác minh và chạy luồng Admin trên PostgreSQL cô lập.

## 2. Thay đổi thực tế

Nhánh `feature/admin-redesign`, HEAD `324496b`. Tiếp tục từ kết quả bộ chọn nghề. Docker và Maven hoạt động ngoài sandbox.

- Sửa lỗi PostgreSQL `42P18` ở truy vấn audit khi bỏ trống bộ lọc thời gian bằng cách khai báo kiểu Instant cho phép so sánh null. Hợp đồng API và V7 giữ nguyên.
- Bộ chọn nghề chờ kết thúc ghép chữ trước khi tìm, bỏ qua phím chọn trong lúc ghép, và đóng khi bấm ngoài. Hai ca hồi quy kiểm tra handler của component.
- Compose kiểm thử biên dịch frontend trỏ đến API cô lập cổng 18080, sửa lỗi cấu hình bundle dùng cổng mặc định 8080. Xóa hai dòng trống cuối tệp test Java theo yêu cầu.
- Truy vấn tìm nghề dùng chung qua TaxonomyService và TaxonomyController. Kiểm thử API thật xác nhận từ khóa Việt/Anh trong dữ liệu, mã một phần và đầy đủ, ba trang có số lượng nhất quán.

## 3. Khu vực ảnh hưởng

Audit repository, bộ chọn nghề, Dockerfile frontend, Compose kiểm thử, ba tệp kiểm thử và checkpoint.

## 4. Quyết định kỹ thuật

Giữ truy vấn hiện hành và thêm kiểu cho tham số thời gian nullable. Dùng project Compose riêng và chỉ công bố frontend/backend trên loopback. Tạo fixture nâng cấp bằng Flyway target V6 rồi chạy V7 trên cùng DB test.

## 5. Xác minh

| Kiểm tra | Kết quả phiên hiện tại |
|---|---|
| `mvn -B -ntp -f backend/pom.xml test` | PASS 279/279 trước sửa truy vấn audit. |
| `mvn -B -ntp -f backend/pom.xml -Dtest=AdminAuditServiceTest,AdminAuditControllerTest test` | PASS 5/5 sau sửa. |
| Frontend production, TypeScript và hồi quy Admin | PASS 43/43, gồm hai ca mới. Build npm và build Docker thành công. |
| PostgreSQL sạch / nâng cấp | PASS V7 trên DB mới và V6 lên V7. Fixture nâng cấp giữ 12 nghề và health OK. |
| API cô lập | PASS đăng nhập Admin, từ chối 401 và 403, lọc người dùng, khóa/mở, đổi quyền và chặn tự thao tác, CRUD nghề/kỹ năng, mapping và cascade, LMI invalid/insert/update/vùng, activity xác thực và đếm duy nhất, audit actor/action/kết quả/phân trang/thứ tự, rollback khi ép lỗi ghi audit, đọc lại sau thao tác. |
| Trình duyệt | PASS một phần. Tổng quan React có đăng nhập, ArrowDown/Enter và kiểm tra tràn ngang tại 1440 px, 390 px, 768 px. |
| `git diff --check` | PASS. Git còn cảnh báo chuẩn hóa LF/CRLF. |

## 6. Công việc tồn đọng

Theo NEXT_STEPS.md của gói review. Chưa chốt các chỉ số tổng hợp hay retention audit.
