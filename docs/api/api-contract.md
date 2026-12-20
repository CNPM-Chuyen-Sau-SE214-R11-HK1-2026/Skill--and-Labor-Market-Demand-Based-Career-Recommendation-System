# Đặc tả Hợp đồng REST API (REST API Contract Specification)

**Phiên bản:** 1.1.0 (W1-T5, 2026-10-29)
**Giao thức:** HTTPS / RESTful JSON
**Đường dẫn cơ sở (Base URL):** `/api/v1`
**Chuẩn định dạng:** JSON (`Content-Type: application/json; charset=utf-8`)
**Quy ước đặt tên khóa JSON:** `camelCase`
**Định dạng ngày giờ:** ISO-8601 UTC (`YYYY-MM-DDTHH:mm:ssZ`)
**Cơ chế xác thực:** HTTP Header `Authorization: Bearer <JWT_TOKEN>`

---

## 1. Chuẩn quy ước chung (Global Conventions)

### 1.1. Cấu trúc phản hồi thành công (Standard Success Response)
Đối với các thao tác truy vấn đơn hoặc cập nhật, trả về trực tiếp đối tượng dữ liệu JSON hoặc danh sách. Đối với các thao tác phân trang, sử dụng cấu trúc:

```json
{
  "content": [ ... ],
  "pageNumber": 0,
  "pageSize": 20,
  "totalElements": 150,
  "totalPages": 8,
  "last": false
}
```

### 1.2. Cấu trúc phản hồi lỗi chuẩn (Standard Error Response)
Mọi phản hồi lỗi (HTTP status $\ge 400$) trả về định dạng thống nhất:

```json
{
  "timestamp": "2026-10-22T15:30:00Z",
  "status": 400,
  "error": "Bad Request",
  "message": "Dữ liệu đầu vào không hợp lệ",
  "path": "/api/v1/auth/register",
  "errors": [
    {
      "field": "email",
      "rejectedValue": "invalid-email",
      "reason": "Email không đúng định dạng hợp lệ"
    }
  ]
}
```

---

## 2. Danh mục chi tiết các Endpoint (Endpoint Specifications)

### 2.0. Điểm kiểm tra trạng thái dịch vụ (System Health Check - `/api/health`)

#### `GET /api/health`
* **Mã thao tác (Operation ID):** `healthCheck`
* **Mô tả:** Kiểm tra trạng thái hoạt động cơ bản của hệ thống backend. Endpoint này phản hồi tức thời mà không phụ thuộc vào kết nối cơ sở dữ liệu PostgreSQL và độc lập hoàn toàn với các endpoint nội bộ của Spring Boot Actuator.
* **Đường dẫn (Path):** `/api/health` *(Lưu ý: Endpoint này nằm trực tiếp tại root `/api/health`, không nằm dưới tiền tố phiên bản `/api/v1`)*.
* **Module chịu trách nhiệm:** `common`
* **Quyền truy cập:** Công khai (`Public`) - Không yêu cầu JWT Token.
* **Request Body:** Không có.
* **Phản hồi thành công (`200 OK`):**
  ```json
  {
    "status": "UP"
  }
  ```
* **Mã lỗi dự kiến:** Endpoint này luôn phản hồi HTTP 200 `{"status": "UP"}` khi tiến trình Spring Boot đang chạy và sẵn sàng tiếp nhận kết nối HTTP.

---

### 2.1. Phân hệ Xác thực & Tài khoản (`/api/v1/auth`)

**Trạng thái triển khai:** Ba endpoint auth dưới đây đã có mã nguồn. Các endpoint
profile/taxonomy/recommendation/admin phía dưới vẫn là hợp đồng cho các task tiếp theo;
W1-T5 chỉ đặt quy tắc Security cho các nhóm URL đó.

**JWT:** HS256, `sub=email`, `userId` là số nguyên dương, `role` là
`ROLE_CANDIDATE` hoặc `ROLE_ADMIN`; có `iat` và `exp`. Mặc định 24 giờ,
`expiresIn` tính bằng giây theo `JWT_EXPIRATION_MS`.
Mỗi request đọc lại `users` để từ chối tài khoản không tồn tại, bị khóa, đổi email
hoặc đổi vai trò kể từ lúc cấp token. Token sai/hết hạn trả 401 JSON.
Nếu bước kiểm tra tài khoản trong JWT filter không truy cập được database hoặc không mở được
transaction, trả **503 Service Unavailable** theo ErrorResponse, giữ `path` request gốc và
không thêm `WWW-Authenticate`. Đây là lỗi dịch vụ, không phải bằng chứng JWT hết hạn;
client không được xóa phiên như khi nhận 401. Không lộ SQL hoặc thông tin kết nối.

**Dữ liệu đầu vào:** Email được trim và chuyển chữ thường; fullName/phone được trim.
Không trim mật khẩu. Mật khẩu dài 8–64 ký tự và tối đa 72 byte UTF-8, không chứa NUL.
`phone` tùy chọn được lưu bằng migration V2. Không có API đăng ký admin:
role luôn được đặt phía server là `ROLE_CANDIDATE`.
JSON có trường lạ (vd. `role`, `isActive`, `userId`) bị từ chối 400.
`errors[].rejectedValue` luôn là null để tránh trả lại mật khẩu/dữ liệu cá nhân.
Đăng ký/đăng nhập bỏ qua Bearer cũ để người dùng có thể đăng nhập lại.
Chi tiết triển khai và kiểm chứng: [W1-T5](../development/w1-t5-auth-guide.md).


