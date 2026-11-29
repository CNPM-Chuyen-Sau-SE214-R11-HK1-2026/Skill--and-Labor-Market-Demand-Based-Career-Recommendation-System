# DevLog sửa Header và nghiệm thu lại luồng ứng viên trên mobile

- **Mã tác vụ** `W4-FE-REC-01`
- **Người thực hiện** Codex
- **Ngày thực hiện** 2026-11-29
- **Nhánh Git** `feat/w3-t4-candidate-profile-skills`

## 1. Mục tiêu

Xử lý tràn ngang của Header ghi nhận trong [lượt nghiệm thu trước](2026-11-29-w4-fe-rec-01-live-acceptance.md). Kiểm tra lại toàn bộ luồng ứng viên ở 390 × 844 với backend thật, bao gồm thao tác chạm để lưu hồ sơ và kỹ năng.

## 2. Thay đổi thực tế

- Header dùng chung chuyển sang bố cục hai hàng ở chiều rộng tối đa `56rem`. Hàng trên chứa thương hiệu và thao tác tài khoản. Menu nằm ở hàng tiếp theo và tự xuống dòng khi thiếu chỗ.
- Header cuộn cùng nội dung ở kích thước này. Tên tài khoản dài được rút gọn bằng dấu ba chấm để giữ chỗ cho nút đăng xuất.
- Bổ sung bước kiểm tra Header bằng chế độ mô phỏng cảm ứng vào [hướng dẫn phát triển](../development/README.md#5-quy-trình-kiểm-tra--xác-thực-chất-lượng-mã-nguồn-verification-commands).

## 3. Khu vực bị ảnh hưởng

- [`frontend/src/components/layout/Header.module.css`](../../frontend/src/components/layout/Header.module.css)
- [`docs/development/README.md`](../development/README.md)
- [DevLog nghiệm thu API thật](2026-11-29-w4-fe-rec-01-live-acceptance.md)

## 4. Quyết định quan trọng

- Dùng CSS Modules và giữ các liên kết hiện có truy cập được trên mobile. Cho phép Header cuộn khỏi màn hình khi người dùng đi đến các nút ở cuối form.
- Dùng backend `origin/main` tại `6bcb5fb`, PostgreSQL 16.4 riêng và `VITE_ENABLE_MOCK_API=false`. Tạo ứng viên mới khi chạy lại luồng. Với hai nút lưu, xác nhận sự kiện `touchend` tại nút và mã trạng thái API tương ứng.

## 5. Kiểm tra và xác thực

| Ca kiểm thử | Kết quả |
|---|---|
| Bố cục mobile 390 × 844 | Đạt. Chiều rộng cuộn giảm từ 506 px xuống 390 px. Header và thanh điều hướng ứng viên không chồng nhau. |
| Đăng nhập và thiếu kỹ năng | Đạt. Đăng nhập bằng JWT thật. API trả `400 NO_SKILLS_DECLARED`, chạm nút chuyển về `/profile`. |
| Chạm **Khởi tạo hồ sơ** | Đạt. Nút nhận `touchend`, `PUT /api/v1/profile` trả `200` và nội dung lưu đúng. |
| Chạm **Thêm kỹ năng** | Đạt. Nút nhận `touchend`, `POST /api/v1/profile/skills` trả `201` với đúng kỹ năng Java. |
| Top 10 và Skill Gap | Đạt. Top 10 đúng thứ tự API. Chạm được liên kết Skill Gap, tải lại trực tiếp thành công và đối chiếu đúng `importanceWeight` cùng `priority` ở các nhóm áp dụng. |
| Nghề không tồn tại, lỗi mạng và thử lại | Đạt. Hiển thị `404 RESOURCE_NOT_FOUND` đúng và quay về danh sách được. Mất mạng và thử lại sau khi có kết nối hoạt động đúng. |
| Trạng thái đang tải và danh sách rỗng | Đạt. Hiển thị khi chờ request thật và khi API trả `200 []`. |
| Chạy lại desktop 1440 × 900 | Đạt. Luồng từ đăng nhập đến Skill Gap hoạt động và không tràn ngang. |
| `npm run build` | Đạt, mã thoát `0`, 188 module. |

## 6. Công việc tồn đọng

- Kiểm thử cảm ứng đã chạy trong Chromium mô phỏng. Chưa kiểm tra trên điện thoại vật lý.
