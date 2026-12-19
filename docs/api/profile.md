# Đặc tả Hợp đồng REST API Phân hệ Hồ sơ Ứng viên & Kỹ năng cá nhân (`/api/v1/profile`)

* **Phiên bản:** 1.1.0 (W5-T2: saved occupations)
* **Chủ sở hữu hợp đồng (Owner):** Phạm Ngọc Gia Khang (W2-T2)
* **Giao thức:** HTTPS / RESTful JSON
* **Đường dẫn cơ sở (Base URL):** `/api/v1/profile`
* **Chuẩn định dạng:** JSON (`Content-Type: application/json; charset=utf-8`)
* **Xác thực:** Yêu cầu JWT Bearer Token (`ROLE_CANDIDATE`)

---

## 1. Nguyên tắc Bảo mật Quyền sở hữu Tài nguyên (Candidate Ownership Guarantee)

> [!IMPORTANT]
> Toàn bộ các thao tác trong phân hệ `/api/v1/profile/**` **tuyệt đối không** chấp nhận tham số `userId` trên URL đường dẫn (path variable) hoặc trong request body. Định danh ứng viên (`userId`) bắt buộc phải được trích xuất trực tiếp và duy nhất từ đối tượng `Authentication` (chứa `AuthenticatedUser`) đã được Spring Security xác thực trong ngữ cảnh phiên làm việc (`SecurityContextHolder`).
>
> Ứng viên chỉ được phép xem, sửa đổi hồ sơ và kỹ năng thuộc sở hữu của chính mình. Controller được bảo vệ bằng `@PreAuthorize("hasRole('CANDIDATE')")`. Mọi endpoint trả 401 khi thiếu token hợp lệ và 403 khi vai trò không phải Candidate. Request body chứa trường ngoài hợp đồng bị từ chối với 400.

---

## 2. Danh mục Endpoint Chi tiết

### 2.1. `GET /api/v1/profile`
* **Mã thao tác (Operation ID):** `getCandidateProfile`
* **Mô tả:** Lấy toàn bộ thông tin hồ sơ cá nhân và nguyện vọng nghề nghiệp của ứng viên hiện tại.
* **Quyền truy cập:** Yêu cầu vai trò `ROLE_CANDIDATE`.
* **Header:** `Authorization: Bearer <token>`
* **Request Body:** Không có.
* **Xử lý đặc biệt khi chưa có hồ sơ:**
  * Backend **KHÔNG TỰ ĐỘNG TẠO HỒ SƠ RỖNG** trong CSDL (tuân thủ nguyên tắc GET phi tác dụng phụ).
  * Nếu chưa có bản ghi trong bảng `candidate_profiles`, backend trả về mã **HTTP 404 Not Found** với mã lỗi `PROFILE_NOT_FOUND`:
    ```json
    {
      "timestamp": "2026-11-03T10:00:00Z",
      "status": 404,
      "error": "PROFILE_NOT_FOUND",
      "message": "Hồ sơ ứng viên chưa được khởi tạo. Vui lòng cập nhật qua PUT /api/v1/profile.",
      "path": "/api/v1/profile",
      "errors": []
    }
    ```
* **Phản hồi thành công (`200 OK`):**
  ```json
  {
    "id": 1,
    "userId": 1,
    "headline": "Junior Software Engineer",
    "yearsOfExperience": 1,
    "expectedSalaryMin": 15000000,
    "expectedSalaryMax": 25000000,
    "preferredLocation": "Hồ Chí Minh",
    "workMode": "HYBRID",
    "targetIndustry": "Công nghệ thông tin",
    "skillsCount": 5,
    "updatedAt": "2026-11-03T10:15:00Z"
  }
  ```
* **Mã lỗi dự kiến:** `401 Unauthorized`, `404 Not Found`.

---

### 2.2. `PUT /api/v1/profile`
* **Mã thao tác (Operation ID):** `updateCandidateProfile`
* **Mô tả:** Tạo mới (nếu chưa có) hoặc cập nhật thông tin kinh nghiệm và nguyện vọng nghề nghiệp.
* **Quyền truy cập:** Yêu cầu vai trò `ROLE_CANDIDATE`.

> [!NOTE]
> Ví dụ ban đầu có `educationLevel`, nhưng V1, thiết kế CSDL và entity hiện hành chưa có nơi lưu. Trường này đang chờ chốt schema, tập giá trị và quy tắc null. Bản triển khai hiện hành chỉ chấp nhận các trường trong ví dụ dưới đây.

