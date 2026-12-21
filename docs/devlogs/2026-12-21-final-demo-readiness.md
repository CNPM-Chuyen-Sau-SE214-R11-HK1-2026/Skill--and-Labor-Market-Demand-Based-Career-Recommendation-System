# DevLog — Tổng hợp sửa lỗi và sẵn sàng demo

Ngày 21/12/2026, nhánh `fix/final-demo-readiness`, main gốc `1576cbe`.
Workspace `C:\Users\Khang\OneDrive\Desktop\SE214\worktrees\final-demo-readiness`.

## 1. Mục tiêu

Gom FIX-01, nối email demo, chống nhập LMI lặp và làm rõ provenance.

## 2. Thay đổi thực tế

- Cherry-pick riêng 8686672 thành 9494e45; giới hạn metadata 10 lượt/trang.
- Mailpit local-only và SMTP configurable. Start/Stop/Restart kiểm tra Engine, cổng và readiness.
  Tái dùng JWT từ đúng tên backend, tránh container QA thừa kế nhãn Compose từ image.
- Manual/CSV/JSON tiêu thụ preview sau thành công, Idempotency-Key theo actor bảo vệ retry và concurrency.
- V18 tạo bảng operation và nhận diện seed V4 còn nguyên; V19 giữ count thiếu là null.
- Filter server và metadata LMI, nhãn Candidate/Dashboard, cảnh báo evidence TechJobs cũ nhầm O*NET.
- DEMO_QUICKSTART, acceptance matrix và ảnh React/backend thật.

## 3. Khu vực bị ảnh hưởng

LMI controller/service/entity, migrations V18/V19, frontend Admin/provenance,
Compose/start script, tests và các tài liệu liên quan. Danh sách chính xác xem diff.

## 4. Quyết định

Key tùy chọn để client cũ giữ hợp đồng upsert. Admin UI luôn gửi key; retry giữ nguyên key,
payload khác cùng key bị 409. Không thêm audit khi trả lại kết quả cũ.
Chỉ seed V4 khớp toàn bộ và chưa sửa timestamp được nhận diện SYNTHETIC.
MANUAL không chứng nhận nguồn thật. Giữ ưu tiên LMI thường cùng vùng trước mẫu và công thức 60/30/10.
Tùy chọn đọc mẫu tách collector/publication, mặc định tắt.

## 5. Xác thực

- Backend 413 unit tests, 411 PASS và 2 live tests skip có điều kiện đã tồn tại.
- PostgreSQL 121 tests, 120 PASS, 1 live test skip. Hai nhóm migration ban đầu bị guard tên DB chặn,
  chạy lại trên career_ci_test hợp lệ đạt. Ba JaCoCo coverage gates đạt.
- Hai assertions cũ mặc định count=0 đổi sang null để kiểm chứng dữ liệu thiếu; công thức chấm điểm giữ nguyên.
- Frontend 89/89, TypeScript/build PASS; cảnh báo chunk >500 kB.
- Browser QA thật PASS đăng ký/Mailpit OTP, expiry/cooldown/limits/single-use, reset/token invalidation,
  profile/CV, skills, recommendations/Skill Gap/compare/saved/history, jobs, manual/CSV/JSON và replay.
- QA clone dữ liệu thật PASS: điểm 29 giữ khi bật đọc mẫu; fallback mẫu khi thiếu LMI thường cho điểm 15;
  khôi phục hàng và ID trả lại điểm 29. SMTP lỗi QA an toàn và đã phục hồi.
- Demo thật PASS bốn viewport, metadata/filter, source warnings, publication modal, Dashboard/Audit/Settings.
- Stop/restart và startup lặp PASS; OTP Mailpit thật và login hoạt động sau restart.
- Backup đã kiểm tra danh mục và restore vào QA. Lệnh/hash/số liệu trong acceptance matrix.

## 6. Tồn đọng

[Ma trận đầy đủ](../development/final-demo-acceptance.md) ghi rõ dữ liệu, lệnh và giới hạn.
Audit ghi nhận rollback #5 lúc 16:43:50 trong lúc demo mở, mapping 67→66, audit 9→10;
không tự publish lại. Script của phiên không gửi rollback lên demo.
Evidence TechJobs lịch sử nhầm O*NET cần reviewer đối chiếu; UI cảnh báo và giữ nguyên nội dung.
Probe 3 vùng trả total 5/2/0, chưa coi là quan sát đã duyệt. Chưa thử offline vật lý hay Gmail.
Chờ CI trên HEAD PR và review độc lập.
