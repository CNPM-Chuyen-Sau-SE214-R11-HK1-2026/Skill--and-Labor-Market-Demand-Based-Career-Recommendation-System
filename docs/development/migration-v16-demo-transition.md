# Chuyển tiếp database demo từ Data Sync V15 sang V16

PR #43 đã dùng Flyway V15 cho Candidate Preferences trong `main`, trong khi bản PR #51 trước đó dùng V15 cho Data Sync. Migration Data Sync được chuyển sang V16; Candidate Preferences giữ nguyên V15. Migration V16 có các kiểm tra idempotent cần thiết cho database demo đã có schema Data Sync cũ.

## Chuyển database demo đã áp dụng Data Sync V15

Trên đúng local demo `careerrec-local-demo`, chạy:

```powershell
.\scripts\reconcile-local-demo-v15.ps1
.\scripts\start-local-demo.ps1 -Build -VerifiedData
```

Script đầu chỉ chấp nhận Compose project `careerrec-local-demo`, database `careerrec_local_demo`, role `careerrec_demo` và hàng Flyway mới nhất `15|data sync lifecycle|-1324002434|true|true`. Nó tạo `pg_dump` dạng custom trong `$env:TEMP` trước khi dừng riêng backend. Một transaction PostgreSQL áp dụng Candidate Preferences V15 theo migration chính thức và xóa duy nhất hàng lịch sử Data Sync V15 có checksum/description/trạng thái/rank đã xác minh. Nếu điều kiện không khớp hoặc SQL lỗi, transaction rollback; backend được khởi động lại khi chuyển tiếp chưa commit. Script giữ backend dừng sau khi commit để tránh chạy image cũ.

Lệnh khởi động thứ hai build source hiện tại. Flyway áp dụng idempotent Candidate V15 lần nữa và migration Data Sync V16, rồi validate schema khi backend khởi động. Không xóa volume, reset database, sửa dữ liệu nghiệp vụ hoặc bật tự động đồng bộ/xuất bản. Nếu backend không healthy, giữ nguyên dump và chẩn đoán migration; chỉ restore sau khi đánh giá nguyên nhân.

## Kiểm tra và khôi phục

Sau khi startup, xác minh trong log/backend health rằng Flyway đã áp dụng V15 Candidate Preferences và V16 Data Sync. Xác nhận database vẫn có dữ liệu nghề, kỹ năng, mapping, LMI và audit. `DataSyncPostgresIT.upgradesLegacyDataSyncV15AlongsideMainCandidateV15WithoutLosingEitherSchema` tái tạo lịch sử legacy V15 trên schema PostgreSQL cô lập, áp Candidate V15, xóa hàng Flyway cũ theo đúng guard, chạy migrate/validate V15+V16 và kiểm tra cả hai schema.

Bản dump không bị script xóa. Nếu cần phục hồi, trước tiên dừng backend local demo và xác minh lại chính xác container/database; sau đó dùng `pg_restore` có chủ đích vào database này. Không dùng dump này cho database khác và không restore đè dữ liệu mới nếu chưa đánh giá.

## Bằng chứng chuyển tiếp

Trên PostgreSQL tích hợp, test kiểm tra bảo toàn occupation IDs, các dòng LMI, observation đã duyệt, Candidate Preferences và trạng thái Flyway đến V16. Đây là bằng chứng kiểm thử cô lập, không thay thế xác nhận database demo thực tế. Kết quả áp dụng trên demo phải được ghi riêng trong DevLog sau khi các lệnh startup và truy vấn xác minh hoàn tất.