* **Kiểu dữ liệu và null:** Lương là số thập phân theo `NUMERIC(12,2)`. Kinh nghiệm là số thập phân theo `NUMERIC(4,1)`. `workMode` nhận `REMOTE | HYBRID | ONSITE`. PUT thay thế các trường công khai của hồ sơ. Trường bỏ qua hoặc null dùng mặc định V1 là `0` cho kinh nghiệm và `HYBRID` cho chế độ làm việc. Headline, địa điểm, ngành và hai cận lương có thể để null.
* **Validation:** Bắt buộc `expectedSalaryMin <= expectedSalaryMax` (nếu cả hai được cung cấp); `yearsOfExperience >= 0`.
* **Độ chính xác kinh nghiệm:** `yearsOfExperience` theo `NUMERIC(4,1)` và `ProfileRequest`: tối đa `999.9`, tối đa một chữ số thập phân. Frontend W4-T4 dùng cùng giới hạn cho hồ sơ và kỹ năng, báo lỗi thay vì tự làm tròn đầu vào.
* **Request Body:**
  ```json
  {
    "headline": "Fullstack Java & React Developer",
    "yearsOfExperience": 2,
    "expectedSalaryMin": 18000000,
    "expectedSalaryMax": 30000000,
    "preferredLocation": "Hồ Chí Minh",
    "workMode": "HYBRID",
    "targetIndustry": "Công nghệ thông tin"
  }
  ```
* **Phản hồi thành công (`200 OK`):** Trả về đối tượng hồ sơ sau khi tạo mới / cập nhật.
* **Mã lỗi dự kiến:** `400 Bad Request`, `401 Unauthorized`.

---

### 2.3. `GET /api/v1/profile/skills`
* **Mã thao tác (Operation ID):** `getCandidateSkills`
* **Mô tả:** Lấy danh sách kỹ năng cá nhân đã khai báo kèm mức độ thành thạo của ứng viên hiện tại. Kỹ năng được lưu theo tài khoản, nên toàn bộ các thao tác kỹ năng hoạt động trước khi tạo hồ sơ. Khi chưa khai báo kỹ năng, GET trả `[]`.
* **Quyền truy cập:** Yêu cầu vai trò `ROLE_CANDIDATE`.
* **Phản hồi thành công (`200 OK`):**
  ```json
  [
    {
      "skillId": 12,
      "skillCode": "SK-JAVA-01",
      "skillName": "Java",
      "categoryName": "Lập trình & Phát triển phần mềm",
      "proficiencyLevel": "INTERMEDIATE",
      "yearsExperience": 1.5,
      "verified": false
    },
    {
      "skillId": 15,
      "skillCode": "SK-SQL-01",
      "skillName": "PostgreSQL / SQL",
      "categoryName": "Cơ sở dữ liệu",
      "proficiencyLevel": "ADVANCED",
      "yearsExperience": 2.0,
      "verified": false
    }
  ]
  ```
* **Mã lỗi dự kiến:** `401 Unauthorized`.

---

### 2.4. `POST /api/v1/profile/skills`
* **Mã thao tác (Operation ID):** `addSkillToProfile`
* **Mô tả:** Thêm một kỹ năng từ danh mục chuẩn hóa vào hồ sơ của ứng viên. Kỹ năng phải tồn tại trong bảng `skills` (`common.entity.Skill`).
* **Quyền truy cập:** Yêu cầu vai trò `ROLE_CANDIDATE`.
* **Request Body:**
  ```json
  {
    "skillId": 12,
    "proficiencyLevel": "INTERMEDIATE",
    "yearsExperience": 1.5
  }
  ```
* **Validation:**
  * `skillId`: Long, bắt buộc, > 0.
  * `proficiencyLevel`: Enum `BEGINNER | INTERMEDIATE | ADVANCED | EXPERT`, bắt buộc.
  * `yearsExperience`: Tùy chọn, từ `0` đến `999.9`, tối đa một chữ số thập phân sau khi chuẩn hóa giá trị số. `1.50` được xem như `1.5`; bỏ qua hoặc `null` dùng mặc định `0` của V1.
* **Phản hồi thành công (`201 Created`):**
  ```json
  {
    "skillId": 12,
    "skillName": "Java",
    "proficiencyLevel": "INTERMEDIATE",
    "yearsExperience": 1.5,
    "createdAt": "2026-11-03T10:20:00Z"
  }
  ```
* **Mã lỗi dự kiến:**
  * `400 Bad Request` (`INVALID_SKILL_REQUEST`): `skillId`, `proficiencyLevel` hoặc `yearsExperience` không hợp lệ. JSON sai cấu trúc hoặc chứa trường không hỗ trợ dùng mã chung `Bad Request`.
  * `401 Unauthorized`: Chưa đăng nhập hoặc token hết hạn.
  * `404 Not Found` (`SKILL_NOT_FOUND`): Không tìm thấy kỹ năng có ID tương ứng trong bảng `skills`.
  * `409 Conflict` (`SKILL_ALREADY_EXISTS`): Kỹ năng này đã tồn tại trong hồ sơ của ứng viên.

