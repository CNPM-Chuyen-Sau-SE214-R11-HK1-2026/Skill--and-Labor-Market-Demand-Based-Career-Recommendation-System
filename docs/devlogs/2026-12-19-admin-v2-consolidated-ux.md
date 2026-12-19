# DevLog Admin V2 — nhóm UX và lịch sử nhập LMI

Ngày 19/12/2026. Nhánh `feature/admin-redesign`, nền `812146d`.

## 1. Mục tiêu

Tiếp tục các nhóm MAN-UX sau thẻ tài khoản, xác minh trên môi trường cô lập và đóng gói phiên.

## 2. Thay đổi thực tế

- MAN-UX-02/08: chuyển Dashboard sang luồng sự kiện dọc, dùng chung nhãn, biểu tượng, đối tượng và thời gian với bảng Audit. Bảng có vùng cuộn độc lập. Hộp thoại chi tiết hiển thị mã sự kiện, actor, target, thời gian, kết quả và nội dung có sẵn.
- MAN-UX-03/ADM-GAP-01: nhóm sidebar theo nghiệp vụ. Dropdown chỉ chứa danh tính, thông tin tài khoản, cài đặt và đăng xuất. Giữ truy cập trang khám phá từ điều hướng chính và ngăn kéo trên màn hình hẹp.
- MAN-UX-04: bổ sung Settings có thông tin tài khoản chỉ đọc, thu gọn sidebar, mật độ bảng, giảm chuyển động và làm mới tổng quan 30/60/120 giây hoặc tắt. Lưu theo ID tài khoản trong trình duyệt. Khi tắt vẫn có tải lần đầu và làm mới bằng tay.
- MAN-UX-05/06/07: nút theo ngữ nghĩa và thông báo dùng chung; xác nhận nêu đối tượng và hệ quả. Kết quả ghi hiển thị đối tượng sau phản hồi thành công. Lỗi mất phản hồi hoặc 5xx được trình bày là chưa xác nhận kết quả và hướng người dùng kiểm tra trước khi gửi lại.
- ADM-GAP-02: thêm lịch sử nhập dựa trên audit với bộ lọc actor/ngày, phân trang và chi tiết. Bản nháp JSON còn khi đổi giữa hai mục LMI trong cùng màn hình.
- Bắt được HTTP 500 trên Dashboard do PostgreSQL báo `lower(bytea)` khi actor không được truyền. Khai báo kiểu chuỗi của tham số trong truy vấn JPQL.

## 3. Khu vực ảnh hưởng

Admin Dashboard, Audit, menu và sidebar, Settings, Người dùng, Danh mục, Ánh xạ, LMI, JPQL Admin Audit và các kiểm thử frontend.

## 4. Quyết định

Giữ dữ kiện audit nguyên bản. Không dùng API hồ sơ ứng viên cho Admin. Auth hiện cung cấp đọc tài khoản và không có hợp đồng cập nhật hồ sơ Admin hoặc đổi mật khẩu. Các tùy chọn hiển thị được lưu ở trình duyệt này; chiều rộng và trạng thái sidebar từ khóa lưu trữ toàn trình duyệt cũ không được gán cho tài khoản mới. Lịch sử LMI tận dụng sự kiện hiện có và tách khỏi danh sách các bản ghi LMI.

## 5. Xác minh

- PASS `npm.cmd run build` gồm TypeScript và Vite, 221 mô-đun. Biên dịch với API trỏ đến môi trường acceptance trước khi cập nhật frontend cô lập.
- PASS 50/50 test Node, gồm 3 ca mới về đọc tùy chọn và thông báo kết quả ghi chưa xác định.
- PASS `mvn.cmd -B -ntp -f backend/pom.xml package`, 279/279, biên dịch đích Java 17. JAR chạy trên backend cô lập và health UP.
- PASS truy vấn Audit không lọc, lọc người thực hiện và báo lỗi khoảng ngày đảo trên PostgreSQL. Trước khi sửa, Dashboard trả HTTP 500 khi tải nhật ký không kèm actor. Sau khi sửa, feed hiển thị các sự kiện thật.
- PASS Edge ở 1440/1366/768/390 px cho thẻ tài khoản, menu, drawer, bảng và chi tiết Audit, Escape và trả focus. Kéo sidebar qua 18 mức 208–320 px bằng pointer. Không tràn feed hay trang tại các mức đã kiểm tra.
- Ảnh ở 390 px cho thấy chữ «Xem» có thể xuống dòng trong cột hẹp. Đã sửa chiều rộng cột và giữ nhãn một dòng. PASS build và nghiệm thu lại riêng bảng Audit ở cả bốn cỡ với `ux-acceptance.cjs --audit-layout-only`.
- PASS trên React, API và DB cho khóa/mở, đổi quyền, hủy, chặn thao tác trên bản thân, CRUD nghề/kỹ năng, gán/sửa/gỡ ánh xạ và audit đi kèm. Ca chặn PATCH trước khi gửi cho thấy nút khóa lúc chờ, báo chưa xác nhận đúng email khi ngắt và không tự gửi lại.
- PASS cài đặt lưu qua tải lại, lựa chọn tắt làm mới được lưu. PASS nhập LMI từ JSON qua UI, lọc lịch sử chỉ chứa sự kiện nhập và giữ bản nháp khi chuyển mục. NOT RUN đo chu kỳ dài cho từng mức làm mới 30/60/120 giây trong phiên này.
- PASS `git diff --check`. Có ảnh chụp chi tiết Audit ở bốn cỡ và ảnh Settings dùng tài khoản fixture.
- BLOCKED zoom 200% thật vì phiên nghiệm thu chạy Edge headless. NOT RUN build lại image Docker, V7 mới và V6→V7 trong phiên này. Không sửa migration. Dùng DB `se214_runtime_acceptance` và volume `se214rt1944_postgres_data` đã xác minh, chỉ tạo fixture riêng.

## 6. Tồn đọng và bước tiếp theo

ADM-GAP-02 còn danh sách LMI tổng thể. ADM-GAP-03 đến ADM-GAP-07 chưa triển khai trong phiên này. Kiểm tra contract và owner của cấu hình thuật toán UC06 và giám sát UC08 trước khi mở thêm thao tác. Không dùng số liệu giả cho Dashboard. Nghiệm thu luồng gợi ý nghề nghiệp và khoảng trống kỹ năng vẫn còn.

Để nghiệm thu zoom thật, mở `http://localhost:13000/admin` bằng Edge có giao diện, đăng nhập tài khoản Admin kiểm thử rồi đặt zoom **200%** trong menu Edge. Mở drawer, kéo sidebar nếu còn ở bố cục rộng, kiểm tra thẻ tài khoản, mở menu bằng bàn phím và dùng Escape để trả focus. Mở Audit, cuộn bảng đến nút Xem rồi kiểm tra hộp thoại và focus khi đóng. Thử chuyển Settings và kiểm tra hồ sơ, mật độ bảng và giảm chuyển động.
