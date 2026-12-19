# Checkpoint tiếp tục Admin CareerRec Studio V2

Ngày cập nhật: 2026-12-18
Nhánh: `feature/admin-redesign` · HEAD/base local: `324496bd69a6d95dc19fdb32c51d5750851f4c37`
Thiết kế được nhóm duyệt: `CareerRec_Studio_V2_Full_UI.html`,
`CareerRec_Studio_V2_Design_Contract.md`, `screen-manifest.json` trong
`SE214_Admin_Studio_V2_Agent_Handoff.zip` (đã giải nén vào thư mục tạm để đọc;
không thêm archive hoặc HTML prototype vào source production). Studio V2 thay
định hướng màu V1 ở phạm vi Admin; giữ React/router/auth/API và nghiệp vụ đang có.

## Git và tính toàn vẹn workspace

- `git status --short --branch` trước sửa xác nhận nhánh `feature/admin-redesign`
  và các thay đổi chưa commit từ checkpoint trước. Không hoàn tác hoặc ghi đè
  DevLog lịch sử; giữ nguyên `mp69-deliverables/` chưa theo dõi.
- `git fetch origin main` không thể ghi `.git/FETCH_HEAD` (Access denied), còn
  `git ls-remote` bị mạng sandbox từ chối. Đọc ref `origin/main` qua GitHub
  connector (GET) xác nhận SHA hiện tại cũng là `324496bd69a6d95dc19fdb32c51d5750851f4c37`.
  Không có commit mới để tích hợp tại thời điểm đối chiếu; không pull/merge.
- Không commit, push, deploy, đổi dữ liệu hoặc sửa cấu hình DB.

## Trạng thái theo chặng

| Chặng | Trạng thái | Bằng chứng hiện có và giới hạn |
|---|---|---|
| V2-0 — Baseline | PASS có giới hạn | Đã đọc handoff, AI rules, checkpoint, refs, API/UC/architecture và source. Branch local khớp SHA `main` đọc qua connector; fetch Git thông thường bị chặn quyền ghi `.git`. |
| V2-1 — Shell và design tokens | Đã triển khai; visual QA BLOCKED | Sidebar 236px lavender, ink/accent V2, nav theo route, drawer mobile không tab khi đóng, Escape/close, skip link và focus. Token nằm trong `.adminWrapper`; chưa chụp/so sánh browser ở 1440/768/390. |
| V2-2 — Tổng quan và Users | Code/build PASS; runtime Admin BLOCKED | Sáu KPI từ `/admin/stats`; biểu đồ lịch sử nghề/vùng/thời gian dùng API hiện hữu, bảng đơn vị riêng, null không đổi 0. Users dùng lọc server/page và giữ `active=false`; API adapter test đạt. Không có token admin thử nghiệm nên chưa xác minh UI/RBAC thao tác qua phiên Admin. |
| V2-3 — Taxonomy và mapping | Code/build PASS; persistence BLOCKED | CRUD occupation/skill, DTO đầy đủ khi sửa, danh mục thật, mapping skill ID/trọng số/bắt buộc, giữ draft lỗi và dirty guard đã có. Confirm xóa nêu FK cascade hiện hành và các bản ghi phụ bị xóa; không ghi thử lên DB đang chạy, chưa runtime xác minh tạo/sửa/xóa. |
| V2-4 — LMI import | Parser/adapter test PASS; persistence BLOCKED | JSON/file → validate → immutable preview → xác nhận → một request envelope; sửa input vô hiệu preview; không auto-retry lỗi mơ hồ. Chưa gửi import vào DB đang chạy. |
| V2-5 — Hardening | Một phần PASS; visual/accessibility BLOCKED | Build, 8 test frontend, 22 test AdminService, API đọc công khai và anonymous 401 đạt. CUA không khởi tạo được; chưa xác minh focus-trap/restore, zoom 200%, viewport và toàn bộ trạng thái browser. |

## Hành vi và giới hạn dữ liệu đã xác minh

- A01 lấy nghề từ `GET /occupations` và chuỗi thời gian qua
  `GET /occupations/{id}/lmi-history`; vùng dùng query có sẵn, khoảng ngày lọc
  trên chuỗi đã tải. Biểu đồ chỉ vẽ một vùng để không nối các chuỗi khác nhau.
- Chưa có endpoint xếp hạng mọi nghề trên cùng vùng/snapshot hoặc phân bố/
  completeness toàn danh mục. Không thêm endpoint, DB query/migration hay tính
  thống kê từ trang phân trang; UI nêu rõ giới hạn. Nếu cần các biểu đồ đó, cần
  chốt contract aggregate/read-only và RBAC riêng trước khi phát triển.
- Giữ nguyên công thức recommendation, mô hình LMI, quyền, routes và payload.
  Không dùng số demo làm fixture production. Nhãn trường salary không khẳng định
  currency/chu kỳ chưa có trong form contract.

## Xác minh đã chạy trong phiên này

