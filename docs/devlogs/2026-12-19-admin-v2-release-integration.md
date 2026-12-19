# DevLog Admin Studio V2 — tích hợp Git và bàn giao PR

* **Mã tác vụ / Task ID:** Admin Studio V2 release integration
* **Người thực hiện / Agent:** Codex
* **Ngày thực hiện (Date):** 2026-12-19
* **Nhánh Git (Branch):** `feature/admin-redesign`

## 1. Mục tiêu (Objective)

Xác minh trạng thái thực tế, chạy lại quality gates, đóng gói các thay đổi Admin V2 còn trong working tree thành commit có thể review, đồng bộ an toàn với GitHub và cập nhật PR #35.

## 2. Thay đổi thực tế (Changes)

- Đã kiểm tra repo, nhánh/upstream, remote, merge-base, working tree, PR #35 và quyền GitHub. `origin/main` vẫn ở `324496b`; feature local/remote cùng ở `812146d` trước commit.
- Đã hoàn thiện cụm backend cho danh sách LMI, tổng hợp chất lượng, analytics gợi ý, kiểm tra tham số ngày và nội dung audit cho các mutation mới.
- Đã hoàn thiện cụm frontend LMI, data quality, analytics, audit, Settings, phản hồi mutation và hồi quy tương ứng.
- Đã cập nhật tài liệu API, checkpoint, bảng minh chứng giao diện và DevLog hiện hành.
- `mp69-deliverables/` vẫn nguyên trạng và không được stage.

## 3. Khu vực bị ảnh hưởng (Affected Areas)

- `backend/src/main/java/com/cnpm/careerrecommendation/module/admin/`
- `backend/src/main/java/com/cnpm/careerrecommendation/module/lmi/`
- `backend/src/main/java/com/cnpm/careerrecommendation/module/taxonomy/service/AdminTaxonomyService.java`
- `frontend/src/features/admin/` và `frontend/src/layouts/AdminLayout.*`
- `frontend/tests/admin-*`
- `docs/api/admin-insights.md`, `docs/api/admin-observability.md`, `docs/api/lmi.md`
- `docs/development/admin-redesign-progress.md`, `docs/development/admin-studio-v2-report-evidence.md`
- `docs/devlogs/2026-12-19-admin-v2-*.md`

## 4. Quyết định quan trọng (Decisions & Rationale)

- Dùng ba commit chức năng/tài liệu; không viết lại các commit đã push.
- Dùng dữ liệu tổng hợp truy vấn toàn catalog; không suy ra số liệu toàn hệ thống từ một trang phân trang.
- Không bổ sung cấu hình trọng số toàn cục, giám sát job/lỗi hoặc retention audit vì chưa có contract/quyết định được duyệt.
- Giữ PR ở trạng thái hiện có (Ready for Review) nếu các cổng bắt buộc đạt; không merge.

## 5. Kiểm tra & Xác thực (Validation Performed)

| Lệnh / thao tác | Kết quả | Ghi chú |
|---|---|---|
| `mvn.cmd -B -ntp -f backend/pom.xml test` ngoài sandbox | PASS — 279/279 trước bổ sung test coverage | Thực thi bằng quyền ngoài sandbox sau khi Maven network trong sandbox bị chặn. |
| `mvn.cmd -B -ntp -f backend/pom.xml -Dtest=AdminInsightsControllerTest,AdminReadParameterAdviceTest test` | PASS — 5/5 | Test mới cho các issue, khoảng thống kê, validation và response filter. |
| `mvn.cmd -B -ntp -f backend/pom.xml clean verify` | FAIL tại profile coverage khác | 284/284 unit tests qua; Admin line coverage 94,5% trong báo cáo cục bộ. Lệnh không bật `postgres-it`, nên profile package `module/profile` là 66%/80%; chưa thay thế CI-equivalent integration profile. |
| `npm.cmd run build` ngoài sandbox | PASS | TypeScript và Vite, 226 mô-đun. |
| `node scripts/test-w4-t5.cjs` | PASS — 30/30 | Harness cấp `W4_MODEL_PATH` bằng model biên dịch tạm. |
| `node --test tests/admin-*.test.cjs` | PASS — 23/23 | Các test frontend Admin hiện hữu và mới. |
| `git diff --check` | PASS | Có cảnh báo line ending LF/CRLF ở một file backend, không có lỗi whitespace. |
| Fetch, push và cập nhật PR | PASS | Các commit mới được đẩy lên `feature/admin-redesign`; PR #35 được cập nhật. PR tạm chuyển Draft khi coverage gate đỏ; không merge. SHA/URL nằm trong checkpoint. |
| CI GitHub của head `6252cd4` | FAIL / PASS / PASS | Backend unit + PostgreSQL IT tests qua nhưng JaCoCo Admin 79% dưới gate 80%; frontend và Docker API integration PASS. PR được chuyển Draft. Test coverage mới đã thêm; cần kết quả CI của commit tiếp theo. |
| CI GitHub của head `e21e10d` | PASS / PASS / PASS | Backend unit/PostgreSQL IT/JaCoCo, Frontend TypeScript/Vite và Docker API integration đều PASS. |
| CI GitHub của head `d957009` | PASS / PASS / PASS | Xác minh đủ ba checks trên handoff head cuối. PR #35 được chuyển Ready for Review; merge state `CLEAN`, không merge. |
| API/PostgreSQL và React browser | PASS trong phạm vi được ghi tại [DevLog chức năng](2026-12-19-admin-v2-functional-evidence.md) | Không chạy lại trong phiên tích hợp. JWT hết hạn tự nhiên trên giao diện chưa được thực hiện. |

## 6. Công việc tồn đọng (Outstanding Work)

- Chờ review của thành viên khác. Các checks CI trên head `d957009` đã PASS; JWT hết hạn tự nhiên trong UI vẫn NOT RUN.
- JWT hết hạn tự nhiên trong UI: NOT RUN; kiểm tra session vô hiệu hóa trong mutation đã có bằng chứng lịch sử.
- Zoom 200% được xác minh cho màn hình LMI theo DevLog chức năng; không mở rộng tuyên bố sang toàn bộ màn hình.
- Đối chiếu chính thức UC-30/UC-31 với danh mục use case của báo cáo.
- Chờ owner phê duyệt contract UC06 toàn cục, endpoint vận hành UC08 và chính sách retention audit.
