# Đồng bộ nguồn đã xác minh và cập nhật theo phiên bản

- **Ngày** 2026-12-20
- **Nhánh** `feat/automated-data-ingestion`
- **Checkpoint đầu phiên** `cc505c2`

## Phạm vi đã triển khai

- TechJobs.vn thu theo nghề, thành phố và cửa sổ thời gian đã cấu hình. Adapter xác minh đủ trang, loại lượt có ID trùng và đối chiếu thành phố, ngày, chức danh của từng tin. Quan sát lưu số tin đã rà soát và mã kiểm tra tập ID, còn nội dung từng tin chỉ dùng trong lúc thu thập.
- O*NET hỗ trợ cấu hình bản 31.1 và đọc bộ dự phòng đúng phiên bản khi tải thất bại. Lịch sử ghi trạng thái dự phòng. Tệp tải tham gia kiểm chứng có 32.901 quan sát. Kiểm thử gián đoạn đọc lại đủ ba tệp chính thức đã kiểm tra SHA-256 và đối chiếu toàn bộ danh sách thu được.
- V10 bổ sung liên kết phiên bản xuất bản, ảnh trước cập nhật và nguồn gốc LMI. Phiên bản mới của liên kết O*NET giữ ID, chỉ cập nhật đích do cùng nguồn quản lý, phát hiện xung đột với thay đổi thủ công và hoàn tác theo thứ tự phiên bản. Duyệt, xem trước và xuất bản tiếp tục là các thao tác riêng.
- Admin hiển thị cửa sổ lấy mẫu, tổng tin đã rà soát, nguồn của lượt trước và tình trạng dữ liệu cũ. Gợi ý nghề, so sánh nghề và LMI hiển thị nguồn, ngày, phạm vi và khu vực thay thế khi có. Công thức 60/30/10 được giữ nguyên. Mọi cờ bật nguồn, xuất bản và sử dụng mẫu tiếp tục mặc định tắt.

## Bằng chứng thí điểm

| Ca | Quan sát thực tế |
|---|---|
| O*NET 30.3 thật | Nghề Software Developers `15-1252.00` đối chiếu `SOC-15-1252`. Kỹ năng Reading Comprehension `2.A.1.a` có IM 3,50. Thí điểm duyệt, xuất bản và hoàn tác 3 bản ghi trong cơ sở cô lập. |
| Phiên bản mới của liên kết | Fixture riêng cập nhật trọng số 0,70 lên 0,81, giữ ID và cờ tùy chọn. Xung đột với sửa tay bị chặn. Hoàn tác phiên bản mới trả về 0,70. |
| TechJobs.vn thật | Truy vấn Software Developer tại TP.HCM, cửa sổ 7 ngày, trả đủ 5 tin. Hai tên chuẩn đã đối chiếu nhận 3 tin. Lượt thứ hai nhận 1 quan sát trùng. |
| Thay đổi kết quả nghiệp vụ | Trong cơ sở cô lập đã chuẩn bị, mẫu với mốc thí điểm 6 cho điểm 33,33. So sánh lấy điểm nguồn 90,00 → 33,33 → 90,00 khi hoàn tác. Điểm tổng hợp tương ứng 39,3 → 22,3; độ lệch khớp tỷ trọng 30% sau làm tròn. |
| Tương thích | ID nghề/kỹ năng, hồ sơ, nghề đã lưu, lịch sử gợi ý được đối chiếu. Skill Gap hiển thị kỹ năng tùy chọn vừa xuất bản. Quyền truy cập Admin, bảo vệ chỉnh sửa tay và hoàn tác giao dịch khi ghi sổ xuất bản thất bại được xác minh. |

TechJobs là mẫu tin IT đang mở từ truy vấn đã đối chiếu. Mốc 6 phục vụ thí điểm, chưa đại diện cho ngưỡng quản trị ngoài môi trường kiểm thử. [Tài liệu TechJobs.vn](https://techjobs.vn/developers). [O*NET Database](https://www.onetcenter.org/database.html).

## Cổng kiểm thử và giới hạn

- **PASS** · `mvn.cmd -B -ntp -Ppostgres-it -f backend/pom.xml verify` với PostgreSQL trên loopback cổng 15487, gói O*NET chính thức 30.3 và ba tệp JSON 31.1. 302 kiểm thử backend và 82 kiểm thử tích hợp đạt. Bộ IT kiểm tra cài mới V10 và nâng cấp từ V7 qua V9 đến V10.
- **PASS** · TypeScript, production build và 67 kiểm thử frontend từ `node --test tests/admin-*.test.cjs tests/qa-fixes.test.cjs` và `node scripts/test-w4-t5.cjs`. Vite báo một chunk vượt ngưỡng cảnh báo 500 kB. **NOT RUN** · Repository chưa cấu hình lệnh lint.
- **PASS** · `frontend/tests/admin-publication-live.py <gói-O*NET-30.3> <log> --techjobs` chạy Chromium, React production build, Spring Boot cổng 18087 và cơ sở PostgreSQL kiểm thử riêng. Bộ kiểm thử phiên bản giả lập được tách biệt khỏi dữ liệu tuyển dụng thật.
- **BLOCKED** · Chưa đủ quyền, khóa hoặc phạm vi có thể so sánh để dùng Jooble hoặc Lever làm nguồn tuyển dụng dự phòng. Bảng ESCO/O*NET đối chiếu nghề chưa xác nhận tương đương trọng số kỹ năng. Dự phòng hiện chỉ đọc cùng bản O*NET đã xác minh. [Đối chiếu ESCO](https://esco.ec.europa.eu/en/use-esco/other-crosswalks), [Jooble](https://help.jooble.org/en/support/solutions/articles/60001448238), [Lever](https://github.com/lever/postings-api).
- **NOT RUN** · Thu thập TechJobs ở các thành phố ngoài phạm vi thí điểm. Kiểm thử lại khi nhóm chốt bộ truy vấn, danh mục chức danh và mốc tham chiếu cho từng phạm vi. Không đổi lịch vận hành và không bật xuất bản tự động.

[Đặc tả API](../api/admin-data-sync.md) · [Vận hành](../development/data-sync.md) · [Thiết kế cơ sở dữ liệu](../database/database-design.md)