#### `POST /api/v1/auth/register`
* **Mã thao tác (Operation ID):** `registerCandidate`
* **Mô tả:** Đăng ký tài khoản ứng viên mới.
* **Module chịu trách nhiệm:** `auth`
* **Quyền truy cập:** Công khai (`Public`)
* **Request Body:**
  ```json
  {
    "email": "candidate@example.com",     // String, email format, required, max 100
    "password": "SecurePassword123!",    // String, min 8, max 64, required
    "fullName": "Nguyễn Văn A",          // String, required, max 100
    "phone": "0901234567"                // String, optional, max 20
  }
  ```
* **Phản hồi thành công (`201 Created`):**
  ```json
  {
    "id": 1,
    "email": "candidate@example.com",
    "fullName": "Nguyễn Văn A",
    "role": "ROLE_CANDIDATE",
    "status": "ACTIVE",
    "createdAt": "2026-10-22T15:30:00Z"
  }
  ```
* **Mã lỗi dự kiến:**
  * `400 Bad Request`: Thiếu trường bắt buộc hoặc mật khẩu không đủ độ dài.
  * `409 Conflict`: Email đã tồn tại trong hệ thống.

---

#### `POST /api/v1/auth/login`
* **Mã thao tác (Operation ID):** `login`
* **Mô tả:** Xác thực danh tính và phát hành JWT Bearer Token.
* **Module chịu trách nhiệm:** `auth`
* **Quyền truy cập:** Công khai (`Public`)
* **Request Body:**
  ```json
  {
    "email": "candidate@example.com",     // String, required
    "password": "SecurePassword123!"     // String, required
  }
  ```
* **Phản hồi thành công (`200 OK`):**
  ```json
  {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "tokenType": "Bearer",
    "expiresIn": 86400,
    "user": {
      "id": 1,
      "email": "candidate@example.com",
      "fullName": "Nguyễn Văn A",
      "role": "ROLE_CANDIDATE"
    }
  }
  ```
* **Mã lỗi dự kiến:**
  * `400 Bad Request`: Thiếu email hoặc mật khẩu.
  * `401 Unauthorized`: Sai thông tin đăng nhập hoặc tài khoản bị khóa.

* **Đặc tả cấu trúc JWT Payload Claims chuẩn hóa (GAP-04):**
  Khi xác thực thành công, access token trả về là một JSON Web Token (JWT) được ký bằng thuật toán HMAC-SHA256 (`HS256`) với khóa bí mật cấu hình qua biến môi trường `JWT_SECRET` (kèm fallback mặc định phục vụ phát triển cục bộ). Thời gian hiệu lực mặc định của token là 24 giờ (86.400.000 ms).
  Payload của JWT bắt buộc chứa chính xác 3 claim chuẩn hóa sau:

  | Tên Claim | Kiểu dữ liệu | Mô tả | Ví dụ giá trị | Ghi chú & Tiêu chuẩn sử dụng |
  | :--- | :--- | :--- | :--- | :--- |
  | `sub` | `String` | Email định danh của người dùng (Subject) | `"candidate@example.com"` | Khóa email chuẩn theo RFC 7519, dùng cho Spring Security `UserDetails.getUsername()` |
  | `userId` | `Long` (Numeric) | Khóa chính của người dùng trong CSDL (`users.id`) | `1` | Dùng để định danh thực thể hồ sơ (`candidate_profiles.user_id`), trích xuất an toàn phía backend |
  | `role` | `String` | Vai trò bảo mật kèm tiền tố `ROLE_` | `"ROLE_CANDIDATE"` hoặc `"ROLE_ADMIN"` | Đánh giá phân quyền trực tiếp qua `SimpleGrantedAuthority(role)`. Không nhân bản hay ghép thêm tiền tố `ROLE_` |

* **Nguyên tắc tạo và tiêu thụ Token (Token Generation & Consumption Rules):**
  - **Phía Backend khi phát hành token:** `JwtTokenProvider` bắt buộc đặt đúng 3 khóa claim `sub`, `userId`, `role`.
  - **Phía Backend khi xác thực request:** `JwtAuthenticationFilter` giải mã token, đọc `role` trực tiếp đưa vào `GrantedAuthority` mà không nối thêm tiền tố `ROLE_` (do `role` đã chứa sẵn tiền tố này), trích xuất `userId` và `sub` phục vụ gắn vào `UsernamePasswordAuthenticationToken`.
  - **Phía Frontend:** Có thể decode payload để lấy `userId` và `role` phục vụ hiển thị UI và điều hướng route phù hợp.

---

#### `GET /api/v1/auth/me`
* **Mã thao tác (Operation ID):** `getCurrentUser`
* **Mô tả:** Lấy thông tin tài khoản hiện tại từ JWT token.
* **Module chịu trách nhiệm:** `auth`
* **Quyền truy cập:** Yêu cầu xác thực (`ROLE_CANDIDATE` hoặc `ROLE_ADMIN`)
* **Header:** `Authorization: Bearer <token>`
* **Phản hồi thành công (`200 OK`):**
  ```json
  {
    "id": 1,
    "email": "candidate@example.com",
    "fullName": "Nguyễn Văn A",
    "phone": "0901234567",
    "role": "ROLE_CANDIDATE",
    "status": "ACTIVE",
    "createdAt": "2026-10-22T15:30:00Z"
  }
  ```
