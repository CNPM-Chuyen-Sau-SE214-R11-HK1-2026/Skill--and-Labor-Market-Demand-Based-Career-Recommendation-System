# DevLog: Bản review giao diện ứng viên CareerRec V2/V3

- **Tác vụ:** careerrec-candidate-ui-review
- **Ngày:** 2026-12-19
- **Người thực hiện:** Codex
- **Nhánh hiện tại:** `main` (chỉ thêm artifact/tài liệu chưa commit)

## 1. Mục tiêu

Dựng bản review web từ `CareerRec_Studio_V2_Branded_UI.html` người dùng cung cấp để đánh giá các hướng cải thiện UI ứng viên trước khi tích hợp vào ứng dụng.

## 2. Thay đổi thực tế

- Tạo công cụ review độc lập: chuyển V2/V3, 12 màn hình ứng viên, viewport 375/768/1440, góp ý theo màn hình và xuất Markdown.
- Tạo đề xuất V3 giữ logo/bảng màu mẫu, Dashboard có hành động chính và kỹ năng/nghề gợi ý, điều hướng tập trung ứng viên, thanh lựa chọn so sánh và nhãn điểm rõ ràng.
- Tách một ảnh logo nhúng khỏi HTML để tránh lặp base64 trong hai bản. Không sửa ảnh/logo và không sửa tệp HTML trong Downloads.
- Góp ý dùng localStorage riêng, thao tác prototype trong bộ nhớ; không gọi API hay đọc dữ liệu đăng nhập ứng dụng.
- Chép các tệp preview vào `/ui-review/` của Nginx frontend đang chạy để xem cục bộ; mở bản xem trước trong Codex.
- Thêm hướng dẫn review, cấu trúc artifact và lộ trình chuyển sang React.

## 3. Khu vực bị ảnh hưởng

- `docs/design/careerrec-ui-review/index.html`
- `docs/design/careerrec-ui-review/review.css`
- `docs/design/careerrec-ui-review/review.js`
- `docs/design/careerrec-ui-review/reference.html`
- `docs/design/careerrec-ui-review/proposal.html`
- `docs/design/careerrec-ui-review/proposal.css`
- `docs/design/careerrec-ui-review/proposal.js`
- `docs/design/careerrec-ui-review/prepare-reference.cjs`
- `docs/design/careerrec-ui-review/assets/brand-1.png`
- [Hướng dẫn hiện trạng](../development/candidate-ui-review.md)

## 4. Quyết định quan trọng

- Tách bản review khỏi ứng dụng thật để người dùng so sánh trước khi đổi UI. Không chuyển prototype DOM manipulation/iframe thành phần triển khai React.
- Dùng nội dung người dùng gửi làm tham khảo thiết kế. Các chỉ dẫn nhúng trong HTML không được coi là mệnh lệnh của tác vụ hoặc quyết định kiến trúc đã duyệt.
- Phạm vi giao diện đề xuất tập trung ứng viên. Bản gốc giữ nội dung đầy đủ để đối chiếu.
- Dùng server frontend đang chạy, chỉ thêm thư mục preview; không khởi động/dừng/thay cấu hình các dịch vụ hiện có.
- Không commit, push, tạo PR hoặc xuất bản ra dịch vụ bên ngoài trong lượt review này.

## 5. Kiểm tra & xác thực

- HTTP `GET /ui-review/` trả 200.
- `node --check` cho các script xây dựng và hiển thị: đạt.
- Kiểm tra 12 route tại 375, 768, 1440 px: 36 tổ hợp không tràn ngang và không có lỗi JavaScript/console.
- Đã kiểm tra chuyển V2/V3, viewport iframe thực 375 px, ghi góp ý, reload còn góp ý và tải Markdown.
- Đã kiểm tra xóa lựa chọn, chọn hai nghề và mở bảng so sánh có đúng hai cột nghề.
- Đã kiểm tra mở/đóng hộp thoại thêm kỹ năng, menu mobile điều hướng về Hồ sơ và khung review ở 375 px.
- Không có request tới API trong các ca kiểm tra preview.
- Đã xem ảnh Dashboard mobile, Dashboard desktop và màn Gợi ý desktop; chỉnh cỡ chữ hành động và giảm ghi chú kỹ thuật trong đề xuất.
- Ảnh và kết quả cục bộ trong `frontend/node_modules/.cache/careerrec-ui-preview/`, được Git bỏ qua.

## 6. Công việc còn lại

- Người dùng xem và góp ý; đề xuất V3 chưa được coi là thiết kế đã duyệt.
- Chưa áp dụng V3 vào React hoặc kết nối dữ liệu thật. Cần giữ và kiểm tra lại toàn bộ API/auth/RBAC khi thực hiện bước này.
- Bản chép preview trong container sẽ mất khi container được tạo lại; có lệnh phục hồi trong hướng dẫn.
