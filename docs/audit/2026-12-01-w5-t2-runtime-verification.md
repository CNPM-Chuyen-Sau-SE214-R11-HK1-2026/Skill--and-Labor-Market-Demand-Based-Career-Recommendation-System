# Kiểm thử độc lập W5-T2 và tích hợp W3/W4

**Kết luận: CHƯA ĐỦ ĐIỀU KIỆN BÀN GIAO TOÀN BỘ.** Các luồng nghiệp vụ chính hoạt động, nhưng kiểm thử runtime phát hiện hai vấn đề chưa được giải quyết. Không sửa code chức năng trong lượt kiểm thử này.

## 1. Phạm vi và môi trường

- Repository thực tế: `D:\UIT-2026_2027_HK1\CNPM Chuyen Sau\DoAn\01.12.2026\Skill--and-Labor-Market-Demand-Based-Career-Recommendation-System`.
- Nhánh: `feat/w5-t2-saved-occupations`; HEAD: `89ab083b59a293600f4cfa416791ed2d6fd1e2d5`. Thay đổi triển khai đang nằm trong working tree, chưa commit.
- Ngày kiểm thử: 01/12/2026, Asia/Saigon. Kết quả dưới đây được chạy lại trong phiên đánh giá, không sao chép số liệu PASS từ DevLog trước.
- Đọc diff và các file mới chưa track: Controller → Service → owner-scoped Repository → Entity/V6; DTO, JWT filter, SecurityConfig, exception handler, Admin API, frontend adapter, test, Maven và CI workflow.
- Tiêu chí lấy từ `docs/api/profile.md`, `docs/api/api-contract.md`, `docs/development/w5-t2-execution-prompt.md`, `docs/development/w5-t2-validation.md` và DevLog triển khai. Phạm vi mới là W5-T2/FR-19/UC-20; W3/W4 được kiểm tra hồi quy. Không nghiệm thu thay các task khác trong spreadsheet.
- Skill thực sự áp dụng: **Ponytail review** để truy vết logic/rủi ro; **Orca CLI** để thao tác trình duyệt, đọc DOM/network và chụp ảnh. Không sử dụng agent phụ.
- Maven chạy trên Java **21.0.12.1**, compile `release 17`. Docker Backend chạy Java **17.0.21.1**, Spring Boot 3.3.4, Hibernate 6.5.3. PostgreSQL **16.15** thật, không dùng H2.
- Bản demo Docker: project `career-w5t2`, Frontend `localhost:3000`, Backend `localhost:8080`, PostgreSQL port 5542, volume riêng.
- Tiêm lỗi trên project mới **`career-w5t2-verify`**, Backend port **8183**, PostgreSQL port **5543**, volume/network riêng. Maven sử dụng database mới **`w5t2_verification_it`**, tách khỏi database runtime của project này.
- Đã khởi động Backend/PostgreSQL kiểm thử mới, Flyway V1–V6 và Hibernate validate thành công. Tái sử dụng image Backend đã build ở phiên triển khai, ID `sha256:ffeadecf323f08484d6243c89161e165ca84f788d66a2490b1ed1aba34020f63`; không tuyên bố đã Docker build lại trong phiên đánh giá.
- Đối chiếu SHA-256 trước/sau: **247 file** trong Backend main, Frontend src và các cấu hình được chụp snapshot, **0 file thay đổi**. Xem [production-integrity.json](w5t2-verification-evidence/production-integrity.json).

## 2. Đánh giá từng task/tiêu chí