* **Mã lỗi dự kiến:** `401 Unauthorized`.

---

### 2.2. Phân hệ Hồ sơ ứng viên & Kỹ năng cá nhân (/api/v1/profile)

> [!NOTE]
> Toàn bộ hợp đồng chi tiết, quy tắc bảo mật quyền sở hữu tài nguyên và các trường hợp lỗi HTTP 404/400 của phân hệ Profile đã được tách riêng và do **Phạm Ngọc Gia Khang (W2-T2)** sở hữu độc quyền tại:
>
> 👉 [**Đặc tả Hợp đồng REST API Phân hệ Hồ sơ Ứng viên (docs/api/profile.md)**](./profile.md)
>
> **Tóm tắt danh mục endpoints:**
> - GET /api/v1/profile: Lấy thông tin hồ sơ (trả HTTP 404 PROFILE_NOT_FOUND nếu chưa tạo, không tự sinh ngầm).
> - PUT /api/v1/profile: Tạo mới hoặc cập nhật hồ sơ (validate salaryMin <= salaryMax).
> - GET /api/v1/profile/skills: Danh sách kỹ năng của ứng viên.
> - POST /api/v1/profile/skills: Thêm kỹ năng cá nhân (tham chiếu common.entity.Skill).
> - PUT /api/v1/profile/skills/{skillId}: Cập nhật mức độ thành thạo / số năm kinh nghiệm.
> - DELETE /api/v1/profile/skills/{skillId}: Xóa kỹ năng khỏi hồ sơ (204 No Content).
> - GET /api/v1/profile/saved-occupations: Mảng nghề quan tâm của ứng viên hiện tại.
> - POST /api/v1/profile/saved-occupations/{occupationId}: Lưu nghề idempotent (200), giữ nguyên thời điểm khi lưu lại.
> - DELETE /api/v1/profile/saved-occupations/{occupationId}: Bỏ lưu nghề chính chủ (204); chưa lưu trả 404.

---

### 2.3. Phân hệ Khám phá nghề nghiệp & Danh mục Taxonomy (/api/v1/occupations, /api/v1/skills)

> [!NOTE]
> Toàn bộ hợp đồng chi tiết và định dạng dữ liệu Seed Data V3 của phân hệ Taxonomy đã được tách riêng và do **Huỳnh Long Bảo Khanh (W2-T3)** sở hữu độc quyền tại:
>
> 👉 [**Đặc tả Hợp đồng REST API Phân hệ Danh mục Nghề nghiệp & Kỹ năng (docs/api/taxonomy.md)**](./taxonomy.md)
>
> **Tóm tắt danh mục endpoints:**
> - GET /api/v1/occupations: Phân trang, tìm kiếm theo từ khóa, lọc theo nhóm ngành (công khai).
> - GET /api/v1/occupations/{id}: Xem chi tiết nghề, danh sách kỹ năng trọng số và chỉ số LMI (công khai).
> - GET /api/v1/skills: Danh mục từ điển kỹ năng chuẩn hóa O*NET/ESCO (công khai).

---

### 2.4. Phân hệ Gợi ý nghề nghiệp & Chẩn đoán khoảng cách kỹ năng (`/api/v1/recommendations`)

#### `GET /api/v1/recommendations`
* **Mã thao tác (Operation ID):** `getPersonalizedRecommendations`
* **Mô tả:** Tạo danh sách gợi ý nghề nghiệp cá nhân hóa dựa trên hồ sơ kỹ năng của ứng viên và chỉ báo nhu cầu thị trường, đồng thời lưu 01 bản ghi audit vào bảng `recommendation_logs` cho ứng viên hiện tại.
* **Module chịu trách nhiệm:** `recommendation`
* **Quyền truy cập:** Yêu cầu xác thực (`ROLE_CANDIDATE`)
* **Tham số truy vấn (Query Params):**
  * `limit`: Số lượng nghề gợi ý trả về (Integer, default: `10`, min: `1`, max: `50`)
* **Phản hồi thành công (`200 OK`):**
  ```json
  [
    {
      "rank": 1,
      "occupationId": 101,
      "occupationCode": "SOC-15-1252",
      "occupationTitle": "Software Developer / Kỹ sư phần mềm",
      "groupName": "Công nghệ thông tin",
      "finalScore": 86.4,
      "scoreBreakdown": {
        "skillMatchPct": 85.0,
        "demandScore": 88.5,
        "preferenceMatchPct": 90.0,
        "formula": "0.6 * SkillMatch + 0.3 * DemandScore + 0.1 * PrefMatch"
      },
      "marketGrowth": "+12.4%",
      "matchedSkillsCount": 6,
      "totalRequiredSkillsCount": 8,
      "explanation": "6 of 8 required skills matched; demand and preference fit: 88.5 and 90.0."
    }
  ]
  ```
  *(Lưu ý: `groupName` có thể `null`; `marketGrowth` trả `"N/A"` khi nghề chưa có chỉ số tăng trưởng LMI.)*
