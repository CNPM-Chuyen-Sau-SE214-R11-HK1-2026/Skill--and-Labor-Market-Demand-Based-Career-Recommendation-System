from pathlib import Path
import re

ROOT = Path(__file__).parent
COMMIT = "94f092debc9efc4782ce2402e4f178d54d39e1b5"

DIAGRAMS = {
"uc01-activity": r'''flowchart TB
 A([Mở đăng ký, nhập họ tên, email, mật khẩu, số điện thoại tùy chọn]) --> B{Trường bắt buộc và xác nhận mật khẩu hợp lệ?}
 B -- Không --> X([Hiện lỗi, sửa biểu mẫu])
 B -- Có --> C[POST /auth/register]
 C -- DTO sai --> E([400, sửa dữ liệu])
 C -- Email trùng --> H1([409 EMAIL_ALREADY_EXISTS])
 C -- Hợp lệ --> I[Chuẩn hóa email, BCrypt mật khẩu, lưu candidate ACTIVE]
 I -- Va chạm email --> H2([409 EMAIL_ALREADY_EXISTS])
 I -- Lỗi khác --> K([500, báo lỗi])
 I -- 201, không JWT --> N([Thông báo, chuyển /login sau 1,5 giây])
''',
"uc01-sequence": r'''sequenceDiagram
 actor U as Khách
 participant W as RegisterPage
 participant C as AuthController
 participant S as AuthService
 participant R as UserRepository
 U->>W: Nhập họ tên, email, mật khẩu, xác nhận, điện thoại tùy chọn rồi gửi
 alt Biểu mẫu sai
  W-->>U: Hiện lỗi, không gọi API
 else Biểu mẫu đúng
  W->>C: POST /api/v1/auth/register
  Note over C: Spring kiểm tra RegisterRequest trước khi gọi phương thức
  alt DTO sai
   C-->>W: 400 Bad Request
  else DTO đúng
   C->>S: register(request)
   S->>S: Chuẩn hóa dữ liệu
   S->>R: existsByEmailIgnoreCase(email)
   alt Email đã tồn tại
    R-->>S: true
    S-->>W: 409 EMAIL_ALREADY_EXISTS
   else Email mới
    S->>S: BCrypt mật khẩu, tạo ROLE_CANDIDATE và ACTIVE
    S->>R: saveAndFlush(candidate active)
    alt Va chạm unique email
     R-->>S: lỗi unique
     S-->>W: 409 EMAIL_ALREADY_EXISTS
    else Lưu thành công
     R-->>S: User
     S-->>C: RegisteredUserResponse
     C-->>W: 201 Created, không JWT
     W-->>U: Báo thành công, chuyển /login sau 1,5 giây
    end
   end
  end
 end
''',
"uc03-activity": r'''flowchart TB
 A([Mở đăng nhập, nhập email và mật khẩu]) --> B{Email và mật khẩu đã nhập?}
 B -- Không --> X([Hiện lỗi, nhập lại])
 B -- Có --> C[POST /auth/login]
 C -- LoginRequest sai --> E([400, sửa dữ liệu])
 C -- Hợp lệ --> F[Backend xác thực và kiểm tra ACTIVE]
 F -- Sai thông tin hoặc inactive --> H1([401, không JWT])
 F -- Thành công --> J[Tạo JWT HS256 có hạn, trả 200 LoginResponse]
 J --> M([Lưu token và user, cập nhật AuthContext, chuyển /dashboard])
''',
"uc03-sequence": r'''sequenceDiagram
 actor U as Người dùng
 participant W as LoginPage/AuthContext
 participant C as AuthController
 participant S as AuthService
 participant A as AuthenticationManager
 participant R as UserRepository
 participant J as JwtTokenProvider
 U->>W: Nhập email, mật khẩu
 alt Thiếu trường
  W-->>U: Hiện lỗi, không gọi API
 else Đã nhập
  W->>C: POST /api/v1/auth/login
  Note over C: Spring kiểm tra LoginRequest trước phương thức
  alt DTO sai
   C-->>W: 400 Bad Request
  else DTO đúng
   C->>S: login(request)
   S->>A: authenticate(email, password)
   alt Sai thông tin
    A-->>S: AuthenticationException
    S-->>W: 401 Unauthorized
   else Xác thực thành công
    A-->>S: authenticated
    S->>R: findByEmailIgnoreCase(email)
    alt Không có user active
     R-->>S: empty/inactive
     S-->>W: 401 Unauthorized
    else User active
     S->>J: generateToken(user)
     S-->>C: LoginResponse
     C-->>W: 200 Bearer, accessToken, expiresIn, user
     W->>W: saveSession, cập nhật AuthContext
     W-->>U: Chuyển /dashboard
    end
   end
  end
 end
''',
"uc04-activity": r'''flowchart TB
 A([Chọn Đăng xuất]) --> B[AuthContext.logout]
 B --> C[Xóa token và user trong storage và React state]
 C --> D[Chuyển /login với replace]
 D --> E([Hiện trang đăng nhập; kết thúc])
''',
"uc04-sequence": r'''sequenceDiagram
 actor U as Người dùng
 participant W as Giao diện
 participant A as AuthContext
 participant T as tokenStorage
 participant N as Router
 U->>W: Chọn Đăng xuất
 W->>A: logout()
 A->>T: clearSession()
 T-->>A: Xóa token và user best effort
 A->>A: setToken(null), setUser(null)
 A->>N: navigate('/login', replace=true)
 N-->>U: Hiện trang đăng nhập
 Note over N,U: Chỉ khi vào route bảo vệ sau đó mới kiểm tra đăng nhập
''',
"uc06-activity": r'''flowchart TB
 A([Mở Hồ sơ]) --> B[GET /api/v1/profile với Bearer]
 B -- 401/403 --> AUTH([Đăng nhập hoặc đúng vai trò])
 B -- 200 có hồ sơ / 404 PROFILE_NOT_FOUND --> H[UI điền dữ liệu hoặc mở biểu mẫu mới]
 H --> I[Người dùng sửa hồ sơ]
 I -- Rời khi chưa lưu --> K([Cảnh báo rời trang])
 I -- Lưu --> L[PUT /api/v1/profile]
 L -- DTO hoặc lương sai --> E400([400, hiện lỗi])
 L -- Hợp lệ --> N[Upsert cho user hiện tại] --> O([200 ProfileResponse, cập nhật UI])
''',
"uc06-sequence": r'''sequenceDiagram
 actor U as Ứng viên
 participant W as ProfilePage/useCandidateProfile
 participant C as ProfileController
 participant S as ProfileService
 participant R as CandidateProfileRepository
 U->>W: Mở Hồ sơ
 W->>C: GET /api/v1/profile + Bearer
 Note over C: Security trả 401/403 trước controller nếu không đủ quyền
 C->>C: Lấy userId từ authenticated principal
 C->>S: getProfile(userId)
 S->>R: findByUserId(userId)
 alt Chưa có hồ sơ
  S-->>W: 404 PROFILE_NOT_FOUND
  W-->>U: Hiện biểu mẫu tạo mới
 else Đã có
  S-->>C: ProfileResponse
  C-->>W: 200 OK
  W-->>U: Điền dữ liệu vào biểu mẫu
 end
 U->>W: Sửa và lưu hồ sơ
 Note over W,U: Rời trang khi chưa lưu sẽ hiện cảnh báo
 W->>C: PUT /api/v1/profile + Bearer
 Note over W,C: Chỉ gửi các trường trong ProfileRequest, không có bio, resume_url, privacy
 alt DTO sai
  C-->>W: 400 Bad Request
 else DTO đúng
  C->>S: upsertProfile(userId, request)
  alt minSalary > maxSalary
   S-->>W: 400 Bad Request
  else Hợp lệ
   S->>S: Khóa user, đặt mặc định years=0, mode=HYBRID
   S->>R: findByUserId, saveAndFlush
   S-->>C: ProfileResponse
   C-->>W: 200 OK
   W-->>U: Hiện thông báo đã lưu
  end
 end
''',
"uc08-activity": r'''flowchart TB
 A([Mở kỹ năng cá nhân]) --> B[GET /profile/skills với Bearer]
 B -- 401/403 --> AUTH([Yêu cầu đăng nhập hoặc đúng vai trò])
 B -- 200, kể cả rỗng --> E{Thao tác}
 E -- Thêm --> F[Tìm danh mục, chọn kỹ năng, mức độ và số năm]
 F --> G[POST /profile/skills]
 G -- 201 --> I([GET lại danh sách])
 G -- 400/404/409 --> J([Hiện lỗi, giữ danh sách])
 E -- Sửa --> K[Chỉnh mức độ hoặc số năm; PUT /profile/skills/skillId]
 K -- 200 --> M([Cập nhật kỹ năng trong danh sách])
 K -- 400/404 --> N([Hiện lỗi, giữ dữ liệu cũ])
 E -- Xóa --> O[Xóa tạm trên UI; DELETE /profile/skills/skillId]
 O -- 204 --> Q([Giữ danh sách đã cập nhật])
 O -- 400/404/lỗi API --> R([Khôi phục danh sách, hiện lỗi])
''',
"uc08-sequence": r'''sequenceDiagram
 actor U as Ứng viên
 participant W as ProfilePage/useCandidateSkills
 participant C as ProfileController
 participant T as TaxonomyController
 participant S as ProfileService
 participant R as Repositories
 Note over W,C: Bearer và ROLE_CANDIDATE được kiểm tra trước controller: 401/403
 U->>W: Mở phần Kỹ năng
 W->>C: GET /api/v1/profile/skills
 C->>S: getSkills(userId)
 S->>R: findByUserId
 C-->>W: 200 danh sách hoặc rỗng
 alt Thêm
  U->>W: Tìm danh mục, chọn skill, proficiency và years
  W->>T: GET /api/v1/skills?query (từ 2 ký tự)
  T-->>W: 200 kết quả
  W->>C: POST /api/v1/profile/skills
  C->>S: addSkill(userId, request)
  S->>R: Kiểm tra skill và trùng của user, saveAndFlush
  alt Dữ liệu sai, không có skill, trùng
   C-->>W: 400 INVALID_SKILL_REQUEST / 404 SKILL_NOT_FOUND / 409 SKILL_ALREADY_EXISTS
  else Thành công
   C-->>W: 201 Created
   W->>C: GET /api/v1/profile/skills
   C-->>W: 200 danh sách mới
  end
 else Sửa
  U->>W: Chọn skill, sửa proficiency hoặc years
  W->>C: PUT /api/v1/profile/skills/{skillId}
  C->>S: updateSkill(userId, skillId, request)
  S->>R: Tìm kỹ năng thuộc user và lưu
  alt Dữ liệu sai hoặc không thuộc user
   C-->>W: 400 INVALID_SKILL_REQUEST / 404 SKILL_NOT_FOUND
  else Thành công
   C-->>W: 200 SkillResponse
   W->>W: Thay phần tử trong danh sách
  end
 else Xóa
  U->>W: Chọn xóa skill
  W->>W: Xóa tạm khỏi danh sách
  W->>C: DELETE /api/v1/profile/skills/{skillId}
  C->>S: deleteSkill(userId, skillId)
  S->>R: Tìm kỹ năng thuộc user và xóa
  alt ID sai, không thuộc user hoặc API lỗi
   C-->>W: 400 / 404 / lỗi API
   W->>W: Khôi phục danh sách, hiện lỗi
  else Thành công
   C-->>W: 204 No Content
  end
 end
''',
"uc20-activity": r'''flowchart TB
 A([Mở nghề đã lưu hoặc trang có nút Lưu]) --> B[GET /profile/saved-occupations với Bearer]
 B --> C{Kết quả tải?}
 C -- 401/403 --> AUTH([Đăng nhập hoặc đúng vai trò])
 C -- Lỗi API --> ERR([Hiện lỗi, cho thử lại])
 C -- 200, rỗng --> EMPTY([Hiện hướng dẫn tìm nghề])
 C -- 200, có dữ liệu --> D{Bấm Lưu/Bỏ lưu?}
 D --> E{Đang tải, lỗi hoặc ID đang xử lý?}
 E -- Có --> F([Không gửi request trùng])
 E -- Không --> G{Nghề đã có trong items?}
 G -- Không --> H[POST /profile/saved-occupations/occupationId]
 G -- Có --> I[DELETE /profile/saved-occupations/occupationId]
 H --> J{Kết quả lưu?}
 J -- 200, mục mới/đã có --> L([Cập nhật items, hiện đã lưu])
 J -- 400/404/lỗi API --> M([Hiện lỗi, giữ items cũ])
 I --> N{Kết quả bỏ lưu?}
 N -- 204 --> O([Bỏ khỏi items; không xóa nghề gốc])
 N -- 400/404/lỗi API --> P([Hiện lỗi, giữ items cũ])
''',
"uc20-sequence": r'''sequenceDiagram
 actor U as Ứng viên
 participant W as SaveOccupationButton/Context
 participant C as SavedOccupationController
 participant S as SavedOccupationService
 participant R as Repositories
 Note over W,C: Bearer và ROLE_CANDIDATE được kiểm tra trước controller: 401/403
 U->>W: Mở nghề đã lưu hoặc trang có nút Lưu
 W->>C: GET /profile/saved-occupations
 C->>S: list(userId)
 S->>R: findAllOwned
 alt Tải lỗi
  C-->>W: Lỗi API
  W-->>U: Hiện lỗi, cho Thử lại
 else Tải thành công
  C-->>W: 200 danh sách
  opt Danh sách rỗng
   W-->>U: Hiện hướng dẫn tìm nghề
  end
 end
 U->>W: Bấm Lưu/Bỏ lưu
 alt Đang tải, lỗi hoặc ID đang xử lý
  W-->>U: Không gửi request trùng
 else Sẵn sàng
  W->>W: Khóa ID, kiểm tra items
  alt Chưa có trong items
   W->>C: POST /saved-occupations/{occupationId}
   C->>S: save(userId, occupationId)
   S->>R: lockOwner, findOwned, findOccupation, saveAndFlush nếu mới
   C-->>W: 200 mục mới/đã có hoặc 400/404
  else Đã có trong items
   W->>C: DELETE /saved-occupations/{occupationId}
   C->>S: delete(userId, occupationId)
   S->>R: lockOwner, findOwned, delete nếu có
   C-->>W: 204 hoặc 400/404
  end
  alt API thành công
   W->>W: Cập nhật items, mở khóa ID
  else API lỗi
   W-->>U: Hiện lỗi, giữ items cũ, mở khóa ID
  end
 end
 Note over C,S: Body không rỗng hoặc ID sai trả 400, nghề thiếu trả 404
''',
"uc25-activity": r'''flowchart TB
 A([Mở trang quản trị]) --> B{Bearer và ROLE_ADMIN?}
 B -- Thiếu/sai token --> E401[401]
 B -- Sai vai trò --> E403[403]
 B -- Có --> C[GET /admin/users và /admin/stats]
 C --> D[Hiện danh sách, thống kê]
 D --> E{Thao tác}
 E -- Lọc/phân trang --> F[GET /admin/users]
 F --> G{Filter/page/role hợp lệ?}
 G -- Không --> E400FILTER[400 bộ lọc hoặc trang không hợp lệ]
 G -- Có --> H[200 PageResponse]
 E -- Đổi trạng thái --> I[Chọn user, xem role và status]
 I --> IC{Xác nhận đổi trạng thái?}
 IC -- Hủy --> ISTOP([Không thay đổi])
 IC -- Có --> J[PATCH /admin/users/id/status]
 E -- Đổi vai trò --> K[Chọn user, xem role và status]
 K --> KC{Xác nhận đổi vai trò?}
 KC -- Hủy --> KSTOP([Không thay đổi])
 KC -- Có --> L[PATCH /admin/users/id/role]
 J --> M{Body và ID hợp lệ?}
 L --> M
 M -- Không --> E400INPUT[400 body hoặc ID không hợp lệ]
 M -- User không có --> E404[404 USER_NOT_FOUND]
 M -- Có --> N{Tự vô hiệu hóa / tự hạ quyền?}
 N -- Có --> E400SELF[400 tự đổi quyền/trạng thái bị chặn]
 N -- Không --> O[200 AdminUserResponse]
 O --> P[Tải lại danh sách và thống kê]
''',
"uc25-sequence": r'''sequenceDiagram
 actor U as Quản trị viên
 participant W as UsersPage
 participant C as AdminUserController
 participant S as AdminServiceImpl
 participant R as UserRepository
 Note over W,C: Bearer/ROLE_ADMIN: 401/403 trước controller
 U->>W: Mở trang
 par Danh sách, tìm kiếm, lọc, phân trang
  W->>C: GET /api/v1/admin/users
  C->>S: listUsers(email, role, active, pageable)
  alt Filter/page/role sai
   C-->>W: 400 INVALID_ROLE/INVALID_PAGINATION/INVALID_USER_STATUS
  else Hợp lệ
   S->>R: searchAdminUsers
   C-->>W: 200 PageResponse
  end
 and Thống kê
  W->>C: GET /api/v1/admin/stats
  C-->>W: 200 Stats
 end
 U->>W: Chọn user, xem role/status và mở hộp xác nhận
 Note over W: UI chặn thao tác với chính tài khoản đang dùng
 alt Hủy xác nhận
  W-->>U: Đóng hộp thoại, không gửi PATCH
 else Xác nhận
  alt Đổi trạng thái
   W->>C: PATCH /api/v1/admin/users/{id}/status
  else Đổi vai trò
   W->>C: PATCH /api/v1/admin/users/{id}/role
  end
  alt Body hoặc path sai
   C-->>W: 400 INVALID_ADMIN_REQUEST hoặc lỗi @Valid
  else Request hợp lệ
   C->>S: updateUserStatus hoặc updateUserRole
   S->>R: findById, save nếu hợp lệ và thay đổi
   alt Role sai hoặc tự vô hiệu hóa/tự hạ quyền
   C-->>W: 400 tương ứng, hiển thị lỗi
   else Không có user
   C-->>W: 404 USER_NOT_FOUND
   else Thành công
   C-->>W: 200 AdminUserResponse
   W->>C: GET /api/v1/admin/users
   W->>C: GET /api/v1/admin/stats
   end
  end
 end
''',
}

