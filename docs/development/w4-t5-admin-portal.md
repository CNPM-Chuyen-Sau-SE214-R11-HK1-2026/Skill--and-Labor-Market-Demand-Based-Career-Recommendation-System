# Admin Portal và nghiệm thu W5-T5

Ứng dụng dùng backend thật cho Users, Stats, Taxonomy, LMI và danh mục
nghề nghiệp. `ProtectedRoute` bảo vệ giao diện quản trị và Spring Security
kiểm tra JWT với vai trò `ROLE_ADMIN` trên các endpoint `/api/v1/admin/**`.
`/occupations`, chi tiết nghề và lịch sử LMI là các route công khai.

## Chạy trên cơ sở dữ liệu kiểm thử

- Khởi động PostgreSQL và backend theo [Development Guide](README.md).
- Tại `frontend/`, chạy `npm ci`, `node scripts/test-w4-t5.cjs`, `npm run build`
  và `npm run dev`. Cấu hình `VITE_API_BASE_URL` kết thúc bằng `/api/v1`.
  Giá trị mặc định là `http://localhost:8080/api/v1`.
- Đặt `VITE_ENABLE_MOCK_API=false` để đăng nhập với tài khoản thật của DB kiểm thử.
  Dùng tài khoản admin đã được cấp quyền trong môi trường kiểm thử. Chuẩn bị
  thêm một tài khoản ứng viên để thử các thao tác đổi vai trò và trạng thái.
- Tạo một nghề và kỹ năng tạm để thử sửa, gán, gỡ và xóa. Dùng ID hoặc mã của
  nghề vừa tạo khi thử nạp dữ liệu LMI.

## API được sử dụng

| Màn hình | Endpoint dưới `/api/v1` |
|---|---|
| Người dùng | `GET /admin/users?email=&role=&active=&page=&size=`, `GET /admin/stats`, `PATCH /admin/users/{id}/status`, `PATCH /admin/users/{id}/role` |
| Danh mục | `GET /occupations`, `GET /skills`, `GET /admin/occupation-groups`, `GET /admin/skill-categories`, `POST /admin/occupations`, `POST /admin/skills`; `GET/PUT/DELETE /admin/occupations/{id}` và `/admin/skills/{id}` |
| Gán kỹ năng | `GET/POST /admin/occupations/{id}/skills`, `PUT/DELETE /admin/occupations/{id}/skills/{skillId}` |
| Nạp dữ liệu | `POST /admin/lmi/import` theo [hợp đồng LMI](../api/lmi.md) |
| Chi tiết nghề | `GET /occupations/{id}`, `GET /occupations/{id}/lmi-history` theo [hợp đồng Taxonomy](../api/taxonomy.md) |

### Tương thích bộ lọc Users sau đồng bộ W5-T2/W5-T5

`UsersPage` chuẩn hóa email và bộ lọc trước khi gọi `adminApi.users`:
`email?: string`, `role?: string`, `active?: boolean`, `page`, `size`.
Adapter chuyển tiếp các tham số này và `AbortSignal`, không đổi email thành `query`
và không bỏ giá trị `active=false`. Giữ các API đổi vai trò, danh mục và gán kỹ năng
đã tích hợp trong W5-T5; không khôi phục demo mode hoặc interface `query` cũ.

Kiểm tra adapter bằng `node --test tests/admin-api.test.cjs` trong `frontend/`.
Test này cô lập HTTP client để kiểm tra request; không thay thế nghiệm thu HTTP/backend thật.

## Kịch bản nghiệm thu

| ID | Thao tác | Kết quả mong đợi |
|---|---|---|
| A01 | Mở các URL `/admin`, `/admin/lmi`, `/admin/users`, `/admin/taxonomy` khi chưa đăng nhập | Chuyển đến `/login` |
| A02 | Đăng nhập với vai trò ứng viên, thử các URL trên, `/admin/unknown` và API quản trị | Giao diện và API từ chối quyền truy cập |
| A03 | Đăng nhập admin, mở từng mục và tải lại trang | Phiên còn hiệu lực, điều hướng hoạt động |
| A04 | Nạp lô JSON hợp lệ vào một nghề kiểm thử | `200`, tổng xử lý bằng tổng thêm và cập nhật |
| A05 | Nạp lại cùng nghề, vùng và ngày với điểm khác | Cập nhật chính xác các bản ghi, không nhân đôi |
| A06 | Nạp một dòng đúng kèm một dòng có nghề không tồn tại | `400`, toàn bộ lô không được ghi |
| A07 | Thử JSON hỏng, điểm 101, ngày 30/02 hoặc hơn 500 mục | UI từ chối trước khi gửi |
| A08 | Lọc email, vai trò, trạng thái, thử hủy thay đổi bằng Esc | Hiển thị đúng dữ liệu thật, hủy giữ nguyên tài khoản |
| A09 | Xem Stats; đổi vai trò, khóa rồi mở khóa ứng viên; tải lại; kiểm tra dòng tài khoản hiện tại | API lưu thay đổi, số liệu lấy từ máy chủ, UI chặn tự hạ quyền và tự vô hiệu hóa |
| A10 | Thêm/sửa nghề và kỹ năng bằng dropdown thật; hủy biểu mẫu; thử mã trùng | Chọn nhóm theo tên, đọc lại chính xác dữ liệu khi sửa, mã trùng trả `409` |
| A11 | Gán kỹ năng, đổi trọng số và cờ bắt buộc, kiểm tra chi tiết nghề, gỡ kỹ năng rồi xóa dữ liệu tạm | Dữ liệu xuất hiện trên public API sau khi ghi và biến mất khi gỡ hoặc xóa |
| A12 | Mở danh mục và chi tiết, đổi khu vực LMI, xem biểu đồ và bảng, thử URL sai và lỗi tải | Đúng thứ tự ngày, giữ số 0, hiển thị lỗi và cho thử lại |
| A13 | Thử ở 375 px, 768 px và desktop; dùng Tab và Esc với hộp thoại | Không tràn toàn trang, bảng dài cuộn nội bộ, phím Esc đóng khi không ghi dữ liệu |
| A14 | Chạy `npm ci`, `node scripts/test-w4-t5.cjs`, `npm run build` | Cả ba lệnh thành công |