---

### 2.5. `PUT /api/v1/profile/skills/{skillId}`
* **Mã thao tác (Operation ID):** `updateCandidateSkill`
* **Mô tả:** Cập nhật mức độ thành thạo hoặc số năm kinh nghiệm của một kỹ năng đã có trong hồ sơ ứng viên.
* **Quyền truy cập:** Yêu cầu vai trò `ROLE_CANDIDATE`.
* **Tham số đường dẫn (Path Variable):** `skillId` (Long dương, khóa chính `skills.id` trong danh mục. Bản ghi được xác định theo cặp `(userId, skillId)`).
* **Request Body:**
  ```json
  {
    "proficiencyLevel": "ADVANCED",
    "yearsExperience": 2.5
  }
  ```
* **Validation:** `proficiencyLevel` nếu có phải thuộc `BEGINNER | INTERMEDIATE | ADVANCED | EXPERT`; `yearsExperience` áp dụng cùng quy tắc `0..999.9` ở mục 2.4.
* **Phản hồi thành công (`200 OK`):** Đối tượng kỹ năng theo cấu trúc ở mục 2.3. Chỉ cập nhật trường khác null được gửi trong body. Thiếu hoặc null giữ nguyên giá trị cũ. Thiếu liên kết thuộc ứng viên hiện tại trả 404.
* **Mã lỗi dự kiến:** `400 Bad Request` (`INVALID_SKILL_REQUEST`), `401 Unauthorized`, `404 Not Found` (`SKILL_NOT_FOUND`). Không tìm thấy và không thuộc quyền sở hữu đều trả cùng 404 để tránh lộ dữ liệu người khác.

---

### 2.6. `DELETE /api/v1/profile/skills/{skillId}`
* **Mã thao tác (Operation ID):** `deleteCandidateSkill`
* **Mô tả:** Xóa một kỹ năng khỏi hồ sơ ứng viên.
* **Quyền truy cập:** Yêu cầu vai trò `ROLE_CANDIDATE`.
* **Tham số đường dẫn (Path Variable):** `skillId` (Long dương, `skills.id` trong danh mục).
* **Phản hồi thành công (`204 No Content`)**
* **Mã lỗi dự kiến:** `400 Bad Request` (`INVALID_SKILL_REQUEST`) nếu ID sai định dạng hoặc không dương, `401 Unauthorized`, `404 Not Found` (`SKILL_NOT_FOUND`) nếu ứng viên không có kỹ năng này hoặc bản ghi thuộc ứng viên khác.

### 2.7. Cấu trúc lỗi kỹ năng

Các lỗi nghiệp vụ dùng cấu trúc `ErrorResponse` chung:

```json
{
  "timestamp": "2026-11-26T10:00:00Z",
  "status": 400,
  "error": "INVALID_SKILL_REQUEST",
  "message": "yearsExperience phải từ 0 đến 999.9 và có tối đa một chữ số thập phân.",
  "path": "/api/v1/profile/skills",
  "errors": []
}
```

`error` nhận `INVALID_SKILL_REQUEST` (400), `SKILL_NOT_FOUND` (404) hoặc `SKILL_ALREADY_EXISTS` (409) theo các trường hợp ở trên. Response không chứa SQL, constraint name hoặc stack trace.

## 3. Lưu nghề quan tâm — FR-19 / UC-20 (W5-T2)

Danh tính lấy duy nhất từ `AuthenticatedUser`. Các API này dùng tài khoản, không yêu cầu đã tạo CandidateProfile.
Không nhận owner ID từ client. Chỉ `ROLE_CANDIDATE` được phép; thiếu JWT trả 401, Admin trả 403.
GET/POST/DELETE của saved occupations không nhận request body. Mọi body không rỗng,
kể cả `{}`, `null`, whitespace, JSON sai hoặc chunked, trả 400 `INVALID_SAVED_OCCUPATION_REQUEST`
trước khi gọi service; không tạo/xóa bookmark. Client chỉ gửi occupationId trong path cho POST/DELETE.
Nếu database không khả dụng ở bước kiểm tra User trong JWT filter, trả 503 `Service Unavailable`
với path gốc; không biến lỗi dịch vụ thành 401 hoặc xóa phiên của client.

### 3.1. `GET /api/v1/profile/saved-occupations`

Trả HTTP 200 và mảng các nghề của ứng viên hiện tại, mới lưu trước (`created_at DESC, id DESC`).
Không phân trang trong phiên bản này; chưa lưu nghề trả `[]`.

