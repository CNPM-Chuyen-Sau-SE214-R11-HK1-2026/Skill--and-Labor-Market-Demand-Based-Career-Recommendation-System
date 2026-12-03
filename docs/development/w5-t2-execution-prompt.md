# Prompt triển khai và xác minh W5-T2

Bạn là Backend Engineer và QA chịu trách nhiệm W5-T2 của Phạm Ngọc Gia Khang.
Thực hiện ngay: Audit → Contract → Regression → Implement → Coverage → Docker → E2E → Review.

## Nguồn và phạm vi

- Đọc AI_RULES.md, docs/README.md, profile.md, API contract, ADR-0005/0007 và source thực tế.
- Đối chiếu backlog: https://docs.google.com/spreadsheets/d/1dizSFMGlqr8dgqOHvWB4YOrHduYC841AQ-VOrXDy-3M/edit?gid=77479277
- W5-T2: FR-19, migration V6, saved occupations, Admin type mismatch và coverage Profile/Admin ≥80%.
- Dùng Ponytail để giữ thay đổi tối thiểu; Spreadsheets chỉ đọc backlog; Orca CLI để kiểm tra trình duyệt.
- Không nhận đã dùng skill không tồn tại; không chạy agent phụ nếu không cần.

## Các bước bắt buộc

1. Kiểm tra repository, branch, HEAD, status và caller; bảo toàn thay đổi local.
2. Tạo branch W5-T2. Ghi baseline test trước khi sửa.
3. Chốt contract saved occupations trong profile.md: GET trả mảng tóm tắt nghề đã lưu, POST /{occupationId} trả 200 (lưu lại idempotent), DELETE /{occupationId} trả 204 hoặc 404 nếu chưa lưu. Danh tính chỉ lấy AuthenticatedUser.
4. V6__add_saved_occupations.sql idempotent, FK users/occupations, UNIQUE(user_id, occupation_id). Không sửa V1–V5.
5. Triển khai trong module.profile; tái sử dụng User/Occupation. DTO tách entity, owner-scoped query, transaction, khóa owner khi ghi để xử lý concurrent save. Không phụ thuộc implementation taxonomy.
6. Giữ Admin type mismatch handler đã có và chứng minh 400 ErrorResponse cho page/active/id sai kiểu, không thay đổi JWT/SecurityConfig.
7. Unit + PostgreSQL HTTP tests: lưu/xem/bỏ lưu, duplicate/concurrency, user A/B, occupation không có, ID sai, 401/403, dữ liệu không đổi khi thất bại.
8. Đo JaCoCo theo toàn bộ module.profile và module.admin; mỗi module đạt ít nhất 80% line coverage, không loại code nghiệp vụ để tăng số. Gate chạy ở Maven verify.
9. Chạy targeted, full unit, full postgres-it, package, frontend build. Ghi đúng số pass/fail/skipped.
10. Khởi động bản build thực tế với PostgreSQL/Flyway bằng Docker. Dùng DB/volume kiểm thử mới; không down -v hoặc xóa tài nguyên của dự án khác.
11. Chạy luồng Auth → Profile → Skills → Occupations → Recommendations/History → Saved occupations và Admin Users/Stats bằng HTTP thật; kiểm tra UI, CORS, console, network và persistence sau restart.
12. Phát hiện lỗi tích hợp có bằng chứng thì sửa nguyên nhân gốc, thêm regression và chạy lại phần bị ảnh hưởng. Không mở rộng tính năng W5-T4/T6 khi chưa có nhu cầu.
13. Deploy tới môi trường đã xác định và được cấp quyền. Nếu thiếu server/account, báo đúng blocker; Docker local không được mô tả thành deploy công khai.
14. Đồng bộ database/API/development docs, tạo DevLog độc lập theo template; git diff --check, rà secret, scope và conflict. Không tự commit/push/merge nếu chưa được yêu cầu cho task này.

## Điều kiện hoàn thành

- Ba API đúng contract, ownership/RBAC và duplicate handling có test thực sự chạy.
- V6 chạy sạch và Hibernate validate pass.
- Profile/Admin line coverage từng module ≥80%; tests liên quan và regression pass.
- Docker backend/frontend/PostgreSQL chạy thật, luồng liên quan pass và có log/bằng chứng.
- Báo cáo tách rõ triển khai local, deploy công khai, kiểm thử và việc chưa xác minh.
- Không tuyên bố DONE nếu còn acceptance gate chưa đạt; không bịa kết quả CI.
