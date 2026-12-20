# Khắc phục lịch sử Flyway cho migration V12 (nguyện vọng hồ sơ ứng viên)

## Bối cảnh
Trên phiên bản sớm hơn của nhánh `feat/ui-v3-candidate-ux-and-profile-preferences`, migration bổ sung các cột và bảng nguyện vọng hồ sơ ứng viên (`salary_currency`, `salary_period`, `preferred_province_code`, `candidate_preferred_wards`, `candidate_target_occupations`) từng mang số phiên bản **V8** (`V8__candidate_profile_preferences.sql`).

Sau khi đồng bộ với nhánh chính (vốn đã sử dụng các phiên bản **V8–V11** cho đồng bộ dữ liệu, xuất bản và hồ sơ mở rộng), migration này được đánh số lại thành **V12** (`V12__candidate_profile_preferences.sql`) và viết theo dạng idempotent (an toàn khi các cột, bảng, chỉ mục hoặc ràng buộc đã tồn tại sẵn).

Với các môi trường từng chạy bản V8 cũ trên nhánh, Flyway sẽ báo lỗi sai lệch checksum/mô tả ở version `8` khi khởi động lại backend.

## Cách khắc phục không mất dữ liệu
1. Kết nối tới PostgreSQL của môi trường đang bị ảnh hưởng và chạy duy nhất lệnh SQL sau để gỡ bản ghi lịch sử V8 cũ (không xóa bảng hay dữ liệu nguyện vọng đã lưu):
   ```sql
   DELETE FROM flyway_schema_history
   WHERE version = '8'
     AND description = 'candidate profile preferences';
   ```
2. Khởi động lại dịch vụ backend. Flyway sẽ tự động áp dụng các migration `V8`–`V11` của nhánh chính, sau đó chạy `V12` dạng idempotent mà vẫn giữ nguyên toàn bộ dữ liệu nguyện vọng hiện có.

## Cách kiểm tra lại
Truy vấn bảng `flyway_schema_history` để xác nhận các phiên bản từ `8` đến `12` đều đã áp dụng thành công (`success = true`):

```sql
SELECT installed_rank, version, description, script, success
FROM flyway_schema_history
WHERE version IN ('8', '9', '10', '11', '12')
ORDER BY installed_rank;
```

Kết quả mong đợi: `8` (`external data ingestion`), `9` (`controlled data publication`), `10` (`source versions and market provenance`), `11` (`uc profile experience and moderation`) và `12` (`candidate profile preferences`) đều có `success = true`.
