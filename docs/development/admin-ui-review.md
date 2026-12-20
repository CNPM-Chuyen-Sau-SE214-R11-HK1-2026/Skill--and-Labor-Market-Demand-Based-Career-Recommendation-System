# Rà soát giao diện Admin so với giao diện ứng viên

Ngày rà soát: 20/12/2026. Môi trường: dev server `http://localhost:5173`, tài khoản admin local, viewport 1366×900 và 375×812.
Chuẩn đối chiếu: giao diện ứng viên hiện tại và mục 3.5 "Quy tắc nút và hành động" trong `coding-conventions.md`.

## 1. Vấn đề chung (ảnh hưởng mọi trang)

| # | Vấn đề | Bằng chứng | Mức |
|---|---|---|---|
| G1 | **Không có chế độ tối.** Admin bỏ qua `careerrec-theme`, không có nút đổi giao diện trên header; đặt theme tối vẫn hiện nền sáng. | `data-theme` không được gắn khi ở `/admin/*`; nền `rgb(232,241,251)` cố định | Cao |
| G2 | **Không dùng component chung.** `features/admin` không import `Button`, `Input`, `Alert`, `SingleSelectCombobox`, `OtpInput`, `FileDropzone`, `formatDateVi`. | 22 `<select>` gốc, 65 `<button>` tự tạo kiểu, 6 `<input type="date">` gốc, 9 bảng tự tạo kiểu | Cao |
| G3 | **Font và màu riêng.** Admin dùng font `Inter` và biến `--cr-*` riêng; ứng viên dùng font hệ thống và `--color-*`. Có 59 mã màu hex viết cứng trong CSS admin. | `AdminLayout.module.css`, `Admin.module.css` | Cao |
| G4 | **Ngày tháng không thống nhất:** `1/1/2026`, `19/12/26`, `tháng 01, 2026`, ô chọn ngày hiển thị `mm/dd/yyyy`. | Tổng quan, Dữ liệu thị trường, Nhật ký | Trung bình |
| G5 | **Header chạy lại hiệu ứng `brandEnter` mỗi lần chuyển trang** nên bị mờ, nhấp nháy trong khoảng 1 giây. | `document.getAnimations()` trên `header._topbar` | Trung bình |
| G6 | **Sidebar khác ứng viên:** nút "Thu gọn" dạng chữ, nhóm nhãn khác cỡ, mục dài xuống 2 dòng ("Danh mục nghề & kỹ năng", "Nguồn & đồng bộ dữ liệu"). Thẻ tài khoản ở đáy sidebar trùng với menu avatar trên header. | Mọi trang | Trung bình |
| G7 | **Nút hành động kiểu "viên thuốc" màu đậm** (navy, đỏ nhạt, vàng nhạt) lặp ở mỗi dòng bảng, không theo quy tắc 40px / `--radius-md` / icon kèm nhãn ngắn. | Người dùng, Danh mục, Dữ liệu thị trường, Nhật ký | Trung bình |
| G8 | **Bảng:** chữ nhỏ (~12px), số căn trái, không tô đậm chỉ số quan trọng, ô trạng thái căn trên còn ô thao tác căn giữa, có cuộn ngang. | Tổng quan, Người dùng, Dữ liệu thị trường | Trung bình |
| G9 | **Mobile:** header trong suốt đè lên nội dung khi cuộn; bảng Người dùng bị cắt, cột thao tác nằm ngoài màn hình. | `/admin/users` ở 375px | Trung bình |

## 2. Theo từng trang

### Tổng quan (`/admin`)
- 6 thẻ chỉ số cao, số lớn nhưng nhãn rất nhỏ; nên giống ô KPI ở trang chi tiết nghề (nhãn, số, mức thay đổi).
- Biểu đồ lịch sử nhu cầu dùng `<select>` gốc; nút "Đường / Cột" dính nhau.
- Bảng chi tiết lặp lại tên nghề dài ở mỗi dòng nên dòng cao và cần cuộn ngang. Nên đưa tên nghề lên tiêu đề bảng, bảng chỉ giữ ngày và số liệu.
- Cột phải ("Công cụ quản trị", "Hoạt động gần đây", "Đọc đúng chỉ số") khá dài; có thể thu gọn.

### Người dùng (`/admin/users`)
- Bộ lọc dùng `<select>` gốc, ô Email không có nút tìm, nút "Tải lại" lệch hàng.
- Mỗi dòng có 2 nút màu ("Vô hiệu hóa", "Đổi vai trò"). Nên gom vào một nút "⋯" hoặc dùng icon kèm nhãn ngắn.
- Nhãn trạng thái chữ rất nhỏ. "Đã khóa" chỉ là chữ xám, không có nhãn màu.