* **W5-T1 semantic correction:** `totalRequiredSkillsCount` counts only mappings with `isRequired == true`; `matchedSkillsCount` counts the candidate's matched required mappings. `explanation` uses those same required-only counts. Optional mappings still contribute to the weighted `skillMatchPct`; field names are unchanged.
* **LMI selection:** fetch only the latest snapshot per `(occupation, region)`, ordered by `snapshotDate DESC, id DESC`. Select a preferred-location match, then `NATIONAL`, then the first available row in that deterministic order. Missing LMI contributes neutral `demandScore = 50` to scoring.
* **Mã lỗi dự kiến:**
  * `400 Bad Request` (`NO_SKILLS_DECLARED`): Ứng viên chưa khai báo bất kỳ kỹ năng nào trong hồ sơ.
  * `400 Bad Request` (`INVALID_LIMIT`): Tham số `limit` nằm ngoài khoảng `[1, 50]`.
  * `400 Bad Request` (`INVALID_PARAMETER`): Tham số `limit` không phải số nguyên hợp lệ.
  * `401 Unauthorized`.
  * `403 Forbidden`: Tài khoản không có vai trò `ROLE_CANDIDATE`.

> [!NOTE]
> **Trạng thái tích hợp Frontend (đã đối chiếu mã nguồn W3-T1 trên `origin/main`):**
> * Giao diện `/recommendations` gọi `GET /recommendations?limit=10` qua Axios client chung (`VITE_API_BASE_URL` chứa sẵn `/api/v1`).
> * Đã xác nhận với `RecommendationServiceImpl` (W3-T1): HTTP `400` khi chưa khai báo kỹ năng trả `error: "NO_SKILLS_DECLARED"` (tách biệt với `INVALID_LIMIT` và `INVALID_PARAMETER`). Frontend kiểm tra chính xác mã `NO_SKILLS_DECLARED`, kiểm tra cấu trúc mảng phản hồi (sai cấu trúc → hiển thị lỗi tải dữ liệu; `[]` hợp lệ → hiển thị trạng thái rỗng).

---

#### `GET /api/v1/recommendations/preview`

Dành cho Dashboard ứng viên. Cùng quyền truy cập, tham số `limit`, kết quả và lỗi
như `GET /api/v1/recommendations`. Endpoint xem trước không ghi `RecommendationLog`.
Trang gợi ý đầy đủ tiếp tục sử dụng endpoint hiện có để ghi lịch sử.

#### `GET /api/v1/recommendations/{occupationId}/skill-gap`
* **Mã thao tác (Operation ID):** `getSkillGapDiagnostic`
* **Mô tả:** Chẩn đoán khoảng cách kỹ năng chi tiết giữa ứng viên và một nghề nghiệp mục tiêu.
* **Module chịu trách nhiệm:** `recommendation`
* **Quyền truy cập:** Yêu cầu xác thực (`ROLE_CANDIDATE`)
* **Phản hồi thành công (`200 OK`):**
  ```json
  {
    "occupationId": 101,
    "occupationTitle": "Software Developer / Kỹ sư phần mềm",
    "matchPercentage": 75.0,
    "matchedSkills": [
      {
        "skillId": 12,
        "name": "Java",
        "userProficiency": "INTERMEDIATE",
        "requiredImportance": "HIGH",
        "importanceWeight": 1.00
      },
      {
        "skillId": 15,
        "name": "SQL",
        "userProficiency": "ADVANCED",
        "requiredImportance": "HIGH",
        "importanceWeight": 0.85
      }
    ],
    "missingEssentialSkills": [
      {
        "skillId": 33,
        "name": "Spring Boot / Web Frameworks",
        "requiredImportance": "HIGH",
        "importanceWeight": 0.90,
        "priority": "CRITICAL",
        "recommendationNote": "Develop this required skill (CRITICAL priority; importance weight 0.90) to improve your match for this occupation."
      }
    ],
    "missingOptionalSkills": [
      {
        "skillId": 45,
        "name": "Docker & Kubernetes",
        "requiredImportance": "MEDIUM",
        "importanceWeight": 0.50,
        "priority": "MEDIUM",
        "recommendationNote": "Develop this optional skill (MEDIUM priority; importance weight 0.50) to improve your match for this occupation."
      }
    ]
  }
  ```
  *(Lưu ý: `requiredImportance` nhận `HIGH` (`>= 0.70`), `MEDIUM` (`>= 0.40`), `LOW` (`< 0.40`); `priority` nhận `CRITICAL`, `HIGH`, `MEDIUM`, `LOW`.)*
* **FR-17:** missing essential skills precede optional development goals; within each list order by `importanceWeight DESC`, then `skillId ASC`. `recommendationNote` describes required/optional status and weight-based priority rather than suggesting unverified courses. Required weight `>= 0.70` is `CRITICAL`, other required is `HIGH`; optional weight `>= 0.40` is `MEDIUM`, otherwise `LOW`.
* **Mã lỗi dự kiến:** `400 Bad Request` (`INVALID_PARAMETER`), `401 Unauthorized`, `403 Forbidden`, `404 Not Found`.