| Lệnh/thao tác | Kết quả |
|---|---|
| `npm.cmd run build` (sandbox) | Lần cuối vẫn bị Access denied khi esbuild đọc thư mục cha; không kết luận compile từ lần này. |
| `npm.cmd run build` (sau khi cấp quyền chạy tiến trình ngoài sandbox) | PASS — TypeScript và Vite 5.4.21; 213 modules, tạo bundle production. |
| `node node_modules/typescript/bin/tsc -b --pretty false` | PASS, mã thoát 0. |
| `node --test tests/admin-api.test.cjs tests/admin-lmi-preview.test.cjs` | PASS — 8/8. |
| `node --test tests/w4-t5-model.test.cjs` | PASS — 30/30. |
| Maven backend run trước hardening cuối | PASS — 279/279 theo `backend/target/surefire-reports` (suite có sẵn, lần chạy trước). |
| `mvn -B -ntp -f backend/pom.xml '-Djacoco.skip=true' test` (hardening cuối) | BLOCKED — Maven Central `Permission denied: getsockopt`, Spring Boot parent không có trong local cache. |
| `git diff --check` | PASS với cảnh báo dòng trống cuối file ở hai test có sẵn; cảnh báo chuẩn hóa LF/CRLF Windows. |
| `GET http://localhost:8080/api/health` | PASS — `UP`. |
| `GET /api/v1/occupations?page=0&size=2` và lịch sử cho ID 7 | PASS — 12 nghề tổng; lịch sử trả 13 bản ghi. Chỉ đọc. |
| `GET /api/v1/admin/stats` không token | PASS về bảo vệ — HTTP 401. |
| `git fetch origin main` / `git ls-remote` | BLOCKED bởi quyền `.git/FETCH_HEAD` / sandbox mạng; ref main đối chiếu riêng bằng GitHub GET cho SHA khớp local. |
| Browser/CUA | BLOCKED — runtime CUA timeout/reset; không có screenshot hoặc kiểm tra viewport/focus. |
| CRUD, role/status, mapping, LMI write trên DB | NOT RUN — không thao tác DB người dùng, chưa có DB dùng riêng và tài khoản test được xác nhận. |

## File thay đổi trong toàn bộ workspace

Thay đổi có từ checkpoint trước: các file Admin, helper preview/test, tài liệu
API/UC/architecture, 3 DevLog lịch sử và deliverables chưa theo dõi — chi tiết
giữ nguyên trong working tree.

Thay đổi tiếp tục ở checkpoint này:

- `frontend/src/layouts/AdminLayout.tsx`, `frontend/src/layouts/AdminLayout.module.css`
- `frontend/src/features/admin/Admin.module.css`, `AdminHome.tsx`, `TaxonomyPage.tsx`, `TaxonomyEditDialog.tsx`
- `frontend/src/features/occupations/services/occupationService.ts`
- `docs/api/api-contract.md`, `docs/architecture/system-architecture.md`, `docs/requirements/actors-and-use-cases.md`
- `docs/development/admin-redesign-progress.md`
- DevLog mới của hardening: `docs/devlogs/2026-12-18-admin-v2-functional-hardening.md`

## Bước tiếp theo

1. Mở app với ROLE_ADMIN test trên DB cô lập; xác minh Users, CRUD occupation/skill,
   mapping và LMI write/error/reload bằng bản build hiện tại.
2. So sánh A01–A05 với bộ HTML V2 ở 1440/768/390; kiểm tra bàn phím, focus,
   dialog dirty/pending, zoom 200% và reduced motion.
3. Nếu cần xếp hạng liên nghề hoặc completeness toàn danh mục, thống nhất và
   phê duyệt aggregate API trước; hiện tại ghi BLOCKED, không tạo mock.
4. Chỉ đánh dấu Admin sẵn sàng review khi có bằng chứng UI và persistence/RBAC
   trên môi trường test cô lập; không commit/push nếu chưa được yêu cầu.

---

## Cập nhật phiên hardening chức năng — 2026-12-18

- Tiếp tục trên nhánh `feature/admin-redesign`, HEAD gốc `324496b`; workspace vốn đã có sửa đổi chưa commit và `mp69-deliverables/`. Không ghi đè/hoàn tác các nội dung đó. Các thay đổi trong phiên này vẫn chưa commit.
- Backend thêm migration V7, heartbeat người dùng, số tài khoản tương tác trong cửa sổ 5 phút và nhật ký audit thành công cho mutation Admin được hỗ trợ. API chi tiết tại `docs/api/admin-observability.md`; chi tiết vùng LMI tại `docs/api/taxonomy.md`. Migration chưa chạy trên cơ sở dữ liệu người dùng.
- Overview dùng số liệu API, làm mới stats/activity/audit/LMI mỗi 30 giây khi trang hiện, tránh request chồng lấn và hủy request khi rời trang. UX-01..13 được theo dõi ở `docs/requirements/actors-and-use-cases.md`; trải nghiệm trình duyệt chưa được xác nhận trực quan.
- Đã bổ sung nút thu gọn sidebar; cập nhật state tab theo query để hỗ trợ lịch sử điều hướng; giữ tên/kích thước tệp sau khi đọc JSON LMI.
- Backend Maven suite trước hardening cuối: 279/279 PASS theo Surefire reports; lần chạy lại cuối bị BLOCKED do Maven Central không truy cập được và parent chưa có cache. Frontend production build PASS, TypeScript PASS, test API/preview 8/8 và model 30/30 PASS.
- Acceptance còn BLOCKED: trình duyệt/CUA chưa cung cấp ảnh/viewport/focus proof; chưa chạy CRUD/role/mapping/LMI write hoặc transaction rollback trên PostgreSQL cô lập. Admin chưa được xác nhận sẵn sàng nghiệm thu chính thức.

