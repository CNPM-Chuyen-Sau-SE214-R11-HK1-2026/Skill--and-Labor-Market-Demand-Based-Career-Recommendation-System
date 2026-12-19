# Minh chứng Admin Studio V2 cho mục 3.4

Ảnh trong gói bàn giao chụp ứng dụng React kết nối Spring Boot và PostgreSQL acceptance. Các bản ghi dùng để minh họa thay đổi trên màn hình thuộc fixture riêng. Độ rộng Desktop là 1440 px, tablet 768 px và mobile 390 px; có thêm ảnh danh sách LMI ở 1366 px.

## 3.4.1. Sơ đồ giao diện

```mermaid
flowchart TD
    Login["Đăng nhập"] --> Admin["Tổng quan quản trị"]
    Admin --> Users["Người dùng"]
    Admin --> Catalog["Danh mục nghề và kỹ năng"]
    Catalog --> Skills["Kỹ năng"]
    Catalog --> Mapping["Hộp thoại ánh xạ kỹ năng"]
    Admin --> Lmi["Dữ liệu thị trường"]
    Lmi --> List["Danh sách và chi tiết bản ghi"]
    Lmi --> Import["Nhập, xem trước và xác nhận"]
    Lmi --> History["Lịch sử nhập"]
    Admin --> Quality["Chất lượng dữ liệu"]
    Quality --> Catalog
    Quality --> Import
    Admin --> Audit["Nhật ký hệ thống"]
    Audit --> Event["Chi tiết sự kiện"]
    Admin --> Account["Cài đặt cá nhân"]
    Admin --> Ranking["Xếp hạng LMI và thống kê gợi ý"]
```

## 3.4.2. Danh mục và mô tả màn hình

| Màn hình và route | Hành vi quan sát được | Ca sử dụng ở báo cáo | Ảnh trong thư mục `screenshots/` |
|---|---|---|---|
| Tổng quan `/admin` | KPI, hoạt động gần đây, chuỗi LMI theo nghề, xếp hạng cùng ngày/vùng và thống kê gợi ý đứng đầu | Nhóm quản trị và theo dõi, đối chiếu UC-30/UC-31 với danh mục UC của bản báo cáo | `tong-quan.png`, `tong-quan-phan-tich.png` |
| Người dùng `/admin/users` | Lọc, phân trang, đổi vai trò, khóa/mở theo quyền Admin và xác nhận hệ quả | UC-25, đối chiếu nghĩa phân quyền và quản trị truy cập trong ADR-0006 | `nguoi-dung.png`, `nguoi-dung-xac-nhan.png` |
| Danh mục `/admin/taxonomy`, `?tab=skills` | Quản lý nghề/kỹ năng, kiểm tra trường nhập, xác nhận trước khi xóa | UC-26 | `danh-muc-nghe.png`, `danh-muc-ky-nang.png` |
| Ánh xạ từ dòng nghề | Gán, cập nhật trọng số, xem yêu cầu bắt buộc và gỡ kỹ năng theo từng nghề | UC-26, dữ liệu đầu vào của gợi ý và skill-gap | `anh-xa-ky-nang.png` |
| Danh sách LMI `/admin/lmi` | Lọc tên/mã nghề, vùng, ngày; phân trang máy chủ và mở chi tiết | UC-27, tra cứu dữ liệu phục vụ nhập | `lmi-danh-sach-1440.png`, `lmi-danh-sach-1366.png`, `lmi-danh-sach-768.png`, `lmi-danh-sach-390.png`, `lmi-chi-tiet-390.png` |
| Nhập LMI `/admin/lmi?tab=import` | Báo lỗi JSON, xem trước, xác nhận upsert và trả số lượng thực tế | UC-27 | `lmi-kiem-tra-dau-vao.png`, `lmi-xem-truoc.png`, `lmi-xac-nhan.png`, `lmi-phan-hoi.png` |
| Lịch sử nhập `/admin/lmi?tab=history` | Tra cứu các lần nhập thành công có audit | UC-27 | `lmi-lich-su.png` |
| Chất lượng `/admin/data-quality` | Số liệu toàn danh mục, ngày thống kê LMI sớm/muộn, mục cần bổ sung và liên kết xử lý | Màn hình hỗ trợ UC-26, UC-27 | `chat-luong-du-lieu.png`, `chat-luong-du-lieu-768.png` |
| Nhật ký `/admin/audit` | Lọc theo tác nhân/hành động/ngày, xem sự kiện và dữ liệu trước/sau khi có | Đối chiếu UC-30/UC-31 với danh mục UC của bản báo cáo | `nhat-ky-audit.png`, `nhat-ky-chi-tiet.png` |
| Cài đặt `/admin/settings` | Thông tin tài khoản, tùy chọn bố cục/làm mới và kiểm tra phản hồi API | Màn hình hỗ trợ | `cai-dat-he-thong.png` |

UC-25, UC-26 và UC-27 được đối chiếu với ADR-0006, ADR-0007 và kế hoạch tuần 2. Tài liệu hiện có trong workspace không nêu tên chính thức của UC-30 và UC-31. Tổng quan và Audit được liệt kê để nhóm báo cáo đối chiếu hai mã này trước khi chốt chú thích. `ADM-GAP` và `MAN-UX` là mã theo dõi triển khai, không dùng làm số hiệu ca sử dụng trong báo cáo.

## Luồng đối chiếu xuyên vai trò

Admin tạo nghề, hai kỹ năng bắt buộc, ánh xạ và điểm nhu cầu Hà Nội 98/100. Ứng viên khai báo kỹ năng có trọng số 0,95 ở trình độ nâng cao và chưa có kỹ năng trọng số 0,05. API trả điểm kỹ năng 95/100, điểm phù hợp 96,4/100 và đưa đúng kỹ năng chưa có vào nhóm bắt buộc. Hai ảnh `ung-vien-goi-y-tu-du-lieu-admin.png` và `ung-vien-khoang-trong-ky-nang.png` minh họa đầu ra phía ứng viên.

Khi chọn ảnh đưa vào báo cáo, dùng ảnh Desktop cho bố cục và cặp tablet/mobile cho khả năng đáp ứng. Dùng chuỗi ảnh kiểm tra đầu vào → xem trước → xác nhận → phản hồi để diễn giải UC-27. Ảnh `lmi-zoom-200.png` bổ sung minh chứng cho danh sách khi đặt zoom trang 200% trong Edge. Các bản ghi được nhập trong nghiệm thu chỉ dùng để minh họa.
