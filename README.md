# Hệ thống Gợi ý Nghề nghiệp dựa trên Kỹ năng và Nhu cầu Thị trường Lao động

Hướng dẫn demo cuối bằng một lệnh, Mailpit, dữ liệu nguồn, sao lưu và kịch bản 10–15 phút:
[DEMO_QUICKSTART.md](DEMO_QUICKSTART.md). Kết quả kiểm thử nằm tại
[nghiệm thu demo cuối](docs/development/final-demo-acceptance.md).

> **Skill- and Labor Market Demand–Based Career Recommendation System**
>
> Đồ án môn **Công nghệ phần mềm chuyên sâu (SE214)** — Khoa Công nghệ Phần mềm, Trường Đại học Công nghệ Thông tin, ĐHQG TP.HCM.
>
> **Giảng viên hướng dẫn:** ThS. Trần Anh Dũng

Hệ thống là nền tảng web giúp người tìm việc / sinh viên chuẩn hóa hồ sơ năng lực, tra cứu nghề nghiệp và xu hướng thị trường lao động (LMI), nhận gợi ý nghề nghiệp và việc làm có giải thích minh bạch, phân tích khoảng cách kỹ năng, đồng thời cung cấp cổng quản trị dữ liệu và kiểm duyệt cho Quản trị viên.

---

## 1. Thành viên nhóm thực hiện

