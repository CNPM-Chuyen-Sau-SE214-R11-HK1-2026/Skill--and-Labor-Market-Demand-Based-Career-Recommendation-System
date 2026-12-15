# Nghiệm thu 14 sơ đồ UC cốt lõi

Nguồn đối chiếu: `Báo cáo đồ án v14-12-2026.docx` (bản ở Downloads), `preview.md`, 14 nguồn Mermaid và ảnh render, frontend/backend, migration V6 và test liên quan. Repository ở đúng commit `94f092debc9efc4782ce2402e4f178d54d39e1b5`; `docs/diagrams/` là bản thiết kế chưa được commit. Các nhận xét dưới đây ghi lỗi phát hiện ở bản trước và cách đã xử lý trong bản hiện tại. Nguồn Mermaid của từng hình là `ucNN-activity.mmd` hoặc `ucNN-sequence.mmd` cùng thư mục.

## Bảng tổng hợp

| Hình | Đánh giá bản trước | Trạng thái bản sửa |
|---|---|---|
| 3.3 UC-01 Activity | Thiếu nội dung nhập và xác nhận mật khẩu; Minor | APPROVED WITH MINOR CHANGES |
| 3.4 UC-01 Sequence | Chưa nêu dữ liệu người dùng nhập và BCrypt; Minor | APPROVED WITH MINOR CHANGES |
| 3.7 UC-03 Activity | Chưa ghi AuthContext; Minor | APPROVED WITH MINOR CHANGES |
| 3.8 UC-03 Sequence | Đúng xác thực, JWT và lưu phiên | APPROVED |
| 3.9 UC-04 Activity | Có cung đi ra từ nút kết thúc; Major | APPROVED WITH MINOR CHANGES |
| 3.10 UC-04 Sequence | Đúng logout phía ứng dụng | APPROVED |
| 3.13 UC-06 Activity | Đúng GET 404 tạo mới và PUT upsert | APPROVED |
| 3.14 UC-06 Sequence | Thiếu nguồn userId và giới hạn trường; Minor | APPROVED WITH MINOR CHANGES |
| 3.17 UC-08 Activity | Thiếu cập nhật UI sau thêm/sửa/xóa; Major | APPROVED WITH MINOR CHANGES |
| 3.18 UC-08 Sequence | Thiếu refetch sau thêm, cập nhật cục bộ sau sửa, rollback sau xóa; Major | APPROVED WITH MINOR CHANGES |
| 3.41 UC-20 Activity | Thiếu lỗi tải và danh sách rỗng; Major | APPROVED WITH MINOR CHANGES |
| 3.42 UC-20 Sequence | Thiếu lỗi tải/danh sách rỗng và xử lý lỗi thao tác; Major | APPROVED WITH MINOR CHANGES |
| 3.51 UC-25 Activity | Thiếu nhánh hủy xác nhận; Major | APPROVED WITH MINOR CHANGES |
| 3.52 UC-25 Sequence | Tải lại vô điều kiện cả khi PATCH lỗi; Major | APPROVED WITH MINOR CHANGES |

## Kiểm tra từng cặp hình

### UC-01 — Hình 3.3 và 3.4

- **A. Hiện trạng:** Endpoint POST, 400/409/201, nhánh va chạm unique, không phát JWT đã đúng. Activity chưa cho thấy các trường nhập và xác nhận mật khẩu; Sequence chưa gọi rõ BCrypt. Không có luồng thừa hay lớp giả.
- **B. Sửa:** Đổi nhãn nút mở/kiểm tra form, ghi rõ họ tên, email, mật khẩu, xác nhận và điện thoại tùy chọn; đổi nhãn mã hóa thành BCrypt. Giữ lỗi lưu khác 500.
- **C. Luồng:** Mở trang → nhập và kiểm tra form → POST → backend kiểm tra DTO → kiểm tra email → BCrypt → lưu candidate ACTIVE → 201 → thông báo → `/login` sau 1,5 giây. Lỗi form không gửi request; trùng email trả 409 kể cả va chạm unique.
- **D. Ưu tiên:** Minor. **Mâu thuẫn tài liệu:** UC-01 và code tạo ACTIVE ngay, trong khi UC-02 giả định tài khoản chờ xác minh rồi mới ACTIVE. UC-02 là phạm vi mở rộng, không đưa OTP/xác minh vào hình 3.3–3.4.

