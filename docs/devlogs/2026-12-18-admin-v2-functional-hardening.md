# DevLog: Hardening chức năng Admin Studio V2

* **Mã tác vụ / Task ID:** `admin-v2-functional-hardening`
* **Người thực hiện / Agent:** Codex
* **Ngày thực hiện (Date):** 2026-12-18
* **Nhánh Git (Branch):** `feature/admin-redesign`

---

## 1. Mục tiêu (Objective)

Tiếp nối checkpoint Admin Studio V2 theo phản hồi UX-01..UX-13, hoàn thiện dữ liệu Overview, quan sát tương tác thật, audit trail, điều hướng responsive và khả năng bàn giao có bằng chứng.

---

## 2. Thay đổi thực tế (Changes)

* **Mã nguồn:**
  * Thêm migration V7 với activity marker và bảng audit; API heartbeat/admin-summary và audit read-only; ghi audit cùng transaction cho các mutation Admin, gồm tài khoản, taxonomy/mapping và nhập LMI.
  * Thêm observer gửi heartbeat sau tương tác khi tab hiển thị, giới hạn 60 giây; Overview làm mới dữ liệu thật 30 giây, khóa request, dừng khi tab ẩn và hủy khi tháo trang.
  * Bổ sung trang audit, preview trên Overview, vùng LMI từ API, điều hướng title/breadcrumb theo route, nút thu gọn sidebar, Back/Forward cho tab taxonomy và thông tin file LMI sau khi đọc.
  * Bộ lọc audit sai trả `400 INVALID_PARAMETER`.
* **Tài liệu chuẩn:** cập nhật ma trận UX, hợp đồng API, kiến trúc, ADR-0012, checkpoint và checklist acceptance trình duyệt/DB cô lập.
* **Không đổi:** recommendation engine, xác thực/phân quyền hiện có, các API mutation nghiệp vụ ngoài bổ sung audit, validation/preview LMI và dữ liệu người dùng.

---

## 3. Khu vực bị ảnh hưởng (Affected Areas)

* `backend/src/main/java/com/cnpm/careerrecommendation/module/admin/activity/`
* `backend/src/main/java/com/cnpm/careerrecommendation/module/admin/audit/`
* `backend/src/main/resources/db/migration/V7__admin_activity_and_audit.sql`
* `backend/src/main/java/com/cnpm/careerrecommendation/module/{admin,lmi,taxonomy}/`
* `backend/src/test/java/com/cnpm/careerrecommendation/module/admin/`
* `frontend/src/features/admin/`, `frontend/src/layouts/AdminLayout*`, `frontend/src/routes/index.tsx`
* `docs/api/admin-observability.md`, `docs/api/taxonomy.md`, `docs/api/api-contract.md`
* `docs/architecture/ADR-0012-admin-activity-audit.md`, `docs/architecture/system-architecture.md`
* `docs/requirements/actors-and-use-cases.md`, `docs/development/admin-redesign-progress.md`

---

## 4. Quyết định kỹ thuật quan trọng (Decisions & Rationale)

* Activity là marker tương tác gần đây cho tài khoản, throttle 60 giây, distinct count trong cửa sổ 5 phút, cleanup marker quá 15 phút; không tuyên bố là phiên online.
* Chỉ audit các mutation thành công đã hỗ trợ. Ghi event và dữ liệu nghiệp vụ cùng transaction; lỗi flush làm transaction thất bại. Audit là append-only ở tầng ứng dụng, hiện chưa có retention.
* Aggregate xếp hạng nhiều nghề/chất lượng toàn danh mục chưa được triển khai do cần semantics snapshot/region/null và hợp đồng RBAC. Đề xuất API được ghi trong `docs/api/admin-observability.md`, cần owner phê duyệt.
* ADR: `docs/architecture/ADR-0012-admin-activity-audit.md`.

---

## 5. Kiểm tra & Xác thực (Validation Performed)

| Lệnh / Thao tác kiểm tra | Mục đích | Kết quả | Ghi chú |
|---|---|---|---|
| `npm.cmd run build` | Bundle production | PASS | Vite 5.4.21, 213 modules. |
| `node node_modules/typescript/bin/tsc -b --pretty false` | TypeScript | PASS | Exit 0. |
| `node --test tests/admin-api.test.cjs tests/admin-lmi-preview.test.cjs` | API/preview | PASS | 8/8. |
| `node --test tests/w4-t5-model.test.cjs` | Regression model | PASS | 30/30. |
| Backend Surefire reports có sẵn | Backend regression | PASS | 279 test, 0 failure/error từ lần chạy trước hardening cuối. |
| `mvn -B -ntp -f backend/pom.xml '-Djacoco.skip=true' test` | Chạy lại backend hiện tại | BLOCKED | Maven Central `Permission denied: getsockopt`, Spring parent chưa cache. |
| `git diff --check` | Kiểm tra whitespace | PASS có cảnh báo | Dòng trống cuối file trong hai test; cảnh báo LF/CRLF Windows. |
| Browser/CUA và CRUD ghi DB | Acceptance UI/persistence | BLOCKED / NOT RUN | Không có browser proof; không chạy mutation lên DB người dùng. |

---

## 6. Công việc tồn đọng & Bước tiếp theo (Outstanding Work)

* [ ] Chạy build/test backend trên môi trường có Maven dependencies; kiểm thử PostgreSQL cô lập gồm migration, RBAC, mutation, audit commit/rollback.
* [ ] Hoàn thành checklist viewport, keyboard/focus, dialog, trạng thái loading/error/empty và các mốc giờ trong checkpoint.
* [ ] Owner duyệt retention audit và semantics activity; phê duyệt API aggregate nếu cần phân tích liên nghề/toàn catalog.
* [ ] Chỉ xác nhận sẵn sàng nghiệm thu/PR sau khi có bằng chứng trình duyệt và persistence/RBAC. Phiên này không commit/push.
