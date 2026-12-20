# DevLog · Demo dữ liệu nguồn và nhập CSV

## Mục tiêu và phạm vi

Tiếp tục PR #51 theo đặc tả UC-26 Danh mục, UC-27 LMI, UC-29 Báo cáo và UC-30 Audit.
Tích hợp main `75b775f` gồm xác minh email, CV và Flyway V12–V14. Giữ phần kiểm
duyệt ngoài phạm vi chính thức và các thay đổi cá nhân đang có trong working tree.

## Thay đổi

- Cho phép chọn CSV và tải mẫu cột. Chuyển CSV sang lô JSON trước khi dùng lại
  xác thực, xem trước, xác nhận, giao dịch và lịch sử nhập hiện có.
- Thêm bootstrap demo theo gói O*NET 30.3 có SHA-256 cố định. Hai nghề khớp trực tiếp,
  một kỹ năng và một quan hệ được kiểm tra và xuất bản qua API Admin.
- Cờ TechJobs chỉ mở trên Compose demo khi chọn `-TechJobs`. Lô giới hạn ở
  Software Developer, HCMC, bảy ngày và mốc kiểm thử 6. Không tự tạo dữ liệu
  cho các trường thiếu và không thêm cơ chế tự xuất bản theo lịch.
- Tài khoản demo phải ở trạng thái đã xác minh sau thay đổi upstream.

## Kiểm tra

- TypeScript và build Vite đã chạy thành công sau tích hợp.
- Sáu ca Node cho luồng xem trước và CSV đạt. Có kiểm tra dấu ngoặc, kiểu số,
  tiêu đề, giới hạn 500 và việc giữ số 0.
- Lượt Maven PostgreSQL đầu dùng DB QA cũ. Kiểm tra Auth thất bại vì truy vấn
  cột `users.phone` thấy cả các schema QA giữ từ lượt trước. Những test tạo
  schema thử riêng giữ bằng chứng migration. Không xóa các schema để chạy lại.
- AuthPostgresIT trên DB QA mới đạt 27/27, gồm Flyway từ schema trống đến V14.
- Chromium trên React/Spring/PostgreSQL QA đạt luồng CSV, kiểm tra trạng thái
  thống kê với phản hồi chậm, bảng dữ liệu, audit và hoàn tác ở 1440/768/390 px.
  Phần LMI ở đây dùng fixture, tách khỏi Compose demo.
- Compose demo nâng lên V14. Đăng nhập, đăng xuất, RBAC và bố cục Data Sync
  ở 1440/1280/768/390 px đạt. Truy vấn SQL xác nhận 3 lượt còn hiệu lực với
  5 quan sát được công bố, gồm 2 nghề, 1 kỹ năng, 1 quan hệ từ O*NET và 1
  mẫu TechJobs. Mẫu khớp 3/5 tin, điểm thí điểm 33,33. Tăng trưởng và cạnh
  tranh rỗng. Lần chạy lặp không sinh thêm bản ghi. Không hoàn tác volume demo.

## Phần còn mở

Mười ánh xạ nghề cần bằng chứng ngữ nghĩa. Mẫu HCMC chỉ đủ cho phạm vi thí điểm.
Chưa triển khai hủy an toàn, lịch chỉnh qua UI, biểu mẫu nhập một dòng riêng
hay đầy đủ audit thất bại. Việc kiểm tra toàn bộ UC-21–25/28 và mọi trang Admin
được phân biệt với các bước thử đã chạy. Điều kiện Ready for Review vẫn áp dụng.