> [!NOTE]
> **Trạng thái tích hợp Frontend (đã đối chiếu mã nguồn W3-T1 trên `origin/main`):**
> * Giao diện `/recommendations/:occupationId/skill-gap` gọi `GET /recommendations/{occupationId}/skill-gap` qua Axios client chung và kiểm tra cấu trúc `SkillGapResponse` trước khi hiển thị.
> * W4-T4 hiển thị `requiredImportance` ở cả nhóm đã có và nhóm còn thiếu, cùng `priority` khi có và trọng số thực từ API. Luồng và hướng dẫn nghiệm thu: [W4-T4](../development/w4-t4-candidate-flow.md).
> * Đã xác nhận với `MatchedSkillResponse` và `MissingSkillResponse` (W3-T1): trường trọng số là `importanceWeight` (kiểu `BigDecimal` → JSON number trong `[0.00, 1.00]`), `requiredImportance` nhận `HIGH | MEDIUM | LOW`, `priority` nhận `CRITICAL | HIGH | MEDIUM | LOW`. Frontend hiển thị `importanceWeight` trực tiếp khi là số hữu hạn và **không** suy diễn từ `priority` hay điền giá trị mặc định.

---

#### `GET /api/v1/recommendations/compare` (FR-18)
* **Operation ID:** `compareCareers`; module `recommendation`; authentication requires `ROLE_CANDIDATE`.
* **Query:** `occupationIds=1,2,3`. A required comma-separated list of 2–4 unique positive decimal Java `Long` IDs (`1..9223372036854775807`). Surrounding token whitespace is trimmed. Empty tokens, signs, non-digits, overflow, duplicates (including `01,1`), and lists outside 2–4 IDs are invalid.
* **Response:** a direct JSON array in exactly the requested ID order, not score/rank order. No `recommendation_logs` writes.
* **Exact per-item fields:** `occupationId`, `occupationCode`, `occupationTitle`, `groupName`, `finalScore`, `scoreBreakdown`, `matchPercentage`, `matchedSkills`, `missingEssentialSkills`, `missingOptionalSkills`, `lmi`, `salary`.
  * `finalScore` is the composite score `[0,100]`: `0.6 * SkillMatch + 0.3 * DemandScore + 0.1 * PrefMatch`, rounded to one decimal. It is NOT a skill-match percentage.
  * `scoreBreakdown` reuses `ScoreBreakdownResponse`: `skillMatchPct`, `demandScore`, `preferenceMatchPct`, `formula`.
  * `matchPercentage` reuses the `SkillGapResponse` name and means only weighted skill match `[0,100]`, equal to `scoreBreakdown.skillMatchPct`, rounded to one decimal. Required and optional mappings both participate in the existing weighted formula.
  * `matchedSkills` reuses `MatchedSkillResponse`: `skillId`, `name`, `userProficiency`, `requiredImportance`, `importanceWeight`.
  * `missingEssentialSkills` and `missingOptionalSkills` reuse `MissingSkillResponse`: `skillId`, `name`, `requiredImportance`, `importanceWeight`, `priority`, `recommendationNote`. Group by `isRequired`; within each list order by weight descending, then skill ID ascending, as in Skill Gap.
  * `lmi`: `region` (string), `demandScore` (decimal points), `growthRatePct` (decimal percent), `openJobPostingsCount` (integer), `snapshotDate` (ISO date). Select latest-per-region using the recommendation fallback documented above. If no indicator exists, `lmi` is `null`, and `scoreBreakdown.demandScore` of `50` is a neutral default, not real market data. Preserve nullable source metrics as `null`; zero postings remains `0`.
  * `salary`: `entry` and `mid` (nullable decimal reference values from `entrySalaryAvg` and `midSalaryAvg`), `currency` (constant `"VND"`). No pay period is asserted. Preserve null salaries and nullable `groupName`; do not substitute zero or empty strings.
* **Errors:** existing `ErrorResponse` fields `timestamp`, `status`, `error`, `message`, `path`, `errors` (empty array for these failures).
  * `400 INVALID_PARAMETER`: missing, blank, malformed, duplicate, nonpositive/overflow ID, or count outside 2–4. Validate the ID list before database access.
  * `404 RESOURCE_NOT_FOUND`: any unknown requested ID; `message` lists every missing ID in request order. Check existence before candidate skills, so unknown IDs take precedence over `NO_SKILLS_DECLARED`.
  * `400 NO_SKILLS_DECLARED`: known IDs but the authenticated candidate has no declared skills.
  * `401 Unauthorized` / `403 Forbidden` follow the existing authentication/security responses. Candidate identity comes only from the authenticated principal; a caller's `userId` query parameter cannot select another candidate.

---

#### `GET /api/v1/recommendations/history`
* **Mã thao tác (Operation ID):** `getRecommendationHistory`
* **Mô tả:** Truy xuất lịch sử các lần sinh gợi ý nghề nghiệp của chính ứng viên đang đăng nhập từ bảng `recommendation_logs`, phân trang chuẩn `PageResponse` và sắp xếp mới nhất trước (`recommendationDate DESC, id DESC`).
* **Module chịu trách nhiệm:** `recommendation`
* **Quyền truy cập:** Yêu cầu xác thực (`ROLE_CANDIDATE`)
* **Nguyên tắc bảo mật quyền sở hữu (IDOR Guarantee):** Định danh `userId` được trích xuất duy nhất từ `@AuthenticationPrincipal AuthenticatedUser` trong `SecurityContextHolder`; mọi tham số `userId` truyền qua query string đều bị bỏ qua hoàn toàn.
* **Tham số truy vấn (Query Params):**
  * `page`: Số trang, 0-indexed (`Integer`, default: `0`, min: `0`)
  * `size`: Số phần tử trên mỗi trang (`Integer`, default: `20`, min: `1`, max: `100`)
