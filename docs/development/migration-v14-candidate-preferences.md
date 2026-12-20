# Khắc phục lịch sử Flyway cho migration V14 (nguyện vọng hồ sơ ứng viên)

## Bối cảnh và thứ tự merge
Migration bổ sung các cột và bảng nguyện vọng hồ sơ ứng viên (`salary_currency`, `salary_period`, `preferred_province_code`, `candidate_preferred_wards`, `candidate_target_occupations`) được viết theo dạng **idempotent** (an toàn khi cột, bảng, chỉ mục hoặc ràng buộc đã tồn tại sẵn) và mang số phiên bản **V14** (`V14__candidate_profile_preferences.sql`).

- **PR #42** sử dụng `V12__verification_cv.sql` và `V13__cv_metadata.sql` (chỉ tác động các bảng `users`, `email_codes`, `candidate_cv`; không đụng `candidate_profiles`).
- **PR #43** sử dụng `V14__candidate_profile_preferences.sql`.
- **Thứ tự merge bắt buộc:** **PR #42 merge trước, PR #43 merge sau**. Lý do là Flyway mặc định tắt chế độ chạy lùi số (`outOfOrder = false`): nếu PR #43 (`V14`) được áp dụng trước lên cơ sở dữ liệu dùng chung, Flyway sẽ từ chối áp dụng `V12` và `V13` khi PR #42 được merge sau đó.

Trên các phiên bản cũ hơn của nhánh `feat/ui-v3-candidate-ux-and-profile-preferences`, migration nguyện vọng hồ sơ ứng viên từng mang số phiên bản **V8** (trước khi đồng bộ `V8`–`V11` của `main`) hoặc **V12** (trước khi chừa `V12`–`V13` cho PR #42).

## Cơ sở dữ liệu chung hoặc cơ sở dữ liệu đi theo `main`
- Các môi trường đi theo `main` hoặc database dùng chung **chưa từng chạy** migration nguyện vọng hồ sơ ứng viên dưới số V8 hay V12, nên **không cần thực hiện thao tác thủ công nào**.
- **Tuyệt đối không chỉnh sửa `flyway_schema_history` trên database dùng chung.** Khi PR #42 và PR #43 được merge đúng thứ tự, Flyway sẽ tự động nâng cấp liền mạch lên `V14`.

## Cơ sở dữ liệu local từng chạy nhánh `feat/ui-v3-candidate-ux-and-profile-preferences`

### 1. Kiểm tra lịch sử trước khi xóa
Kết nối tới PostgreSQL local và chạy câu truy vấn sau để xác định dòng lịch sử cần xử lý:

```sql
SELECT installed_rank, version, description, script, success
FROM flyway_schema_history
WHERE version IN ('8', '9', '10', '11', '12', '13', '14')
ORDER BY installed_rank;
```

### 2. Xóa đúng dòng lịch sử cũ (không mất dữ liệu)
> **Lưu ý quan trọng:** Luôn lọc đồng thời theo cả `version` lẫn `description = 'candidate profile preferences'` để không bao giờ xóa nhầm `V8` của nhánh chính hay `V12` của PR #42 (`verification cv`).

- **Nếu database local từng chạy bản V8 cũ của nhánh:**
  ```sql
  DELETE FROM flyway_schema_history
  WHERE version = '8'
    AND description = 'candidate profile preferences';
  ```

- **Nếu database local từng chạy bản V12 trước đó của PR #43:**
  ```sql
  DELETE FROM flyway_schema_history
  WHERE version = '12'
    AND description = 'candidate profile preferences';
  ```

### 3. Khởi động lại backend
Khởi động lại dịch vụ backend. Flyway sẽ tự động chạy các migration còn thiếu và áp dụng `V14__candidate_profile_preferences.sql`. Vì `V14` là idempotent, toàn bộ dữ liệu nguyện vọng hồ sơ ứng viên đã lưu được giữ nguyên.

### 4. Kiểm tra lại sau khi khởi động
```sql
SELECT installed_rank, version, description, script, success
FROM flyway_schema_history
WHERE version IN ('8', '9', '10', '11', '12', '13', '14')
ORDER BY installed_rank;
```

Kỳ vọng: các phiên bản `8`, `9`, `10`, `11` và `14` (`candidate profile preferences`) đều có `success = true` (cùng với `12` và `13` của PR #42 nếu đã gộp), không còn dòng cũ nào mang `description = 'candidate profile preferences'` ở version `8` hoặc `12`, và không có dòng nào `success = false`.

## Kiểm chứng tự động
Quy trình nâng cấp sạch từ `V11` lên `V14` và quy trình khắc phục không mất dữ liệu cho cả hai trường hợp (từng chạy bản V8 cũ và từng chạy bản V12 trước đó) đã được kiểm chứng tự động bằng integration test `ProfilePreferencesMigrationPostgresIT`.