### Checklist trình duyệt cho lần acceptance

- [ ] So sánh A01–A06 với design contract tại viewport 1440, 768, 390 px và zoom 200%; kiểm tra hover/focus, không tràn ngang.
- [ ] Keyboard: sidebar resize/collapse, drawer mobile focus loop/Escape/focus restore, tab qua controls/dialog.
- [ ] Overview: xác nhận giờ lời chào quanh 10:59/11:00/13:59/14:00/17:59/18:00; dropdown nghề/vùng/khoảng thời gian; dữ liệu rỗng/lỗi; refresh 30 giây không nhân request; tab ẩn pause và hiện resume.
- [ ] Xác minh heartbeat chỉ sau tương tác thật trong tab visible; ngưỡng 60 giây và số tài khoản phân biệt trong 5 phút; không xem số đó là online sessions.
- [ ] Môi trường DB cô lập: role/status, taxonomy CRUD/mapping, LMI validate/preview/confirm/refresh; kiểm tra event cùng transaction, RBAC 401/403, audit filter/pagination và rollback khi ghi event lỗi.
- [ ] Kiểm tra tab Skills deep link và browser Back/Forward, breadcrumb/title, bảng/danh sách, trạng thái loading/error/empty.

### Hạng mục cần quyết định product

- Đề xuất retention cho `admin_audit_events` (hiện không có purge) và xác nhận semantics activity `5 phút`/throttle `60 giây`.
- Nếu muốn thống kê thị trường liên nghề/chất lượng toàn catalog trên Overview, phê duyệt contract read-only aggregate được đề xuất tại `docs/api/admin-observability.md` trước khi triển khai. Không suy ra từ trang phân trang.


## Tích hợp nhận diện Admin V2

Nhánh `feature/admin-redesign` tại `324496b`. Mẫu `CareerRec_Studio_V2_Branded_UI.html` có SHA-256 `19ac7cf856d220cd68f82bdf57395194401b141a784fc81e5bad1502f460bae7` và thay thế định hướng màu tím trước đây. Phiên này tích hợp  giao diện frontend trên checkpoint hiện hữu. Phần backend và migration V7 trong gói được kế thừa từ checkpoint.

| Màn hình | Tích hợp | Nguồn và luồng được giữ |
|---|---|---|
| A01 | Sáu thẻ xanh, bộ chọn chỉ số biểu đồ, lời chào đúng khung giờ | Stats, activity, audit và lịch sử LMI thật. Refresh theo chu kỳ 30 giây khi trang hiển thị. |
| A02–A03 | Tab theo URL, tiêu đề theo tab, nhận truy vấn nghề từ header | Bộ lọc, phân trang, sửa danh mục và ánh xạ kỹ năng. |
| A04 | Cùng token bảng, bộ lọc và hộp thoại | API người dùng, vai trò và trạng thái tài khoản. |
| A05 | Dải tiến độ, vùng thả tệp, trình soạn JSON và preview | Xác thực snapshot, xác nhận tường minh và một yêu cầu nhập. Tệp mới xóa nội dung cũ ngay khi chọn. |
| A06 | Cùng token bảng và bộ lọc | Audit từ API phân trang, ghi cùng giao dịch như checkpoint V7. |

## Xác minh

| Kiểm tra | Kết quả |
|---|---|
| `npm.cmd run build` trong frontend | PASS, Vite 5.4.21, 213 module. |
| `node node_modules/typescript/bin/tsc -b --pretty false` trong frontend | PASS. |
| `node --test tests/admin-api.test.cjs tests/admin-lmi-preview.test.cjs tests/w4-t5-model.test.cjs` với `W4_MODEL_PATH` trỏ đến model Admin | PASS 38/38. |
| `mvn -B -ntp -f backend/pom.xml test` | BLOCKED ở Spring Boot parent 3.3.4. Maven Central trả `Permission denied: getsockopt`. |
| Kiểm tra trực quan Admin có xác thực tại 1440/768/390 px và zoom 200% | BLOCKED, chưa có phiên Admin với backend kiểm thử đã xác nhận. |
| Migration V7, ghi DB, RBAC và rollback trên PostgreSQL cô lập | NOT RUN. |

## Nghiệm thu còn lại

Nghiệm thu tiếp theo gồm mở A01–A06 tại 1440/768/390 px và zoom 200%, kiểm tra header khi cuộn qua 66/22 px, phím Escape và trả focus, drawer mobile, rail kéo qua 168/200 px, reduced motion, truy vấn theo URL và nút Back/Forward. Kiểm tra đổi nghề và vùng liên tiếp, refresh 30 giây khi ẩn/hiện tab, và tệp lỗi hoặc đọc chậm. Sau đó chạy backend và kiểm tra RBAC, Flyway, CRUD, audit rollback trên PostgreSQL cô lập.

