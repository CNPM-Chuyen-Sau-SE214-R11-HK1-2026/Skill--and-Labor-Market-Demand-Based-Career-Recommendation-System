# W5-T4 — Lịch sử, nghề đã lưu và hoàn thiện giao diện ứng viên

## Trạng thái triển khai

| Hạng mục | Trạng thái |
|---|---|
| Lịch sử `/recommendations/history` | Tích hợp API W4-T1 thật, phân trang, điểm khớp, số kỹ năng thiếu, thời gian và xem lại Skill Gap |
| Lưu/bỏ lưu nghề | Tích hợp hợp đồng W5-T2, có nút trên Top 10, Skill Gap và lịch sử |
| Danh sách `/profile/saved` | Tải API thật, xem chi tiết/Skill Gap, bỏ lưu, trạng thái trống và lỗi/thử lại |
| So sánh `/recommendations/compare` | Có tìm/chọn nghề từ danh mục thật và lựa chọn trong URL; **chưa có so sánh chi tiết**, nút bị khóa vì W5-T1 chưa được triển khai |
| Menu ứng viên | Khám phá nghề / Hồ sơ / Gợi ý / Lịch sử / So sánh; trạng thái active riêng và tự xuống dòng trên mobile |
| ErrorBoundary, lỗi router và 404 | Có giao diện khôi phục, không hiển thị stack trace/thông tin lỗi nội bộ |

Không đánh dấu W5-T4 hoàn thành toàn bộ trước khi W5-T1 được tích hợp và nghiệm thu.

## Backend và cấu hình

- Dùng client Axios chung, `VITE_API_BASE_URL` có sẵn tiền tố `/api/v1`.
- Đặt `VITE_ENABLE_MOCK_API=false`; không có dữ liệu mock/fallback trong feature mới.
- API lịch sử đã có trong backend của nhánh hiện tại.
- API lưu nghề đối chiếu từ `origin/feat/w5-t2-saved-occupations` tại `ff6960dbfc24c31e733e3437f31fa32fb3f5d496`. Backend hiện tại của nhánh frontend chưa được ghép W5-T2. Cần chạy backend W5-T2 hoặc bản tích hợp có endpoint này để sử dụng lưu nghề.
- Lượt nghiệm thu dùng bản xuất mã backend W5-T2 trong cache, không chuyển nhánh, ghép backend hoặc tạo commit vào nhánh frontend. PostgreSQL nghiệm thu là database riêng, Flyway tự tạo dữ liệu.
- W5-T1 chưa có theo xác nhận của người dùng ngày 2026-12-03. Không định nghĩa tạm DTO, phương thức, endpoint hoặc giới hạn nghề giả cho API compare.

Hợp đồng: [recommendations/history](../api/api-contract.md#24-phân-hệ-gợi-ý-nghề-nghiệp--chẩn-đoán-khoảng-cách-kỹ-năng-apiv1recommendations), [saved occupations](../api/profile.md#3-lưu-nghề-quan-tâm--w5-t2).

## Hành vi giao diện

- Lịch sử dùng `page` 0-indexed trong query URL; tải lại trang giữ trang đang xem. API trả sai cấu trúc hiển thị lỗi thay vì dùng dữ liệu giả.
- Skill Gap mở từ lịch sử sử dụng hồ sơ hiện tại. Giao diện giải thích rõ điểm/số kỹ năng lịch sử có thể khác phân tích hiện tại.
- Trạng thái nghề đã lưu được dùng chung trong CandidateLayout và gắn với phiên đăng nhập. Đổi tài khoản hoặc token tạo trạng thái mới, không giữ danh sách của người trước.
- Nút lưu/bỏ lưu bị khóa trong lúc gửi; POST/DELETE không gửi body. Khi lỗi mạng, giữ trạng thái trước đó và báo lỗi để thử lại. Danh sách được tải lại từ backend khi tải lại trình duyệt.
- Nghề đã lưu được truy cập từ Hồ sơ và các màn hình liên quan. Khi form hồ sơ có thay đổi chưa lưu, chuyển sang `/profile/saved` phải xác nhận như khi rời trang; chuyển giữa `/profile` và `/profile/skills` vẫn giữ form.
- Trang so sánh chỉ sử dụng API danh mục để tìm/chọn nghề. `ids` trong URL được chuẩn hóa thành ID nguyên dương không trùng; tải lại phục hồi tên nghề từ danh mục. Chưa hiển thị điểm hay kết luận so sánh.
- Lỗi tải API được xử lý ngay tại trang. ErrorBoundary toàn cục và `errorElement` của router xử lý lỗi render; không thay thế xử lý lỗi API. 404 có đường về trang chủ và danh mục nghề.

## Kiểm tra API thật và responsive

Điều kiện công cụ Playwright/Chrome giống [W4-T4](w4-t4-candidate-flow.md#nghiệm-thu-bằng-trình-duyệt). Đặt `PLAYWRIGHT_MODULE` nếu package nằm ngoài frontend; đặt `CHROME_PATH` nếu dùng Chrome cài sẵn. Có thể thay URL qua `E2E_FRONTEND_URL` và `E2E_API_URL`; cấu hình CORS và frontend phải khớp.

Chạy từ `frontend/`, trên môi trường có backend W4-T1 + W5-T2 và database nghiệm thu đã seed:

```powershell
node scripts/test-w5-t4-live.cjs
node scripts/test-w4-t4-live.cjs
npm run build
```

Kịch bản W5 tạo tài khoản riêng, kiểm tra tại 375, 768 và 1366 px: quyền đăng nhập, lịch sử/nghề đã lưu rỗng, lỗi tải/thử lại, cảnh báo hồ sơ chưa lưu, lưu/bỏ lưu không có body, khóa nút khi chờ, lưu bền sau reload, đồng bộ sang Skill Gap, phân trang lịch sử và mở lại Skill Gap, trang chọn nghề, 404 và đổi tài khoản. Kiểm tra cả lỗi JavaScript, console error ngoài lỗi tài nguyên dự kiến và console warning. Không gọi API compare chưa có, không thay phản hồi bằng fixture.

Ảnh và báo cáo được lưu tại `frontend/node_modules/.cache/w5-t4-acceptance/`, được Git bỏ qua. Kịch bản W4 chạy lại luồng Hồ sơ → Top 10 → Skill Gap tại 375/390/768/1366 px.

## Kiểm tra ErrorBoundary

Kịch bản sau cần **Vite dev server**, vì dùng module nguồn đã biên dịch của Vite để tạo lỗi render trong một trang kiểm thử riêng:

```powershell
node scripts/test-w5-t4-boundary.cjs
```

Ba ca: lỗi render ngoài router, lỗi render trong router và lỗi route 404. Kiểm tra màn hình khôi phục, không lộ thông báo lỗi nội bộ và vừa 375 px. Các lỗi probe cố ý tạo sẽ xuất hiện trong console của trang kiểm thử; không phải lỗi runtime trong luồng ứng viên thông thường. Không thêm route thử lỗi vào ứng dụng.

## Phần còn chờ W5-T1

1. Nhận hợp đồng chính thức: đường dẫn/phương thức, tham số hoặc body, DTO kết quả, số nghề cho phép, quyền và mã lỗi.
2. Thêm service và kiểu dữ liệu compare, xác thực response và xử lý hủy request.
3. Kết nối lựa chọn hiện có, mở nút so sánh và hiển thị các tiêu chí backend trả về theo bố cục responsive.
4. Nghiệm thu API compare thật trong luồng xuyên suốt, sau đó mới xác nhận hoàn tất toàn bộ W5-T4.
