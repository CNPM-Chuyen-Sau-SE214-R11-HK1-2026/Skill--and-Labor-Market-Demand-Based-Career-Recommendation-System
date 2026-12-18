# Mục Chương 4 — Hiện thực Backend, bảo mật và kiểm thử

**Người thực hiện:** Phạm Ngọc Gia Khang
**Nguồn đối chiếu:** `origin/main` tại `324496bd69a6d95dc19fdb32c51d5750851f4c37` (18/12/2026).
**Trạng thái:** Bản Chương 4 để rà soát và ghép vào BCDA.docx. Các số liệu dưới đây lấy từ lần chạy trên nhánh MP-73, dựa trên `origin/main` tại commit nêu trên.

## Hiện thực Backend theo Modular Monolith

Backend là một ứng dụng Spring Boot duy nhất. Các gói nghiệp vụ `auth`, `profile`, `taxonomy`, `lmi`, `recommendation`, `admin` nằm dưới `module`; gói `common` chứa thực thể, repository, DTO lỗi, exception và thành phần bảo mật dùng chung. Controller nhận HTTP request, service xử lý quy tắc nghiệp vụ và repository truy cập PostgreSQL qua Spring Data JPA. Flyway quản lý thay đổi schema; cấu hình `ddl-auto: validate` kiểm tra tính tương thích thay vì tự tạo bảng. Cách tổ chức này giữ ranh giới theo nghiệp vụ trong một đơn vị triển khai.

Đăng ký và đăng nhập được xử lý trong `AuthController`/`AuthService`; hồ sơ, kỹ năng và nghề đã lưu ở `ProfileController`/`SavedOccupationController`; tra cứu nghề, kỹ năng và quản trị taxonomy ở hai Taxonomy Controller; nhập chỉ số thị trường ở `AdminLmiController`; gợi ý, khoảng cách kỹ năng, lịch sử và so sánh nghề ở `RecommendationController`; tài khoản và thống kê quản trị ở `AdminUserController`.

## Danh sách REST API triển khai

Bảng sau lấy từ annotation mapping của 9 Controller ở commit nêu trên. Quyền **Công khai** chỉ áp dụng cho phương thức được `SecurityConfig` cho phép; `/api/v1/auth/me` yêu cầu đăng nhập. `GET /api/v1/occupations/**` và `GET /api/v1/skills` công khai; `/api/v1/admin/**` yêu cầu `ROLE_ADMIN`; `/api/v1/profile/**` và `/api/v1/recommendations/**` yêu cầu `ROLE_CANDIDATE`.