DIAGRAMS["uc07-activity"] = r'''flowchart LR
 A([Mở Hồ sơ]) --> B[GET /api/v1/profile với Bearer]
 B -- 401/403 --> X([Đăng nhập hoặc đúng vai trò])
 B -- 200 / 404 chưa có hồ sơ --> C[Hiện số năm kinh nghiệm hoặc biểu mẫu mới]
 C --> D[Nhập tổng số năm kinh nghiệm]
 D --> E{Giá trị hợp lệ?}
 E -- Không: âm, quá 999.9 hoặc nhiều chữ số thập phân --> F[Hiện lỗi, giữ biểu mẫu]
 F --> D
 E -- Có --> G[PUT /api/v1/profile với ProfileRequest]
 G -- 400 --> F
 G --> H[Upsert hồ sơ của user từ principal]
 H -- 200 --> I([Hiện số năm kinh nghiệm đã lưu])
 N[P1 theo Chương 1; học vấn, chứng chỉ, dự án và mục kinh nghiệm chi tiết chưa triển khai]
 A -. Phạm vi .-> N
'''
DIAGRAMS["uc07-sequence"] = r'''sequenceDiagram
 actor U as Ứng viên
 participant W as ProfilePage
 participant C as ProfileController
 participant S as ProfileService
 participant R as CandidateProfileRepository
 Note over U,R: P1 theo báo cáo, chưa có API học vấn và kinh nghiệm chi tiết
 U->>W: Mở Hồ sơ
 W->>C: GET /api/v1/profile + Bearer
 Note over C: 401/403 do Security xử lý trước controller
 C->>S: getProfile(userId từ principal)
 S->>R: findByUserId(userId)
 alt Chưa có hồ sơ
  C-->>W: 404 PROFILE_NOT_FOUND
  W-->>U: Hiện biểu mẫu mới
 else Đã có hồ sơ
  C-->>W: 200 ProfileResponse
  W-->>U: Hiện yearsOfExperience
 end
 U->>W: Nhập tổng số năm kinh nghiệm và lưu
 alt Giá trị âm, quá 999.9 hoặc nhiều chữ số thập phân
  W-->>U: Hiện lỗi, không gửi PUT
 else Hợp lệ
  W->>C: PUT /api/v1/profile + Bearer, yearsOfExperience trong ProfileRequest
  alt DTO sai
   C-->>W: 400 Bad Request
   W-->>U: Hiện lỗi
  else DTO đúng
   C->>S: upsertProfile(userId, request)
   S->>R: findByUserId, saveAndFlush
   C-->>W: 200 ProfileResponse
   W-->>U: Hiện số năm kinh nghiệm đã lưu
  end
 end
'''