| Task | Đã kiểm thử gì | Kết quả thực tế | Lỗi/phần thiếu | ĐẠT/CHƯA ĐẠT/CHƯA XÁC MINH |
|---|---|---|---|---|
| W5-T2 — V6/schema | Flyway DB mới, Hibernate validate, chạy lại SQL V6, UNIQUE, FK/cascade | V1–V6 thành công; chạy lại V6 không mất dữ liệu; constraint/cascade thật được kiểm tra | Không phát hiện lỗi trong matrix này | ĐẠT |
| W5-T2 — Saved occupations CRUD | GET rỗng trước khi có profile; POST 200; GET đúng DTO; DELETE 204/404; nghề không tồn tại | JSON và database khớp; không lộ User/entity/passwordHash; industry null round-trip đúng | Không có UI lưu nghề trong phạm vi W5-T2 | ĐẠT |
| W5-T2 — Ownership/RBAC | Hai ứng viên, query userId giả, IDOR delete; thiếu/sai JWT; Admin; account inactive/đổi role | Chỉ dữ liệu chính chủ; 404 khi xóa bookmark người khác; 401/403 đúng khi DB hoạt động; request từ chối không làm đổi bookmark | Lỗi hạ tầng ở hàng riêng bên dưới | ĐẠT |
| W5-T2 — Duplicate/concurrency/order | Lưu lặp; hai request IT; tám request HTTP đồng thời; createdAt bằng nhau | Các request lưu trả 200 cùng DTO; SQL chỉ một row; savedAt giữ nguyên; tie-breaker id DESC đúng | Không phải load test production | ĐẠT |
| W5-T2 — Dữ liệu sai và contract | ID abc/0/-1/fraction/Long overflow; method không hỗ trợ; body có owner ID | ID sai 400, method sai 405; **body ngoài contract vẫn 200** | F-02: không thống nhất quy tắc reject body trong profile.md | CHƯA ĐẠT |
| W5-T2 — Admin type mismatch | page/size/active sai kiểu; path id sai; pagination biên; body thiếu | 400 ErrorResponse; giữ nguyên error code nghiệp vụ; không biến thành 500 | Không phát hiện regression ở các ca đã chạy | ĐẠT |
| W5-T2 — Test/coverage local | Full Maven verify, tất cả unit/controller và PostgreSQL IT; hai gate 80% | 224 unit/controller + 73 IT pass; Profile 98,85%, Admin 98,90% line coverage | GitHub CI chưa chạy; workflow chưa gọi coverage gate | ĐẠT |
| W3-T2 — Profile/Skills hồi quy | Service tests, ProfilePostgresIT, HTTP CRUD/duplicate; browser profile/skill validation và reload | Service 25/25; ProfilePostgresIT 17/17; CRUD và dữ liệu thật đúng; kinh nghiệm âm bị chặn | Chỉ kết luận cho matrix hồi quy đã chạy, không thay review PR cũ | ĐẠT |
| W4-T2 — Users/Stats hồi quy | Filter null/email/role/active, case-insensitive, pagination/count/order; status/role/self-protection; RBAC; SQL reconciliation | 22 service + 16 controller + 10 PostgreSQL tests pass; cả 6 thống kê khớp COUNT trực tiếp | DB outage sai status được ghi riêng, không bỏ qua | ĐẠT |
| Frontend — Mapping email Admin | Thao tác ô Email; đọc request/DOM và ảnh thật | `email=w4-demo-candidate`, HTTP 200; DOM một dòng, một tài khoản | Chưa có test adapter chuyên biệt; có bằng chứng browser | ĐẠT |
| Tích hợp W3/W4 — Auth → Profile → Skills → LMI → Recommendations/Skill Gap | Script HTTP thật, PostgreSQL state; browser từ thiếu skill tới có skill/Top 10/Skill Gap | W3 42/42 và W4 28/28 check pass; browser hiển thị 10 nghề, Skill Gap 20%, một skill khớp | Script W4 vẫn ghi Admin pending; đã kiểm tra Admin bổ sung bằng IT và W5 smoke | ĐẠT |
| Docker/persistence local | Restart Backend; stop/start PostgreSQL; GET lại bằng JWT cũ; xóa sau phục hồi; UI reload | JSON, savedAt, thứ tự và row giữ nguyên; delete bền vững; UI headline/Java 1.5 khớp SQL | Không thử xóa/recreate volume, không mô phỏng crash/power loss | ĐẠT |
| Lỗi dịch vụ qua luồng xác thực | Ngắt đúng PostgreSQL kiểm thử; gọi Saved occupations và Admin Stats với JWT còn hợp lệ | **Cả hai trả 401, path=/error**, thay vì 5xx; public occupations trả 500 đúng | F-01: lỗi dùng chung, có từ baseline; có nguy cơ Frontend xóa phiên nhầm | CHƯA ĐẠT |
| CI trên GitHub | Đọc toàn bộ workflow, chạy local lifecycle và smoke tương ứng | Local test/build chạy được; không push hay kích hoạt remote CI | Không có check trên SHA mới của working tree; không được dùng CI cũ làm bằng chứng | CHƯA XÁC MINH |
| Tích hợp UI Saved occupations W5-T4 | Đọc source/ranh giới và contract | API thật đã thử bằng HTTP; chưa có nút/danh sách W5-T4 để chạy end-to-end bằng UI | Phụ thuộc task khác; không thêm Frontend trong lượt đánh giá | CHƯA XÁC MINH |
| Tải lớn/production | Kiểm tra query và race nhỏ | Saved query JOIN FETCH; Admin DB pagination và sáu COUNT; tám concurrent saves đúng | Chưa đo p95/p99, tải lớn, deadlock dài hạn, nhiều instance hay cloud deployment | CHƯA XÁC MINH |

