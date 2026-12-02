# Prompt sửa các finding nghiệm thu W5-T2

Bạn là Backend Engineer và QA của dự án hiện tại. Thực thi prompt này, không chỉ đề xuất. Mục tiêu là giải quyết các finding có bằng chứng, không hứa “perfect” hoặc tối ưu thiếu đo lường.

## Nguồn sự thật và phạm vi

1. Đọc AI_RULES.md, docs/README.md, báo cáo `docs/audit/2026-12-01-w5-t2-runtime-verification.md` và evidence liên quan, API contract/profile.md, ADR-0004/0006, code/caller/test, pom và CI workflow.
2. Kiểm tra Git/HEAD/working tree. Bảo toàn toàn bộ thay đổi đang có; không reset, stash, commit, push hoặc merge.
3. Dùng skill thực sự có: Ponytail để giữ sửa đổi nhỏ, regression trước fix; Orca CLI nếu kiểm tra UI. Không agent phụ, không dependency mới khi thư viện hiện tại đủ.

## Task và tiêu chí

| ID | Nội dung | Giải pháp ít xâm lấn | Gate |
|---|---|---|---|
| FIX-01 | DB outage trong JWT filter bị trả 401/path=/error | Phân biệt DataAccessException/TransactionException với JWT sai; trả 503 ErrorResponse an toàn qua SecurityErrorHandler hiện có | Path gốc; không WWW-Authenticate; context sạch; không chạy chain; không lộ SQL/credential; JWT sai vẫn 401, sai role 403 |
| FIX-02 | Saved occupations bỏ qua body ngoài contract | Kiểm tra body trên ba endpoint không có body trong controller; từ chối mọi body không rỗng trước service, không tin owner client | Body owner ID, JSON null/object/array, JSON sai và chunked bị 400; không đổi DB; request không body và CRUD cũ giữ nguyên |
| FIX-03 | CI bỏ qua hai JaCoCo gate | Thay hai lệnh Backend lặp bằng clean verify -Ppostgres-it; bổ sung smoke W5 vào Docker job hiện có với project test xác định | Workflow vẫn có unit/IT/build/W3/W4; Maven chạy cả hai gate Profile/Admin ≥80%; W5 smoke thực sự được gọi |

FIX-01 buộc sửa hai file shared và ảnh hưởng các endpoint xác thực, vì lỗi xảy ra trước MVC; controller không thể chữa nguyên nhân. Báo rõ điều này trước khi sửa. Không đổi token claims/TTL/algorithm, không sửa SecurityConfig hoặc mở public /error. Catch chỉ bao quanh xử lý xác thực, không nuốt lỗi từ downstream chain.

## Quy trình bắt buộc

1. Tạo regression đủ nhỏ và chạy trên code cũ để thấy FAIL: lỗi DB/transaction ở filter, và body bị bỏ qua ở HTTP/PostgreSQL. Không đổi expectation để làm xanh.
2. Triển khai FIX-01/02, chạy targeted tests trước full suite. Không tạo framework/interceptor tổng quát hoặc service mới. Body guard không dựa riêng Content-Length để tránh bỏ lọt chunked.
3. Sửa FIX-03, kiểm tra YAML và lệnh lifecycle. Không tuyên bố GitHub CI PASS khi chưa có check remote của một commit mới.
4. Full Maven clean verify với PostgreSQL test riêng; frontend test/build. Ưu tiên Java 17 nếu môi trường có; ghi đúng JDK đã thực thi.
5. Build image từ source sau sửa, khởi động Backend/PostgreSQL trong project Docker kiểm thử riêng. Không stop DB thật hoặc bản demo đang dùng khi tiêm lỗi.
6. Chạy lại runtime runner đã phát hiện ba lỗi: phải hết cả ba assertion FAIL. Thắt chặt assertion 503/path gốc/sanitization, giữ JWT invalid=401 và wrong role=403. Kiểm tra restart và dữ liệu sau recovery bằng JWT cũ.
7. Chạy smoke W3/W4/W5 trên bản image đã sửa. Fixture UUID/test.invalid và cleanup đúng fixture trong finally; không down -v hoặc xóa tài nguyên khác.
8. Đồng bộ contract về 503/no-body và hướng dẫn CI, tạo DevLog/báo cáo remediation độc lập; không ghi đè báo cáo FAIL/DevLog lịch sử.
9. git diff --check, review diff/secret/scope. Báo số pass/fail/error/skip thực tế, coverage và bằng chứng runtime. Chỉ kết luận đạt phạm vi sửa khi các gate đã chạy và PASS.

## Không mở rộng

- Không đổi schema/migration V1–V6, User Entity, frontend nghiệp vụ hoặc kiến trúc phân quyền.
- `/api/health` được contract định nghĩa là liveness độc lập DB: giữ 200; không gọi đó là readiness.
- Không nâng Vite/Router major chỉ để xóa advisory; không implement W5-T4, production load test hoặc cloud deployment ngoài phạm vi.
- GitHub CI, production load, UI Saved occupations nếu chưa chạy phải ghi CHƯA XÁC MINH. Kết quả local không thay check remote.

## Đầu ra

Liên kết prompt này; bảng FIX-01/02/03 và evidence trước/sau; file thay đổi và lý do shared/CI; unit/IT/build/runtime results; log không secret; phần deferred/chưa xác minh; kết luận bàn giao có giới hạn rõ ràng. Tiếp tục thực hiện đến hết các gate khả thi, không dừng ở kế hoạch.
