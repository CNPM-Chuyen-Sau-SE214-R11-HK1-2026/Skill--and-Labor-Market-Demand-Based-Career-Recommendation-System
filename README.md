# Skill- and Labor Market Demand–Based Career Recommendation System

## 1. Giới thiệu dự án (Project Description)

> Hệ thống gợi ý nghề nghiệp dựa trên kỹ năng cá nhân và nhu cầu thị trường lao động, giúp người dùng xác định nghề nghiệp phù hợp, đánh giá mức độ tương thích và nhận diện các kỹ năng cần phát triển.

Dự án cung cấp nền tảng gợi ý nghề nghiệp thông minh, kết nối trực tiếp khoảng cách giữa năng lực hiện tại của người lao động / sinh viên với xu hướng tuyển dụng thực tế của thị trường lao động.

---

## 2. Công nghệ sử dụng (Tech Stack)

* **Frontend:** React, TypeScript, Vite
* **Backend:** Spring Boot (Java 17), Maven
* **Database:** PostgreSQL
* **API:** RESTful API
* **Security & Auth:** Spring Security, JSON Web Token (JWT)
* **DevOps & Deployment:** Docker, Docker Compose

---

## 3. Cấu trúc thư mục (Repository Structure)

```text
.
├── docs/                       # Hệ thống tài liệu sống (Living Documentation)
│   ├── README.md               # Điều hướng trung tâm toàn bộ tài liệu
│   ├── architecture/           # Kiến trúc hệ thống & Sequence diagrams
│   ├── api/                    # Hợp đồng REST API chi tiết (MVP)
│   ├── database/               # Thiết kế CSDL (ERD, Data Dictionary, Indexing)
│   ├── planning/               # Kế hoạch phát triển và Backlog Tuần 2–5
│   ├── development/            # Git workflow, coding conventions, môi trường
│   ├── decisions/              # Architectural Decision Records (ADR-0001, ADR-0002)
│   └── devlogs/                # Nhật ký phát triển theo tác vụ
│
├── frontend/                   # Ứng dụng Frontend (React + TypeScript)
│   ├── public/                 # Tài nguyên tĩnh
│   ├── src/                    # Mã nguồn chính (App, Components, v.v.)
│   ├── Dockerfile              # Cấu hình đóng gói Docker Frontend (Nginx)
│   ├── nginx.conf              # Cấu hình máy chủ web Nginx cho SPA
│   ├── package.json            # Định nghĩa dependencies và npm scripts
│   ├── tsconfig.json           # Cấu hình TypeScript
│   └── vite.config.ts          # Cấu hình Vite bundler
│
├── backend/                    # Ứng dụng Backend (Spring Boot + Java 17)
│   ├── src/
│   │   ├── main/
│   │   │   ├── java/com/cnpm/careerrecommendation/
│   │   │   │   ├── config/     # Các cấu hình hệ thống (Security, Web, v.v.)
│   │   │   │   ├── controller/ # REST API Controllers
│   │   │   │   ├── dto/        # Data Transfer Objects
│   │   │   │   ├── entity/     # JPA Domain Entities
│   │   │   │   ├── repository/ # Spring Data JPA Repositories
│   │   │   │   ├── service/    # Business Services & Interfaces
│   │   │   │   └── CareerRecommendationApplication.java # Entry point
│   │   │   └── resources/
│   │   │       ├── application.yml # Cấu hình môi trường Spring Boot
│   │   │       └── db/migration/   # Flyway SQL migration scripts (V1__...)
│   │   └── test/               # Unit & Integration Tests
│   ├── Dockerfile              # Multi-stage Dockerfile cho Backend
│   └── pom.xml                 # Cấu hình Maven dependencies & Flyway
│
├── docker/                     # Tài liệu và tài nguyên hỗ trợ Docker
│   └── README.md
│
├── AI_RULES.md                 # Quy tắc bắt buộc cho AI Agents và cộng tác viên
├── .env.example                # Mẫu khai báo biến môi trường
├── .gitignore                  # Cấu hình loại trừ file của Git
├── docker-compose.yml          # Điều phối các dịch vụ Docker (PostgreSQL, Backend, Frontend)
├── LICENSE                     # Giấy phép mã nguồn mở (MIT)
└── README.md                   # Tài liệu hướng dẫn dự án (file này)
```

---

## 4. Tài liệu dự án & Hướng dẫn kỹ thuật (Documentation Links)