Bảng xếp hạng và chất lượng toàn danh mục còn chờ hợp đồng API tổng hợp. Retention audit và chính sách cửa sổ hoạt động vẫn cần chủ sản phẩm chốt. Kiểm tra hồi quy frontend hiện có chưa bao phủ các tương tác header, lời chào và cuộc đua bộ lọc bằng bài kiểm thử tự động. Chưa đủ bằng chứng để xác nhận sẵn sàng PR.


## Ổn định Admin V2 — 2026-12-18

Nhánh `feature/admin-redesign`, HEAD `324496b`.

- Danh mục lấy loại thực thể từ URL. Kết quả gắn với lần điều hướng, loại, truy vấn, trang và lượt tải lại. Hủy yêu cầu cũ khi phạm vi đổi. Hộp thoại lưu loại và hàng đã chọn, nên ID trùng giữa hai danh mục vẫn gọi đúng endpoint.
- Tổng quan chỉ tải lịch sử khi nghề và vùng khớp danh sách vùng đã tải. Hiển thị riêng trạng thái tải vùng, danh sách rỗng và lỗi có nút thử lại. Lỗi audit và số tài khoản tương tác hiển thị độc lập. Mốc làm mới gắn với lần tải KPI thành công.
- Sidebar dùng khóa SVG có kiểu TypeScript cho các biểu tượng điều hướng, tìm kiếm, thu gọn, mở rộng và đăng xuất.
- API, schema và migration V7 tiếp tục theo hợp đồng checkpoint. Activity đếm một marker trên mỗi tài khoản enabled có tương tác trong 5 phút. Backend giới hạn cập nhật 60 giây trên cùng tài khoản. Audit SUCCESS ghi trong cùng giao dịch với thao tác quản trị. Các đặc tính này cần xác nhận trên PostgreSQL cô lập.

| Kiểm tra | Kết quả |
|---|---|
| Build production và TypeScript qua `npm.cmd run build` | PASS. |
| `node --test tests/admin-api.test.cjs tests/admin-lmi-preview.test.cjs tests/w4-t5-model.test.cjs tests/admin-read-scope.test.cjs` với `W4_MODEL_PATH` trỏ đến model Admin | PASS 41/41, gồm 3 ca mới. |
| `mvn -o -B -ntp -f backend/pom.xml test` | BLOCKED. Spring Boot parent 3.3.4 chưa có trong cache. Phiên trước Maven Central trả Permission denied. |
| `docker info --format '{{.ServerVersion}}'` | BLOCKED. Thiếu named pipe `docker_engine`. |
| PostgreSQL mới và nâng cấp, RBAC, CRUD, rollback | NOT RUN. |
| Trình duyệt React có xác thực và ảnh nghiệm thu | BLOCKED. Chưa có backend cô lập chạy được. Môi trường Edge đã lỗi ở checkpoint trước. |
| `git diff --check` toàn working tree | FAIL do hai dòng trống cuối tệp có sẵn trong `LmiServiceTest.java` và `AdminTaxonomyServiceTest.java`. |

Điểm tiếp tục là dựng PostgreSQL cô lập khi Docker daemon khả dụng và nghiệm thu các bước trong NEXT_STEPS.md của gói review.


## Bộ chọn nghề Tổng quan — 2026-12-18

Nhánh `feature/admin-redesign`, HEAD `324496b`.

Tổng quan dùng combobox nghề tái sử dụng với tìm kiếm phân trang, phím mũi tên, Enter và Escape. Nghề đang xem được giữ khi duyệt kết quả mới. Hiển thị riêng trạng thái tải, rỗng và lỗi có thể thử lại. API danh mục bổ sung so khớp mã nghề ở cả truy vấn dữ liệu và truy vấn đếm. Không có migration mới.

Tên tiếng Việt và tiếng Anh được tìm theo nội dung thực tế của trường tên hoặc mô tả. Hỗ trợ bí danh tiếng Anh độc lập cần dữ liệu và hợp đồng được duyệt. Các sửa lỗi danh mục, vùng, audit và biểu tượng từ phiên ổn định trước đã có ở working tree.

| Kiểm tra | Kết quả |
|---|---|
| `node node_modules/typescript/bin/tsc -b --pretty false` | PASS |
| `npm.cmd run build` | PASS, 215 module |
| `node --test tests/admin-api.test.cjs tests/admin-lmi-preview.test.cjs tests/w4-t5-model.test.cjs tests/admin-read-scope.test.cjs` với `W4_MODEL_PATH` trỏ đến model Admin | PASS 41/41 |
| `mvn -o -B -ntp -f backend/pom.xml test` | BLOCKED, Spring Boot parent 3.3.4 chưa có trong cache |
| `docker info --format '{{.ServerVersion}}'` | BLOCKED, thiếu pipe `docker_engine` |
| PostgreSQL V7, RBAC, ghi DB, rollback và lưu bền | NOT RUN |
| Trình duyệt có xác thực, ảnh và bàn phím | BLOCKED, chưa có môi trường backend cô lập để nghiệm thu |
| `git diff --check` | FAIL ở hai dòng trống cuối file test kế thừa trong LmiServiceTest.java và AdminTaxonomyServiceTest.java |

Tiếp tục từ truy vấn mã nghề trên PostgreSQL và kiểm tra bộ chọn bằng bàn phím trong React.


## Nghiệm thu runtime — 2026-12-18