| Nhóm | Phương thức | Endpoint | Quyền | Mục đích |
|---|---|---|---|---|
| Hệ thống | GET | `/api/health` | Công khai | Kiểm tra tình trạng dịch vụ |
| Auth | POST | `/api/v1/auth/register` | Công khai | Đăng ký ứng viên; 201 |
| Auth | POST | `/api/v1/auth/login` | Công khai | Xác thực và cấp JWT |
| Auth | GET | `/api/v1/auth/me` | Đã xác thực | Đọc tài khoản hiện tại |
| Taxonomy | GET | `/api/v1/occupations` | Công khai | Tìm kiếm và phân trang nghề |
| Taxonomy | GET | `/api/v1/occupations/{id}` | Công khai | Chi tiết nghề |
| Taxonomy | GET | `/api/v1/occupations/{id}/lmi-history` | Công khai | Lịch sử LMI của nghề |
| Taxonomy | GET | `/api/v1/skills` | Công khai | Tìm kỹ năng trong danh mục |
| Profile | GET | `/api/v1/profile` | Ứng viên | Đọc hồ sơ của principal |
| Profile | PUT | `/api/v1/profile` | Ứng viên | Tạo hoặc cập nhật hồ sơ |
| Profile | GET | `/api/v1/profile/skills` | Ứng viên | Liệt kê kỹ năng cá nhân |
| Profile | POST | `/api/v1/profile/skills` | Ứng viên | Thêm kỹ năng; 201 |
| Profile | PUT | `/api/v1/profile/skills/{skillId}` | Ứng viên | Sửa kỹ năng cá nhân |
| Profile | DELETE | `/api/v1/profile/skills/{skillId}` | Ứng viên | Xóa kỹ năng cá nhân; 204 |
| Nghề đã lưu | GET | `/api/v1/profile/saved-occupations` | Ứng viên | Danh sách nghề quan tâm |
| Nghề đã lưu | POST | `/api/v1/profile/saved-occupations/{occupationId}` | Ứng viên | Lưu nghề |
| Nghề đã lưu | DELETE | `/api/v1/profile/saved-occupations/{occupationId}` | Ứng viên | Bỏ lưu nghề; 204 |
| Gợi ý | GET | `/api/v1/recommendations` | Ứng viên | Danh sách gợi ý |
| Gợi ý | GET | `/api/v1/recommendations/{occupationId}/skill-gap` | Ứng viên | Khoảng cách kỹ năng |
| Gợi ý | GET | `/api/v1/recommendations/history` | Ứng viên | Lịch sử gợi ý |
| Gợi ý | GET | `/api/v1/recommendations/compare` | Ứng viên | So sánh 2–4 nghề |
| Admin Users | GET | `/api/v1/admin/users` | Quản trị | Tìm, lọc, phân trang tài khoản |
| Admin Users | PATCH | `/api/v1/admin/users/{id}/status` | Quản trị | Đổi trạng thái tài khoản |
| Admin Users | PATCH | `/api/v1/admin/users/{id}/role` | Quản trị | Đổi vai trò |
| Admin Users | GET | `/api/v1/admin/stats` | Quản trị | Thống kê hệ thống |
| Admin LMI | POST | `/api/v1/admin/lmi/import` | Quản trị | Nhập/cập nhật dữ liệu LMI |
| Admin Taxonomy | GET | `/api/v1/admin/occupations/{id}` | Quản trị | Xem nghề để quản lý |
| Admin Taxonomy | GET | `/api/v1/admin/skills/{id}` | Quản trị | Xem kỹ năng để quản lý |
| Admin Taxonomy | POST | `/api/v1/admin/occupations` | Quản trị | Tạo nghề; 201 |
| Admin Taxonomy | PUT | `/api/v1/admin/occupations/{id}` | Quản trị | Sửa nghề |
| Admin Taxonomy | DELETE | `/api/v1/admin/occupations/{id}` | Quản trị | Xóa nghề; 204 |
| Admin Taxonomy | GET | `/api/v1/admin/occupation-groups` | Quản trị | Danh sách nhóm nghề |
| Admin Taxonomy | POST | `/api/v1/admin/skills` | Quản trị | Tạo kỹ năng chuẩn; 201 |
| Admin Taxonomy | PUT | `/api/v1/admin/skills/{id}` | Quản trị | Sửa kỹ năng chuẩn |
| Admin Taxonomy | DELETE | `/api/v1/admin/skills/{id}` | Quản trị | Xóa kỹ năng chuẩn; 204 |
| Admin Taxonomy | GET | `/api/v1/admin/skill-categories` | Quản trị | Danh mục loại kỹ năng |
| Admin Taxonomy | GET | `/api/v1/admin/occupations/{id}/skills` | Quản trị | Kỹ năng yêu cầu theo nghề |
| Admin Taxonomy | POST | `/api/v1/admin/occupations/{id}/skills` | Quản trị | Gán kỹ năng; 201 nếu tạo, 200 nếu cập nhật |
| Admin Taxonomy | PUT | `/api/v1/admin/occupations/{id}/skills/{skillId}` | Quản trị | Sửa yêu cầu kỹ năng |
| Admin Taxonomy | DELETE | `/api/v1/admin/occupations/{id}/skills/{skillId}` | Quản trị | Bỏ liên kết kỹ năng; 204 |
| Admin Taxonomy | DELETE | `/api/v1/admin/occupations/{id}/skills?skillId=...` | Quản trị | Bỏ liên kết qua query; 204 |

**Tổng số:** 41 cặp phương thức–đường dẫn, gồm 40 endpoint `/api/v1` và một health endpoint. Bảng ghi HTTP status tường minh tại các nơi Controller khai báo; các trường hợp khác mặc định 200 khi thành công. Lỗi đầu vào, không có quyền, không tìm thấy tài nguyên và xung đột tuân theo Controller, service và `GlobalExceptionHandler`, không nên gán một status chung cho mọi nhánh lỗi.

## Bảo mật JWT/RBAC và quyền sở hữu dữ liệu

Mật khẩu được mã hóa bằng `BCryptPasswordEncoder(12)` trước khi lưu; `AuthService.register` kiểm tra email trùng và xử lý xung đột unique constraint khi đăng ký đồng thời. `AuthService.login` dùng `AuthenticationManager` xác thực email/mật khẩu, chỉ cho tài khoản đang hoạt động nhận JWT. Response đăng nhập chứa token loại Bearer, thời gian hết hạn và thông tin người dùng. Không có API logout trên backend; giao diện xóa phiên ở phía client.

`SecurityConfig` tắt HTTP session bằng `STATELESS` và gắn `JwtAuthenticationFilter` trước `UsernamePasswordAuthenticationFilter`. Filter đọc một header `Authorization: Bearer <token>`, phân tích token, tải lại tài khoản từ DB và đối chiếu email, role, trạng thái `ACTIVE`. Token cũ của tài khoản bị vô hiệu hóa hoặc đổi quyền không còn được chấp nhận. Header sai hoặc token không hợp lệ dẫn đến 401; lỗi truy cập DB khi xác minh token được trả theo đường xử lý service unavailable thay vì coi là token sai.