* **Quy tắc làm việc cho AI Agent:** [`AI_RULES.md`](AI_RULES.md)
* **Tổng quan hệ thống tài liệu:** [`docs/README.md`](docs/README.md)
* **Kiến trúc hệ thống & Luồng tuần tự:** [`docs/architecture/system-architecture.md`](docs/architecture/system-architecture.md)
* **Hợp đồng REST API (MVP):** [`docs/api/api-contract.md`](docs/api/api-contract.md)
* **Thiết kế Cơ sở dữ liệu (PostgreSQL + Flyway):** [`docs/database/database-design.md`](docs/database/database-design.md)
* **Kế hoạch phát triển Tuần 2–5 (6 thành viên):** [`docs/planning/week-2-5-backlog.md`](docs/planning/week-2-5-backlog.md)
* **Quy trình Git & PR Checklist:** [`docs/development/git-workflow.md`](docs/development/git-workflow.md)
* **Quy chuẩn lập trình:** [`docs/development/coding-conventions.md`](docs/development/coding-conventions.md)
* **Quyết định kiến trúc ADR:** [`docs/decisions/README.md`](docs/decisions/README.md)

---

## 5. Yêu cầu môi trường (Prerequisites)

Để chạy dự án ở môi trường cục bộ, máy tính cần cài đặt các công cụ sau:

* **Node.js**: Phiên bản 18+ (khuyến nghị Node 20 LTS) & **npm**
* **Java Development Kit (JDK)**: Java 17 trở lên
* **Apache Maven**: Phiên bản 3.8+ (hoặc dùng Maven wrapper)
* **PostgreSQL**: Phiên bản 15+ (nếu không chạy qua Docker)
* **Docker & Docker Compose**: Khuyến nghị để thiết lập môi trường đồng nhất và nhanh chóng

---

## 6. Hướng dẫn phát triển cục bộ (Local Development)

**Bản bàn giao W1-T5 (Đoàn Việt Khang):** Đã bổ sung đăng ký/đăng nhập/me,
BCrypt và JWT/RBAC. Xem [hướng dẫn chạy và nghiệm thu](docs/development/w1-t5-auth-guide.md).
Các thư mục package phẳng trong sơ đồ cũ là skeleton; auth thực tế nằm trong
`module/auth`, `common/security` và `config`. Các màn hình frontend vẫn là skeleton.
Cần tạo `JWT_SECRET` riêng; giá trị `your_...` trong `.env.example` chỉ là placeholder.
Khi chạy Maven, phải nạp biến môi trường vào terminal (không tự đọc `.env`).


### Bước 1: Khởi tạo biến môi trường

Sao chép file mẫu `.env.example` thành `.env` tại thư mục gốc và chỉnh sửa thông tin phù hợp:

```bash
cp .env.example .env
```

### Bước 2: Chạy Backend (Spring Boot)

1. Đảm bảo dịch vụ PostgreSQL đang hoạt động và cơ sở dữ liệu đã được tạo.
2. Di chuyển vào thư mục backend và chạy ứng dụng:

```bash
cd backend
mvn clean spring-boot:run
```

Backend sẽ khởi chạy mặc định tại cổng `http://localhost:8080`.

### Bước 3: Chạy Frontend (React + TypeScript)

1. Mở một terminal mới và di chuyển vào thư mục frontend:

```bash
cd frontend
npm install
npm run dev
```

Frontend sẽ khởi chạy tại `http://localhost:3000`.

---

## 7. Khởi chạy bằng Docker (Docker Deployment)

Hệ thống hỗ trợ chạy toàn bộ dịch vụ (PostgreSQL, Spring Boot Backend, React Frontend) thông qua Docker Compose:

1. **Chuẩn bị cấu hình:**

   ```bash
   cp .env.example .env
   ```

2. **Khởi chạy toàn bộ hệ thống:**

   ```bash
   docker compose up --build -d
   ```

3. **Kiểm tra trạng thái các container:**

   ```bash
   docker compose ps
   ```

4. **Xem nhật ký hoạt động (logs):**

   ```bash
   docker compose logs -f
   ```

5. **Truy cập ứng dụng:**
   * **Frontend:** `http://localhost:3000`
   * **Backend REST API:** `http://localhost:8080`
   * **PostgreSQL Database:** `localhost:5432`