Nhánh `feature/admin-redesign`, HEAD `324496b`. Tiếp tục từ kết quả bộ chọn nghề. Docker và Maven hoạt động ngoài sandbox.

- Sửa lỗi PostgreSQL `42P18` ở truy vấn audit khi bỏ trống bộ lọc thời gian bằng cách khai báo kiểu Instant cho phép so sánh null. Hợp đồng API và V7 giữ nguyên.
- Bộ chọn nghề chờ kết thúc ghép chữ trước khi tìm, bỏ qua phím chọn trong lúc ghép, và đóng khi bấm ngoài. Hai ca hồi quy kiểm tra handler của component.
- Compose kiểm thử biên dịch frontend trỏ đến API cô lập cổng 18080, sửa lỗi cấu hình bundle dùng cổng mặc định 8080. Xóa hai dòng trống cuối tệp test Java theo yêu cầu.
- Truy vấn tìm nghề dùng chung qua TaxonomyService và TaxonomyController. Kiểm thử API thật xác nhận từ khóa Việt/Anh trong dữ liệu, mã một phần và đầy đủ, ba trang có số lượng nhất quán.

| Kiểm tra | Kết quả phiên hiện tại |
|---|---|
| `mvn -B -ntp -f backend/pom.xml test` | PASS 279/279 trước sửa truy vấn audit. |
| `mvn -B -ntp -f backend/pom.xml -Dtest=AdminAuditServiceTest,AdminAuditControllerTest test` | PASS 5/5 sau sửa. |
| Frontend production, TypeScript và hồi quy Admin | PASS 43/43, gồm hai ca mới. Build npm và build Docker thành công. |
| PostgreSQL sạch / nâng cấp | PASS V7 trên DB mới và V6 lên V7. Fixture nâng cấp giữ 12 nghề và health OK. |
| API cô lập | PASS đăng nhập Admin, từ chối 401 và 403, lọc người dùng, khóa/mở, đổi quyền và chặn tự thao tác, CRUD nghề/kỹ năng, mapping và cascade, LMI invalid/insert/update/vùng, activity xác thực và đếm duy nhất, audit actor/action/kết quả/phân trang/thứ tự, rollback khi ép lỗi ghi audit, đọc lại sau thao tác. |
| Trình duyệt | PASS một phần. Tổng quan React có đăng nhập, ArrowDown/Enter và kiểm tra tràn ngang tại 1440 px, 390 px, 768 px. |
| `git diff --check` | PASS. Git còn cảnh báo chuẩn hóa LF/CRLF. |

Điểm tiếp tục là checklist trình duyệt và các tình huống mạng trong NEXT_STEPS.md của gói runtime.


## Tinh chỉnh và nghiệm thu cuối — 2026-12-18

Nhánh `feature/admin-redesign`, HEAD `324496b`. Bố cục Tổng quan dùng ba cột KPI khi đủ rộng, hai cột trên mobile. Ngăn kéo thay sidebar cố định ở mức 960 px trở xuống. Biểu đồ và khối phụ xếp dọc khi nội dung rộng tối đa 900 px. Tài khoản tương tác gần đây nằm trong khối phụ. Bản thay đổi giữ API, schema, logic nghiệp vụ và mặc định Docker production.

Đã kiểm tra project `se214rt1944`, network `se214rt1944_default`, volume `se214rt1944_postgres_data`, DB `se214_runtime_acceptance`, PostgreSQL chỉ dùng cổng nội bộ và cổng loopback 13000/18080 trước khi chạy smoke có ghi. Quá trình chạy lại kiểm tra cùng DB với API bằng nhãn Compose và URL JDBC.

| Hạng mục | Trạng thái và quan sát |
|---|---|
| Maven `mvn -B -ntp -f backend/pom.xml test` | PASS 279/279 mã hiện tại. |
| TypeScript, build production qua Compose, hồi quy Admin | PASS, 43/43. Hai ca combobox là kiểm thử handler. |
| PostgreSQL và API | PASS trên DB V7 kế thừa. Admin, 401/403, CRUD, self guard, mapping/cascade, tìm nghề Việt/Anh/mã và số trang, LMI dữ liệu lỗi/insert/update, activity hai heartbeat cùng tài khoản đếm một lần, audit 4 tổ hợp thời gian, phân trang, thứ tự, rollback do lỗi ghi audit. |
| Migration V6 → V7 | NOT RUN phiên này. PASS ở checkpoint 2040. |
| Trình duyệt | PASS trong phạm vi sáu tuyến và hộp thoại Mapping tại 1440/768/390 px, cấu trúc KPI và cột biểu đồ; Escape và trả focus drawer, Esc cho Mapping, giảm chuyển động, kéo thu gọn rail, lưu sau reload, mở bằng phím, Back/Forward tab, logout và chặn tuyến bảo vệ. Ảnh React trong ZIP. NOT RUN zoom 200% thật và các luồng ghi UI ngoài LMI. |
| LMI qua trình duyệt và PostgreSQL | PASS mất hiệu lực bản xem trước khi sửa JSON, một POST khi bấm kép, giả lập timeout ở request chưa ghi, retry do người kiểm thử xác nhận, giả lập mất phản hồi sau commit có dữ liệu và không tự retry, dữ liệu còn sau reload. |
| Hết phiên và activity sau restart | PASS JWT fixture hết hạn từ chối 401 với Admin và heartbeat. Restart backend cô lập giữ marker mới, dọn marker cũ. |
| `git diff --check` | PASS. |
| Release | Chưa sẵn sàng merge. |

