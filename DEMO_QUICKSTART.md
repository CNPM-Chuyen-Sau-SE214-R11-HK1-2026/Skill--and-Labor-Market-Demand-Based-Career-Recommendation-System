# CareerRec — Hướng dẫn demo cuối

## Bộ 50 tin tuyển dụng giả lập V2

Fixture do người dùng cung cấp: `CareerRec_Demo_Jobs_50_V2.json`, lưu nguyên bản tại
`backend/src/main/resources/db/demo/`. Đây là dữ liệu **DEMO**, không phải tin tuyển
dụng thật: 8 công ty giả lập, 50 tin APPROVED/OPEN và 238 quan hệ kỹ năng.
Website công ty và lương chưa công bố giữ `null`; đơn vị lương VND/tháng.

Sau clone/pull, chạy launcher demo với `-Build` để đưa migration mới vào image:

```powershell
.\scripts\start-local-demo.ps1 -Build -ReadPublishedSamples
```

Profile `local-demo` tự nạp thêm `db/local-demo/V20__local_demo_jobs_50.sql` trên
database `careerrec_local_demo`. Profile thông thường/production chỉ nạp location
migration hiện có, không nạp bộ 50 tin mới. Không dùng profile demo cho production.
V20 chạy transaction, không sửa migration cũ, không cập nhật/xóa hàng có sẵn; nếu
tax code/fixture identity trùng nhưng khác nội dung thì startup báo conflict để
người vận hành kiểm tra. Không dùng Flyway repair để bỏ qua conflict.

Khóa ngoại tra theo taxonomy code; `DEMO-API-INTEGRATION` dùng nghề custom hiện có,
nếu thiếu thì dùng rõ ràng `SOC-15-1252`. Không tạo taxonomy mới. Fixture key được
lưu trong `moderated_by_label`, tax code định danh công ty. Không nhập V1 song song.
Deadline giữ nguyên trong fixture (2027); sau hạn, tin sẽ ẩn theo policy hiện có,
không tự gia hạn hoặc giả làm vacancy thật. Database demo đang chạy không được
thay đổi trong phiên triển khai PR này; chỉ kiểm thử PostgreSQL QA riêng.

