# DevLog: Chuẩn bị bàn giao W5-T2 qua GitHub

* **Task ID:** W5-T2 / GitHub delivery
* **Người thực hiện:** Codex theo yêu cầu Phạm Ngọc Gia Khang
* **Ngày:** 2026-12-02
* **Branch:** feat/w5-t2-saved-occupations

## 1. Mục tiêu

Đóng gói các thay đổi W5-T2 đã triển khai và sửa finding, push nhánh riêng và tạo PR tiếng Việt mô tả mục tiêu, nội dung, kiểm thử và giới hạn.

## 2. Thay đổi thực tế

- Kiểm kê toàn bộ diff và file mới; chọn source, migration V6, tests, CI, contract, DevLog và evidence đúng W5-T2.
- Giữ nguyên báo cáo trước/sau sửa để truy vết; logs là bằng chứng kiểm thử, không phải runtime build output. Một số evidence là snapshot Windows/local, không phải cấu hình deploy dùng chung.
- Không sửa code chức năng trong lượt bàn giao; không đưa `.env`, cấu hình override gốc local, target/dist hoặc Python bytecode vào index.
- Chuẩn bị nội dung PR bằng tiếng Việt, phân biệt kiểm thử local với GitHub Actions chưa hoàn tất ở thời điểm ghi nhận này.

## 3. Khu vực bị ảnh hưởng

- Các thay đổi được mô tả trong [DevLog triển khai](2026-12-01-w5-t2-saved-occupations.md) và [DevLog remediation](2026-12-01-w5-t2-remediation.md).
- Canonical docs: `docs/api/profile.md`, `docs/api/api-contract.md`, `docs/database/database-design.md`, `docs/architecture/system-architecture.md`, `docs/development/w5-t2-validation.md`.
- File mới của lượt này: DevLog bàn giao này. Không thay đổi nghiệp vụ hoặc contract bổ sung.

## 4. Quyết định và lý do

- Tái sử dụng nhánh W5-T2 local đúng convention thay vì tạo thêm nhánh cho cùng task; remote chưa có nhánh hoặc PR tương ứng khi kiểm tra.
- Fetch trước khi bàn giao; HEAD ban đầu `89ab083b59a293600f4cfa416791ed2d6fd1e2d5` bằng `origin/main`. Không cần merge/rebase, không rewrite lịch sử.
- Bao gồm test cần cho coverage/CI W5-T2; không đưa thay đổi task W3 chưa liên quan vào commit.
- Giữ nguyên snapshot/báo cáo lịch sử; không sửa số liệu cũ thành kết quả mới.

## 5. Kiểm tra và xác thực

| Kiểm tra thực tế | Kết quả |
|---|---|
| `git fetch origin`, `git rev-list --left-right --count HEAD...origin/main` | 0/0 trước commit |
| `git merge-tree --write-tree HEAD origin/main` | Thành công, không conflict ở thời điểm kiểm tra |
| `mvn -B -ntp -f backend/pom.xml '-Dtest=SavedOccupationServiceTest,JwtAuthenticationFilterTest,AdminServiceTest,AdminUserControllerTest' test` | 56 tests, 0 failure/error/skip; BUILD SUCCESS; host Java 21, release 17 |
| `node frontend/scripts/test-w4-t5.cjs` | 30 pass, 0 fail/skip |
| `npm run build` trong frontend | TypeScript/Vite thành công |
| So SHA-256 ba file production với evidence remediation | Khớp cả ba |
| Quét source/docs/evidence theo private values của `.env`, JWT và mẫu credential | Không phát hiện giá trị nhạy cảm trong phạm vi đã quét; không in secret |
| `git diff --check`, `git diff --cached --check` | Thành công |

Full Java 17/PostgreSQL và runtime kết quả ngày 01/12 nằm trong [báo cáo remediation](../audit/2026-12-01-w5-t2-remediation.md): 229 Surefire + 74 Failsafe, W3/W4/W5 42/28/33 và fault checks 63/63. Lượt bàn giao không giả nhận đã chạy lại full suite local; CI trên SHA mới phải kiểm tra riêng.

## 6. Công việc tồn đọng

- Tại thời điểm chuẩn bị commit, push/PR/CI trên SHA mới chưa xác minh; trạng thái cuối được báo qua PR và phản hồi bàn giao sau thao tác thực tế.
- UI khi DB gián đoạn, tải lớn, readiness DB và advisory dependency còn các giới hạn trong báo cáo remediation; không tự coi PASS.
- Python bytecode local được giữ nguyên nhưng không commit; không xóa dữ liệu hoặc container của người dùng.