Tiếp tục từ checklist NEXT_STEPS.md của gói final-acceptance.


## Chuẩn bị release candidate — 2026-12-18

Nhánh `feature/admin-redesign`, HEAD và remote `main` cùng `324496bd69a6d95dc19fdb32c51d5750851f4c37` theo `git ls-remote`. Tập thay đổi vẫn nằm trong working tree. V7 không đụng số migration trên revision main đã kiểm tra. API và dữ liệu audit gốc giữ nguyên.

- Audit tìm theo nhãn người thực hiện đã lưu. Từ ngày lấy đầu ngày địa phương, đến ngày lấy đầu ngày kế tiếp loại trừ, gửi UTC. Từ chối khoảng đảo. Dữ liệu cũ cùng bộ lọc có nhãn riêng khi tải lại lỗi; lỗi và dữ liệu rỗng có trạng thái riêng.
- Việt hóa trạng thái truy cập, mô tả đổi vai trò và yêu cầu bắt buộc của ánh xạ ngay ở lớp trình bày. Phân biệt tài khoản được phép truy cập với tài khoản tương tác trong năm phút.
- Auth đồng bộ trạng thái qua sự kiện storage giữa các tab. Giữ hợp đồng JWT, hủy phiên và giới hạn activity hiện có.
- Kiểm thử ghi chỉ dùng Compose `se214rt1944`, DB `se214_runtime_acceptance`, volume `se214rt1944_postgres_data`, cổng loopback 13000 và 18080 đã đối chiếu.

| Hạng mục | Kết quả |
|---|---|
| Maven đầy đủ `mvn -B -ntp -f backend/pom.xml test` | PASS 279/279. |
| TypeScript, build production và hồi quy Admin | PASS. `node node_modules/typescript/bin/tsc -b --pretty false`, `npm.cmd run build` với VITE_API_BASE_URL trỏ cổng 18080, 47/47 test Node. Build cuối dùng dependency cục bộ vì Docker Hub trả TLS handshake timeout; bundle được đưa vào frontend cô lập đã xác minh. Bốn ca mới bao phủ biên ngày, đổi giờ, khoảng đảo và formatter. |
| API/PostgreSQL | PASS theo script cô lập. RBAC, CRUD, mapping, LMI, activity, các mốc thời gian audit và rollback. Không chạy lại migration V6 vì backend/migration không đổi. |
| Trình duyệt phiên này | PASS người dùng khóa/mở, đổi vai trò hai chiều, chặn thao tác trên bản thân, hủy và reload; CRUD nghề và kỹ năng; gán/sửa/gỡ ánh xạ; audit trên UI và DB; file picker hợp lệ/lỗi, thay/xóa/chọn lại, xác nhận và hủy; logout ở hai tab. Kiểm thử qua React, ghi vào DB fixture và đối chiếu bản ghi. Có ảnh preview mới và chín ảnh checkpoint. |
| Trình duyệt kế thừa | PASS giới hạn 1440/768/390, chín ảnh thật gói final-acceptance. Bằng chứng được đóng kèm và ghi rõ thời điểm. |
| Zoom 200% thật | BLOCKED trong chế độ Edge headless được dùng. |
| Hiển thị tab và chu kỳ đọc | PASS tab thật ẩn 32,5 giây không poll hoặc gửi heartbeat. Hiện lại tải thống kê một lần, không tạo heartbeat. |
| Backend mất kết nối giữa phiên, 401 trong thao tác UI và feedback pending khi giữ mạng chậm | NOT RUN trọn ca phiên này. |
| Git | PASS `git diff --check`, chỉ cảnh báo xuống dòng. Manifest gồm cả file untracked. |

Tiếp tục từ checklist NEXT_STEPS.md trong gói RC. Chưa đủ cổng nghiệm thu để merge.

## Comprehensive — bước MAN-UX-01, 2026-12-18

Đã đọc prompt đính kèm mới. MAN-UX-01 hoàn tất mã thẻ tài khoản tương phản, avatar theo tên thật, nhãn vai trò, tooltip tên và bố cục rail/drawer. PASS TypeScript, production build 215 modules, 47/47 hồi quy và diff check. Remote main vẫn 324496b. NOT RUN browser cho thay đổi mới; không công bố nghiệm thu thị giác. Không thay backend/API/schema và không thao tác DB.

MAN-UX-02 đến 08 và ADM-GAP-01 đến 07 chưa hoàn thành theo prompt comprehensive. Tiếp tục activity feed responsive rồi dropdown/Settings. Prompt mới đã duyệt hướng aggregate data-quality; không tiếp tục xem toàn bộ analytics là chưa được duyệt như checkpoint cũ. Vẫn phải kiểm tra tương thích module recommendation, UC06 và UC08. Chi tiết: `docs/devlogs/2026-12-18-admin-v2-sidebar-account.md`. Chưa đủ điều kiện merge.

## Gộp các nhóm UX — 2026-12-19