### UC-03 — Hình 3.7 và 3.8

- **A. Hiện trạng:** AuthenticationManager, kiểm tra active, JWT và 401 đúng. Activity thiếu cập nhật AuthContext. Sequence đã có `saveSession` và AuthContext, không có xác thực thừa. Lỗi hệ thống không được vẽ riêng vì không có business branch đặc thù.
- **B. Sửa:** Đổi nhãn nút thành lưu token/user và cập nhật AuthContext; giữ đích `/dashboard` đúng `LoginPage.tsx`.
- **C. Luồng:** Nhập email/mật khẩu → kiểm tra trường bắt buộc → POST → xác thực → kiểm tra ACTIVE → tạo JWT có hạn → 200 LoginResponse → lưu phiên/AuthContext → `/dashboard`. Thiếu dữ liệu dừng ở UI; sai thông tin hoặc inactive trả 401, không có JWT.
- **D. Ưu tiên:** Minor.

### UC-04 — Hình 3.9 và 3.10

- **A. Hiện trạng:** Cả hai hình đúng logout cục bộ, không gọi API. Activity có cung chấm từ nút kết thúc sang ProtectedRoute, sai ký hiệu kết thúc. Sequence ghi việc kiểm tra route về sau bằng note, hợp lý.
- **B. Sửa:** Bỏ cung sau nút kết thúc. Giữ `clearSession`, đặt state null và `navigate('/login', replace=true)`.
- **C. Luồng:** Chọn đăng xuất → xóa phiên lưu trên máy → AuthContext chuyển về chưa đăng nhập → điều hướng `/login` → kết thúc. Lần truy cập route bảo vệ sau đó là một tương tác mới.
- **D. Ưu tiên:** Major đối với Hình 3.9; Hình 3.10 APPROVED.

### UC-06 — Hình 3.13 và 3.14

- **A. Hiện trạng:** Activity đúng GET 200 hoặc 404 `PROFILE_NOT_FOUND` để mở form mới; PUT upsert và kiểm tra lương đúng. Sequence chưa chỉ rõ userId từ principal và tập trường hợp lệ. Không có bio/resume/privacy trong code hay hình.
- **B. Sửa:** Thêm bước lấy userId từ authenticated principal và note về giới hạn `ProfileRequest`. Không thêm lifeline không cần thiết.
- **C. Luồng:** Mở hồ sơ → GET → điền dữ liệu hoặc mở form mới sau 404 → người dùng sửa → frontend kiểm tra → PUT → backend lấy userId từ principal, kiểm tra DTO/khoảng lương, upsert → 200 ProfileResponse. Hết phiên hoặc sai vai trò bị chặn 401/403 trước controller.
- **D. Ưu tiên:** Minor.

### UC-08 — Hình 3.17 và 3.18

- **A. Hiện trạng:** Đã có ba API thêm/sửa/xóa và 400/404/409/201/200/204. Thiếu phần đầu vào rõ ràng trong Activity và cách cập nhật danh sách đúng thực tế. Sequence chưa có actor ở nhánh sửa/xóa và chưa thể hiện rollback khi xóa lỗi. Không có upload minh chứng.
- **B. Sửa:** Ghi chọn skill, proficiency và years; thêm refetch sau POST 201, cập nhật phần tử sau PUT 200, xóa tạm rồi khôi phục nếu DELETE lỗi. Giữ SkillRepository/TaxonomyController đúng code.
- **C. Luồng:** Tải kỹ năng → tìm danh mục từ 2 ký tự → chọn và nhập mức độ/số năm → POST; hoặc chọn kỹ năng hiện có → PUT; hoặc xóa tạm → DELETE. Thành công đồng bộ danh sách theo từng thao tác; lỗi dữ liệu 400, không có/không thuộc user 404, trùng 409; DELETE lỗi khôi phục UI.
- **D. Ưu tiên:** Major ở bản trước. Mức độ hợp lệ là Beginner/Intermediate/Advanced/Expert, years không âm.

