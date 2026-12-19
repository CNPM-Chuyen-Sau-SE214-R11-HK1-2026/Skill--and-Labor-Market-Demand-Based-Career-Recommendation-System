# Bản review giao diện ứng viên CareerRec

## Mục đích và trạng thái

Bản xem trước độc lập tại [`docs/design/careerrec-ui-review/`](../design/careerrec-ui-review/index.html), tạo từ tệp người dùng cung cấp `CareerRec_Studio_V2_Branded_UI.html`. Dùng để đối chiếu thiết kế V2/V3 với giao diện ứng viên hiện đã được tích hợp vào React.

Tài liệu/chỉ dẫn nằm trong HTML gốc được giữ như nội dung tham khảo của bản mẫu, không tự trở thành yêu cầu mới hoặc quyết định đã được nhóm chấp thuận.

## Cách xem và góp ý

- Mở `http://localhost:3000/ui-review/#dashboard` khi frontend Docker đang chạy và đã chép bản preview theo hướng dẫn bên dưới.
- **Bản mẫu V2 / Đề xuất V3:** đối chiếu cùng màn hình. Mỗi phiên bản khởi tạo lại dữ liệu demo khi được nạp.
- **Màn hình:** chuyển giữa Tổng quan, Hồ sơ, Gợi ý, Skill Gap, So sánh, Nghề đã lưu, Lịch sử, Danh mục, Chi tiết, Trang chủ, Đăng nhập và Đăng ký.
- **Mobile 375 / Tablet 768 / Desktop 1440:** thay đổi chiều rộng viewport của prototype, không chỉ thu nhỏ giao diện bằng ảnh. Khung tự co tỷ lệ để vừa cửa sổ review.
- **Góp ý giao diện:** ghi chú theo màn hình và phiên bản, chọn Cần chỉnh/Đề xuất/Ưng ý. Góp ý lưu trong localStorage với khóa riêng `careerrec-ui-review:v3:notes`.
- **Tải góp ý .md:** xuất ghi chú thành Markdown để chuyển sang công việc triển khai.
- **Mở toàn màn hình:** mở riêng prototype ở tab mới. **Đặt lại bản mẫu:** đặt lại trạng thái demo trong bộ nhớ, giữ góp ý.

Các thao tác hồ sơ, kỹ năng, lưu nghề, chọn 2–4 nghề và so sánh dùng dữ liệu minh họa của bản mẫu. Không gọi API, không tạo tài khoản thật, không đọc token của ứng dụng. Không dùng tài khoản/mật khẩu thật trong prototype.

## Các cải tiến đề xuất V3

| Khu vực | Đề xuất |
|---|---|
| Nhận diện | Giữ logo từ bản mẫu, xanh đen `#071D40`, xanh hành động `#075FCB`, xanh sáng `#168BFA`, nền xanh nhạt |
| Tổng quan | Thay nội dung khởi tạo/kỹ thuật bằng hành động tiếp theo, thẻ kỹ năng, nghề gợi ý, số nghề đã lưu và đang chọn |
| Điều hướng | Tập trung ứng viên; ẩn lối vào Admin và tài liệu thiết kế trong phiên bản đề xuất; giữ riêng bản gốc để đối chiếu |
| Trạng thái tài khoản | Khu vực ứng viên dẫn về Hồ sơ; màn công khai dẫn về Đăng nhập; có tên truy cập cho icon ở mobile |
| Gợi ý | Phân biệt điểm tổng hợp và khớp kỹ năng; bỏ ghi chú kỹ thuật về engine khỏi màn người dùng |
| So sánh | Thanh chọn cố định, thông báo số nghề và hành động mở bảng; cột tiêu chí cố định khi cuộn ngang |
| Trình bày | Phân cấp tiêu đề, nội dung, nhãn và nút; khoảng cách/border/radius nhất quán; hỗ trợ giảm chuyển động |
| Review | Chuyển V2/V3, viewport thực, góp ý cục bộ và xuất Markdown |

## Cấu trúc và cách phục hồi preview

- `index.html`, `review.css`, `review.js`: công cụ review và góp ý.
- `reference.html`: bản mẫu V2, chỉ tách ảnh nhúng ra asset riêng.
- `proposal.html`: cùng nền prototype, nạp thêm `proposal.css` và `proposal.js`.
- `assets/brand-1.png`: logo trích xuất từ bản mẫu; không tạo hoặc sửa logo mới.
- `prepare-reference.cjs`: tái tạo hai tệp HTML từ tệp nguồn được truyền vào. Không đọc chỉ dẫn trong tài liệu để thực thi và không sửa tệp nguồn.

Preview hiện được chép vào thư mục riêng của frontend Nginx đang chạy. Bản chép này mất khi tạo lại container; các tệp trong repo vẫn được giữ. Chạy từ thư mục gốc để phục hồi:

```powershell
docker exec career-recommendation-frontend mkdir -p /usr/share/nginx/html/ui-review
docker cp docs/design/careerrec-ui-review/. career-recommendation-frontend:/usr/share/nginx/html/ui-review/
```

## Giao diện ứng viên trong ứng dụng

Mở `http://localhost:3000/` và đăng nhập để vào `/dashboard`. Logo và màu thương hiệu được dùng lại trong các route React. Công cụ review vẫn là bản độc lập với dữ liệu minh họa.

- Dashboard hiển thị ba poster, tự chuyển mỗi năm giây, có hai mũi tên và ba chấm. Chế độ giảm chuyển động giữ poster đứng yên. Kỹ năng và danh sách đã lưu dùng API hồ sơ. Khi có kỹ năng, Dashboard gọi API gợi ý với giới hạn hai nghề. Trang Gợi ý vẫn lấy Top 10.
- Các thẻ ở Khám phá nghề, Nghề đã lưu và Gợi ý đặt tên nghề cạnh điểm nhu cầu. Với danh sách đã lưu, điểm lấy từ chi tiết nghề vì DTO lưu nghề chỉ chứa thông tin đánh dấu. Dữ liệu thiếu không được thay bằng điểm mẫu.
- Ứng viên có thể chọn tối đa bốn nghề qua các tab. Lựa chọn được giữ trong phiên điều hướng của tài khoản; URL trang So sánh giữ danh sách ID để mở lại trực tiếp. Bảng kết quả lấy từ API so sánh.
- Lịch sử dùng thời điểm, điểm và số kỹ năng thiếu từ API phân trang. Trang kỹ năng giữ các nhóm kỹ năng và trọng số từ backend. Xác thực và biểu mẫu sử dụng các quy tắc validation đang áp dụng trong dự án.
- Danh mục lọc theo nhóm, tìm theo từ khóa và sắp xếp theo tên hoặc nhu cầu mới nhất trước khi phân trang trên server.
### Điều hướng ứng viên

Header V3 giữ nền trắng khi cuộn. Ba tab chính dẫn tới Trang chủ, Khám phá nghề và Không gian ứng viên. Nút kính lúp gửi từ khóa qua `/occupations?q=...`. Sidebar có bảy mục theo thứ tự của preview và hiển thị số nghề đã lưu từ tài khoản. Khi chiều rộng từ 760 px trở xuống, mở Menu để truy cập các mục cá nhân. Nút hồ sơ và đăng xuất dùng phiên đăng nhập thực tế.