Nền làm việc là `812146d` trên `feature/admin-redesign`, đã có Draft PR #35. Phiên này triển khai MAN-UX-02 đến 08 và điều hướng ADM-GAP-01. Bảng Audit và Dashboard dùng chung cách trình bày sự kiện. Chi tiết Audit hiển thị dữ liệu lưu trong sự kiện. Settings chứa thông tin tài khoản chỉ đọc và tùy chọn sidebar, mật độ bảng, chuyển động và tần suất làm mới trong trình duyệt theo ID tài khoản. Luồng thay đổi mật khẩu và sửa hồ sơ Admin chưa có API tương ứng.

ADM-GAP-02 có lịch sử nhập từ các sự kiện `LMI_BATCH_IMPORTED`. Danh sách LMI tổng thể có tìm kiếm và phân trang phía máy chủ vẫn còn thiếu. Sửa lỗi PostgreSQL 42883 khi đọc audit không lọc actor. Không đổi hợp đồng API hoặc migration. Tiếp tục từ danh sách LMI, sau đó aggregate chất lượng và phân tích trước khi phối hợp UC06/UC08 và nghiệm thu luồng gợi ý.

Đối chiếu bằng chứng và checklist tại [DevLog UX nhóm liên quan](../devlogs/2026-12-19-admin-v2-consolidated-ux.md). Các thay đổi phiên này đang ở working tree.

PASS build frontend và TypeScript, 50/50 test Node, Maven package 279/279, diff check. PASS phạm vi browser và DB cô lập tại 1440/1366/768/390 px theo DevLog. BLOCKED zoom 200% thật trong Edge headless. NOT RUN tạo lại hay nâng cấp DB bằng migration trong phiên này.

## Chức năng và minh chứng báo cáo — 2026-12-19

ADM-GAP-02 có danh sách LMI phân trang/lọc server và chi tiết. ADM-GAP-03 có màn hình Chất lượng dữ liệu, thống kê toàn danh mục và các mục cần khắc phục. ADM-GAP-04 có xếp hạng LMI cùng vùng/ngày và phân tích kết quả gợi ý đứng đầu. ADM-GAP-07 đã nghiệm thu Admin → dữ liệu → ứng viên gợi ý/skill-gap trên API và React.

ADM-GAP-05 đã rà soát công thức UC06. Thay đổi trọng số toàn hệ thống cần hợp đồng được nhóm phụ trách gợi ý xác nhận. ADM-GAP-06 dùng liveness thật; hệ thống chưa cung cấp API giám sát job/nhật ký lỗi. Audit có ảnh chụp danh tính và giá trị của sự kiện mới. Lịch sử cũ giữ nguyên.

PASS build production và TypeScript, 53/53 Node, Maven 279/279 trước bước chỉnh ưu tiên handler, 51/51 nhóm backend tập trung, build và HTTP 400 trên bản cuối. PASS browser, PostgreSQL và các ca làm mới/mất phản hồi/mất hiệu lực phiên trong phạm vi [DevLog chức năng](../devlogs/2026-12-19-admin-v2-functional-evidence.md). Bảng màn hình, sơ đồ route, ca sử dụng và ảnh tham chiếu nằm ở [minh chứng mục 3.4](admin-studio-v2-report-evidence.md).

PASS zoom 200% thật trên danh sách và hộp thoại chi tiết LMI. NOT RUN zoom toàn bộ màn hình Admin và chờ JWT hết hạn tự nhiên trong UI. Tập thay đổi mới đang ở working tree.

## Tích hợp và bàn giao PR — 2026-12-19

Local `feature/admin-redesign` bắt đầu tại `812146d` và trùng `origin/feature/admin-redesign`; `origin/main` vẫn `324496b`, là merge-base. Fetch thành công, không có commit remote cần nhập và không phát sinh conflict. `mp69-deliverables/` được giữ nguyên, không stage.

Phần làm việc trước khi commit hoàn tất các API danh sách LMI/phân trang, quality aggregates và recommendation analytics; giao diện LMI, chất lượng, dashboard, audit, Settings và phản hồi thao tác; bổ sung thông tin đối tượng/trước-sau cho audit mới. Chi tiết endpoint và giới hạn UC06/UC08 ở [API analytics](../api/admin-insights.md), [API LMI](../api/lmi.md), [minh chứng mục 3.4](admin-studio-v2-report-evidence.md) và hai DevLog ngày 19/12.

| Cổng chạy trong phiên bàn giao | Kết quả |
|---|---|
| `mvn.cmd -B -ntp -f backend/pom.xml test` ngoài sandbox | PASS 279/279. Lệnh trong sandbox bị chặn tải Maven parent POM; không thay đổi cấu hình. |
| `npm.cmd run build` ngoài sandbox | PASS TypeScript và Vite, 226 mô-đun. Lệnh trong sandbox bị giới hạn truy cập thư mục cha của esbuild. |
| `node scripts/test-w4-t5.cjs` và `node --test tests/admin-*.test.cjs` | PASS tổng 53/53 (30 + 23). Lệnh glob toàn bộ test CJS trước đó không thiết lập `W4_MODEL_PATH`; harness đúng của repository đã chạy thành công. |
| `git diff --check` | PASS. Có cảnh báo chuyển LF/CRLF trên `AdminAuditRepository.java`, không có lỗi whitespace. |
| Browser/API/PostgreSQL | Tham chiếu bằng chứng phiên chức năng ở [DevLog chức năng](../devlogs/2026-12-19-admin-v2-functional-evidence.md): PASS các ca được liệt kê tại đó. Không chạy lại trong bước commit. JWT hết hạn tự nhiên trong UI vẫn NOT RUN. |
| Fetch/PR | PASS fetch; PR #35 đúng base/head, mở và không conflict. CI của `6252cd4` phát hiện Admin coverage 79%; sau test bổ sung, CI của `e21e10d` và `d957009` PASS cả backend (gồm PostgreSQL IT/coverage), frontend và Docker API integration. PR #35 hiện Ready for Review, merge state CLEAN, không merge. |