Readiness đồng bộ và tùy chọn collector `-Onet` độc lập: xem
[cấu hình và khắc phục nhanh](docs/development/data-sync.md#readiness-và-cấu-hình-demo).
Lưu lịch Admin không bật provider máy chủ. Mặc định mọi collector vẫn tắt;
`-Onet` không bật publication hoặc TechJobs.

## Môi trường và khởi động

Windows PowerShell 5.1+, Git và Docker Desktop Linux Engine. Chuẩn bị image khi còn mạng.
Workspace bàn giao là `C:\Users\Khang\OneDrive\Desktop\SE214\worktrees\final-demo-readiness`,
nhánh `fix/final-demo-readiness`. Dùng URL 13077 để xem bản cuối.

```powershell
cd C:\Users\Khang\OneDrive\Desktop\SE214\worktrees\final-demo-readiness
# Một lệnh chạy PostgreSQL, backend, frontend, Mailpit bằng image đã chuẩn bị
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/start-local-demo.ps1
# Build khi source thay đổi / chuẩn bị image trước bảo vệ
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/start-local-demo.ps1 -Build
# Tùy chọn đọc mẫu đã xuất bản; collector và publication vẫn tắt
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/start-local-demo.ps1 -ReadPublishedSamples
# Dừng và khởi động lại an toàn, giữ volume
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/start-local-demo.ps1 -Action Stop
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/start-local-demo.ps1 -Action Restart -ReadPublishedSamples
# Nếu Mailpit 18025 đang được stack khác sử dụng, chọn cổng thay thế
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/start-local-demo.ps1 -MailpitPort 18026
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/start-local-demo.ps1 -Action Stop -MailpitPort 18026
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/start-local-demo.ps1 -Action Restart -MailpitPort 18026
# Health
docker ps --filter label=com.docker.compose.project=careerrec-local-demo
Invoke-RestMethod http://127.0.0.1:18077/api/health
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:18025/readyz
```

MailpitPort hợp lệ từ 1024 đến 65535, trừ 13077/18077 đã dành cho ứng dụng.
Khi chọn 18026, hộp thư là http://127.0.0.1:18026 và SMTP nội bộ vẫn mailbox:1025.
Truyền cùng MailpitPort khi khởi động lại. Frontend/backend và mọi cổng web vẫn bind 127.0.0.1.

Script kiểm tra Engine, cổng, cấu hình và readiness với timeout. Khởi động lặp lại tái sử dụng JWT secret
của backend hiện có. Lần đầu thiếu image app sẽ build; thiếu image Mailpit sẽ pull một lần.
Script dùng `docker image ls --quiet --filter reference=...` tương thích Windows PowerShell 5.1,
phân biệt thiếu image (output rỗng) với lỗi Engine (exit code khác 0). Với -Build bỏ qua dò image app;
PostgreSQL và Mailpit thiếu sẽ được pull trước. Sau chuẩn bị, chế độ thường dùng `--no-build --pull never`.
Chưa thử ngắt Internet vật lý trong phiên nghiệm thu.
Tắt provider/scheduling đảm bảo đường đi thông thường không phụ thuộc nguồn ngoài.

Cổng 13077, 18077, 18025 phải trống hoặc thuộc đúng Compose project. Kiểm tra bằng
`Get-NetTCPConnection -State Listen -LocalPort 13077,18077,18025` và `docker ps`.
Script báo lỗi nếu cổng thuộc dịch vụ khác. PostgreSQL và SMTP không xuất cổng ra host.
SMTP mặc định là mailbox:1025; có thể đặt SMTP_HOST/PORT/USERNAME/PASSWORD/AUTH/TLS/FROM qua môi trường
nếu dùng máy chủ ngoài. Chưa nghiệm thu Gmail.

## Truy cập

| Dịch vụ | URL |
|---|---|
| Frontend | http://127.0.0.1:13077 |
| Backend health | http://127.0.0.1:18077/api/health |
| Hộp thư Mailpit | http://127.0.0.1:18025 |

Guest không cần tài khoản. Admin demo công khai chỉ cho local/demo là
`admin.demo@example.com` / `CareerRecDemo@2026`.
Candidate đăng ký email riêng dạng `candidate.defense@careerrec.test` và tự chọn mật khẩu,
đọc OTP thật trong Mailpit rồi xác minh. Không dùng tài khoản seed bị khóa.
Mật khẩu QA được sinh trong kiểm thử và không lưu vào Git.

## Dữ liệu và giới hạn phải nói rõ

Demo có 158 LMI gồm 144 seed V4 tổng hợp, 12 legacy chưa đủ bằng chứng, 1 nhập thủ công chưa xác minh,
1 mẫu TechJobs đã xuất bản. O*NET cung cấp taxonomy, không cung cấp số tin tuyển dụng Việt Nam.
Mẫu TechJobs HCMC ngày 20/12/2026 có 3 tin khớp trong 5 tin rà soát, cửa sổ 7 ngày,
mốc thí điểm 6. Công thức chuẩn hóa là `100*n/(n+reference)`, làm tròn 2 chữ số, nên điểm là 33,33.
Mốc 6 không phải chuẩn thống kê quốc gia. Không có bằng chứng để bổ sung lương, cạnh tranh hoặc backfill lịch sử.

Chính sách hiện hữu ưu tiên LMI thường ở vùng ứng viên, rồi mẫu còn mới nếu bật đọc mẫu,
rồi NATIONAL. Vì đã có LMI thủ công HCMC cho nghề #6, bật đọc mẫu không ghi đè lựa chọn đó.
Đã kiểm chứng trên bản sao QA: điểm gợi ý 29,0 với demand 80,0 vẫn giữ 29,0 khi bật cờ;
chỉ khi tạm thiếu LMI thường trên QA, mẫu demand 33,33 được chọn, điểm thành 15,0.
Phục hồi hàng QA khôi phục điểm 29,0. Công thức 60/30/10 giữ nguyên.

Một bằng chứng publication TechJobs lịch sử chứa nhầm chữ O*NET. UI cảnh báo và giữ nguyên bằng chứng để review.
Lượt #5 được hoàn tác trên demo lúc 16:43:50 ngày 21/12/2026 theo audit; ánh xạ 67 → 66, audit 9 → 10.
Phiên tự động không phát lệnh rollback trên demo. Không tự xuất bản lại lượt này trong buổi demo.
Nguồn metadata lịch sử được tải tối đa 10 lượt/trang; modal tải chi tiết khi mở.

Probe chỉ đọc ngày 21/12 trả tổng 5/2/0 cho truy vấn Software Developer ở hcm/hanoi/da-nang.
Đây là metadata phản hồi, chưa phải quan sát đã xác minh/duyệt/xuất bản cho các vùng mới.
Khi nguồn ngoài lỗi, trình bày dữ liệu đã lưu và giới hạn thay vì thu thập lại trong giờ bảo vệ.

## Kịch bản 10–15 phút

| Phút | Vai trò và đường dẫn | Dữ liệu / thao tác | Kết quả và lời giải thích | Dự phòng |
|---|---|---|---|---|
| 0–1 | Guest, trang chủ | Giới thiệu React → Spring Boot → PostgreSQL | Hệ thống hỗ trợ quyết định nghề theo kỹ năng, nhu cầu và sở thích | Dùng sơ đồ kiến trúc README |
| 1–2 | Guest, /occupations | Tìm Software, mở chi tiết | Danh mục/kỹ năng, biểu đồ và nguồn dữ liệu | Xem nghề đã lưu trong DB |
| 2–3 | Guest, /register | Email riêng, họ tên, mật khẩu 8–64 ký tự | Tài khoản chờ xác minh; chưa đăng nhập được | Giữ tab Mailpit mở |
| 3–4 | Guest, Mailpit → /verify | Lấy đúng OTP mới nhất cùng người nhận và loại email | Xác minh và login; mã 8 số, 10 phút, single-use | Chờ cooldown 60 giây rồi gửi lại |
| 4–5 | Candidate, /profile | HCMC, 2 năm, nghề mục tiêu; /profile/skills thêm Java/SQL | Hồ sơ và kỹ năng làm đầu vào chấm điểm | Điền tối thiểu kỹ năng trước |
| 5–6 | Candidate, /profile | Upload PDF CV nhỏ hợp lệ | Xem metadata/tệp, tùy chọn trích xuất kỹ năng | Dùng tab nhập kỹ năng thủ công |
| 6–7 | Candidate, /recommendations | Tạo gợi ý | Giải thích 60% kỹ năng +30% demand +10% sở thích và nhãn nguồn | Chạy với DB hiện có |
| 7–8 | Candidate, /recommendations/{id}/skill-gap | Mở nghề từ kết quả | Kỹ năng còn thiếu/bắt buộc và mức ưu tiên | Chọn nghề khác có mapping |
| 8–9 | Candidate, /recommendations/compare | Chọn hai nghề; lưu nghề, xem /profile/saved và history | So sánh và lưu lịch sử | Dùng hai nghề seed |
| 9–10 | Candidate, /jobs → /profile/saved-jobs | Tìm và lưu việc | Chức năng tuyển dụng hiện có, dữ liệu DEMO được giữ nhãn | Xem danh sách rỗng đúng trạng thái |
| 10–11 | Admin, /admin/lmi | Lọc SYNTHETIC/SAMPLE/MANUAL; mở chi tiết | Phân biệt nguồn, kỳ quan sát, mẫu và bằng chứng | Không gọi provider trực tiếp |
| 11–12 | Admin, /admin/lmi?tab=import | Nhập một lô có nguồn đã kiểm tra; xem trước rồi xác nhận nếu được phép | Kết quả thật, preview bị tiêu thụ, muốn nhập tiếp phải bắt đầu thao tác mới | Chỉ xem trước trên demo; dùng QA để ghi |
| 12–13 | Admin, /admin/data-sync | Xem ba thẻ, lịch sử, nguồn gốc | Stepper, metadata, cảnh báo evidence cũ; collector mặc định tắt | Giữ dữ liệu đã xuất bản |
| 13–14 | Admin, /admin và /admin/audit | Lọc báo cáo và audit | Đối chiếu nguồn và hành động đã commit | Dùng bộ lọc thời gian hôm nay |
| 14–15 | Candidate, /forgot-password | Email đã xác minh, OTP reset mới | Đổi mật khẩu, token cũ bị vô hiệu | Thực hiện cuối để không mất phiên demo chính |

## Sao lưu và phục hồi an toàn

```powershell
docker exec careerrec-local-demo-postgres-1 pg_dump -U careerrec_demo -d careerrec_local_demo -Fc -f /tmp/careerrec-demo.dump
docker cp careerrec-local-demo-postgres-1:/tmp/careerrec-demo.dump .\careerrec-demo.dump
Get-FileHash .\careerrec-demo.dump -Algorithm SHA256
# Kiểm tra backup bằng database mới, giữ nguyên database đang phục vụ
docker exec careerrec-local-demo-postgres-1 createdb -U careerrec_demo careerrec_restore_check
docker exec careerrec-local-demo-postgres-1 pg_restore -U careerrec_demo --no-owner -d careerrec_restore_check /tmp/careerrec-demo.dump
```

Lưu dump ngoài Git. Backup phiên này được kiểm tra danh mục và khôi phục thành công vào QA riêng.
Schema nâng từ V17 qua V18 (operation nhập + phân loại seed) và V19 (count thiếu có thể null).
Không sửa V1–V17. Khi cần quay lại binary cũ, cần đánh giá tương thích null trước; ưu tiên binary hiện tại
và phục hồi backup vào môi trường riêng để kiểm tra.
