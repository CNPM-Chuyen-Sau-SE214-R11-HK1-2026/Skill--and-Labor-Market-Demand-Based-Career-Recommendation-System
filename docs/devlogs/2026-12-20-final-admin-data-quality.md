# DevLog · Dữ liệu thật và môi trường demo Admin

## 1. Mục tiêu

Chuẩn hóa khởi động demo, mở rộng rà soát dữ liệu nguồn và xác minh đường đi từ quan sát đến dữ liệu nghiệp vụ trên PostgreSQL riêng.

## 2. Thay đổi

- Compose demo dùng cổng loopback 13077/18077, DB và volume riêng. Bootstrap dùng BCrypt hiện hành, kiểm tra profile, DB và tài khoản trùng.
- Màn hình dữ liệu nguồn lưu phạm vi trang, lọc trước khi phân trang, hiển thị số liệu tổng hợp từ server và hỗ trợ chọn nghề/kỹ năng.
- Từ chối theo lô và ghi audit trong cùng giao dịch. Quan sát đã xử lý hoặc không tồn tại gây xung đột và hoàn tác lô.
- Cập nhật kịch bản Playwright dùng combobox thay ô nhập ID. Đối chiếu 12 nghề V3 với gói O*NET 30.3.

## 3. Khu vực bị ảnh hưởng

Bootstrap Auth, Compose demo, API Data Sync, trang nguồn dữ liệu, nhãn audit, kiểm thử trình duyệt và [hướng dẫn vận hành](../development/data-sync.md).

## 4. Quyết định

Nền đã fetch là `4732b0b`. PR #38, #40 và #41 có trong main. Nhánh việc làm đang mở có V12. Phiên này giữ nguyên các migration. Dữ liệu seed không được dùng làm bằng chứng O*NET hoặc mẫu tuyển dụng. Đường dẫn kết quả thẩm định gồm dữ liệu thật khi có bằng chứng và fixture riêng cho mô phỏng lỗi giao dịch.

## 5. Kiểm tra

- PASS · Maven `-Ppostgres-it verify` trên container `careerrec-final-pilot-pg` và DB `career_ci_test`. 325 ca unit, 2 skip. 87 ca PostgreSQL, 1 skip. Hai ngưỡng JaCoCo đạt. Ca từ chối theo lô mới được kiểm tra riêng do sửa sau bước test-compile của lượt đầy đủ.
- PASS · TypeScript/production build và 48 ca Node, 30 ca W4/T5. Chromium với API fixture kiểm tra bộ lọc, phân trang, lựa chọn và duyệt.
- PASS · `DataSyncPostgresIT` 5/5, gồm từ chối theo lô, rollback audit và nhập gói O*NET 30.3 trong schema thật. Các bước Flyway từ schema trống và nâng cấp đã chạy trong PostgreSQL QA.
- PASS · Compose demo sạch, đăng nhập Admin, Eye/EyeOff bằng bàn phím, đăng xuất, khách nhận 401 và Data Sync ở 1440/1280/768/390 px. Lần build Docker đầu bị TLS timeout, lần tiếp theo lên đủ ba service.
- PASS · Khởi động JAR hai lần trên DB demo riêng. Đăng nhập Admin và truy vấn tổng hợp thành công ở cả hai lượt. ID, trạng thái và dấu vân tay hash của tài khoản không đổi. Unit test kiểm tra production từ chối cấu hình demo, DB sai và tài khoản bị khóa.
- Thí điểm thật chạy bằng `frontend/tests/admin-publication-live.py` theo hướng dẫn vận hành. PostgreSQL QA cổng 15487, backend thử cổng 18088, DB tên ngẫu nhiên.
- PASS · Thí điểm `career_publication_browser_b688da79`. Ba quan sát O*NET 30.3
  trích từ gói chính thức được duyệt, xuất bản và hoàn tác. Ánh xạ tùy chọn có
  trọng số `0,70` sau xuất bản. TechJobs HCMC lấy 5 tin và xác nhận 3 tin khớp.
  Lần đầu thêm một quan sát, lần hai thêm 0 và nhận diện một quan sát trùng.
  Điểm nhu cầu theo tham số thí điểm 90,0 → 33,33 → 90,0. Điểm so sánh
  39,3 → 22,3 và khôi phục kết quả gốc khi hoàn tác. Skill Gap nhận kỹ năng
  tùy chọn, hồ sơ, đã lưu và lịch sử giữ nguyên. Chromium kiểm tra nguồn mẫu
  ở 1440/768/390 px. Phiên bản O*NET giả lập dùng riêng để kiểm tra cập nhật.
- PASS · SQL sau hoàn tác xác nhận 4/4 lượt (gồm lượt phiên bản giả lập) đã hoàn
  tác, còn 0 dòng LMI TechJobs HCMC và 0 quan hệ thử đến `PILOT-READING`.
  Bản demo sạch có 12 nghề, 35 kỹ năng, 65 quan hệ, 156 dòng LMI seed và 0 quan sát nguồn.
- FAIL · Bộ mở rộng `admin_uc_browser.py` lỗi khi lấy phản hồi mô phỏng trì hoãn
  từ danh sách chờ rỗng. Bộ thí điểm cốt lõi chạy độc lập và đã hoàn tất rollback.

## 6. Công việc tồn đọng

Hủy đồng bộ cần trạng thái bền vững và ranh giới an toàn với ghi giao dịch. Chưa đủ căn cứ thẩm định phạm vi Hà Nội, Đà Nẵng hoặc mốc tham chiếu TechJobs cho các nghề khác. Chưa xác nhận nguồn phụ tương đương. CSV import và nhập từng dòng cần nghiệm thu riêng. Không xóa phân hệ doanh nghiệp/tin tuyển dụng khi chưa có quyết định phạm vi.