```json
[
  {
    "occupationId": 12,
    "occupationCode": "SOC-15-1252",
    "occupationTitle": "Software Developer",
    "industry": "Công nghệ thông tin",
    "savedAt": "2026-12-01T09:00:00Z",
    "demandScore": 72.5
  }
]
```

`industry` có thể null. `demandScore` lấy từ kỳ dữ liệu gần nhất, ưu tiên ID lớn hơn khi trùng ngày, và là null khi chưa có dữ liệu. Không trả entity, user ID hoặc thông tin xác thực.

### 3.2. `POST /api/v1/profile/saved-occupations/{occupationId}`

Không có request body. `occupationId` là Long dương của danh mục nghề.
Trả HTTP 200 và một đối tượng theo mục 3.1. Lưu lại nghề đã lưu là idempotent: trả nghề đã lưu với điểm nhu cầu mới nhất,
giữ nguyên `savedAt`, không tạo bản ghi thứ hai. Hai request đồng thời cũng chỉ tạo một bản ghi.

- 400 `INVALID_SAVED_OCCUPATION_REQUEST`: ID sai kiểu, tràn Long hoặc không dương.
- 404 `OCCUPATION_NOT_FOUND`: nghề không tồn tại.

### 3.3. `DELETE /api/v1/profile/saved-occupations/{occupationId}`

Bỏ lưu theo cặp `(authenticated userId, occupationId)`. Thành công trả 204, body rỗng.
ID sai trả 400 `INVALID_SAVED_OCCUPATION_REQUEST`.
Chưa lưu hoặc chỉ có user khác lưu trả cùng 404 `SAVED_OCCUPATION_NOT_FOUND`; không thay đổi dữ liệu user khác.
Lưu cùng một nghề cho hai tài khoản là hợp lệ.

### 3.4. ErrorResponse

Dùng cấu trúc chung `timestamp, status, error, message, path, errors` như mục 2.7.
Lỗi không chứa SQL, stack trace, constraint name hoặc dữ liệu của tài khoản khác.
## 3. Lưu nghề quan tâm — W5-T2

Frontend W5-T4 đã tích hợp theo hợp đồng trên nhánh `origin/feat/w5-t2-saved-occupations` tại `ff6960dbfc24c31e733e3437f31fa32fb3f5d496`. Backend của nhánh frontend hiện tại chưa chứa controller W5-T2; môi trường chạy cần triển khai backend có W5-T2 trước khi dùng lưu nghề. Không dùng mock thay thế khi endpoint chưa có.

Chỉ `ROLE_CANDIDATE` được phép. Danh tính lấy từ JWT; không gửi `userId`. Không yêu cầu đã khởi tạo CandidateProfile. Cả GET, POST và DELETE **không nhận body**; kể cả `{}` hoặc `null` đều bị từ chối bằng `400 INVALID_SAVED_OCCUPATION_REQUEST`.

| Phương thức và đường dẫn | Kết quả |
|---|---|
| `GET /api/v1/profile/saved-occupations` | 200, mảng nghề mới lưu trước (`created_at DESC, id DESC`), không phân trang; chưa lưu trả `[]` |
| `POST /api/v1/profile/saved-occupations/{occupationId}` | 200, một nghề đã lưu; idempotent, giữ nguyên `savedAt` khi đã lưu |
| `DELETE /api/v1/profile/saved-occupations/{occupationId}` | 204, không có body phản hồi |

Một phần tử phản hồi:

```json
{
  "occupationId": 12,
  "occupationCode": "SOC-15-1252",
  "occupationTitle": "Software Developer",
  "industry": "Công nghệ thông tin",
  "savedAt": "2026-12-01T09:00:00Z"
}
```

`industry` có thể null. ID không hợp lệ trả `400 INVALID_SAVED_OCCUPATION_REQUEST`. Lưu nghề không tồn tại trả `404 OCCUPATION_NOT_FOUND`; bỏ lưu liên kết không tồn tại/không thuộc ứng viên trả `404 SAVED_OCCUPATION_NOT_FOUND`. Thiếu/sai JWT trả 401; Admin trả 403. Dùng `ErrorResponse` chuẩn.

Giao diện `/profile/saved` hiển thị danh sách, thời điểm lưu và thao tác bỏ lưu. Các nút trên Top 10, Skill Gap và lịch sử dùng chung trạng thái trong phiên ứng viên; không cập nhật thành công trước phản hồi API. Bỏ lưu đã bị tab khác xóa được đồng bộ như đã bỏ lưu khi server trả đúng `404 SAVED_OCCUPATION_NOT_FOUND`; các lỗi khác vẫn được báo.
