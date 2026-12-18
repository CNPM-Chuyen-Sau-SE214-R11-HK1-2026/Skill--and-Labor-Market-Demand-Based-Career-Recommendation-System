# MP-73 — Prompt kiểm thử ứng dụng thực tế

## Prompt có thể dùng lại

> Kiểm tra task MP-73 trên một worktree sạch lấy từ `origin/main` và ghi SHA. Đọc `docs/report/mp73-chuong4-backend.md`, các REST Controller, `SecurityConfig`, JWT filter, migration và bộ kiểm thử; lập ma trận từng yêu cầu với bằng chứng mã và kết quả chạy. Khởi động PostgreSQL 16 bằng Docker trong project và volume cô lập; tạo `.env` từ mẫu với mật khẩu DB và JWT secret ngẫu nhiên, không commit bí mật. Chạy `mvn -f backend/pom.xml clean verify`, sau đó `mvn -f backend/pom.xml -Ppostgres-it clean verify` trên database thử nghiệm riêng. Ghi rõ số ca Surefire/Failsafe, lỗi, skip, coverage gate và kết quả `RecommendationQueryCountPostgresIT` cho 20/40 nghề; không gọi `mvn test` là integration test. Chạy backend thật và frontend bằng `pnpm dev` với `VITE_ENABLE_MOCK_API=false`, kiểm tra health và các luồng UI/API/DB: đăng ký, đăng nhập JWT, đăng xuất, hồ sơ, kỹ năng, nghề đã lưu, gợi ý và quyền admin. Thử cả đầu vào sai, thiếu/sai JWT, sai role và giả mạo `userId`. Chạy `scripts/test-week5-e2e.py --isolated` trên Compose. Nếu một luồng lỗi, xác định nguyên nhân ở frontend/backend/DB, sửa trong phạm vi task rồi chạy lại phép kiểm tương ứng và gate chung. Cuối cùng xuất bảng PASS/FAIL/BLOCKED kèm lệnh, commit SHA, số đo, ảnh hoặc log cần thiết, thay đổi đã sửa và kết luận task Done hay chưa; không đánh dấu Done nếu còn tiêu chí nghiệm thu chưa kiểm chứng.

## Quy trình chạy lại

1. Tạo worktree từ `origin/main`, ghi `git rev-parse HEAD`, kiểm tra `git status --short` và đối chiếu 41 cặp method–path với 9 Controller cùng `SecurityConfig`.
2. Cài phụ thuộc từ lockfile hiện có. Khởi động Docker Desktop và PostgreSQL 16 trong project cô lập. Dùng database chạy ứng dụng và database IT khác nhau; không dùng dữ liệu production.
3. Chạy `mvn -f backend/pom.xml clean verify` và `mvn -f backend/pom.xml -Ppostgres-it clean verify` với `AUTH_TEST_DATABASE_URL`, `AUTH_TEST_DATABASE_USER`, `AUTH_TEST_DATABASE_PASSWORD` trỏ vào DB IT. Kiểm tra `backend/target/surefire-reports`, `backend/target/failsafe-reports` và JaCoCo CSV.
4. Chạy backend với biến `JWT_SECRET`, `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`. Chạy frontend trong thư mục `frontend` bằng `pnpm dev --host 127.0.0.1`, `VITE_ENABLE_MOCK_API=false`, `VITE_API_BASE_URL=http://127.0.0.1:8080/api/v1`. Kiểm tra `/api/health` và trang `http://127.0.0.1:3000/` trả 200.
5. Trên trình duyệt, tạo tài khoản thử nghiệm rồi đi qua các luồng trong prompt. Với mỗi thao tác ghi HTTP status, phản hồi UI và thay đổi DB. Dùng tài khoản admin thử nghiệm riêng để kiểm tra 403/200; xóa dữ liệu thử nghiệm bằng cơ chế dọn dẹp có kiểm soát.
6. Chạy Compose cô lập: `docker compose --project-name career-w5t6-cleanverify --env-file .env -f scripts/docker-compose.clean-verify.yml up -d --build`, xác nhận backend/postgres healthy và frontend HTTP 200. Chạy `python scripts/test-week5-e2e.py --isolated` với biến mật khẩu demo test theo `.github/workflows/ci.yml`.
7. Đối chiếu lại số liệu trong Chương 4, chạy `pnpm build`, `git diff --check`, tổng hợp các bước và quyết định Done dựa trên bằng chứng thực chạy.

## Ngưỡng nghiệm thu và kết quả lần chạy 18/12/2026

| Cổng | Kỳ vọng | Kết quả |
|---|---|---|
| Backend unit/MVC + coverage | `clean verify` thành công | 277/277 qua; profile 82,78% trước IT |
| PostgreSQL IT + N+1 | `-Ppostgres-it clean verify` thành công; số query không tăng theo fixture | 356/356 qua, gồm 79 IT; 6 statements cho Top 10 với 20/40 nghề, 5 cho compare 2–4 nghề |
| Docker Compose | postgres/backend healthy, frontend 200 | Qua trên project `career-w5t6-cleanverify` |
| E2E W4/W5 | Mọi assertion qua | 203/203 qua |
| Frontend thật | `pnpm dev` kết nối backend/DB, các luồng chính dùng JWT | Qua đăng ký, đăng nhập, hồ sơ, thêm kỹ năng, Top 10 và danh mục nghề trong trình duyệt |
| Frontend build | TypeScript/Vite thành công | Qua |

Lần chạy trình duyệt thủ công này chưa bao phủ mọi thao tác admin và mọi nhánh CRUD kỹ năng/nghề đã lưu; bộ E2E và IT có kiểm tra các API liên quan. Khi mã nguồn đổi, phải chạy lại các cổng trước khi tái dùng kết luận.