* **Phản hồi thành công (`200 OK`):** Cấu trúc phân trang `PageResponse<RecommendationHistoryItemResponse>`:
  ```json
  {
    "content": [
      {
        "id": 55,
        "occupationId": 101,
        "occupationCode": "SOC-15-1252",
        "occupationTitle": "Software Developer / Kỹ sư phần mềm",
        "groupName": "Công nghệ thông tin",
        "matchScore": 86.40,
        "skillGapCount": 2,
        "recommendationDate": "2026-11-25T10:15:30Z",
        "createdAt": "2026-11-25T10:15:30Z",
        "inputSnapshot": {
          "limit": 10,
          "userSkillIds": [12, 15],
          "topRecommendations": [
            {
              "rank": 1,
              "occupationId": 101,
              "finalScore": 86.4
            }
          ]
        }
      }
    ],
    "pageNumber": 0,
    "pageSize": 20,
    "totalElements": 1,
    "totalPages": 1,
    "last": true
  }
  ```
  *(Lưu ý: `groupName` và `inputSnapshot` có thể `null` nếu nghề nghiệp không thuộc nhóm nào hoặc bản ghi log không có snapshot JSON hợp lệ. Các trường thời gian ISO-8601 UTC như `recommendationDate` và `createdAt` có thể bao gồm phần thập phân giây tùy chọn theo định dạng `YYYY-MM-DDTHH:mm:ss[.SSSSSS]Z`.)*
* **Mã lỗi dự kiến:**
  * `400 Bad Request` (`INVALID_PAGINATION`): `page < 0`, `size < 1` hoặc `size > 100`.
  * `400 Bad Request` (`INVALID_PARAMETER`): `page` hoặc `size` không phải số nguyên hợp lệ.
  * `401 Unauthorized`: Thiếu hoặc sai JWT token.
  * `403 Forbidden`: Tài khoản không có vai trò `ROLE_CANDIDATE`.

---

### Tích hợp giao diện ứng viên W5-T4

