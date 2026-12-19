# DevLog tinh chỉnh và nghiệm thu Admin V2

Ngày 2026-12-18. Nhánh `feature/admin-redesign`. Người thực hiện Codex.

## 1. Mục tiêu

Khắc phục nội dung bị ép ở tablet và giảm khoảng trống mobile. Xác minh bản hiện tại trên môi trường cô lập.

## 2. Thay đổi thực tế

Nhánh `feature/admin-redesign`, HEAD `324496b`. Bố cục Tổng quan dùng ba cột KPI khi đủ rộng, hai cột trên mobile. Ngăn kéo thay sidebar cố định ở mức 960 px trở xuống. Biểu đồ và khối phụ xếp dọc khi nội dung rộng tối đa 900 px. Tài khoản tương tác gần đây nằm trong khối phụ. Bản thay đổi giữ API, schema, logic nghiệp vụ và mặc định Docker production.

Đã kiểm tra project `se214rt1944`, network `se214rt1944_default`, volume `se214rt1944_postgres_data`, DB `se214_runtime_acceptance`, PostgreSQL chỉ dùng cổng nội bộ và cổng loopback 13000/18080 trước khi chạy smoke có ghi. Quá trình chạy lại kiểm tra cùng DB với API bằng nhãn Compose và URL JDBC.

## 3. Khu vực ảnh hưởng

Tổng quan, CSS Admin, khung điều hướng và checkpoint.

## 4. Quyết định kỹ thuật

Dùng ngăn kéo hiện có cho tablet và CSS container query theo bề rộng nội dung. Đưa chỉ số tương tác vào khối thông tin phụ.

## 5. Xác minh

| Hạng mục | Trạng thái và quan sát |
|---|---|
| Maven `mvn -B -ntp -f backend/pom.xml test` | PASS 279/279 mã hiện tại. |
| TypeScript, build production qua Compose, hồi quy Admin | PASS, 43/43. Hai ca combobox là kiểm thử handler. |
| PostgreSQL và API | PASS trên DB V7 kế thừa. Admin, 401/403, CRUD, self guard, mapping/cascade, tìm nghề Việt/Anh/mã và số trang, LMI dữ liệu lỗi/insert/update, activity hai heartbeat cùng tài khoản đếm một lần, audit 4 tổ hợp thời gian, phân trang, thứ tự, rollback do lỗi ghi audit. |
| Migration V6 → V7 | NOT RUN phiên này. PASS ở checkpoint 2040. |
| Trình duyệt | PASS trong phạm vi sáu tuyến và hộp thoại Mapping tại 1440/768/390 px, cấu trúc KPI và cột biểu đồ; Escape và trả focus drawer, Esc cho Mapping, giảm chuyển động, kéo thu gọn rail, lưu sau reload, mở bằng phím, Back/Forward tab, logout và chặn tuyến bảo vệ. Ảnh React trong ZIP. NOT RUN zoom 200% thật và các luồng ghi UI ngoài LMI. |
| LMI qua trình duyệt và PostgreSQL | PASS mất hiệu lực bản xem trước khi sửa JSON, một POST khi bấm kép, giả lập timeout ở request chưa ghi, retry do người kiểm thử xác nhận, giả lập mất phản hồi sau commit có dữ liệu và không tự retry, dữ liệu còn sau reload. |
| Hết phiên và activity sau restart | PASS JWT fixture hết hạn từ chối 401 với Admin và heartbeat. Restart backend cô lập giữ marker mới, dọn marker cũ. |
| `git diff --check` | PASS. |
| Release | Chưa sẵn sàng merge. |

## 6. Công việc tồn đọng

Theo NEXT_STEPS.md trong gói final-acceptance. Tiếp tục nghiệm thu hành vi lỗi mạng và phiên đăng nhập trước khi merge.