| STT | Họ và tên | MSSV | GitHub |
|---:|---|---|---|
| 1 | Bùi Vạn Khải | `24520719` | [@Zikenic](https://github.com/Zikenic) |
| 2 | Huỳnh Long Bảo Khanh | `24520781` | [@Zelrious](https://github.com/Zelrious) |
| 3 | Lương Phúc Khang | `24520747` | [@Pkhang16](https://github.com/Pkhang16) |
| 4 | Phạm Ngọc Gia Khang | `24520765` | [@ja-gnahk](https://github.com/ja-gnahk) |
| 5 | Phan Nguyễn Thông | `24521722` | [@Thongphan76](https://github.com/Thongphan76) |
| 6 | Đoàn Việt Khang | `24520730` | [@vietkhang06](https://github.com/vietkhang06) |

---

## 2. Công nghệ sử dụng (Tech Stack)

| Lớp | Công nghệ |
|---|---|
| **Frontend** | React 18, TypeScript 5, Vite 5, CSS Modules, Nginx (phục vụ SPA) |
| **Backend** | Java 17, Spring Boot 3.3.4 (Modular Monolith), Maven, Spring Security (JWT + RBAC), Spring Data JPA & Hibernate |
| **Cơ sở dữ liệu** | PostgreSQL 16, Flyway Migrations |
| **Email / OTP cục bộ** | Mailpit (SMTP nội bộ cho luồng xác thực email & khôi phục mật khẩu) |
| **Kiểm thử & CI/CD** | JUnit 5, PostgreSQL Integration Tests, JaCoCo, Node Test Runner, Python API E2E & Playwright, GitHub Actions |
| **Đóng gói & Triển khai** | Docker, Docker Compose |

---

## 3. Chức năng chính của hệ thống (Theo danh sách Use Case `UC-01` – `UC-30`)

### 3.1. Các tác nhân (Actors)

| Mã Actor | Tên Actor | Vai trò chính |
|---|---|---|
| `ACT-01` | Khách truy cập | Xem danh mục nghề, chi tiết nghề, dữ liệu việc làm công khai và đăng ký tài khoản. |
| `ACT-02` | Người tìm việc / Ứng viên | Quản lý hồ sơ, học vấn, kinh nghiệm, kỹ năng, CV, nguyện vọng; nhận gợi ý nghề/việc làm và phân tích khoảng cách kỹ năng. |
| `ACT-03` | Quản trị viên | Quản lý tài khoản/phân quyền, danh mục nghề/kỹ năng, dữ liệu thị trường, kiểm duyệt, thống kê và nhật ký hoạt động. |
| `ACT-04` | Nguồn dữ liệu thị trường lao động | Nguồn bên ngoài (API/tệp được phép) cung cấp dữ liệu nghề, kỹ năng, nhu cầu và mức lương. |
| `ACT-05` | Dịch vụ xác thực / thông báo | Dịch vụ gửi email/OTP phục vụ xác thực tài khoản và khôi phục mật khẩu. |

### 3.2. Tài khoản và hồ sơ người dùng (`UC-01` – `UC-06`)

| Mã UC | Tên chức năng | Actor |
|---|---|---|
| `UC-01` | Đăng ký tài khoản | `ACT-01` |
| `UC-02` | Xác thực tài khoản | `ACT-01`; `ACT-05` |
| `UC-03` | Đăng nhập | `ACT-02`; `ACT-03` |
| `UC-04` | Đăng xuất | `ACT-02`; `ACT-03` |
| `UC-05` | Khôi phục mật khẩu | Người dùng đã đăng ký; `ACT-05` |
| `UC-06` | Quản lý hồ sơ cá nhân | `ACT-02` |

### 3.3. Hồ sơ năng lực và dữ liệu đầu vào gợi ý (`UC-07` – `UC-11`)

| Mã UC | Tên chức năng | Actor |
|---|---|---|
| `UC-07` | Quản lý học vấn và kinh nghiệm | `ACT-02` |
| `UC-08` | Quản lý kỹ năng và mức độ thành thạo | `ACT-02` |
| `UC-09` | Quản lý CV | `ACT-02` |
| `UC-10` | Trích xuất kỹ năng từ CV | `ACT-02` |
| `UC-11` | Thiết lập sở thích và nguyện vọng nghề nghiệp | `ACT-02` |

### 3.4. Tra cứu nghề nghiệp, phân tích thị trường và gợi ý (`UC-12` – `UC-20`)

| Mã UC | Tên chức năng | Actor |
|---|---|---|
| `UC-12` | Tra cứu danh mục nghề nghiệp | `ACT-01`; `ACT-02` |
| `UC-13` | Xem chi tiết nghề nghiệp | `ACT-01`; `ACT-02` |
| `UC-14` | Xem xu hướng nhu cầu thị trường | `ACT-01`; `ACT-02` |
| `UC-15` | Nhận gợi ý nghề nghiệp cá nhân hóa | `ACT-02` |
| `UC-16` | Xem giải thích kết quả gợi ý | `ACT-02` |
| `UC-17` | Phân tích khoảng cách kỹ năng | `ACT-02` |
| `UC-18` | Xem gợi ý phát triển kỹ năng | `ACT-02` |
| `UC-19` | So sánh các nghề nghiệp | `ACT-02` |
| `UC-20` | Quản lý nghề nghiệp quan tâm | `ACT-02` |

### 3.5. Tra cứu và gợi ý việc làm (`UC-21` – `UC-24`)

| Mã UC | Tên chức năng | Actor |
|---|---|---|
| `UC-21` | Tìm kiếm và lọc tin tuyển dụng | `ACT-01`; `ACT-02` |
| `UC-22` | Xem chi tiết việc làm và doanh nghiệp | `ACT-01`; `ACT-02` |
| `UC-23` | Nhận gợi ý việc làm phù hợp | `ACT-02` |
| `UC-24` | Quản lý việc làm đã lưu | `ACT-02` |

### 3.6. Quản trị hệ thống và dữ liệu (`UC-25` – `UC-30`)

| Mã UC | Tên chức năng | Actor |
|---|---|---|
| `UC-25` | Quản lý tài khoản và phân quyền | `ACT-03` |
| `UC-26` | Quản lý danh mục nghề, kỹ năng và ánh xạ | `ACT-03` |
| `UC-27` | Cập nhật hoặc nhập dữ liệu thị trường | `ACT-03`; `ACT-04` |
| `UC-28` | Quản lý tham số gợi ý | `ACT-03` |
| `UC-29` | Xem báo cáo và thống kê | `ACT-03` |
| `UC-30` | Xem nhật ký hoạt động hệ thống | `ACT-03` |

---

## 4. Hướng dẫn cài đặt và chạy dự án

### 4.1. Yêu cầu môi trường

* **Khuyến nghị (Docker):** Docker Desktop / Docker Engine kèm Docker Compose.
* **Chạy phát triển thủ công:** Java 17+, Maven 3.9+, Node.js 20+ (kèm npm), PostgreSQL 16.

### 4.2. Cách 1 — Chạy toàn bộ hệ thống bằng Docker Compose

1. Sao chép file mẫu cấu hình môi trường:

   ```bash
   cp .env.example .env
   ```

   Chỉnh sửa `.env` và đặt giá trị ngẫu nhiên dài tối thiểu 32 byte UTF-8 cho `JWT_SECRET` (cùng `POSTGRES_PASSWORD` nếu cần). **Không** commit file `.env` hoặc mật khẩu thật lên kho mã nguồn.

2. Build và khởi động các dịch vụ:

   ```bash
   docker compose up -d --build
   ```

3. Truy cập các dịch vụ mặc định:
   * **Frontend:** <http://localhost:3000>
   * **Backend API:** <http://localhost:8080> (Health check: <http://localhost:8080/api/health>)
   * **Mailpit (xem email OTP/xác thực cục bộ):** <http://127.0.0.1:18025>

4. Dừng hệ thống (giữ nguyên dữ liệu PostgreSQL volume):

   ```bash
   docker compose down
   ```

### 4.3. Cách 2 — Khởi động bản demo cục bộ độc lập (Windows PowerShell)

Từ thư mục gốc dự án khi Docker Desktop đang chạy:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/start-local-demo.ps1 -Build
```

* Mở <http://127.0.0.1:13077/login> và đăng nhập bằng tài khoản demo công khai:
  * **Email:** `admin.demo@example.com`
  * **Mật khẩu:** `CareerRecDemo@2026`
* Backend demo chạy tại `http://127.0.0.1:18077` với PostgreSQL volume riêng (`careerrec_local_demo`). Những lần sau có thể bỏ `-Build` nếu mã nguồn không đổi.
* Để nạp lô dữ liệu đã đối chiếu từ [O*NET 30.3](https://www.onetcenter.org/dl_files/database/db_30_3_text.zip) (tùy chọn kèm `--techjobs`):

  ```powershell
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts/start-local-demo.ps1 -Build -TechJobs
  python scripts/publish-demo-onet.py .\db_30_3_text.zip --techjobs
  ```

### 4.4. Cách 3 — Chạy phát triển thủ công (Dev Mode)

1. **PostgreSQL:** Bảo đảm PostgreSQL 16 đang chạy và khớp thông số `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`.
2. **Backend (Spring Boot):**

   ```bash
   cd backend
   mvn spring-boot:run
   ```

   *(Cần đặt biến môi trường `JWT_SECRET` tối thiểu 32 byte UTF-8; Flyway sẽ tự chạy migration khi khởi động.)*

3. **Frontend (React + Vite):**

   ```bash
   cd frontend
   npm install
   npm run dev
   ```

### 4.5. Kiểm thử nhanh

```bash
# Kiểm thử & build Frontend
cd frontend
node --test tests/admin-*.test.cjs tests/occupation-comparison-hook.test.cjs tests/qa-fixes.test.cjs
npm run build

# Kiểm thử unit Backend
cd ../backend
mvn -B test
```

Để chạy môi trường kiểm chứng tách biệt (không xóa volume mặc định):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\reset-demo.ps1 -IsolatedVerify -CheckOnly
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\reset-demo.ps1 -IsolatedVerify
```

---

## 5. Cấu trúc thư mục

```text
.
├── backend/            # Ứng dụng Backend (Spring Boot 3.3.4, Java 17, Flyway migrations)
├── frontend/           # Ứng dụng Frontend (React 18, TypeScript 5, Vite 5, Nginx)
├── docs/               # Tài liệu sống (kiến trúc, API, CSDL, yêu cầu, kế hoạch, devlogs)
├── docker/             # Tài nguyên hỗ trợ Docker
├── scripts/            # Script khởi động demo, nạp dữ liệu O*NET và kiểm thử E2E
├── .github/workflows/  # Cấu hình CI/CD GitHub Actions (ci.yml)
├── docker-compose.yml  # Điều phối PostgreSQL, Mailpit, Backend và Frontend
├── .env.example        # Mẫu khai báo biến môi trường
├── AI_RULES.md         # Quy tắc làm việc cho cộng tác viên & AI Agents
└── README.md           # Tài liệu giới thiệu và hướng dẫn nhanh (file này)
```

---

## 6. Tài liệu liên quan

* **Tổng quan tài liệu dự án:** [`docs/README.md`](docs/README.md)
* **Kiến trúc hệ thống:** [`docs/architecture/system-architecture.md`](docs/architecture/system-architecture.md)
* **Đặc tả hợp đồng API:** [`docs/api/api-contract.md`](docs/api/api-contract.md)
* **Thiết kế cơ sở dữ liệu:** [`docs/database/database-design.md`](docs/database/database-design.md)
* **Tác nhân và Use Cases:** [`docs/requirements/actors-and-use-cases.md`](docs/requirements/actors-and-use-cases.md)
* **Quy trình Git & Quy tắc dự án:** [`docs/development/git-workflow.md`](docs/development/git-workflow.md) · [`AI_RULES.md`](AI_RULES.md)
* **Giấy phép:** [`LICENSE`](LICENSE) (MIT)
