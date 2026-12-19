# ADR-0012: Activity gần đây và audit trail Admin

- Trạng thái: Đã triển khai; quyết định sản phẩm cần được review
- Ngày: 18/12/2026

## Bối cảnh

Admin yêu cầu chỉ số hoạt động gần đây và nhật ký thao tác thực, trong khi hệ thống chưa có telemetry phù hợp. Không thể suy ra online presence từ cờ enabled hay login count; log UI không chứng minh mutation đã commit.

## Quyết định triển khai

V7 dùng một `last_activity_at` ngắn hạn trên user, heartbeat từ tương tác khi tab visible, throttle 60 giây, aggregate cửa sổ 5 phút và cleanup 15 phút. Không giữ lịch sử activity. Audit ghi từ các service mutation vào bảng riêng, trong cùng transaction, không FK để giữ snapshot sau xóa. Admin chỉ có GET; event chỉ ghi SUCCESS, không lưu payload thô/secret.

## Hệ quả và giới hạn

Heartbeat là tín hiệu tương tác gần đây, không phải kết nối hiện hành. Marker tối đa khoảng 20 phút sau lần ghi cuối trước cleanup. Audit giữ vô thời hạn đến khi có chính sách retention; application append-only không chống được quản trị DB. Flush lỗi rollback nghiệp vụ. Migration V7 chưa áp dụng vào DB người dùng; cần acceptance trên PostgreSQL cô lập trước khi deploy.

## Vận hành hiện tại

Activity window 5 phút, throttle 60 giây và cleanup marker sau 15 phút là contract đang được triển khai. Audit chưa có chính sách retention/purge được duyệt nên hiện lưu vô thời hạn. Các API aggregate LMI/chất lượng hiện được đặc tả tại `docs/api/admin-insights.md`; chưa có uptime, background job hay error-log API.
