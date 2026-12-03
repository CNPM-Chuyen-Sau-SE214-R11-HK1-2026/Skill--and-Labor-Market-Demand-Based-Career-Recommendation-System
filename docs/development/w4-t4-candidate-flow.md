# W4-T4 — Luồng ứng viên với API thật

## Phạm vi đã triển khai

- `/profile` và `/profile/skills`: lấy/lưu hồ sơ, tìm kỹ năng chuẩn hóa và quản lý kỹ năng qua API thật. Không còn adapter hoặc fallback mock trong `features/profile/`.
- `/recommendations`: gọi `GET /api/v1/recommendations?limit=10`, hiển thị thứ tự backend, `finalScore`, ba thành phần `scoreBreakdown`, `marketGrowth` và `explanation`.
- `/recommendations/:occupationId/skill-gap`: gọi API Skill Gap thật; hiển thị kỹ năng đã có, thiếu cốt lõi, thiếu bổ trợ, mức quan trọng, mức ưu tiên và trọng số. Không suy diễn trọng số từ mức ưu tiên.
- Các route trên yêu cầu `ROLE_CANDIDATE`, tự đăng ký bằng route module theo [ADR-0008](../adr/ADR-0008-frontend-architecture-and-state-management.md).
- Thanh điều hướng ứng viên kết nối Hồ sơ & Kỹ năng với Gợi ý nghề nghiệp.

Lịch sử gợi ý, so sánh và nghề đã lưu thuộc công việc tiếp theo, không nằm trong bàn giao W4-T4 này.

## Cấu hình và trạng thái giao diện

Trong `frontend/.env`, đặt `VITE_API_BASE_URL=http://localhost:8080/api/v1` và `VITE_ENABLE_MOCK_API=false`, sau đó khởi động lại Vite. Backend và PostgreSQL cần chạy, Flyway cần có dữ liệu danh mục W3. Không thêm `/api/v1` lần nữa trong service.

| Trường hợp | Hành vi |
|---|---|
| Đang gửi yêu cầu | Hiển thị đang tải |
| Gợi ý trả `200 []` | Thông báo chưa có gợi ý, cho phép cập nhật kỹ năng và thử lại |
| `400 NO_SKILLS_DECLARED` | Hướng dẫn thêm kỹ năng, có nút sang `/profile` |
| `404 PROFILE_NOT_FOUND` | Cho phép khởi tạo hồ sơ bằng PUT, không tạo hồ sơ bằng GET |
| Skill Gap trả 404 | Thông báo nghề không tồn tại, có liên kết về gợi ý |
| ID Skill Gap sai định dạng | Hiển thị lỗi đường dẫn trước khi gửi API |
| Mất mạng hoặc lỗi máy chủ | Hiển thị lỗi và nút thử lại; không thay bằng dữ liệu giả |
| Nhóm kỹ năng rỗng | Hiển thị thông báo riêng của nhóm |

Số năm kinh nghiệm của hồ sơ và kỹ năng nhận `0..999.9`, tối đa một chữ số thập phân. Giao diện báo lỗi nếu nhập quá độ chính xác; không tự làm tròn dữ liệu trước khi gửi. Xem [hợp đồng Profile](../api/profile.md).

## Nghiệm thu bằng trình duyệt

Kịch bản: [`frontend/scripts/test-w4-t4-live.cjs`](../../frontend/scripts/test-w4-t4-live.cjs).

Điều kiện: frontend tại `http://localhost:3000`, backend tại `http://localhost:8080`, CORS cho phép frontend, PostgreSQL nghiệm thu riêng có dữ liệu Flyway. Kịch bản tạo tài khoản ứng viên mới mỗi lượt, vì vậy cần chạy trên môi trường thử nghiệm.

Playwright và Chromium cần được cài hoặc có sẵn trong môi trường công cụ. Kịch bản dùng package từ `PLAYWRIGHT_MODULE` nếu được cung cấp, mặc định tìm `playwright`. `CHROME_PATH` cho phép dùng Chrome đã cài; nếu bỏ qua, dùng Chromium của Playwright. Không thay đổi dependency của ứng dụng.

Chạy từ `frontend/`:

```powershell
node scripts/test-w4-t4-live.cjs
npm run build
```

Có thể thay URL bằng `E2E_FRONTEND_URL` và `E2E_API_URL`; cấu hình frontend và CORS backend phải tương ứng. Cấu hình mock của frontend phải là `false`.

Kịch bản kiểm tra 375, 390, 768 và 1366 px: đăng nhập thật, thiếu kỹ năng, lưu hồ sơ/kỹ năng, đối chiếu toàn bộ Top 10 với response, Skill Gap và tải lại URL, loading, mất mạng/thử lại, 404 và ID không hợp lệ. Mobile/tablet sử dụng thao tác chạm. Lưu ảnh và kết quả tại `frontend/node_modules/.cache/w4-t4-acceptance/`, được Git bỏ qua.

Để kiểm tra gợi ý rỗng, chuẩn bị riêng một danh mục nghề trống trong database nghiệm thu, giữ lại từ điển kỹ năng Java, rồi chạy:

```powershell
node scripts/test-w4-t4-live.cjs --empty
```

Chế độ này không tự xóa danh mục. Không dùng database làm việc chung để chuẩn bị ca dữ liệu rỗng. Cả hai chế độ đều dùng phản hồi API thật; bước kiểm tra loading chỉ trì hoãn gửi yêu cầu, không thay response.

Thông báo trình duyệt về HTTP 400/404 và mất kết nối trong các ca lỗi chủ động là kết quả dự kiến; kịch bản kiểm tra riêng lỗi JavaScript và console error ngoài các thông báo tài nguyên này.

Kết quả thực tế ngày 2026-12-03 được ghi trong [DevLog W4-T4](../devlogs/2026-12-03-w4-t4-candidate-flow-completion.md).
