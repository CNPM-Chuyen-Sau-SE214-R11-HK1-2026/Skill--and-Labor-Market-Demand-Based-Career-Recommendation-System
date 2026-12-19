# DevLog — remediation review PR #35

* **Mã tác vụ / Task ID:** PR #35 RC-01–RC-17
* **Người thực hiện / Agent:** Codex
* **Ngày thực hiện (Date):** 2026-12-19
* **Nhánh Git (Branch):** `feature/admin-redesign`

## 1. Mục tiêu (Objective)

Xử lý các nhận xét blocking và hardening được yêu cầu trên PR #35; duy trì API/business rules, kiểm thử và cập nhật trạng thái tài liệu.

## 2. Thay đổi thực tế (Changes)

- Bổ sung lỗi 400 cho query parameter Audit sai định dạng và test MockMvc; phân biệt invalid/missing occupation trong `getLmiRegions`, dùng query `DISTINCT` và test service.
- CI chạy toàn bộ test `admin-*.test.cjs`. Sửa fixture UTF-8 và bỏ BOM.
- Sửa focus combobox, loading/polling Dashboard, refetch khi đóng dialog, health URL, reset heartbeat theo user, fallback nhãn kỹ năng, tiến độ LMI và xác nhận cũ.
- Thêm matcher RBAC cho activity summary, MockMvc tests; chuyển actor query từ `LIKE` sang `LOCATE` và bổ sung PostgreSQL IT kiểm tra `%` literal.
- Đưa scheduler cleanup vào cấu hình có điều kiện, dùng DB clock và tắt scheduler rõ ràng trong PostgreSQL IT. Giữ nguyên response entity audit để bảo toàn API contract.
- Đồng bộ tài liệu hiện trạng và lập [ma trận RC](../development/pr-35-review-remediation-matrix.md).

## 3. Khu vực bị ảnh hưởng (Affected Areas)

- Backend Admin Activity/Audit, parameter advice, Taxonomy, Security và các test tương ứng.
- Frontend Admin Dashboard, combobox, LMI, preferences, data quality, adapters, tests và workflow CI.
- `application.yml`, tài liệu API/architecture/use case, checkpoint và ma trận RC.

## 4. Quyết định kỹ thuật quan trọng (Decisions & Rationale)

- Dùng `LOCATE` để `%`/`_` trong từ khóa actor được hiểu là ký tự literal.
- Không đổi Audit response từ entity sang DTO trong PR remediation để tránh thay đổi hợp đồng không được yêu cầu.
- Lưu preferences debounce 180 ms trong khi resize thay vì ghi localStorage ở mỗi pointer event.
- Không dùng database volume người dùng cho mutation test; PostgreSQL local bị Docker named pipe chặn.

## 5. Kiểm tra & Xác thực (Validation Performed)

| Lệnh / Thao tác | Kết quả | Ghi chú |
|---|---|---|
| `npm.cmd run build` ngoài sandbox | PASS | TypeScript + Vite, 226 modules. |
| `node --test tests/admin-*.test.cjs` | PASS 28/28 | Có regression combobox, Dashboard/read scope, health, LMI và heartbeat reset. |
| `node scripts/test-w4-t5.cjs` | PASS 30/30 | Harness W4 hiện hữu. |
| Focused Maven tests | PASS 40/40 | Audit, Activity RBAC, taxonomy, service. |
| `mvn.cmd -B -ntp -f backend/pom.xml test` | PASS 289/289 | Full unit/MockMvc suite. |
| `docker info` | BLOCKED | Docker named pipe từ chối quyền; PostgreSQL profile không chạy local. |
| Browser acceptance mới | NOT RUN | Không ghi nhận tương tác thật cho thay đổi session này. |

## 6. Công việc tồn đọng & Bước tiếp theo (Outstanding Work)

- Push commit remediation lên `feature/admin-redesign`; chờ GitHub CI với PostgreSQL IT.
- Không post phản hồi review và không request re-review trong phiên này; bản nháp phản hồi nằm trong ZIP handoff.
- Reviewer cần đánh giá lại và yêu cầu review mới; PR hiện có reviewDecision `CHANGES_REQUESTED`.
- Không merge PR.

## Bàn giao GitHub

- Tạo commit `bf0bd56000c685eaef53be0897c50ab86bdcd6c9` — `fix(admin): address PR #35 review findings` và push thành công lên `feature/admin-redesign`.
- Cập nhật PR #35: https://github.com/CNPM-Chuyen-Sau-SE214-R11-HK1-2026/Skill--and-Labor-Market-Demand-Based-Career-Recommendation-System/pull/35. PR vẫn mở, trạng thái Ready; review decision còn `CHANGES_REQUESTED`. Không merge và không tự yêu cầu reviewer.
- Tại thời điểm ghi: GitHub Frontend CI PASS; Backend/PostgreSQL IT và Docker API Integration PENDING. Kết quả local: Maven 289/289, Node Admin 28/28, W4/T5 30/30, TypeScript/Vite build PASS, `git diff --check` PASS.
- Docker/PostgreSQL acceptance cục bộ BLOCKED vì quyền truy cập Docker named pipe; browser acceptance tương tác cho remediation NOT RUN.
- `mp69-deliverables/` vẫn untracked và không nằm trong commit.
- Tiếp tục: kiểm tra CI cuối cùng trên PR; chờ reviewer xem lại các finding đã xử lý. Không merge.
