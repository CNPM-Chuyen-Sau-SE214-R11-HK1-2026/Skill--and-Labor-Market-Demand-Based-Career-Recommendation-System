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

## Phạm vi còn mở

Không công bố số liệu thị trường cho vùng chưa đủ dữ liệu, ngữ nghĩa chức
danh hoặc mốc đối chiếu. Các bước ghi, quyền và tích hợp từ những UC thành
viên khác cần được đánh giá theo bằng chứng cụ thể, không quy đổi từ kiểm tra
bố cục hoặc smoke test.