## 3. Findings và việc cần xử lý

### Must fix trước khi bàn giao tổng thể

**F-01 — Mất PostgreSQL bị báo nhầm thành hết quyền (P1, lỗi dùng chung đã có).**

- Thực tế: lúc 09:51:54Z/09:51:57Z, JWT trước restart vẫn hợp lệ nhưng Saved occupations/Admin Stats trả `401 Unauthorized`, `path: /error`. Sau bật lại DB, **cùng JWT** gọi lại thành công và dữ liệu không đổi.
- Nguyên nhân: `JwtAuthenticationFilter.java:53` truy vấn User; lỗi kết nối không nằm trong catch ở dòng 65. Log có `CannotCreateTransactionException` tại filter. Error dispatch tới `/error` chịu `.anyRequest().authenticated()` trong `SecurityConfig.java:85`, bị chuyển thành 401. Đây là đối chiếu source và log, không phải token thực sự hết hạn.
- Ảnh hưởng: `frontend/src/api/client.ts:97` xử lý 401 bằng clearSession; vì vậy có nguy cơ đăng xuất người dùng khi lỗi DB tạm thời. Chưa trực tiếp thử thao tác UI trong lúc ngắt DB; không trình bày nguy cơ này như một lần logout đã quan sát.
- Cần xử lý riêng luồng lỗi hạ tầng ở filter bằng response 5xx an toàn, giữ nguyên RBAC/401 cho JWT sai và path gốc; thêm regression ở filter/HTTP. Không chỉ mở public `/error` hay đổi mọi lỗi thành 401 để né vấn đề. Những file shared này không đổi so với HEAD; **không quy kết là regression do W5-T2**.
- Bằng chứng: [runtime-results.json](w5t2-verification-evidence/runtime-results.json), [backend-fault.log](w5t2-verification-evidence/backend-fault.log).

**F-02 — Body ngoài contract bị bỏ qua, không trả 400 (P2, phần API mới).**

- `POST /api/v1/profile/saved-occupations/7` với `{"userId": <ứng viên B>}` và JWT A trả **200**, cùng bookmark A, thay vì 400 theo quy tắc chung trong mục 1 của `profile.md`.
- `SavedOccupationController.java:39` không đọc/validate body; cấu hình Jackson reject unknown properties không có tác dụng khi không deserialize body.
- **Không có bằng chứng IDOR:** B vẫn có 0 bookmark; owner không bị lấy từ body. Lỗi là không thống nhất validation/contract.
- Cần chốt và thực thi policy no-body trong phạm vi endpoint. Theo contract hiện tại, reject body không hợp lệ; không âm thầm sửa tài liệu để làm test xanh.
- Bằng chứng: check `Profile contract rejects unsupported owner body` thất bại trong [runtime-verification.log](w5t2-verification-evidence/runtime-verification.log).

