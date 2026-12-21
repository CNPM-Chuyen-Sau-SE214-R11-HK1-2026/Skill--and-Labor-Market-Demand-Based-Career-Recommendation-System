# Nghiệm thu tổng hợp demo cuối — 21/12/2026

## Review PR #54

| RC | Sửa đổi | Kiểm chứng |
|---|---|---|
| RC-01 | Dò image bằng image ls, kiểm tra exit code, auto-build app thiếu, pull PostgreSQL/Mailpit thiếu; -Build bỏ qua app probes | 9 ca harness Windows PowerShell 5.1; hai stack QA mới thiếu app images chạy lần lượt auto-build và explicit -Build, bốn dịch vụ healthy |
| RC-02 | MailpitPort đồng bộ mapping/check/URL, range validation, SMTP giữ mailbox:1025 | Cổng mặc định bị chiếm báo lỗi; QA dùng 18026, Start/Stop/Restart và health thực |
| RC-03 | Job count number hoặc null, detail thiếu hiển thị Chưa có dữ liệu | Unit null/zero; QA API, bảng, detail và ranking giữ null khác 0 |
| RC-04 | UUID v4 fallback bằng getRandomValues, tạo key trước preview | 4 unit tests tổng hợp và browser tắt randomUUID; retry giữ key, thao tác mới đổi key, thiếu randomness chặn preview |

Hai service images Mailpit/PostgreSQL được demo dùng chung nên không xóa để thử thiếu thật.
Nhánh xử lý thiếu hai image này đã kiểm tra qua harness; ca tải chúng từ trạng thái thật sự trống là PARTIAL.
Không chạy lại backend suite vì review này chỉ sửa PowerShell/Compose/frontend.

Nhánh `fix/final-demo-readiness`. Chạy hướng dẫn tại [DEMO_QUICKSTART](../../DEMO_QUICKSTART.md).

| Hạng mục | Trạng thái | Minh chứng |
|---|---|---|
| FIX-01 publication UI | PASS | Commit nguồn 8686672 được cherry-pick riêng; real smoke demo, modal và bốn viewport |
| Giới hạn N+1 | PASS | Hiển thị 10 lượt/trang, chỉ mount metadata của trang hiện tại; API lịch sử có giới hạn 20 lượt |
| FIX-02 Mailpit/SMTP | PASS | Mailpit healthy; đăng ký/OTP và reset mật khẩu qua thư thật trên QA |
| OTP security | PASS | Hash, hết hạn, giới hạn thử, cooldown, single-use, từ chối login chưa xác minh; AuthPostgresIT 30/30 |
| SMTP thất bại | PASS | QA SMTP port 1, đăng ký được commit nhưng không được xác minh; response generic không lộ account; phục hồi SMTP |
| FIX-04 import | PASS | JSON/CSV/manual qua browser QA; preview tiêu thụ; key mới khi đổi dữ liệu, khóa giữ khi retry |
| Durable replay | PASS | HTTP/PostgreSQL: request đồng thời, replay trả nguyên timestamp, mismatch 409, không lặp audit, key mới cho cập nhật chủ động |
| Client API cũ | PARTIAL | Giữ tương thích không header; cần Idempotency-Key để có bảo đảm replay theo thao tác |
| FIX-03 provenance | PASS | Filter server, chi tiết metadata, nhãn seed/manual/sample/unknown và cảnh báo lịch sử nguồn sai |
| Mở rộng nguồn | PARTIAL | Probe chỉ đọc 3 vùng thành công, chưa đủ bằng chứng/mốc chuẩn để tự duyệt/xuất bản thêm |
| Historical evidence TechJobs | PARTIAL | Một evidence cũ nhầm metadata O*NET, UI cảnh báo; giữ nguyên lịch sử để reviewer đối chiếu |
| Candidate integration | PASS | Profile, kỹ năng, upload/download PDF, recommendations, Skill Gap, compare, saved occupation, history, job/saved job trên QA thật |
| Real published sample | PASS | Bản sao demo QA: ưu tiên manual, bật cờ không ghi đè manual, fallback mẫu khi thiếu LMI thường, khôi phục ID/điểm |
| Công thức | PASS | 60/30/10 không đổi; điểm QA 29,0 → 15,0 theo chênh demand ở phần 30%, rồi khôi phục 29,0 |
| V15–V19 / fresh-upgrade | PASS | Migrations cũ nguyên vẹn; QA fresh + V17→latest + transition V15 legacy đã chạy |
| Backend unit | PASS | 413 tests, 411 đạt, 2 live-provider tests skip theo điều kiện môi trường có sẵn |
| PostgreSQL IT | PASS | 121 tests, 120 đạt, 1 live test skip; hai nhóm guard tên DB chạy lại trên career_ci_test hợp lệ |
| Coverage gates | PASS | profile/admin/jobs check từ báo cáo JaCoCo giữ ngưỡng hiện hành |
| Frontend | PASS | 89/89 regression, TypeScript, Vite build; cảnh báo chunk >500 kB |
| Responsive | PASS | React QA và demo thật 1440/1280/768/390; ảnh được lưu ngoài Git |
| Provider live fixture tests | NOT RUN | Không tải lại gói O*NET; dùng bằng chứng đã lưu và fixture kiểm soát |
| Offline vật lý | NOT RUN | Đã chuẩn bị image, startup dùng no-build/pull-never; chưa ngắt Internet hệ điều hành |
| Stop / restart / startup lặp lại | PASS | Bốn dịch vụ healthy; startup lặp không đổi StartedAt backend; OTP Mailpit thật và login sau restart đạt |
| GitHub CI | PENDING | Xem trạng thái trên HEAD của PR cuối |

