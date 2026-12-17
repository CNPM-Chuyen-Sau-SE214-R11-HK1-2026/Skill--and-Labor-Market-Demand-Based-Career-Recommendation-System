# W5-T4 — Lịch sử, nghề đã lưu và hoàn thiện giao diện ứng viên

## Trạng thái triển khai

| Hạng mục | Trạng thái |
|---|---|
| Lịch sử `/recommendations/history` | Tích hợp API W4-T1 thật, phân trang, điểm khớp, số kỹ năng thiếu, thời gian và xem lại Skill Gap |
| Lưu/bỏ lưu nghề | Tích hợp hợp đồng W5-T2, có nút trên Top 10, Skill Gap và lịch sử |
| Danh sách `/profile/saved` | Tải API thật, xem chi tiết/Skill Gap, bỏ lưu, trạng thái trống và lỗi/thử lại |
| So sánh `/recommendations/compare` | Tích hợp API W5-T1 thật (`GET /recommendations/compare`, MP-66/W6-T2): chọn 2–4 nghề, tự tải kết quả đúng thứ tự, hiển thị điểm tổng hợp/phân rã/khớp kỹ năng/kỹ năng khớp-thiếu/LMI/lương; xử lý `NO_SKILLS_DECLARED`, `RESOURCE_NOT_FOUND`, `INVALID_PARAMETER`, lỗi mạng; responsive 375/768/1366 |
| Menu ứng viên | Khám phá nghề / Hồ sơ / Gợi ý / Lịch sử / So sánh; trạng thái active riêng và tự xuống dòng trên mobile |
| ErrorBoundary, lỗi router và 404 | Có giao diện khôi phục, không hiển thị stack trace/thông tin lỗi nội bộ |

W5-T1 đã được tích hợp vào frontend (MP-66/W6-T2) và đã nghiệm thu trực tiếp trên môi trường Docker Compose (PostgreSQL + Backend + Frontend thật) với `node scripts/test-w5-t4-live.cjs` (63/63 checks PASS ở 375/768/1366px) và regression test `node --test tests/occupation-comparison-hook.test.cjs` (PASS).

## Backend và cấu hình

- Dùng client Axios chung, `VITE_API_BASE_URL` có sẵn tiền tố `/api/v1`.
- Đặt `VITE_ENABLE_MOCK_API=false`; không có dữ liệu mock/fallback trong feature mới.
- API lịch sử đã có trong backend của nhánh hiện tại.
- API lưu nghề đối chiếu từ `origin/feat/w5-t2-saved-occupations` tại `ff6960dbfc24c31e733e3437f31fa32fb3f5d496`. Backend hiện tại của nhánh frontend chưa được ghép W5-T2. Cần chạy backend W5-T2 hoặc bản tích hợp có endpoint này để sử dụng lưu nghề.
- Lượt nghiệm thu dùng bản xuất mã backend W5-T2 trong cache, không chuyển nhánh, ghép backend hoặc tạo commit vào nhánh frontend. PostgreSQL nghiệm thu là database riêng, Flyway tự tạo dữ liệu.
- W5-T1 đã có trong backend (PR #29 `feat/w5-t1-recommendation-compare`, merge `94f092d`): `CareerComparisonService`, `CareerComparisonResponse` và endpoint `GET /api/v1/recommendations/compare`. Frontend dùng đúng hợp đồng FR-18, không định nghĩa DTO/phương thức/giới hạn nghề giả.

Hợp đồng: [recommendations/history](../api/api-contract.md#24-phân-hệ-gợi-ý-nghề-nghiệp--chẩn-đoán-khoảng-cách-kỹ-năng-apiv1recommendations), [saved occupations](../api/profile.md#3-lưu-nghề-quan-tâm--w5-t2).

## Hành vi giao diện

- Lịch sử dùng `page` 0-indexed trong query URL; tải lại trang giữ trang đang xem. API trả sai cấu trúc hiển thị lỗi thay vì dùng dữ liệu giả.
- Skill Gap mở từ lịch sử sử dụng hồ sơ hiện tại. Giao diện giải thích rõ điểm/số kỹ năng lịch sử có thể khác phân tích hiện tại.
- Trạng thái nghề đã lưu được dùng chung trong CandidateLayout và gắn với phiên đăng nhập. Đổi tài khoản hoặc token tạo trạng thái mới, không giữ danh sách của người trước.
- Nút lưu/bỏ lưu bị khóa trong lúc gửi; POST/DELETE không gửi body. Khi lỗi mạng, giữ trạng thái trước đó và báo lỗi để thử lại. Danh sách được tải lại từ backend khi tải lại trình duyệt.
- Nghề đã lưu được truy cập từ Hồ sơ và các màn hình liên quan. Khi form hồ sơ có thay đổi chưa lưu, chuyển sang `/profile/saved` phải xác nhận như khi rời trang; chuyển giữa `/profile` và `/profile/skills` vẫn giữ form.
- Trang so sánh dùng API danh mục để tìm/chọn nghề và gọi thật `GET /recommendations/compare` khi chọn 2–4 nghề. `ids` trong URL được chuẩn hóa thành ID nguyên dương không trùng, giới hạn tối đa 4; tải lại phục hồi lựa chọn và tự tải kết quả. Hiển thị đầy đủ tiêu chí backend trả về (điểm tổng hợp, phân rã, khớp kỹ năng, kỹ năng khớp/thiếu, LMI, lương) trong bảng cuộn ngang riêng, không tràn trang ở 375/768/1366px.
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

## Phần đã hoàn thành và còn chờ (W5-T1 / MP-66)

1. ✅ Nhận hợp đồng chính thức: `GET /api/v1/recommendations/compare`, 2–4 ID nguyên dương không trùng, `ROLE_CANDIDATE`, mã lỗi `INVALID_PARAMETER`/`RESOURCE_NOT_FOUND`/`NO_SKILLS_DECLARED` (mục FR-18).
2. ✅ Service `compareOccupations` + kiểu `CareerComparisonItem`/`CareerComparisonLmi`/`CareerComparisonSalary`, xác thực runtime schema, kiểm tra đúng thứ tự và xử lý hủy request (`useOccupationComparison`).
3. ✅ Kết nối lựa chọn URL `?ids=`, mở nút so sánh, hiển thị tiêu chí backend trả về theo bố cục responsive (bảng cuộn ngang riêng).
4. ⏳ Nghiệm thu API compare thật trong luồng xuyên suốt với backend W4-T1 + W5-T2 + PostgreSQL seed riêng — chờ môi trường chạy được backend; hiện UI đã kiểm chứng với stub đúng hợp đồng (49 check ở 375/768/1366px). Sau khi nghiệm thu thật mới xác nhận hoàn tất toàn bộ W5-T4.
