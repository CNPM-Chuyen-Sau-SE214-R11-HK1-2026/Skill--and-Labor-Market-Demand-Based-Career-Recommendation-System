# DevLog · Vòng đời đồng bộ và đối chiếu dữ liệu

## Triển khai

- V15 bổ sung trạng thái yêu cầu hủy/đã hủy, bảng lịch, và kết quả audit.
  Yêu cầu hủy và hoàn tất tranh chấp qua cùng hàng PostgreSQL. Lô thua yêu cầu
  hủy sẽ rollback toàn bộ. Khóa phiên luôn được giải phóng khi worker kết thúc.
- Lịch Admin lưu trong PostgreSQL, có RBAC, kiểm tra cron, múi giờ Việt Nam
  và điều kiện bật nguồn ở máy chủ. Mặc định giữ lịch môi trường hiện có.
- Audit phân biệt hoàn tất, lỗi, từ chối và hủy. Từ chối xuất bản/hoàn tác
  được ghi sau khi giao dịch chính rollback, với nội dung cố định.
- Đối chiếu đầy đủ 12 mã seed với gói chính thức O*NET 30.3. Nạp bổ sung
  ánh xạ QA Automation và Reading Comprehension tùy chọn; chín nghề còn lại
  cần thêm chứng cứ trước khi chốt. Giữ mẫu TechJobs HCMC và kết quả thăm dò
  phạm vi mới trong tài liệu vận hành.

## Nghiệm thu

Ca PostgreSQL kiểm tra quyền hủy, tranh chấp gửi trùng, chạy lại, trạng thái
audit, cron sai, lưu bật/tắt và nâng cấp V7→V15. Kịch bản trình duyệt bổ sung
thao tác lưu lịch qua UI, tải lại và kiểm tra trực tiếp hàng lịch trong QA.
Rollback chỉ chạy trên QA; demo giữ lô thật.

- PASS · Bộ Chromium/Spring/PostgreSQL QA kiểm tra cron sai, lưu lịch hợp lệ,
  trạng thái sau tải lại và tắt lịch; đồng thời kiểm tra nhập LMI, xuất bản,
  lỗi ghi/rollback và audit phân biệt kết quả. LMI thử rollback dùng fixture.
- PASS · Compose demo nâng từ V14 sang V15. Bootstrap thêm hai lượt, mỗi lượt
  một mục. Chạy lại thêm 0. Tổng 7 mục đang hiệu lực, 12 nghề, 67 liên kết
  và 157 chỉ số LMI. Mẫu HCMC 33,33 còn nguyên; QA có kỹ năng tùy chọn 0,80.
- PASS · Sweep chỉ đọc tất cả route Admin hiện có trên demo ở
  1440/1280/768/390 px, gồm settings, chất lượng dữ liệu và kiểm duyệt.
  Đây là kiểm tra render và cuộn ngang trang, không thay thế ca ghi nghiệp vụ.
- PASS · Chromium trên PostgreSQL QA mới hủy lượt TechJobs thật trong lúc
  chờ khóa ghi, không có quan sát sau hủy, audit đúng kết quả và chạy lại ghi 1 quan sát.
- PASS · Ca xuất bản TechJobs thật trên QA đối chiếu 3/5 tin khớp, điểm nhu
  cầu 90,0 → 33,33 → 90,0; điểm so sánh 39,3 → 22,3 rồi khôi phục kết quả gốc.
  Skill Gap, nghề đã lưu, hồ sơ và lịch sử được kiểm tra trong kịch bản này.
- PASS · Khóa/mở tài khoản thử qua Chromium, kiểm tra đăng nhập bị từ chối
  khi khóa, role Candidate bị chặn quản trị, và hai sự kiện audit đúng kết quả.
- Cài đặt: phát hiện tải lại ngay có thể bỏ mất lựa chọn đang chờ lưu. Lưu ngay
  với lựa chọn rời rạc, chỉ trì hoãn khi kéo kích thước thanh điều hướng và
  ghi nốt khi rời trang. Bổ sung ca Chromium đổi mật độ rồi tải lại.

## Phạm vi còn mở

Không công bố số liệu thị trường cho vùng chưa đủ dữ liệu, ngữ nghĩa chức
danh hoặc mốc đối chiếu. Các bước ghi, quyền và tích hợp từ những UC thành
viên khác cần được đánh giá theo bằng chứng cụ thể, không quy đổi từ kiểm tra
bố cục hoặc smoke test.
