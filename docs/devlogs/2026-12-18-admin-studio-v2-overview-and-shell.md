# DevLog — Tiếp tục Admin Studio V2: shell và tổng quan

* **Mã tác vụ:** `admin-studio-v2-overview-and-shell`
* **Người thực hiện:** Codex
* **Ngày:** 2026-12-18
* **Nhánh Git:** `feature/admin-redesign`
* **HEAD/base local:** `324496bd69a6d95dc19fdb32c51d5750851f4c37`

## 1. Mục tiêu (Objective)

Tiếp tục checkpoint Admin hiện có theo bộ CareerRec Studio V2 đã được nhóm
duyệt, giữ nguyên logic nghiệp vụ/API và hoàn thiện một lát dọc thực tế gồm shell,
tổng quan dữ liệu và trạng thái bàn giao có bằng chứng.

## 2. Thay đổi thực tế (Changes)

* Đọc handoff đầy đủ và ba tài liệu thiết kế trong
  `SE214_Admin_Studio_V2_Agent_Handoff.zip`. V2 là hướng hình ảnh được nhóm
  duyệt và thay palette prototype V1 cho Admin; không thay router, AuthContext,
  Axios, candidate design tokens hay recommendation engine.
* Chuyển Admin shell sang sidebar lavender 236px, màu ink/accent V2 và nền
  workspace sáng. Drawer mobile không còn nhận focus bàn phím khi đóng; Escape
  và backdrop đóng drawer, hỗ trợ focus điều hướng.
* Làm lại Tổng quan với sáu thống kê thực từ API, bộ lọc nghề/vùng/khoảng thời
  gian cho lịch sử LMI, biểu đồ điểm nhu cầu cùng bảng giá trị/ngày/vùng và rail
  truy cập công cụ. Dữ liệu null không được đổi thành 0; vùng trống không nối
  các chuỗi trên cùng biểu đồ. Danh sách nghề có thể rỗng, loading hoặc lỗi.
* Dùng endpoint lịch sử hiện hữu với tham số `region`; không thêm API hoặc fan-out
  yêu cầu nhiều chuỗi. Tổng hợp xếp hạng liên nghề/cơ cấu toàn danh mục hiện
  không có hợp đồng và được hiển thị như giới hạn.
* Điều chỉnh nhãn trường lương trong form để không tự khẳng định VND/chu kỳ.
  Hộp xác nhận xóa taxonomy nêu rõ các quan hệ bị xóa theo FK cascade hiện tại
  (LMI, recommendation logs, saved occupations hoặc các liên kết kỹ năng hồ sơ),
  theo đúng schema/backend thay vì báo sai rằng máy chủ sẽ từ chối.
* Cập nhật tài liệu API, UC, kiến trúc và checkpoint theo trạng thái thật. Các
  DevLog lịch sử và `mp69-deliverables/` có sẵn được giữ nguyên.

## 3. Khu vực bị ảnh hưởng (Affected Areas)

* `frontend/src/layouts/AdminLayout.tsx`
* `frontend/src/layouts/AdminLayout.module.css`
* `frontend/src/features/admin/Admin.module.css`
* `frontend/src/features/admin/AdminHome.tsx`
* `frontend/src/features/admin/TaxonomyPage.tsx`
* `frontend/src/features/admin/TaxonomyEditDialog.tsx`
* `frontend/src/features/occupations/services/occupationService.ts`
* `docs/api/api-contract.md`
* `docs/architecture/system-architecture.md`
* `docs/requirements/actors-and-use-cases.md`
* `docs/development/admin-redesign-progress.md`
* `docs/devlogs/2026-12-18-admin-studio-v2-overview-and-shell.md`

## 4. Quyết định kỹ thuật quan trọng (Decisions & Rationale)

* Giữ theme V2 trong `.adminWrapper` để style và token candidate không bị ảnh
  hưởng.
* Dùng `GET /admin/stats`, `GET /occupations` và
  `GET /occupations/{id}/lmi-history` đã tồn tại. Bảng hiển thị cả `demandScore`
  trên thang 0–100 và `openJobPostingsCount` như số đếm riêng.
* Bộ lọc khoảng ngày chạy trên chuỗi trả về; bộ lọc vùng đi qua query backend.
  Chỉ vẽ một vùng tại một thời điểm để không ghép các series khác nhau.
* Không thêm aggregate API/DB/migration khi chưa chốt contract. Không thử thao
  tác ghi trên DB người dùng vì chưa có môi trường và tài khoản test cô lập.
* Git fetch thông thường không ghi được `.git/FETCH_HEAD`; `git ls-remote` bị
  chặn mạng sandbox. GitHub connector GET xác nhận ref `main` đang ở cùng SHA
  local; không pull/merge hoặc sửa lịch sử.

## 5. Kiểm tra & xác thực (Validation Performed)

| Lệnh / thao tác | Kết quả thực tế | Ghi chú |
|---|---|---|
| `npm.cmd run build` | PASS — TypeScript và Vite 5.4.21, 210 modules | Lần chạy sandbox đầu bị Access denied khi esbuild đọc thư mục cha; build thành công sau khi cho phép tiến trình ngoài sandbox. |
| `node node_modules/typescript/bin/tsc -b --pretty false` | PASS, exit 0 | Kiểm tra TypeScript riêng. |
| `node --test tests/admin-api.test.cjs tests/admin-lmi-preview.test.cjs` | PASS, 8/8 | Kiểm tra adapter Users/LMI và parser/preview hiện có. |
| `mvn -B -ntp -f backend/pom.xml -Dtest=AdminServiceTest '-Djacoco.skip=true' test` | PASS, 22/22 | Chạy unit tests Admin; bỏ JaCoCo agent. |
| `git diff --check` | PASS | Cảnh báo Git có thể chuẩn hóa LF/CRLF trên Windows. |
| Backend runtime chỉ đọc | PASS | Health `UP`; danh mục 12 nghề; history nghề ID 7 có 13 dòng; request anonymous `/admin/stats` trả 401. |
| Browser/viewport/keyboard | BLOCKED | CUA timeout/reset; chưa có ảnh chụp hoặc nghiệm thu visual. |
| CRUD, thao tác role, mapping và import ghi dữ liệu | NOT RUN | Không ghi lên DB runtime hiện hữu; cần DB và tài khoản test cô lập. |

## 6. Công việc tồn đọng & Bước tiếp theo (Outstanding Work)

* [ ] Chạy các luồng ghi/error/persistence/RBAC bằng tài khoản thử trên database
  cô lập; sau khi ghi cần reload và xác nhận kết quả thật.
* [ ] So sánh A01–A05 với design reference ở 1440/768/390px và kiểm tra
  keyboard/focus/dirty/pending/zoom 200%/reduced motion trên browser.
* [ ] Aggregate xếp hạng nhu cầu và chất lượng/cơ cấu danh mục cần endpoint
  thống nhất riêng; hiện chưa thay đổi API backend.
* [ ] Không đánh dấu toàn Admin đã nghiệm thu hoặc sẵn sàng merge đến khi các
  kiểm tra browser và persistence/RBAC trên môi trường riêng hoàn tất.