### Danh mục nghề & kỹ năng (`/admin/taxonomy`)
- Không có dòng mô tả dưới tiêu đề, khác các trang còn lại.
- Ba nút Sửa / Gán kỹ năng / Xóa bị xuống dòng nên mỗi dòng cao gấp đôi. Mã nghề "SOC 15 1260" bị ngắt dòng.
- Nút chuyển "Nghề nghiệp / Kỹ năng" màu navy, khác kiểu nút chuyển ở ứng viên.

### Dữ liệu thị trường (`/admin/lmi`)
- Ô "Ngày thống kê" hiển thị `mm/dd/yyyy`; ô Khu vực dùng `<select>` gốc thay vì combobox chung.
- Các cột số (điểm nhu cầu, số tin) căn trái và không làm nổi bật.
- Nút "Xem" ở mỗi dòng là thao tác thừa; có thể cho bấm cả dòng để mở chi tiết.

### Chất lượng dữ liệu (`/admin/data-quality`)
- Ba nút lọc dạng viên thuốc, nút đang chọn có màu navy.
- Các khối "Nghề theo nhóm", "Kỹ năng theo loại" và "Độ phủ thời gian" sát nhau, không có khoảng cách. Số liệu không thẳng cột.
- Ô tìm kiếm kéo dài hết chiều ngang, nút "Tìm" màu navy.

### Nguồn & đồng bộ dữ liệu (`/admin/data-sync`)
- Tiêu đề mục (h2) to gần bằng tiêu đề trang (h1).
- Nút "Làm mới" nằm lạc dưới dòng mô tả.
- Trạng thái "Đã tắt" chỉ là chữ thường, không có nhãn màu. Nút "Đồng bộ" bị vô hiệu nhưng không ghi lý do.
- Mục "Dữ liệu nguồn" dùng `<select>` gốc kéo dài hết chiều ngang.

### Kiểm duyệt DN & Tin (`/admin/moderation`) — lệch nhiều nhất
- Nút dùng kiểu mặc định của trình duyệt ("Chấp thuận", "Yêu cầu sửa", "Từ chối", "Tạm ẩn", "Doanh nghiệp (3)", "Tin tuyển dụng (4)").
- Số liệu thống kê là 4 dòng chữ in đậm sát nhau, không có thẻ.
- Bộ lọc dùng `<select>` gốc kéo hết chiều ngang.
- Nhãn trạng thái ("Cần bổ sung", "Đã duyệt") là chữ thường đặt góc phải.

### Nhật ký hệ thống (`/admin/audit`)
- Bộ lọc chia 4 cột, gồm 2 ô ngày `mm/dd/yyyy` và 3 `<select>` gốc. Thời gian hiển thị năm 2 chữ số (`19/12/26`).
- Nút "Xem" ở mỗi dòng; nút "Trước / Tiếp" phân trang nằm tách rời ở góc.

### Cài đặt (`/admin/settings`)
- Bốn tùy chọn hiển thị dùng `<select>` gốc. Chưa có lựa chọn Sáng / Tối, nên nên gộp vào cùng cơ chế theme với ứng viên.
- Khối "Phản hồi máy chủ API" là thông tin kỹ thuật, có thể chuyển sang trang Nguồn & đồng bộ.

### Mật khẩu & bảo mật (`/admin/security`, mới)
- Breadcrumb và tiêu đề tab ghi "Quản trị" thay vì "Mật khẩu & bảo mật"; sidebar không có mục nào được chọn.
- Trang hẹp hơn các trang admin khác, vì dùng khung tối đa 1040px của trang ứng viên.

## 3. Đề xuất thứ tự xử lý

1. **Nền tảng (G1–G3, G5):** cho `AdminLayout` dùng chung token `--color-*`, font và theme sáng/tối của ứng viên; thêm nút đổi giao diện vào header; chỉ chạy hiệu ứng header lần đầu.
2. **Component chung (G2, G4, G7):** thay `<select>` bằng `SingleSelectCombobox`; thay ô ngày gốc bằng ô `dd/MM/yyyy`; nút dùng `Button` hoặc cùng kiểu 40px; ngày tháng hiển thị bằng `formatDateVi`.
3. **Bảng (G8):** tạo một kiểu bảng admin dùng chung: chữ 0.9–0.95rem, số căn phải hoặc giữa, chỉ số quan trọng in đậm và có màu, căn giữa theo chiều dọc, thao tác thu vào nút "⋯" hoặc bấm cả dòng.
4. **Sidebar và header (G6):** thống nhất với sidebar ứng viên (nhãn ngắn, ghim / thu gọn bằng icon, bỏ thẻ tài khoản trùng với menu avatar).
5. **Từng trang:** làm Kiểm duyệt trước (lệch nhiều nhất), rồi Người dùng, Danh mục, Dữ liệu thị trường, Nhật ký, Tổng quan, Chất lượng dữ liệu, Nguồn & đồng bộ, Cài đặt; sửa breadcrumb và mục được chọn của trang Bảo mật.
6. **Mobile (G9):** header nền đặc; bảng chuyển thành thẻ ở dưới 640px.