RBAC được kiểm tra ở cả filter chain và `@PreAuthorize`: nhánh admin dành cho `ROLE_ADMIN`; hồ sơ và gợi ý dành cho `ROLE_CANDIDATE`. Với dữ liệu cá nhân, Controller lấy `userId` từ `@AuthenticationPrincipal AuthenticatedUser` và truyền cho service, thay vì tin vào ID người dùng do client gửi. Đây là cơ sở phòng truy cập ngang quyền (IDOR) cho hồ sơ, kỹ năng, nghề đã lưu và gợi ý. Các trường hợp thiếu JWT (401), sai vai trò (403) và cố gắng giả mạo `userId` đã được chạy trong bộ kiểm thử cô lập.

## Kiểm thử và kết quả thực chạy

| Hoạt động | Kết quả tại 18/12/2026 | Phạm vi và giới hạn |
|---|---|---|
| `mvn -f backend/pom.xml test` tại mã gốc | 271 ca, 0 failure, 0 error, 0 skip; BUILD SUCCESS | Unit/MVC tests do Surefire chọn, chưa tính các lớp `*PostgresIT` |
| `mvn -f backend/pom.xml verify` tại mã gốc | BUILD FAILURE | JaCoCo profile 66,67%, thấp hơn gate 80%; admin 98,9% theo CSV của lần chạy |
| `mvn -f backend/pom.xml clean verify` trong worktree | 277 ca, 0 failure, 0 error, 0 skip; BUILD SUCCESS | Sau khi thêm 6 ca MockMvc cho Profile/SavedOccupation Controller; JaCoCo profile 82,78%, admin 98,90% |
| `mvn -f backend/pom.xml -Ppostgres-it clean verify` | 356 ca, 0 failure, 0 error, 0 skip; BUILD SUCCESS | Surefire 277 ca và Failsafe 79 ca trên PostgreSQL 16 cô lập; gồm `RecommendationQueryCountPostgresIT` |
| `pnpm dev` | Vite chạy tại `127.0.0.1:3000`, frontend kết nối backend thật tại `127.0.0.1:8080` | `VITE_ENABLE_MOCK_API=false`; PostgreSQL trong Docker tại cổng riêng 55432 |
| `pnpm build` | TypeScript và Vite build thành công | Không thay thế kiểm thử API thật |
| Kiểm thử trình duyệt local | Qua: chặn email trống, đăng ký, đăng nhập JWT, tạo hồ sơ, thêm kỹ năng, xem Top 10 gợi ý và danh mục nghề trên backend thật | Tài khoản thử nghiệm riêng; 404 của hồ sơ chưa tồn tại được UI xử lý bằng biểu mẫu tạo mới |
| Docker Compose cô lập và E2E | `postgres` và `backend` healthy; frontend HTTP 200; 203/203 kiểm tra W4/W5 đạt | `career-w5t6-cleanverify`, frontend 13000, backend 18080; không dùng dữ liệu production |

`RecommendationQueryCountPostgresIT` đã chạy trên PostgreSQL cô lập. Với fixture 20 và 40 nghề và cold persistence context, mỗi mẫu Top 10 đo được 6 prepared SQL statements, 5 query executions, một entity insert cho audit và 0 lần fetch `OccupationGroup` theo từng bản ghi. Phép so sánh 2, 3 và 4 nghề đo được 5 prepared statements, 0 entity insert và 0 lần fetch nhóm nghề. Số truy vấn không tăng theo số nghề trong hai fixture, đáp ứng assertion chống N+1 của bài kiểm thử.

JaCoCo sau lần `clean verify` đầy đủ ghi nhận độ phủ dòng: `profile` 179/180 (99,44%), `admin` 90/91 (98,90%), `auth` 48/52 (92,31%), `recommendation` 339/342 (99,12%). Đây là độ phủ của các gói nêu trên trong lần chạy này, không phải độ phủ toàn backend.

## Kết luận trạng thái nghiệm thu

Danh sách endpoint và chính sách bảo mật đã đối chiếu trực tiếp với commit `324496b`. Gate `verify` và PostgreSQL Integration Test đều đạt sau khi bổ sung 6 ca MockMvc cho các controller hồ sơ và nghề đã lưu. Docker Compose cùng bộ E2E 203 kiểm tra đạt; frontend `pnpm dev` đã kết nối backend và DB thật trong các luồng chính. Bản này đủ bằng chứng để đưa vào bước rà soát, ghép Chương 4 và nghiệm thu MP-73; số liệu cần chạy lại nếu mã nguồn thay đổi.
