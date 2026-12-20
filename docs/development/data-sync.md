# Vận hành đồng bộ dữ liệu

Mở **Nguồn & đồng bộ dữ liệu** trong Admin. Tất cả nguồn và công tắc tổng mặc định tắt. Đặt `CAREERREC_DATA_SYNC_ENABLED=true` và bật riêng nguồn đã xác minh trong môi trường được phép. Để lịch tự động chạy, cấu hình `CAREERREC_DATA_SYNC_CRON` theo cú pháp Spring gồm sáu trường, giờ Việt Nam. Ví dụ `0 0 4 * * *` chạy lúc 04:00. Dấu `-` tắt lịch và vẫn cho phép chạy tay khi công tắc tổng và nguồn đã bật.

- **O*NET** dùng bản tải được cố định ở 30.3. Nâng phiên bản sau khi kiểm tra lại cấu trúc, giấy phép và bộ đọc. API Web Services không được gọi trực tiếp.
- **TechJobs** cần thành phố `hcm`, `hanoi` hoặc `da-nang`, truy vấn đã đối chiếu với một ID nghề nội bộ, và tùy chọn mốc tin tham chiếu. Nếu được cấp khóa, đặt `TECHJOBS_API_KEY` qua môi trường. Mỗi lượt giới hạn ba trang khách hoặc mười trang xác thực. Lượt lấy thiếu dữ liệu không tạo quan sát.
- **Jooble** yêu cầu khóa theo quốc gia. Chưa xác minh được đăng ký và quyền dùng khóa Việt Nam cho bộ dữ liệu này. [Hướng dẫn API Jooble](https://help.jooble.org/en/support/solutions/articles/60001448238).
- **Lever** có API đọc các tin đã công bố theo doanh nghiệp. Chưa có danh sách doanh nghiệp Việt Nam và phạm vi được phép dùng để tạo một chuỗi so sánh phù hợp. [Tài liệu Lever Postings API](https://github.com/lever/postings-api).
- **ESCO** có gói tải chính thức, hiện chưa có adapter trong ứng dụng. Mã và ngữ nghĩa ESCO cần đối chiếu riêng trước khi hỗ trợ. [Trang tải ESCO](https://esco.ec.europa.eu/en/use-esco/download).
- **Cục Thống kê Việt Nam** dùng làm đối chiếu bối cảnh vĩ mô. Chỉ tiêu điều tra lao động khác số tin đăng trong một mẫu tuyển dụng IT. [Thông cáo lao động, việc làm quý III/2026](https://www.nso.gov.vn/tin-tuc-thong-ke/2026/10/thong-cao-bao-chi-ve-tinh-hinh-lao-dong-viec-lam-quy-iii-va-9-thang-nam-2026/).

Bộ đồng bộ chạy nền, khóa advisory PostgreSQL loại trừ lượt song song giữa các tiến trình và dùng giao dịch để ghi trọn lượt. Lỗi 429 giữ thời gian chờ theo `Retry-After`, lỗi mạng và 5xx có số lần thử hữu hạn. Bộ điều phối chỉ dùng dự phòng trong cùng nhóm tương thích. Hai nguồn hiện có khác loại dữ liệu, nên không dự phòng cho nhau.

Chạy kiểm tra với cơ sở dữ liệu cô lập. Bộ IT mới nhận `INGESTION_TEST_DATABASE_URL` trỏ vào `sync_isolated` trên localhost. Biến `ONET_VALIDATION_ARCHIVE` tùy chọn trỏ vào gói 30.3 tải từ nguồn chính thức để chạy kiểm tra định dạng bằng dữ liệu thật. Bộ Chromium `python frontend/tests/admin-data-sync-browser.py` dùng production build với API giả lập.

## Xuất bản có kiểm soát

Bật `CAREERREC_DATA_PUBLICATION_ENABLED` để cho phép thao tác xuất bản tay. Có thể xem trước khi công tắc tắt. Hệ thống hiện không lập lịch xuất bản. Duyệt ánh xạ nghề và kỹ năng rồi xuất bản các ánh xạ trước khi duyệt và xuất bản quan hệ. Chỉ chọn lô nhỏ và kiểm tra các xung đột trong bản xem trước.

Mẫu TechJobs còn cần `CAREERREC_DATA_SAMPLE_PUBLICATION_ENABLED=true` và `CAREERREC_DATA_VERIFIED_SAMPLE_SCOPE` bằng chính xác mã ngoài của phạm vi đã kiểm tra, gồm ID nghề, thành phố, mốc tham chiếu và truy vấn theo nghề. Người xuất bản ghi căn cứ về độ đầy đủ, định nghĩa, phạm vi và ánh xạ nghề. Công tắc đọc mẫu cho recommendation là `CAREERREC_RECOMMENDATION_SAMPLE_ENABLED`, mặc định tắt. Đóng công tắc đồng bộ dừng truy cập nguồn ngoài. Đóng công tắc đọc mẫu khôi phục cách chọn dữ liệu gợi ý thông thường. Giao diện Admin hỗ trợ hoàn tác từng lượt.

Thử nghiệm trình duyệt thực dùng `frontend/tests/admin-publication-live.py`, gói O*NET 30.3 đã tải, một file log riêng, PostgreSQL thử nghiệm cổng 15487 và production build với `VITE_API_BASE_URL=http://127.0.0.1:18087/api/v1`. Script tạo cơ sở dữ liệu thử có tên ngẫu nhiên, khởi động Spring Boot ở cổng 18087 và dừng riêng backend đó khi kết thúc. Script sử dụng O*NET thật cho thí điểm taxonomy và fixture cho kiểm tra điểm LMI.

ESCO cung cấp [bảng đối chiếu nghề với O*NET chính thức](https://esco.ec.europa.eu/en/use-esco/other-crosswalks). Bảng có cả ánh xạ rộng, hẹp và gần, nên cần chọn ánh xạ phù hợp trước khi dùng. Bảng đối chiếu nghề không xác nhận trọng số kỹ năng tương đương. Chưa bật ESCO làm nguồn dự phòng.