### Should fix / theo dõi riêng

**F-03 — Coverage gate chưa được GitHub CI gọi.** `ci.yml:56` chạy `clean test`, dòng 58–64 gọi trực tiếp Failsafe. JaCoCo check được bind vào lifecycle `verify`, nên hai gate có thể không chạy dù CI xanh. Cần job/step gọi đúng lifecycle và bảo vệ smoke W5. Đây là thiếu sót đã xác minh từ workflow; trạng thái remote CI vẫn CHƯA XÁC MINH.

**F-04 — Health chỉ là liveness, không phải readiness.** Khi DB đã dừng, `/api/health` vẫn `200 {"status":"UP"}`. `HealthController` chủ động trả hằng UP và Docker dùng URL này làm healthcheck. Không coi đó là bằng chứng backend dùng được với DB. Nên có readiness DB riêng trước deployment có yêu cầu sẵn sàng dịch vụ; không sửa trong phiên này.

**F-05 — Dependency audit còn cảnh báo.** `npm audit` exit 1: 1 high (Vite), 3 moderate (esbuild/react-router/react-router-dom), 0 critical. Xem [npm-audit.json](w5t2-verification-evidence/npm-audit.json). Chưa nâng dependency hoặc xác minh khai thác. Docker phục vụ static qua Nginx, không chạy Vite dev server; không suy diễn tất cả advisory đều khai thác được trên runtime này.

## 4. Số liệu kiểm thử thực thi

| Suite/check | Total | Pass | Fail | Error | Skip |
|---|---:|---:|---:|---:|---:|
| Backend Surefire — toàn bộ unit/controller | 224 | 224 | 0 | 0 | 0 |
| Backend Failsafe — toàn bộ PostgreSQL IT | 73 | 73 | 0 | 0 | 0 |
| Trong IT: SavedOccupationPostgresIT | 14 | 14 | 0 | 0 | 0 |
| Frontend model tests | 30 | 30 | 0 | 0 | 0 |
| Docker W3 HTTP checks | 42 | 42 | 0 | 0 | 0 |
| Docker W4 HTTP checks | 28 | 28 | 0 | 0 | 0 |
| Docker W5 smoke checks | 33 | 33 | 0 | 0 | 0 |
| Independent runtime/fault checks — lần hoàn chỉnh | 63 | 60 | **3** | 0 | 0 |

Hàng SavedOccupationPostgresIT là tập con của 73 IT, không cộng hai lần. HTTP checks không phải số JUnit tests. Không gộp chúng thành một tổng test giả.

- `mvn ... clean verify`: **BUILD SUCCESS**, 4 phút 21 giây; compile, test, package/repackage, Failsafe và cả hai JaCoCo gates thực sự chạy.
- JaCoCo: Profile **172/174 line = 98,85%**; Admin **90/91 line = 98,90%**. Không exclude DTO/entity khỏi ngưỡng.
- Frontend `tsc -b && vite build`: thành công, 190 modules. Npm audit exit 1 độc lập với build.
- Runtime runner exit **1 có chủ đích vì ba assertion không đạt**, không sửa expectation hoặc bỏ test để báo PASS.
- Lần runner đầu bị gián đoạn bởi **lỗi harness** `RemoteDisconnected` trong polling ngay sau restart. Đã chỉ sửa test polling để chờ lại lỗi socket tạm thời, giữ [log lần đầu](w5t2-verification-evidence/runtime-first-attempt.log), rồi chạy lại đầy đủ 63 check. Không đếm lần đầu là pass. Một truy vấn SQL kiểm chứng thủ công dùng nhầm `years_experience`, được sửa sang cột thật `years_of_experience` rồi chạy lại; đây không phải lỗi ứng dụng.

Các IT: Admin 10, Auth 21, LMI 5, Profile 17, Saved occupations 14, Recommendation history 4, Admin taxonomy 2. Báo cáo tổng đọc từ XML Surefire/Failsafe sau clean, không đếm annotation bằng mắt. Xem [test-summary.txt](w5t2-verification-evidence/test-summary.txt) và [maven-verify.log](w5t2-verification-evidence/maven-verify.log).