6. **Dừng toàn bộ hệ thống:**

   ```bash
   docker compose down
   ```

---

## 8. Demo Docker và kiểm thử W5-T6 / W6-T6

### Khởi động hệ thống

Yêu cầu: Docker Desktop, Docker Compose, Windows PowerShell và Python 3.12 trở lên.

Sử dụng `scripts/reset-demo.ps1` để khởi tạo biến môi trường (nếu cần), kiểm tra cấu hình và khởi động PostgreSQL, Backend, Frontend.

- Frontend chính: http://localhost:3000
- Backend chính: http://localhost:8080
- Health API: http://localhost:8080/api/health

### Kiểm tra cấu hình an toàn

Chạy `reset-demo.ps1 -CheckOnly` để kiểm tra Docker Compose mà không khởi động lại dịch vụ hoặc thay đổi dữ liệu. Khi thiếu `.env`, chế độ này báo lỗi rõ ràng và không tự tạo file. Chạy không có `-CheckOnly` nếu cần khởi tạo cấu hình.

### Kiểm thử E2E

Cung cấp biến môi trường `W4_DEMO_CANDIDATE_PASSWORD` và `W4_DEMO_ADMIN_PASSWORD` trước khi chạy kiểm thử trực tiếp trên môi trường chính:

```powershell
py -3 -B scripts/test-week5-e2e.py
```

Mặc định, script chạy toàn bộ bài W4 rồi chạy bài W5. Trong CI, W4 được thực thi riêng và W5 dùng `--skip-week4`, tránh chạy trùng 89 kiểm tra W4.

Để kiểm thử trên Docker Compose project riêng (`http://127.0.0.1:18080`), chạy:

```powershell
py -3 -B scripts/test-week5-e2e.py --isolated --skip-week4
```

Tùy chọn `--isolated` tự chọn đúng backend và database test; `--skip-week4` chỉ bỏ lượt W4 khi bộ W4 đã được thực thi độc lập. Script từ chối các tham số CLI không hợp lệ và yêu cầu biến môi trường `W4_DEMO_ADMIN_PASSWORD` cho lượt kiểm thử Compare.


E2E bao phủ Health, Auth, Profile, Skills, Saved Occupations, LMI History, Recommendations, Skill Gap, Recommendation History, Admin APIs và Recommendation Compare. Compare kiểm tra 2–4 nghề, thứ tự đầu ra, dữ liệu điểm phù hợp, HTTP 400/401/403/404.

**Kết quả local ngày 08/12/2026:** 105/105 kiểm tra W5 PASS trên Docker riêng, với tùy chọn bỏ qua W4. Đây không phải kết quả của GitHub CI cho branch W6-T6.

### Benchmark

Chạy trên môi trường chính:

```powershell
py -3 -B scripts/benchmark-week5.py
```

Chạy trên môi trường Docker riêng:

```powershell
py -3 -B scripts/benchmark-week5.py --isolated
```

Mỗi trường hợp đo 50 request đồng thời sau 3 request warm-up. Bảy trường hợp gồm Occupation Catalog, LMI History, Saved Occupations, Recommendation Top 10 và Compare 2, 3, 4 nghề.

Benchmark tạo tài khoản tạm, thêm kỹ năng, lưu và xác minh ít nhất một nghề trước khi đo Saved Occupations; tài khoản tạm được dọn sau khi kết thúc.

- Ngưỡng P95: dưới 300 ms cho Catalog, LMI History, Saved Occupations.
- Ngưỡng P95: dưới 500 ms cho Recommendation Top 10 và Compare 2–4 nghề.

**Kết quả local ngày 08/12/2026:** 350/350 HTTP 200; 6/7 trường hợp đạt ngưỡng P95. Recommendation Top 10 đạt P95 = **506,8 ms**, vượt ngưỡng 500 ms; benchmark trả mã thoát 1 theo đúng tiêu chí. Các số liệu được lưu tại `docs/audit/week5-performance-report.md`; Mục 4 tổng hợp ba lần benchmark W5 đã được khôi phục và bảo toàn.

### Clean Reset an toàn

Kiểm tra môi trường chính mà không sửa dữ liệu:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\reset-demo.ps1 -CheckOnly
```

Kiểm tra cấu hình Docker riêng:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\reset-demo.ps1 -IsolatedVerify -CheckOnly
```

