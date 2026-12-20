# DevLog · Nhập LMI từng dòng và tra cứu nhãn nghề

Biểu mẫu thêm từng dòng vào bản nháp hiện có, dùng lại kiểm tra cục bộ,
xác thực máy chủ và xác nhận lô nguyên tử. Sau xác thực, tên và mã nghề được
tra qua API danh mục theo nhóm tối đa tám yêu cầu. Đổi dữ liệu hủy phiên tra
cứu cũ. Lỗi tra nhãn không sửa payload nhập khẩu.

Kịch bản QA Chromium bổ sung thao tác nhập một dòng, xác minh preview còn
chưa ghi vào PostgreSQL và kiểm tra mã nghề của lô CSV. Không sửa hợp đồng
API, migration, cấu hình production hoặc dữ liệu demo.

Hủy đồng bộ, lịch chạy lưu bền, mở rộng dữ liệu nguồn và nghiệm thu toàn bộ
Admin vẫn là các hạng mục riêng cần hoàn tất.

CI đầu tiên phát hiện phép kiểm tra độ dài cột điện thoại đếm cả bảng
`users` trong schema do suite khác tạo. Test đã giới hạn truy vấn trong schema
đang dùng, giữ nguyên đối chiếu độ dài 20.
