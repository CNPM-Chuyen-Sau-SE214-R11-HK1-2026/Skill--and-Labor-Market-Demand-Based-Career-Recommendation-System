# Vận hành đồng bộ dữ liệu

Mở **Nguồn & đồng bộ dữ liệu** trong Admin. Tất cả nguồn và công tắc tổng mặc định tắt. Đặt `CAREERREC_DATA_SYNC_ENABLED=true` và bật riêng nguồn đã xác minh trong môi trường được phép. Để lịch tự động chạy, cấu hình `CAREERREC_DATA_SYNC_CRON` theo cú pháp Spring gồm sáu trường, giờ Việt Nam. Ví dụ `0 0 4 * * *` chạy lúc 04:00. Dấu `-` tắt lịch và vẫn cho phép chạy tay khi công tắc tổng và nguồn đã bật.

- **O*NET** mặc định dùng 30.3. Đặt `CAREERREC_ONET_VERSION=31.1` để lấy ba bảng JSON chính thức. Dự phòng tùy chọn với `CAREERREC_ONET_FALLBACK_DIR` và `CAREERREC_ONET_FALLBACK_HASHES` (ba SHA-256 cách nhau bằng dấu phẩy, thứ tự `occupation_data.json`, `essential_skills.json`, `transferable_skills.json`). Tải và xác minh cả bộ ngoài ứng dụng. Nếu chạy Docker, mount chỉ đọc bộ đã xác minh và chỉ định đường dẫn trong container. Lịch sử lượt chạy ghi khi đã dùng bộ dự phòng.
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

## Thí điểm TechJobs tại TP. Hồ Chí Minh

Đối chiếu mã nội bộ cho nghề Software Developer. Dùng truy vấn `Software Developer`, thành phố `hcm`, cửa sổ `CAREERREC_TECHJOBS_WINDOW_DAYS=7` và tên chức danh `CAREERREC_TECHJOBS_TITLE_ALIASES=full stack developer|software developer`. Chuỗi xác minh để xuất bản có cấu trúc `idNghề:thànhPhố:mốcThamChiếu:sốNgày:SHA256(tênĐãChuẩnHoá):truyVấn`. Cách an toàn là sao chép mã ngoài hiển thị ở quan sát đã đối chiếu. Mỗi nguồn và phạm vi giữ chuỗi riêng. Mẫu đại diện cho tin IT đang mở trong tập kết quả của nguồn, với khung thời gian và chức danh đã xác minh. Mốc tham chiếu trong kiểm thử là tham số thí điểm.

Để kiểm thử live, dùng lệnh trình duyệt ở trên với tham số thứ ba `--techjobs`; script gọi API TechJobs công khai trong hạn mức khách và không lưu dữ liệu tin riêng lẻ. Không đặt lại lịch hoặc cờ hoạt động của hệ thống đang phục vụ. Chỉ bật cờ thí điểm trong môi trường được phép.

Phiên bản V10 giữ nguồn gốc bản ghi và ảnh trước cập nhật. Để hoàn tác trọng số do nguồn quản lý, hoàn tác từ phiên bản mới nhất. Nếu có xung đột với chỉnh sửa thủ công hoặc ánh xạ hiện có, xem lại dữ liệu và giữ bản ghi hiện hành. Migration nâng cấp giữ mẫu có cờ nguồn đã biết, còn dữ liệu lịch sử chưa có bằng chứng phân loại tiếp tục hiển thị là dữ liệu có sẵn.