assert len(DIAGRAMS) == 16
for name, content in DIAGRAMS.items():
    if name.endswith("-activity"):
        content = '%%{init: {"flowchart": {"curve": "linear", "rankSpacing": 10, "nodeSpacing": 10, "padding": 2}, "themeVariables": {"fontSize": "20px"}}}%%\n' + content
    content = re.sub(r"(?<!/profile)/saved-occupations/", "/api/v1/profile/saved-occupations/", content)
    for section in ("auth", "profile", "admin"):
        content = re.sub(rf"(?<!/api/v1)/{section}/", f"/api/v1/{section}/", content)
    content = re.sub(r"(?<!/api/v1)/skills\?", "/api/v1/skills?", content)
    DIAGRAMS[name] = content
for name, content in DIAGRAMS.items():
    (ROOT / f"{name}.mmd").write_text(content.strip() + "\n", encoding="utf-8")
(ROOT / "render.md").write_text("\n".join(
    f"```mermaid\n{content.strip()}\n```" for content in DIAGRAMS.values()
), encoding="utf-8")

names = [("uc01", "Đăng ký", "3.3–3.4"), ("uc03", "Đăng nhập", "3.7–3.8"),
         ("uc04", "Đăng xuất", "3.9–3.10"), ("uc06", "Hồ sơ cá nhân", "3.13–3.14"),
         ("uc07", "Học vấn và kinh nghiệm — phần đã triển khai", "3.15–3.16"),
         ("uc08", "Kỹ năng cá nhân", "3.17–3.18"), ("uc20", "Lưu nghề quan tâm", "3.41–3.42"),
         ("uc25", "Quản lý tài khoản và phân quyền", "3.51–3.52")]
