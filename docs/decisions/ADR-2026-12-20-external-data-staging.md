# Quyết định đề xuất về vùng dữ liệu nguồn

**Trạng thái** Đề xuất

## Bối cảnh

Các nguồn phân loại nghề dùng mã khác CareerRec. Tin tuyển dụng mẫu cũng có phạm vi và phương pháp khác dữ liệu LMI dùng cho gợi ý.

## Phương án

So sánh ghi trực tiếp vào bảng nghiệp vụ với lưu quan sát bất biến trong vùng dữ liệu nguồn rồi xác nhận ánh xạ.

## Quyết định và lý do

Mã triển khai lưu vào `data_sync_runs` và `data_sync_observations`. Khóa nội bộ được tham chiếu sau khi có cấu hình có chủ đích hoặc quyết định duyệt. Tách vùng giúp giữ nguồn gốc, giữ bản đã duyệt khi nguồn lỗi và bảo toàn mô hình dữ liệu ứng viên. Hai khóa ngoại dùng `ON DELETE SET NULL` để không cản quy trình xóa danh mục hiện tại.

## Hệ quả

Trang Admin có thể xem bộ dữ liệu tham chiếu đã duyệt. Để dùng làm dữ liệu gợi ý, nhóm cần phê duyệt quy tắc xuất bản và độ tương thích của điểm LMI trước. [Đặc tả API](../api/admin-data-sync.md) và [hướng dẫn vận hành](../development/data-sync.md) mô tả phần đã triển khai.
