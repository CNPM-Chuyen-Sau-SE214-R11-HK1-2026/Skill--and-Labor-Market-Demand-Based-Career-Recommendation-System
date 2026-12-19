# Ma trận xử lý review PR #35

Ngày xác minh: 2026-12-19 · Nhánh: `feature/admin-redesign` · Nền: `f11fc23`

Ma trận nối các yêu cầu RC của prompt với nhận xét hiện hành và bằng chứng thực tế. Trạng thái kiểm thử full/Maven tích hợp phải được cập nhật theo kết quả CI mới sau khi push; các CI xanh của `f11fc23` là bằng chứng lịch sử.

| RC | Nhận xét / yêu cầu | Xử lý | Bằng chứng |
|---|---|---|---|
| RC-01 | Audit sai định dạng `from`/`page` phải trả 400 | Đã thêm `AdminAuditController` vào parameter advice | `AdminAuditControllerTest`: invalid date và page; focused Maven PASS |
| RC-02 | `getLmiRegions` phân biệt ID sai với nghề không tồn tại, truy vấn DISTINCT | Đã trả `INVALID_PARAMETER` 400, giữ 404 cho nghề thiếu và thêm projection query | `TaxonomyServiceTest`; focused Maven PASS |
| RC-03 | CI chưa chạy các regression Admin mới | Workflow chạy `node --test tests/admin-*.test.cjs` | 28 test Admin chạy local PASS; GitHub workflow mới chờ push |
| RC-04 | UTF-8 test và BOM | Đã sửa tiếng Việt trong `AdminTaxonomyServiceTest` và bỏ BOM trong test CJS | Full Admin Node PASS; Maven focused PASS; kiểm tra byte xác nhận không BOM |
| RC-05 | Nút phân trang/retry combobox có thể mất focus trước click | Thêm `onMouseDown.preventDefault()` | Regression combobox; Admin Node PASS |
| RC-06 | Dashboard có thể kẹt loading khi khởi tạo tab ẩn và refresh tắt | Không đặt loading khi tab ẩn; listener visibility vẫn làm mới khi tab hiện | Regression source-level Admin; Admin Node PASS |
| RC-07 | Đóng dialog Users/Taxonomy gây refetch | Tách khóa tải khỏi state dialog; danh sách chỉ phụ thuộc filter/version | Regression Admin read-scope; Admin Node PASS |
| RC-08 | Health URL tương đối `../health` | Dựng URL gốc `/api/health` từ `API_BASE_URL` | Test adapter URL tuyệt đối; Admin Node PASS |
| RC-09 | RBAC activity summary và binding/advice cần kiểm thử Spring | Thêm matcher GET Admin-only; MockMvc anonymous/Candidate/Admin; Audit invalid params qua MockMvc | Activity 3/3 và Audit 4/4 trong focused Maven PASS |
| RC-10 | Tài liệu route/API/UX mâu thuẫn và taxonomy heading sai vị trí | Đồng bộ API contract, architecture, ADR-0012, use-case crosswalk và thứ tự mục taxonomy | Rà soát diff tài liệu; `git diff --check` |
| RC-11 | Đổi user cùng tab cần mở lại heartbeat throttle | Reset `lastSent` trong effect theo `user.id` | Test source-level mới; Admin Node PASS |
| RC-12 | Audit actor search không nên diễn giải `%`/`_` như wildcard | Chuyển sang `LOCATE`; thêm kiểm thử Postgres IT phân biệt literal `%` | Test được biên dịch ở suite; chạy cần Docker/CI PostgreSQL |
| RC-13 | Tiến độ nhập LMI trùng; dialog cũ khi đổi tab | Dùng một luồng 4 bước và đóng confirmation khi rời tab lúc không gửi | Test regression LMI; Admin Node PASS |
| RC-14 | Loại kỹ năng mới cần fallback nhãn từ API | Dùng `row.label` nếu chưa biết code | Kiểm tra build frontend PASS |
| RC-15 | Resize sidebar gây nhiều lần state/storage update | Gộp cập nhật width/collapse và debounce lưu preferences 180 ms | Build frontend PASS; browser resize mới NOT RUN |
| RC-16 | Cleanup job dùng DB clock và phải điều khiển được trong test | Dùng `CURRENT_TIMESTAMP - INTERVAL '15 minutes'`; scheduler đặt trong config có `CAREERREC_ACTIVITY_CLEANUP_ENABLED`, Postgres IT tắt job | ActivityServiceTest focused PASS; Docker profile BLOCKED |
| RC-17 | DTO cho audit, SVG không tham chiếu và các góp ý tùy chọn | Giữ API trả `AdminAuditEvent` để tránh đổi response không được yêu cầu; giữ SVG không được code tham chiếu thay vì xóa asset đang tracked | Không đổi API contract; các mục này không chặn chức năng, được ghi nhận để reviewer quyết định |

## Trạng thái xác minh

- Frontend production build: PASS (ngoài sandbox, TypeScript + Vite).
- Frontend regression Admin: PASS 28/28; W4 harness PASS 30/30.
- Backend focused: PASS 40/40.
- Full backend suite: PASS 289/289 (`mvn.cmd -B -ntp -f backend/pom.xml test`).
- PostgreSQL profile và audit wildcard IT: BLOCKED tại local do Docker named pipe bị từ chối; không chạy lên database hiện hữu.
- GitHub checks: trước remediation PASS 3/3 tại `f11fc23`; checks mới chờ push.
- Browser thực tế cho sửa đổi mới: NOT RUN.