Khởi động môi trường riêng, không xóa volume:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\reset-demo.ps1 -IsolatedVerify
```

**Cảnh báo mất dữ liệu thử nghiệm:** Chỉ khi đã chủ động đồng ý xóa volume PostgreSQL của môi trường riêng mới sử dụng:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\reset-demo.ps1 -IsolatedVerify -Clean -ConfirmDataLoss
```

Script chặn `-Clean` trên môi trường chính. Hệ thống thử nghiệm chạy Backend tại http://localhost:18080, Frontend tại http://localhost:13000 và sử dụng PostgreSQL volume riêng không mở cổng ra host.

Bằng chứng: [`docs/audit/week5-clean-reset-verification.md`](docs/audit/week5-clean-reset-verification.md).

### CI/CD

Workflow: `.github/workflows/ci.yml`, gồm ba job: Backend Tests, Frontend Build và Docker Integration/E2E. W4 được gọi một lần trong luồng Docker Integration; bước W5 dùng `--skip-week4`. PR #31 đã xác nhận CI **3/3 job PASS** trên commit `17e536d` (run `48107472774`): W4 **89/89** chỉ chạy một lần, W5-T2 **33/33**, W5 E2E **105/105**. Đây là kết quả của commit trước review; các commit chỉnh sửa theo review vẫn phải chạy CI lại.

Không commit `.env`, mật khẩu thật, JWT secret hoặc token.

## Khởi động bản demo cục bộ

Từ thư mục gốc, chạy trên Windows PowerShell với Docker Desktop đang hoạt động.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/start-local-demo.ps1 -Build
```

Mở http://127.0.0.1:13077/login và đăng nhập bằng tài khoản demo công khai
`admin.demo@example.com` với mật khẩu `CareerRecDemo@2026`. Backend lắng nghe trên
`127.0.0.1:18077`. Compose dùng volume riêng cho `careerrec_local_demo`.
Các lần sau có thể bỏ `-Build` nếu mã nguồn và image chưa đổi.

Nếu địa chỉ demo đã thuộc về một tài khoản có trạng thái, vai trò hoặc mật khẩu khác,
ứng dụng báo lỗi và giữ tài khoản hiện có. Dừng riêng các container demo đang chiếm
hai cổng nêu trên rồi chạy script với `-Project careerrec-local-demo-recovery`
để dùng volume demo mới. Không cần xóa volume cũ.

Profile `local-demo` yêu cầu cấu hình độc lập và đúng tên DB demo. Triển khai
production sử dụng Compose chuẩn và không truyền cấu hình thông tin đăng nhập demo.
Xem [hướng dẫn dữ liệu nguồn](docs/development/data-sync.md) để thẩm định và xuất bản
một lô có bằng chứng trước khi trình diễn.

### Nạp lô dữ liệu đã đối chiếu

Tải gói [O*NET 30.3 chính thức](https://www.onetcenter.org/dl_files/database/db_30_3_text.zip).
Chạy trên dự án Compose demo mặc định:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/start-local-demo.ps1 -Build -TechJobs
python scripts/publish-demo-onet.py .\db_30_3_text.zip --techjobs
```

Script hỏi mật khẩu Admin demo, kiểm tra SHA-256, nhập lô đã đối chiếu và sử dụng
API duyệt/xem trước/xuất bản. Dữ liệu xuất bản được giữ trong volume demo. Chạy lại
giữ nguyên ID và các lượt đã xuất bản của ngày hiện tại. Có thể chạy `-VerifiedData`
và bỏ `--techjobs` nếu chỉ cần O*NET. TechJobs là mẫu tin tuyển dụng HCMC trong bảy
ngày với mốc tham chiếu thí điểm. Khi nguồn không đủ dữ liệu, script giữ các lượt
đã công bố và báo lỗi.

Theo đặc tả 30 ca sử dụng, phạm vi Admin bàn giao là **UC-26 Danh mục**,
**UC-27 LMI**, **UC-29 Báo cáo** và **UC-30 Audit**.

Trong [Nguồn & đồng bộ dữ liệu](http://127.0.0.1:13077/admin/data-sync), có thể
lưu cron như `0 0 3 * * *` để chạy lúc 03:00 giờ Việt Nam. Lưu với ô bật lịch
bỏ chọn để tắt. Nút hủy xuất hiện khi lượt đang chạy; trạng thái chờ hủy có
thể kéo dài đến khi nguồn trả lời hoặc hết thời gian chờ đã cấu hình.