- `/recommendations/history` gọi endpoint lịch sử ở trên với `page` bắt đầu từ 0, `size=10`, kiểm tra `PageResponse` trước khi hiển thị.
- Điểm khớp, số kỹ năng thiếu và thời gian là dữ liệu của bản ghi lịch sử. Nút **Xem lại Skill Gap** gọi endpoint Skill Gap theo hồ sơ hiện tại; không phải ảnh chụp lịch sử của phân tích kỹ năng.
- Lưu/bỏ lưu và danh sách nghề quan tâm dùng hợp đồng W5-T2 tại [Profile](profile.md#3-lưu-nghề-quan-tâm--w5-t2).
- **Frontend compare đã tích hợp W5-T1 (MP-66/W6-T2):** `/recommendations/compare` gọi thật `GET /api/v1/recommendations/compare` qua `apiClient` khi chọn 2–4 nghề; lựa chọn được chuẩn hóa trong URL `?ids=` (ID nguyên dương không trùng, tối đa 4). Kết quả hiển thị đúng thứ tự `occupationIds` yêu cầu: điểm tổng hợp `finalScore`, phân rã `scoreBreakdown`, tỷ lệ khớp kỹ năng `matchPercentage`, kỹ năng đã khớp/thiếu, chỉ số LMI và mức lương tham khảo. `lmi === null` hiển thị "Chưa có dữ liệu thị trường" (không xem `demandScore = 50` trung tính là dữ liệu thật); `salary.entry`/`mid` null giữ nguyên "Chưa có dữ liệu", không thay bằng 0. Đã xử lý rõ `NO_SKILLS_DECLARED` (kèm nút điều hướng `/profile`), `RESOURCE_NOT_FOUND`, `INVALID_PARAMETER` và lỗi mạng (nút Thử lại); không fallback mock. Bảng so sánh cuộn ngang trong vùng riêng, không tràn trang ở 375/768/1366px.
- Hướng dẫn và trạng thái nghiệm thu: [W5-T4](../development/w5-t4-candidate-history-saved.md).

### 2.5. Phân hệ Quản trị hệ thống & Dữ liệu (`/api/v1/admin`)

#### `GET /api/v1/admin/users`
* **Mã thao tác (Operation ID):** `adminListUsers`
* **Mô tả:** Quản lý danh sách tài khoản người dùng trong hệ thống.
* **Module chịu trách nhiệm:** `admin`
* **Quyền truy cập:** Yêu cầu vai trò Quản trị viên (`ROLE_ADMIN`)
* **Tham số:** `page` (mặc định `0`), `size` (mặc định `20`, tối đa `100`), `email`, `role`, `active`; `status=ACTIVE|INACTIVE` được hỗ trợ tương đương `active` để tương thích hợp đồng ban đầu. Email rỗng hoặc chỉ có khoảng trắng được xem như không có filter.
* **Phân trang:** Offset tối đa là `Integer.MAX_VALUE`. Kết quả được sắp xếp theo `createdAt DESC`, sau đó `id DESC` để ổn định thứ tự khi timestamp trùng nhau.
* **Phản hồi thành công (`200 OK`):** `PageResponse<AdminUserResponse>` với các trường người dùng `id`, `email`, `fullName`, `role`, `active`, `createdAt`, `updatedAt`. Không trả `passwordHash`.
* **Mã lỗi dự kiến:** `400 INVALID_PAGINATION`, `400 INVALID_ROLE`, `400 INVALID_USER_STATUS`, `400 INVALID_ADMIN_REQUEST` khi query/path parameter sai kiểu, `401 Unauthorized`, `403 Forbidden`.

---

#### `PATCH /api/v1/admin/users/{id}/status`
* **Mã thao tác (Operation ID):** `adminUpdateUserStatus`
* **Quyền truy cập:** Yêu cầu `ROLE_ADMIN`.
* **Request Body:** `{ "active": true|false }`.
* **Phản hồi thành công (`200 OK`):** `AdminUserResponse` sau cập nhật.
* **Quy tắc:** Thao tác idempotent; quản trị viên không được tự vô hiệu hóa tài khoản của chính mình.
* **Mã lỗi dự kiến:** `400 SELF_DEACTIVATION_NOT_ALLOWED`, `400 INVALID_ADMIN_REQUEST` khi ID sai kiểu, `404 USER_NOT_FOUND`, `401 Unauthorized`, `403 Forbidden`.

---

#### `PATCH /api/v1/admin/users/{id}/role`
* **Mã thao tác (Operation ID):** `adminUpdateUserRole`
* **Quyền truy cập:** Yêu cầu `ROLE_ADMIN`.
* **Request Body:** `{ "role": "ROLE_CANDIDATE"|"ROLE_ADMIN" }`.
* **Phản hồi thành công (`200 OK`):** `AdminUserResponse` sau cập nhật.
* **Quy tắc:** Thao tác idempotent; quản trị viên không được tự đổi vai trò của chính mình xuống `ROLE_CANDIDATE`. Việc đổi vai trò của tài khoản khác giữ nguyên hành vi hiện có.
* **Mã lỗi dự kiến:** `400 INVALID_ROLE`, `400 SELF_ROLE_DOWNGRADE_NOT_ALLOWED`, `400 INVALID_ADMIN_REQUEST` khi ID sai kiểu, `404 USER_NOT_FOUND`, `401 Unauthorized`, `403 Forbidden`.

---

#### `GET /api/v1/admin/stats`
* **Mã thao tác (Operation ID):** `adminGetSystemStats`
* **Quyền truy cập:** Yêu cầu `ROLE_ADMIN`.
* **Phản hồi thành công (`200 OK`):** Tổng số `users`, `candidate_profiles`, `occupations`, `skills`, `market_demand_indicators` và `recommendation_logs` qua các trường `totalUsers`, `totalProfiles`, `totalOccupations`, `totalSkills`, `totalLmiRecords`, `totalRecommendationLogs`.
* **Mã lỗi dự kiến:** `401 Unauthorized`, `403 Forbidden`.

---

#### `POST /api/v1/admin/lmi/import`
* **Mã thao tác (Operation ID):** `importMarketData`
* **Mô tả:** Nhập chỉ số thị trường lao động hàng loạt (upsert theo khóa tự nhiên `(occupation_id, region, snapshot_date)`). Xem đặc tả đầy đủ tại [Hợp đồng Phân hệ LMI (docs/api/lmi.md)](./lmi.md).
* **Module chịu trách nhiệm:** `admin` & `lmi`
* **Quyền truy cập:** Yêu cầu vai trò Quản trị viên (`ROLE_ADMIN`)
* **Request Body (`LmiImportRequest`, bắt buộc bọc trong `{ "items": [...] }`):** Xem quy tắc đầy đủ tại [Hợp đồng LMI](./lmi.md#21-post-apiv1adminlmiimport).
  ```json
  {
    "items": [
      {
        "occupationId": 1,
        "occupationCode": "SOC-15-1252",
        "region": "HCMC",
        "demandScore": 88.50,
        "growthRatePct": 12.40,
        "openJobPostingsCount": 1250,
        "competitiveIndex": 2.80,
        "snapshotDate": "2026-11-01"
      }
    ]
  }
  ```
* **Phản hồi thành công (`200 OK`):**
  ```json
  {
    "totalRecordsProcessed": 1,
    "recordsInserted": 0,
    "recordsUpdated": 1,
    "timestamp": "2026-11-19T12:00:00Z"
  }
  ```
* **Mã lỗi dự kiến:** `400 Bad Request` (`INVALID_LMI_REQUEST`, `INVALID_OCCUPATION`), `401 Unauthorized`, `403 Forbidden`, `409 Conflict` (`LMI_CONCURRENT_CONFLICT`).

---

#### Quản trị Danh mục Nghề nghiệp, Kỹ năng & Ánh xạ (`/api/v1/admin/occupations*`, `/api/v1/admin/skills*` — `W4-T3`)
* **Module chịu trách nhiệm:** `taxonomy` (`AdminTaxonomyController`)
* **Quyền truy cập:** Yêu cầu vai trò Quản trị viên (`ROLE_ADMIN`)
* **Danh mục endpoints:**
  * `POST /api/v1/admin/occupations` (`201 Created`), `PUT /api/v1/admin/occupations/{id}` (`200 OK`), `DELETE /api/v1/admin/occupations/{id}` (`204 No Content`), `GET /api/v1/admin/occupation-groups` (`200 OK`).
  * `POST /api/v1/admin/skills` (`201 Created`), `PUT /api/v1/admin/skills/{id}` (`200 OK`), `DELETE /api/v1/admin/skills/{id}` (`204 No Content`), `GET /api/v1/admin/skill-categories` (`200 OK`).
  * `GET /api/v1/admin/occupations/{id}/skills` (`200 OK`), `POST /api/v1/admin/occupations/{id}/skills` (`201 Created` / `200 OK` upsert với `skillId`, `importanceWeight` trong `[0.00, 1.00]`, `isRequired`), `PUT /api/v1/admin/occupations/{id}/skills/{skillId}` (`200 OK`), `DELETE /api/v1/admin/occupations/{id}/skills/{skillId}` hoặc `?skillId=...` (`204 No Content`).
* **Mã lỗi dự kiến:** `400 Bad Request` (`INVALID_OCCUPATION_REQUEST`, `INVALID_SKILL_REQUEST`, `INVALID_OCCUPATION_SKILL_REQUEST`, `INVALID_PARAMETER`), `401 Unauthorized`, `403 Forbidden`, `404 Not Found` (`RESOURCE_NOT_FOUND`), `409 Conflict` (`OCCUPATION_CODE_ALREADY_EXISTS`, `SKILL_CODE_ALREADY_EXISTS`, `OCCUPATION_SKILL_CONFLICT`).
* **Đặc tả Request/Response chi tiết:** Xem [Hợp đồng Phân hệ Taxonomy (docs/api/taxonomy.md#3)](./taxonomy.md#3-phân-hệ-quản-trị-danh-mục-nghề-nghiệp-kỹ-năng--ánh-xạ-apiv1admin--w4-t3).

---

### 2.6. Tích hợp giao diện Admin và lịch sử LMI W5-T5

Admin Portal gọi trực tiếp các API Users, Stats, Taxonomy và LMI. Hai API
`GET /api/v1/admin/occupations/{id}` và `GET /api/v1/admin/skills/{id}` trả
DTO đầy đủ để điền biểu mẫu chỉnh sửa. API công khai
`GET /api/v1/occupations/{id}/lmi-history` trả chuỗi theo ngày và vùng. Màn
Tổng quan dùng danh mục nghề phân trang để chọn một nghề, gọi lịch sử LMI theo
nghề/vùng, rồi lọc khoảng ngày ở frontend. Biểu đồ nhu cầu chỉ vẽ một vùng;
bảng giữ rõ ngày chụp, vùng, điểm `/100` và số tin tuyển dụng riêng. Giá trị
thiếu không được đổi thành `0`.

Xem [hợp đồng Taxonomy](./taxonomy.md), [hợp đồng nạp LMI](./lmi.md)
và [hướng dẫn nghiệm thu](../development/w4-t5-admin-portal.md).

Admin V2 hiện có API đọc danh sách LMI phân trang, xếp hạng theo một vùng và
ngày thống kê, tổng hợp chất lượng toàn danh mục và thống kê nhật ký gợi ý.
Các DTO, population, null semantics và quyền truy cập được mô tả tại
[Admin Insights](./admin-insights.md) và [LMI](./lmi.md). API hiện vẫn không
cung cấp uptime, trạng thái background jobs hoặc nhật ký lỗi vận hành; không
diễn giải thống kê recommendation log thành lượt xem hay tỷ lệ tuyển dụng.

Đặc tả activity, A06 audit và migration V7 được ghi riêng trong
[hợp đồng Activity và Audit](./admin-observability.md).

---

### 2.7. Phân hệ Khám phá Việc làm, Gợi ý & Việc làm Đã lưu (`UC-21`–`UC-24`)

Đặc tả chi tiết tại [**Hợp đồng REST API Phân hệ Việc làm (`docs/api/jobs.md`)**](./jobs.md):
* `GET /api/v1/jobs` (Public): Tìm kiếm, lọc (`keyword`, `occupationId`, `companyId`, `industry`, `location`, `workMode`, `experienceLevel`, `salaryMin`, `salaryMax`, `status=ACTIVE|OPEN`) và phân trang (`PageResponse<JobSummaryResponse>`).
* `GET /api/v1/jobs/filters` (Public): Danh sách doanh nghiệp, ngành và địa điểm chỉ lấy từ các tin đang hợp lệ.
* `GET /api/v1/jobs/{id}` (Public): Chi tiết tin tuyển dụng & doanh nghiệp công khai (`PublicCompanyDetailDto`); trả `400 INVALID_JOB_ID` khi ID sai định dạng và `404 JOB_NOT_AVAILABLE` khi tin đóng/hết hạn/ẩn.
* `GET /api/v1/jobs/recommended` (`ROLE_CANDIDATE`): Gợi ý việc làm dựa trên bằng chứng thực (`SUCCESS` / `NO_ACTIVE_JOBS` / `NO_MATCH` / `INSUFFICIENT_PROFILE`).
* `GET/POST/DELETE /api/v1/profile/saved-jobs` (`ROLE_CANDIDATE`): Quản lý việc làm đã lưu; che giấu nội dung tin không khả dụng (`{ jobId, available: false, savedAt }`) và xóa lặp idempotent `204`.
* `GET /api/v1/public/recruitment/jobs` (Public, legacy): Giữ nguyên DTO cũ nhưng áp dụng chung `JobVisibilityPolicy` (loại tin `CLOSED`, hết hạn và doanh nghiệp bị ẩn).