header = ["# Bản thiết kế sơ đồ UC cốt lõi — bản sửa để duyệt", "",
          f"Đối chiếu mã nguồn tại `{COMMIT}`. UC-07 là P1 trong Chương 1 nhưng mã nguồn chỉ hỗ trợ tổng số năm kinh nghiệm; chi tiết học vấn và kinh nghiệm chưa triển khai.", "",
          "Mỗi hình có nguồn Mermaid (`.mmd`), PNG độ phân giải cao và SVG. Bản sequence thể hiện cả thao tác UI khi có triển khai.", ""]
preview = header.copy()
for uc, title, fig in names:
    preview += [f"## {uc.upper()} — {title} (Hình {fig})", "",
                "### Activity Diagram", "", f"![{uc} Activity](./{uc}-activity.svg)", "",
                "### Sequence Diagram", "", f"![{uc} Sequence](./{uc}-sequence.svg)", ""]
(ROOT / "preview.md").write_text("\n".join(preview), encoding="utf-8")
review_index = header + ["Mở [preview.md](./preview.md) để xem cả 16 hình SVG theo thứ tự Use Case.", "",
                         "| Use Case | Activity PNG | Sequence PNG |", "|---|---|---|"]
for uc, title, _ in names:
    review_index.append(f"| {uc.upper()} {title} | [PNG](./{uc}-activity.png) | [PNG](./{uc}-sequence.png) |")
review_index += ["", "Ảnh PNG xuất ở tỷ lệ 2×; dùng SVG nếu cần phóng lớn hoặc chèn vào tài liệu mà vẫn giữ nét.", ""]
(ROOT / "README.md").write_text("\n".join(review_index), encoding="utf-8")
print("Wrote 16 Mermaid sources and review preview")