## 5. Bằng chứng runtime/browser

| Scenario | Quan sát thực tế | Bằng chứng |
|---|---|---|
| Admin email mapping | Network GET `...?email=w4-demo-candidate&page=0&size=10` 200; DOM 1 row | [Network](w5t2-verification-evidence/admin-network.json), [DOM](w5t2-verification-evidence/browser-admin.json), [ảnh](w5t2-verification-evidence/admin-email.png) |
| Profile persistence | Tạo headline bằng UI, reload giữ nguyên; SQL trùng headline | [Reload](w5t2-verification-evidence/browser-profile-reload.json), [SQL](w5t2-verification-evidence/browser-sql-state.txt) |
| Skill validation/success | UI từ chối -0.1; thêm Java INTERMEDIATE 1.5 trả 201; SQL lưu 1.5 | [Validation](w5t2-verification-evidence/browser-invalid-skill.json), [Network](w5t2-verification-evidence/browser-network.json) |
| Recommendation integration | Khi chưa có skill hiển thị thông báo bổ sung; thêm skill rồi trả 200 và 10 cards | [DOM](w5t2-verification-evidence/browser-recommendations.json), [ảnh](w5t2-verification-evidence/recommendations.png) |
| Skill Gap | 20%, một skill Java khớp, ba kỹ năng cốt lõi còn thiếu | [DOM](w5t2-verification-evidence/browser-skill-gap.json) |
| Candidate truy cập Admin UI | Hiển thị “403 - Không có quyền truy cập”; API được kiểm tra riêng bằng Security thật | Orca goto `/admin/users`; IT và runtime RBAC |
| Backend restart | Hai bookmark giống hệt trước/sau, kể cả savedAt `2026-12-01T09:49:33.529041Z`; JWT cũ còn dùng được | [Runtime JSON](w5t2-verification-evidence/runtime-results.json) |
| DB outage/recovery | Hai 401 sai; một 500 đúng; DB phục hồi giữ nguyên hai row; DELETE 204 sau phục hồi | [Runtime log](w5t2-verification-evidence/runtime-verification.log), [server log](w5t2-verification-evidence/backend-fault.log) |

Browser console thu thập không có exception JavaScript. HTTP 400 nghiệp vụ khi chưa có skill là kết quả mong đợi, không coi là lỗi console hay thành công giả. Ảnh đã được mở kiểm tra. Không lưu token/password trong evidence; scan log không thấy JWT-shaped token.

## 6. Lệnh đã chạy / cách tái lập

Chạy từ repo nêu ở mục 1. Các biến credential test được nạp trong process từ `.env` local, không in hay đưa secret vào báo cáo.

```powershell
# Backend + PostgreSQL riêng; file override có bản sao không chứa secret trong evidence.
$env:W4_DEMO_ACCOUNTS_ENABLED = 'on'
docker compose -p career-w5t2-verify -f docker-compose.yml -f <verify-dir>/compose.verify.yml up -d --no-build postgres backend
docker exec career-w5t2-verify-postgres createdb -U <test-db-user> w5t2_verification_it
$env:AUTH_TEST_DATABASE_URL = 'jdbc:postgresql://localhost:5543/w5t2_verification_it'
# AUTH_TEST_DATABASE_USER / AUTH_TEST_DATABASE_PASSWORD đã nạp an toàn.
mvn -B -ntp -f backend/pom.xml -Ppostgres-it clean verify
node frontend/scripts/test-w4-t5.cjs
cd frontend
npm run build
npm audit --json
cd ..

# Smoke trên project Docker demo riêng, fixture tự sinh và cleanup.
$env:COMPOSE_PROJECT_NAME = 'career-w5t2'
# Hai W4_DEMO_*_PASSWORD dùng tài khoản demo test theo workflow, không dùng tài khoản thật.
powershell -NoProfile -NonInteractive -File scripts/test-week3-integration.ps1
python scripts/test-week4-e2e.py
python backend/src/test/runtime/w5t2-smoke.py

# Fault tests: không chạy nhầm trên project đang dùng.
$env:COMPOSE_PROJECT_NAME = 'career-w5t2-verify'
$env:COMPOSE_FILE = '<absolute-repo>/docker-compose.yml;<absolute-verify-dir>/compose.verify.yml'
$env:W5_VERIFY_OUTPUT = '<absolute-output>/runtime-results.json'
python backend/src/test/runtime/w5t2-verification.py
git diff --check
```

