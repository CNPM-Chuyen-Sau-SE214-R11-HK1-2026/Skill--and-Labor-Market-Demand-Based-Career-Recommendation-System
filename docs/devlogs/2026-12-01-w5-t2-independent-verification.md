# DevLog: Đánh giá độc lập W5-T2 và kiểm thử Docker thực tế

* **Task ID:** W5-T2-independent-verification
* **Người thực hiện:** Codex theo yêu cầu kiểm thử của Phạm Ngọc Gia Khang
* **Ngày:** 2026-12-01
* **Nhánh:** feat/w5-t2-saved-occupations

## 1. Mục tiêu

Đánh giá source thực tế và các task vừa triển khai; bổ sung test, chạy hệ thống với dữ liệu cô lập, không sửa code chức năng. Phân biệt kết quả test chuẩn với hành vi runtime khi có lỗi dịch vụ.

## 2. Thay đổi thực tế

- Bổ sung năm ca PostgreSQL/HTTP vào SavedOccupationPostgresIT, dùng fixture hiện có và Security thật.
- Thêm runtime runner W5-T2 độc lập, kiểm tra 63 điều kiện và lưu evidence; sửa polling lỗi socket tạm thời của chính runner sau lần đầu bị gián đoạn.
- Tạo báo cáo Markdown và evidence log/JSON/ảnh. Không sửa tài liệu API để che sai khác phát hiện được.
- Dựng project Docker kiểm thử mới career-w5t2-verify (8183/5543), database Maven mới w5t2_verification_it và profile trình duyệt cô lập. Không sửa Compose gốc, JWT hay SecurityConfig.

## 3. Khu vực bị ảnh hưởng

- backend/src/test/java/com/cnpm/careerrecommendation/module/profile/SavedOccupationPostgresIT.java
- backend/src/test/runtime/w5t2-verification.py
- docs/audit/2026-12-01-w5-t2-runtime-verification.md
- docs/audit/w5t2-verification-evidence/
- DevLog này; các DevLog triển khai cũ được giữ nguyên.

## 4. Quyết định kỹ thuật

- Dùng Ponytail review để đọc toàn luồng và Orca CLI để kiểm tra UI/network thực; không agent phụ.
- Không sửa finding chức năng vì người dùng chỉ yêu cầu kiểm thử/đánh giá.
- Stop PostgreSQL chỉ trong project kiểm thử mới. Dữ liệu trước/sau restart được so bằng JSON, timestamp và SQL; không sử dụng DB thật.
- Giữ ba assertion FAIL, không hạ tiêu chí để runner xanh. Lỗi DB outage đã tồn tại trong shared filter ở HEAD, không kết luận là regression W5-T2.

## 5. Kiểm tra và xác thực

| Lệnh/kiểm tra | Kết quả thực tế |
|---|---|
| mvn -B -ntp -f backend/pom.xml -Ppostgres-it clean verify | BUILD SUCCESS; 224 unit/controller + 73 PostgreSQL IT, 0 fail/error/skip; package và hai coverage gate pass |
| JaCoCo Profile/Admin | Line 172/174 = 98,85%; 90/91 = 98,90% |
| node frontend/scripts/test-w4-t5.cjs | 30/30 pass, 0 skip |
| npm run build | tsc/Vite pass; 190 modules |
| Docker W3/W4/W5 smoke | 42/42, 28/28, 33/33 checks pass |
| python backend/src/test/runtime/w5t2-verification.py — lần hoàn chỉnh | 63 checks; 60 pass, 3 fail, 0 skip; exit 1 đúng với findings |
| Browser thực | Admin filter đúng email, một dòng; profile reload giữ dữ liệu; âm bị chặn; Java 1.5 lưu SQL; Top 10 và Skill Gap đúng; Candidate bị chặn Admin UI |
| Backend/PostgreSQL restart | Bookmark/time/order và JWT giữ nguyên; phục hồi DB không mất dữ liệu |
| npm audit | Exit 1; 1 high + 3 moderate, không nâng dependency |
| SHA-256 và Git | 247 file production/config trong snapshot, 0 thay đổi; git diff --check pass; không commit/push |

Chi tiết lệnh, số liệu, giới hạn và log: [báo cáo độc lập](../audit/2026-12-01-w5-t2-runtime-verification.md).

## 6. Công việc tồn đọng

- F-01: DB outage đi qua JWT filter bị trả nhầm 401/path=/error, thay vì lỗi dịch vụ 5xx. Cần phối hợp phần Auth/shared; chưa sửa.
- F-02: POST saved occupations body owner ID bị bỏ qua và trả 200, trái quy tắc reject body ngoài contract; ownership vẫn an toàn. Chưa sửa.
- Workflow hiện tại chưa chạy lifecycle coverage gate; GitHub CI của working tree chưa được kích hoạt.
- Health là liveness, không kiểm tra DB; dependency audit và tải production chưa được giải quyết/xác minh.
- UI Saved occupations W5-T4, full automated suite Java 17/Linux và cloud deployment chưa xác minh.
- Fixture tự tạo đã dọn; profile/tab browser test đã xóa; project kiểm thử riêng stop và giữ volume, bản demo 3000/8080 vẫn chạy.

**Kết luận: CHƯA ĐỦ ĐIỀU KIỆN BÀN GIAO TOÀN BỘ.** Không dùng test/build PASS để bỏ qua ba check runtime FAIL.