## Dữ liệu trước/sau

Backup trước chuyển tiếp có SHA-256
`733DB40E6B43A34C4E30E580437CCD114328B2E026135245671D327448397C0C`;
đã kiểm tra danh mục và khôi phục vào database QA riêng.
Users 4→4, occupations 12→12, skills 36→36, LMI 158→158, publications 5→5, observations 7→7.
Ánh xạ 67→66 và audit 9→10 do audit ghi nhận hoàn tác publication #5 lúc 16:43:50 trong khi demo mở.
Không tự khôi phục thay đổi mới này. Backend/migrations của phiên không gửi rollback lên demo.

Phân loại hiện tại gồm 144 SYNTHETIC (khớp seed V4 chưa sửa), 12 LEGACY chưa đủ bằng chứng,
1 MANUAL chưa xác minh, 1 SAMPLE TechJobs HCMC ngày 20/12.
SAMPLE có 3 tin khớp/5 rà soát, reference 6, 7 ngày, demand 33,33 theo `100*n/(n+reference)`.
Các quan hệ publication O*NET được giữ; danh mục vẫn có 12 nghề, 36 kỹ năng.

## Tái hiện

Ảnh thật được lưu tại [minh chứng demo](../evidence/final-demo/README.md).

```powershell
cd backend
mvn -Ppostgres-it verify
cd ..\frontend
node --test tests/admin-*.test.cjs tests/occupation-comparison-hook.test.cjs tests/qa-fixes.test.cjs tests/jobs-uc21-24.test.cjs tests/date-input-model.test.cjs
npm.cmd run build
cd ..
python -X utf8 -B scripts/acceptance-final-demo.py
python -X utf8 -B scripts/acceptance-real-pilot.py
python -X utf8 -B scripts/smoke-final-runtime.py
```

Các lệnh PostgreSQL IT cần AUTH_TEST_DATABASE_URL/USER/PASSWORD trỏ QA riêng theo quy định test.
Hai browser script acceptance đầu yêu cầu môi trường QA đã chuẩn bị, frontend 3038, backend 18088,
PostgreSQL container careerrec-final-qa-pg và Mailpit 18025.
Script real-pilot yêu cầu database clone careerrec_real_pilot_qa và có thao tác ghi/khôi phục trên QA;
không đổi tên database đích sang demo. Smoke-final-runtime chỉ kiểm tra đọc trên demo 13077/18077.
