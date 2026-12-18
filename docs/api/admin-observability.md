# Hợp đồng Activity quan sát và Audit Admin

Phiên bản: 1.0 · Ngày: 18/12/2026 · Phạm vi: Admin Studio A01/A06

## Activity gần đây

- `POST /api/v1/activity/heartbeat`: JWT hợp lệ của tài khoản enabled, không nhận body. Frontend chỉ gửi sau pointer/keyboard/touch interaction khi tab đang visible; tự ẩn/hiện không tạo heartbeat, polling và health check không gọi endpoint.
- Backend dùng ID từ `AuthenticatedUser`, server/database clock, cập nhật tối đa một lần mỗi 60 giây. Không lưu IP, token, user-agent hay nội dung tương tác.
- `GET /api/v1/activity/admin-summary`: ROLE_ADMIN, trả `activeUsers`, `windowMinutes=5`, `generatedAt`. Đếm tài khoản enabled duy nhất có marker trong 5 phút gần nhất. Không phải số phiên online tức thời.
- `users.last_activity_at` được dọn khi cũ hơn 15 phút theo job chu kỳ 5 phút; một marker/tài khoản, không có lịch sử.

## Nhật ký hệ thống

- `GET /api/v1/admin/audit-events`: ROLE_ADMIN; query `page`, `size` (1–100), `action`, `actor` (tìm trong nhãn người thực hiện đã lưu, ví dụ email hoặc `admin#ID`), `from`, `to` (ISO-8601), `outcome=SUCCESS`; sắp xếp `occurredAt DESC, id DESC`; trả `PageResponse<AdminAuditEvent>`.
- `from` bao gồm mốc bắt đầu và `to` loại trừ mốc kết thúc. Giao diện quy đổi ngày đã chọn sang nửa đêm theo múi giờ trình duyệt. Ngày kết thúc được gửi dưới dạng nửa đêm của ngày kế tiếp rồi chuyển sang ISO-8601 UTC.
- Action codes: `USER_STATUS_CHANGED`, `USER_ROLE_CHANGED`, `OCCUPATION_CREATED/UPDATED/DELETED`, `SKILL_CREATED/UPDATED/DELETED`, `OCCUPATION_SKILL_ASSIGNED/UPDATED/REMOVED`, `LMI_BATCH_IMPORTED`.
- Event chứa ID, server timestamp, actor ID/label snapshot, action, target type/ID, `SUCCESS`, summary đã giới hạn/loại control characters. Không ghi lần đọc, poll, lỗi validation, login, raw LMI, entity đầy đủ, password/hash/JWT/secret/IP/UA hoặc stack trace.
- Các mutation thành công và event được lưu trong cùng transaction. Audit `saveAndFlush` lỗi thì exception truyền ra và transaction mutation rollback. Unit test xác nhận lỗi được truyền; rollback DB thật cần chạy acceptance trên PostgreSQL cô lập.
- Không có API sửa/xóa. Không có FK từ audit đến actor/target, để xóa tài khoản/danh mục không cascade lịch sử. Append-only chỉ là application behavior, không phải hạ tầng chống sửa đổi.
- Chưa có retention/purge cho audit: giữ tới khi có chính sách lưu trữ được phê duyệt. Không bịa/backfill event trước migration.

## Migration V7

Migration cộng thêm `users.last_activity_at TIMESTAMPTZ`, partial index account enabled, bảng `admin_audit_events` cùng index theo thời gian/action. Không xóa/cập nhật dữ liệu hiện có. Chưa chạy migration trên DB người dùng trong phiên này.

## Phạm vi aggregate chưa hỗ trợ

Xếp hạng liên nghề cần cùng snapshot date và region; phân bố nhóm kỹ năng/chất lượng danh mục cần query tổng hợp, semantics null/missing và RBAC. Đề xuất endpoint read-only riêng `GET /api/v1/admin/analytics/market-demand?region=&snapshotDate=&limit=` cùng DTO có snapshot/region/count và danh sách occupation+score; và `GET /api/v1/admin/analytics/catalog-quality` cho count theo group/type/missing mapping/LMI. Chưa triển khai do chưa có phê duyệt contract nghiệp vụ; Overview không lấy fan-out nhiều trang hay số giả.