Các commit bàn giao chia theo backend/API, frontend và tài liệu/kiểm thử; commit này ghi nhận trạng thái sau khi cập nhật GitHub. Đã push lên `origin/feature/admin-redesign` và cập nhật [PR #35](https://github.com/CNPM-Chuyen-Sau-SE214-R11-HK1-2026/Skill--and-Labor-Market-Demand-Based-Career-Recommendation-System/pull/35). CI của `6252cd4` phát hiện package Admin coverage 79% dưới ngưỡng 80%; đã bổ sung test analytics/parameter advice, không hạ gate. CI của `e21e10d` và `d957009` PASS toàn bộ checks. PR #35 đã chuyển Ready for Review với merge state CLEAN; không merge. Các mục chưa có contract/approval — trọng số thuật toán toàn hệ thống, giám sát job/lỗi và chính sách lưu audit — tiếp tục là follow-up; không được mô tả là đã triển khai.

Sau khi thêm 5 test backend tập trung, focused test PASS 5/5; full unit `clean verify` chạy 284/284 test thành công và báo coverage package Admin 94,5%. Lệnh verify không bật `postgres-it` nên dừng ở profile coverage khác (66%/80%), không phải Admin coverage. CI `-Ppostgres-it clean verify` trên `e21e10d` và CI đầy đủ trên `d957009` xác nhận các gates đều PASS. PR đã chuyển Ready for Review; đợi review của thành viên khác.

## PR #35 — xử lý review và hardening bổ sung, 2026-12-19

HEAD nền `f11fc23`, branch `feature/admin-redesign`, `origin/main=324496b`; `mp69-deliverables/` vẫn untracked và được giữ nguyên. PR #35 mở, head/base đúng, merge state `CLEAN`, reviewDecision `CHANGES_REQUESTED`; 3 CI checks PASS tại head cũ `f11fc23`. Nhận xét hiện hành được lập bảng tại [ma trận remediation PR #35](pr-35-review-remediation-matrix.md).

Đã sửa HTTP 400 sai định dạng Audit filter; phân biệt 400/404 và truy vấn DISTINCT cho vùng LMI; mở rộng CI chạy mọi `admin-*.test.cjs`; sửa mojibake UTF-8 và BOM; giữ focus nút combobox; sửa Dashboard khi khởi chạy/hiện lại tab với refresh tắt; bỏ refetch danh sách khi mở/đóng dialog; dùng health URL tuyệt đối; thêm defense-in-depth RBAC và MockMvc cho Activity; đồng bộ tài liệu Admin/API/route và taxonomy; reset heartbeat theo user; tìm audit actor không xem `%`/`_` là wildcard; gộp tiến độ LMI; fallback nhãn kỹ năng mới; gom cập nhật resize preference và debounce ghi localStorage; tách scheduler cleanup có property và dùng đồng hồ DB. Không đổi API response entity sang DTO để giữ nguyên hợp đồng.

Kiểm tra trong phiên: production build frontend ngoài sandbox PASS (226 modules); Admin Node regression 28/28 PASS; W4 harness 30/30 PASS; focused Maven 40/40 PASS; full Maven `mvn.cmd -B -ntp -f backend/pom.xml test` PASS 289/289. `docker info` BLOCKED do quyền named pipe; PostgreSQL profile chưa chạy. Browser nghiệm thu tương tác mới NOT RUN. Các checks GitHub trước thay đổi chỉ là lịch sử, chờ CI mới sau push.

### Bàn giao PR #35 — remediation review (2026-12-19)

- Commit remediation: `bf0bd56000c685eaef53be0897c50ab86bdcd6c9` (`fix(admin): address PR #35 review findings`); đã push lên `origin/feature/admin-redesign`.
- PR #35 được cập nhật, vẫn mở và Ready (không Draft); review hiện còn `CHANGES_REQUESTED`, không yêu cầu review lại tự động và không merge.
- GitHub CI tại commit này: Frontend PASS; Backend Unit Tests/PostgreSQL IT và Docker API Integration đang chạy tại lần ghi checkpoint này.
- Phiên hiện tại: Maven 289/289 PASS; frontend tests 28/28 + W4/T5 30/30 PASS; TypeScript/Vite PASS; diff check PASS. Docker/PostgreSQL IT cục bộ BLOCKED do quyền named pipe; browser interaction mới NOT RUN.
- Working tree giữ nguyên `mp69-deliverables/` ở trạng thái untracked, không thuộc commit.
- Bước tiếp theo: chờ CI của PR hoàn tất; reviewer cần đánh giá lại findings sau commit remediation.
