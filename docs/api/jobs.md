# Đặc tả REST API Phân hệ Khám phá Việc làm, Gợi ý & Đã lưu (`UC-21`–`UC-24`)

## 1. Quy tắc hiển thị chung (`JobVisibilityPolicy`)

Mọi endpoint công khai, gợi ý, lưu mới và endpoint legacy `GET /api/v1/public/recruitment/jobs` đều sử dụng chung quy tắc hiển thị với ngày hiện tại được tính qua `Clock` tiêm phụ thuộc ở múi giờ nghiệp vụ **`Asia/Ho_Chi_Minh`**:

```text
job.moderation_status = 'APPROVED'
AND company.moderation_status = 'APPROVED'
AND job.job_status = 'OPEN'
AND (job.application_deadline IS NULL OR job.application_deadline >= today_VN)
```

---

## 2. Danh mục Endpoint

### 2.1. `GET /api/v1/jobs` — Tìm kiếm & lọc tin tuyển dụng (`UC-21`, Công khai)
* **Tham số truy vấn (tất cả tùy chọn):** `keyword`, `occupationId`, `companyId`, `industry`, `location`, `workMode` (`REMOTE|HYBRID|ONSITE`), `experienceLevel` (`INTERN|FRESHER|JUNIOR|MID|SENIOR|LEAD`), `salaryMin`, `salaryMax`, `status` (chỉ chấp nhận `ACTIVE` hoặc `OPEN`), `page` (mặc định `0`), `size` (mặc định `12`, `1..50`).
* **Sắp xếp mặc định:** `createdAt DESC, id DESC`.
* **Quy tắc lương:** Khi truyền `salaryMin` hoặc `salaryMax`, các tin không công khai lương (`salaryMin = null && salaryMax = null`) được loại trừ. Tin chỉ công bố một đầu được xem là khoảng mở (`min = null` xem như `-∞`, `max = null` xem như `+∞`): khớp khi `job.salaryMin IS NULL OR job.salaryMin <= salaryMax` và `job.salaryMax IS NULL OR job.salaryMax >= salaryMin`.
* **Phản hồi `200 OK`:** `PageResponse<JobSummaryResponse>`.
* **Mã lỗi:** `400 INVALID_PAGINATION`, `400 INVALID_JOB_FILTER`, `400 INVALID_SALARY_RANGE`.

### 2.2. `GET /api/v1/jobs/filters` — Tùy chọn bộ lọc (`UC-21`, Công khai)
* Sử dụng 7 truy vấn JPQL `SELECT DISTINCT`/projection trực tiếp trên PostgreSQL (không tải toàn bộ entity tin tuyển dụng vào bộ nhớ).
* Trả `{ occupations, companies, industries, locations, workModes, experienceLevels }` chỉ từ các tin đang hợp lệ theo `JobVisibilityPolicy.today()` (loại bỏ hoàn toàn giới hạn 100 nghề ở frontend); `workModes` và `experienceLevels` được chuẩn hóa theo danh sách hợp lệ và sắp xếp theo thứ tự chuẩn.

### 2.3. `GET /api/v1/jobs/{id}` — Chi tiết tin & doanh nghiệp (`UC-22`, Công khai)
* Trả `JobDetailResponse` gồm thông tin đầy đủ (mô tả, yêu cầu, quyền lợi, hạn nộp, kỹ năng bắt buộc/tùy chọn) và `PublicCompanyDetailDto` (tuyệt đối không lộ `taxCode`, `contactEmail`, `moderation*`).
* **Mã lỗi:** `400 INVALID_JOB_ID` (áp dụng cho cả khách và ứng viên), `404 JOB_NOT_AVAILABLE`.

### 2.4. `GET /api/v1/jobs/recommended` — Gợi ý việc làm cá nhân hóa (`UC-23`, `ROLE_CANDIDATE`)
* **Tham số:** `limit` (`1..50`, mặc định `10`), `targetOccupationId` (tùy chọn, số nguyên dương).
* **Phản hồi `200 OK`:** `{ status, message, items }` với `status` ∈ `{ SUCCESS, NO_ACTIVE_JOBS, NO_MATCH, INSUFFICIENT_PROFILE }`.
* **Chấm điểm theo bằng chứng thực:**
  * Công thức: `0.6 * SkillMatch + 0.2 * OccupationAlign + 0.2 * PreferenceMatch`.
  * Không gán điểm trung tính `50` khi thiếu dữ liệu; không dùng `recommendation_logs` hay văn bản tự do `careerGoal`.
  * Giá trị mặc định CSDL (`HYBRID`, `yearsOfExperience = 0`) không được xem là nguyện vọng rõ ràng kể cả khi `bio`/`headline` có dữ liệu.
  * Khi đối sánh lương với tin chỉ công bố một đầu, hệ thống xem đầu còn thiếu là khoảng mở và kèm ghi chú minh bạch (`"(tin chỉ công bố mức tối thiểu)"` / `"(tin chỉ công bố mức tối đa)"`).
  * Khi chưa có kỹ năng nào khớp, điểm tổng hợp giới hạn tối đa `40.0` (`skillCapApplied = true`).

### 2.5. `/api/v1/profile/saved-jobs` — Việc làm đã lưu (`UC-24`, `ROLE_CANDIDATE`)
* `GET /api/v1/profile/saved-jobs`: Trả danh sách bookmark chính chủ. Với tin không còn khả dụng (`available = false`), JSON **chỉ trả** `{ jobId, available: false, savedAt }`. Frontend (`SavedJobsPage`) tự động gọi lại API mỗi khi người dùng mở lại trang để tránh hiển thị cache cũ sau khi admin ẩn hoặc duyệt lại tin.
* `POST /api/v1/profile/saved-jobs/{jobId}`: Lưu idempotent có khóa bi quan trên `User`; từ chối tin đóng/hết hạn/ẩn với `404 JOB_NOT_AVAILABLE`.
* `DELETE /api/v1/profile/saved-jobs/{jobId}`: Xóa idempotent, luôn trả `204 No Content` (kể cả xóa lặp lại hoặc tin đã hết hạn/bị ẩn).
* Không chấp nhận request body (`400 INVALID_SAVED_JOB_REQUEST`); ID sai định dạng trả `400 INVALID_JOB_ID`.