Lưu đối chiếu với status HTTP, log kiểm thử và ảnh giao diện nếu cần. Che JWT
và thông tin đăng nhập khi chia sẻ bằng chứng.

## Kết quả nghiệm thu ngày 2026-11-30

Chrome headless chạy qua Playwright với Vite, Spring Boot và PostgreSQL 17.
Các ca ghi/xóa dùng `w5_browser`. Maven dùng database riêng `w5_integration`.

| ID | Kết quả thực tế |
|---|---|
| A01 | PASS — Bốn URL quản trị chuyển đến trang đăng nhập khi chưa có phiên. |
| A02 | PASS — Ứng viên nhận 403 trên bốn URL và `/admin/unknown`. API Users, Stats, nhóm nghề, danh mục kỹ năng và hai API chi tiết cũng trả 403. |
| A03 | PASS — Admin đăng nhập thật, giữ phiên và mục điều hướng đang chọn sau khi tải lại từng trang. |
| A04 | PASS — Payload `{items:[...]}` có ba điểm trả 200, thêm 3 và cập nhật 0. |
| A05 | PASS — Nạp lại một khóa trả 200, thêm 0 và cập nhật 1. Lịch sử vẫn có 3 điểm và trả điểm đã cập nhật. |
| A06 | PASS — Lô có nghề không tồn tại trả 400. Lịch sử và số dòng PostgreSQL của nghề thử giữ nguyên. |
| A07 | PASS — JSON lỗi, điểm 101, ngày 30/02 và 501 mục đều bị chặn ở giao diện. Không có yêu cầu nạp gửi đi. |
| A08 | PASS — Lọc theo email, vai trò và trạng thái trên dữ liệu thật. Escape hủy đổi vai trò và trả focus về nút mở. |
| A09 | PASS — Stats hiển thị dữ liệu API. Phân trang tiến/lùi, đổi vai trò qua xác nhận, khóa/mở khóa và kiểm tra sau khi tải lại đều đạt. UI ẩn thao tác trên tài khoản hiện tại và backend từ chối cả hai yêu cầu tự thay đổi. |
| A10 | PASS — Dropdown lấy nhóm nghề và danh mục kỹ năng từ backend. Tạo/sửa cả hai loại, đọc lại nhóm/danh mục, lương và loại kỹ năng. Mã trùng trả 409, đóng hoặc Escape thoát biểu mẫu. |
| A11 | PASS — Gán trọng số 0,33 với cờ tắt, sửa thành 0 với cờ bật, đọc lại qua API và thấy kỹ năng trên chi tiết nghề. Gỡ ánh xạ rồi xóa nghề/kỹ năng qua UI, kiểm tra API sau mỗi thao tác. |
| A12 | PASS — Danh mục phân trang và tìm được nghề đã sửa. SVG và bảng lọc đúng HCMC/NATIONAL, sắp ngày tăng dần và hiển thị số 0. Kiểm tra lịch sử trống, hai URL sai và ngắt một yêu cầu lịch sử. Nút Thử lại tải thành công từ backend. |
| A13 | PASS — Users, Taxonomy, LMI và chi tiết nghề vừa chiều ngang ở 375, 768 và 1366 px. Bảng Users và Taxonomy cuộn nội bộ ở 375 px. Dấu focus hiển thị khi dùng Tab trong modal, Escape đóng modal và trả focus về nút mở. |
| A14 | PASS — `npm ci`, `node scripts/test-w4-t5.cjs` (30/30) và `npm run build` đều exit 0. |

`mvn -B -ntp -f backend/pom.xml -Ppostgres-it verify` đạt 206/206 ca unit
và 60/60 ca tích hợp, gồm ca HTTP kiểm tra ba API đọc mới.
