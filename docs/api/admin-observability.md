# Hợp đồng Activity quan sát và Audit Admin

Phiên bản: 1.0 · Ngày: 18/12/2026 · Phạm vi: Admin Studio A01/A06

## Activity gần đây

- `POST /api/v1/activity/heartbeat`: JWT hợp lệ của tài khoản enabled, không nhận body. Frontend chỉ gửi sau pointer/keyboard/touch interaction khi tab đang visible; tự ẩn/hiện không tạo heartbeat, polling và health check không gọi endpoint.
- Backend dùng ID từ `AuthenticatedUser`, server/database clock, cập nhật tối đa một lần mỗi 60 giây. Không lưu IP, token, user-agent hay nội dung tương tác.
- `GET /api/v1/activity/admin-summary`: ROLE_ADMIN, trả `activeUsers`, `windowMinutes=5`, `generatedAt`. Đếm tài khoản enabled duy nhất có marker trong 5 phút gần nhất. Không phải số phiên online tức thời.
- `users.last_activity_at` được dọn khi cũ hơn 15 phút theo job chu kỳ 5 phút; một marker/tài khoản, không có lịch sử.
- Job cleanup dùng đồng hồ PostgreSQL (`CURRENT_TIMESTAMP`) và được bật mặc định bằng `CAREERREC_ACTIVITY_CLEANUP_ENABLED=true`; cấu hình kiểm thử tắt job nền để giữ tính xác định.

## Nhật ký hệ thống

- `GET /api/v1/admin/audit-events`: ROLE_ADMIN; query `page`, `size` (1–100), `action`, `actor` (tìm trong nhãn người thực hiện đã lưu, ví dụ email hoặc `admin#ID`), `from`, `to` (ISO-8601), `outcome=SUCCESS`; sắp xếp `occurredAt DESC, id DESC`; trả `PageResponse<AdminAuditEvent>`.
- `from` bao gồm mốc bắt đầu và `to` loại trừ mốc kết thúc. Giao diện quy đổi ngày đã chọn sang nửa đêm theo múi giờ trình duyệt. Ngày kết thúc được gửi dưới dạng nửa đêm của ngày kế tiếp rồi chuyển sang ISO-8601 UTC.
- Có thể lọc chính xác bằng `targetType` và `targetId`. Các tham số văn bản vượt giới hạn schema, khoảng thời gian đảo ngược và phân trang không hợp lệ trả HTTP 400.
- Khi bỏ trống người thực hiện, truy vấn khai báo kiểu chuỗi cho tham số để PostgreSQL có thể thực thi cả tìm kiếm có lọc và đọc toàn bộ. Lịch sử nhập LMI dùng lại endpoint này với `action=LMI_BATCH_IMPORTED`, có phân trang và chi tiết từ audit. Lịch sử chỉ ghi các lô đã nhập thành công, không lưu tệp gốc.
- Action codes: `USER_STATUS_CHANGED`, `USER_ROLE_CHANGED`, `OCCUPATION_CREATED/UPDATED/DELETED`, `SKILL_CREATED/UPDATED/DELETED`, `OCCUPATION_SKILL_ASSIGNED/UPDATED/REMOVED`, `LMI_BATCH_IMPORTED`.
- `DATA_SYNC_STARTED` ghi Admin bắt đầu lượt thu tay cùng ID `DATA_SYNC_RUN`. Kết quả thu thập và lượt theo lịch được theo dõi ở sổ đồng bộ. `DATA_PUBLICATION_CREATED` và `DATA_PUBLICATION_ROLLED_BACK` ghi giao dịch xuất bản và hoàn tác có ID `DATA_PUBLICATION`.
- Event chứa ID, server timestamp, actor ID/label snapshot, action, target type/ID, `SUCCESS`, summary đã giới hạn/loại control characters. Không ghi lần đọc, poll, lỗi validation, login, raw LMI, entity đầy đủ, password/hash/JWT/secret/IP/UA hoặc stack trace.
- Các sự kiện mới về tài khoản dùng email người thao tác khi tìm thấy tại thời điểm ghi, cùng email đích và thay đổi trạng thái/vai trò trong nội dung. Thao tác danh mục và ánh xạ lưu tên, mã và các giá trị trước/sau được biết tại thời điểm ghi. Sự kiện cũ giữ nguyên nhãn và nội dung đã lưu, kể cả nhãn dạng `admin#ID`.
- Các mutation thành công và event được lưu trong cùng transaction. Audit `saveAndFlush` lỗi thì exception truyền ra và transaction mutation rollback. Unit test xác nhận lỗi được truyền; rollback DB thật cần chạy acceptance trên PostgreSQL cô lập.
- Duyệt từng quan sát và duyệt hàng loạt lưu người duyệt và thời điểm duyệt vào `data_sync_observations.reviewed_by` và `reviewed_at` của từng quan sát. Đây là dấu vết quyết định hiện tại trên quan sát. `admin_audit_events` ghi lần khởi chạy đồng bộ thủ công (`DATA_SYNC_STARTED`), xuất bản và hoàn tác. Phạm vi hiện tại không tạo sự kiện audit riêng cho mỗi quan sát được duyệt.
- Các bộ lọc nhật ký hỗ trợ nhóm kiểm duyệt doanh nghiệp (`COMPANY`) và tin tuyển dụng (`JOB_POSTING`) cho bốn quyết định duyệt, yêu cầu chỉnh sửa, từ chối và ẩn.
- Không có API sửa/xóa. Không có FK từ audit đến actor/target, để xóa tài khoản/danh mục không cascade lịch sử. Append-only chỉ là application behavior, không phải hạ tầng chống sửa đổi.
- Chưa có retention/purge cho audit: giữ tới khi có chính sách lưu trữ được phê duyệt. Không bịa/backfill event trước migration.

## Migration V7

Migration cộng thêm `users.last_activity_at TIMESTAMPTZ`, partial index account enabled, bảng `admin_audit_events` cùng index theo thời gian/action. Không xóa/cập nhật dữ liệu hiện có. Chưa chạy migration trên DB người dùng trong phiên này.

## Thống kê quản trị

Xếp hạng so sánh cùng vùng và cùng ngày thống kê, xem [hợp đồng LMI](lmi.md). Quần thể tính chất lượng và gợi ý đã ghi nhận được định nghĩa trong [hợp đồng thống kê quản trị](admin-insights.md).