### UC-20 — Hình 3.41 và 3.42

- **A. Hiện trạng:** POST/DELETE và 200/204/404 đã đúng; bản trước thiếu UI lỗi tải và danh sách rỗng. Nhánh API lỗi chưa rõ. Không có thao tác xóa nghề gốc.
- **B. Sửa:** Thêm hiển thị lỗi tải/thử lại, hướng dẫn khi danh sách rỗng, và giữ items cũ khi thao tác lỗi. Giữ khóa ID để tránh nhấp trùng.
- **C. Luồng:** Context tải danh sách riêng của user → hiển thị rỗng hoặc danh sách → nút Lưu/Bỏ lưu kiểm tra items → POST nếu chưa lưu, DELETE nếu đã lưu → cập nhật items khi 200/204; lỗi 400/404 hiển thị và giữ trạng thái. Backend dùng userId từ principal, khóa chủ tài khoản; migration V6 có `UNIQUE(user_id, occupation_id)`.
- **D. Ưu tiên:** Major ở bản trước. Trên trang danh sách rỗng, người dùng theo liên kết tìm nghề rồi dùng nút Lưu ở trang có nghề.

### UC-25 — Hình 3.51 và 3.52

- **A. Hiện trạng:** GET danh sách/thống kê, lọc, phân trang, PATCH role/status và 400/404/401/403 đã đúng. Thiếu hủy xác nhận trong cả hai hình; Sequence tải lại vô điều kiện sau lỗi PATCH, trái `UsersPage.tsx`.
- **B. Sửa:** Thêm decision xác nhận/hủy trước PATCH. Chỉ GET lại danh sách và stats sau PATCH thành công. Giữ UI chặn chính tài khoản và backend chặn tự vô hiệu hóa/tự hạ quyền.
- **C. Luồng:** Admin mở trang → GET danh sách và stats → lọc/tìm kiếm/phân trang → chọn user, xem role/status → mở xác nhận → hủy thì dừng, xác nhận thì PATCH → backend kiểm tra ADMIN, request, user tồn tại, self-rule → 200 và tải lại; lỗi hiển thị trong hộp thoại, không tải lại.
- **D. Ưu tiên:** Major ở bản trước. Không vẽ audit log vì chưa có implementation.

## Kiểm tra sau khi chèn Google Docs

Ngày 15/12/2026, đã chèn 14 PNG vào tài liệu Google Docs gốc. Tải lại dưới dạng DOCX (`Báo cáo đồ án v14-12-2026 (2).docx`) và kiểm tra `word/document.xml`: mỗi chú thích Hình 3.3, 3.4, 3.7, 3.8, 3.9, 3.10, 3.13, 3.14, 3.17, 3.18, 3.41, 3.42, 3.51, 3.52 xuất hiện đúng một lần, có đúng một ảnh ở đoạn ngay trước, không còn chữ giữ chỗ `Hình`. Tài liệu hiển thị trạng thái đã lưu vào Drive. Bản PNG cao và nhiều bước được Google Docs tự giảm về chiều cao tối đa 2048 px khi xuất DOCX; SVG nguồn vẫn còn trong thư mục này để phóng lớn khi cần.

## Giới hạn đối chiếu

Các nhánh 500/lỗi mạng là lỗi vận hành chung; sơ đồ chỉ mở rộng khi giao diện có xử lý riêng. Các Activity được giữ ở mức nghiệp vụ nên không vẽ mọi lời gọi repository; Sequence giữ các lời gọi cần giải thích quy tắc. Mỗi cặp hình dùng cùng endpoint và HTTP status ở các nhánh chính. Các góc bo ở chỗ rẽ nhiều nhánh là do layout Mermaid, không biểu thị bước xử lý mới.