`<verify-dir>` trong lần chạy này là `C:/Users/khang/AppData/Local/Temp/w5t2-verify-20261201-164105`. Bản sao [compose.verify.yml](w5t2-verification-evidence/compose.verify.yml) có thể dùng thay file tạm. Khi chạy lại, chỉ tạo DB nếu chưa tồn tại và không trỏ vào DB thật. Runner cố định localhost:8183 và từ chối project khác. Trong runner đã thực hiện `docker compose restart backend`, `stop postgres`, `start postgres`; không stop bản demo 8080.

Toàn bộ log lệnh nằm trong [thư mục evidence](w5t2-verification-evidence/). Một số log do PowerShell Tee-Object ghi UTF-16 với BOM; trình soạn thảo đọc được, không phải log trống.

## 7. Thay đổi trong lượt đánh giá và an toàn dữ liệu

- Chỉ thêm **5 test** vào `SavedOccupationPostgresIT`: JWT sai; inactive account; role change/stale JWT; industry null; method PUT không hỗ trợ. Tái sử dụng fixture/helper hiện có, không mock luồng HTTP/PostgreSQL.
- Thêm `backend/src/test/runtime/w5t2-verification.py`: 63 check thực tế, kể cả concurrency/restart/fault và cleanup; lưu các ca thất bại thay vì dừng trước phần phục hồi.
- Tạo báo cáo này, evidence và DevLog đánh giá độc lập. Không sửa migration/API contract/source chức năng để làm kết quả xanh.
- Fixture UUID/test.invalid; PostgreSQL IT dùng DB mới, runtime fault dùng volume mới; browser dùng profile Orca cô lập và tài khoản test. Chỉ xóa đúng các tài khoản tự tạo; browser cleanup xác nhận `DELETE 2`, còn 0. Runner fault xác nhận fixture còn 0.
- Không drop dữ liệu thật, không reset/stash/clean, không commit/push. Không stop các Docker project khác. Stack kiểm thử riêng được stop sau thu thập evidence, giữ volume; bản demo `localhost:3000`/`localhost:8080` vẫn để chạy.

## 8. Quyết định bàn giao

1. **W5-T2 chưa bàn giao toàn bộ:** V6/CRUD/ownership/concurrency/coverage đã đạt trong matrix, nhưng F-02 chưa đúng contract; luồng lỗi hạ tầng F-01 làm nghiệm thu vận hành tổng thể chưa đạt.
2. **W3-T2 và W4-T2 đạt các luồng hồi quy được chạy**, không tìm thấy regression nghiệp vụ mới; không khẳng định chúng xử lý đúng DB outage. F-01 phải được xử lý riêng có phối hợp ownership Auth/shared security.
3. **Frontend email mapping có thể chuyển lại cho reviewer** với bằng chứng UI/network/SQL; chưa kết luận UI saved occupations hoàn thành thay W5-T4.
4. **GitHub CI, Java 17 full automated suite trên Linux, tải production và cloud deployment: CHƯA XÁC MINH.** Build/test local không thay cho check remote trên một commit mới.
5. Bước tiếp theo: thống nhất/sửa F-01 và F-02 trong lượt triển khai được phép; thêm regression tự động cho hai finding; gọi coverage gate trong CI; chạy lại cả matrix, rồi mới xem xét push/bàn giao.

**Verdict: chưa ship toàn bộ; xử lý F-01 và F-02 trước.** Không biến kết quả test chuẩn PASS thành bằng chứng che mất ba assertion runtime FAIL.
