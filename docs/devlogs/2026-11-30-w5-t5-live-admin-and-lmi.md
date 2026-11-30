# DevLog — W5-T5 Admin Portal và lịch sử LMI

- **Mã tác vụ:** W5-T5
- **Thực hiện:** Codex
- **Ngày:** 2026-11-30
- **Nhánh Git:** `codex/w5-t5-admin-lmi`, từ `main` tại `6bcb5fb`

## 1. Mục tiêu

Hoàn thành mục W5-T5 trong bảng phân công. Admin thao tác trên API thật
và trang chi tiết nghề hiển thị chuỗi thời gian LMI theo vùng.

## 2. Thay đổi thực tế

- Dùng bộ lọc `email`, dữ liệu phân trang và thống kê từ Admin API.
  Đổi vai trò và trạng thái qua hộp thoại xác nhận. Hành động trên tài khoản
  hiện tại bị chặn ở UI và tiếp tục được kiểm tra phía backend.
- Nạp nhóm nghề, danh mục kỹ năng và dữ liệu edit từ backend. Triển khai
  xóa nghề/kỹ năng và thêm, sửa, gỡ ánh xạ kỹ năng có trọng số 0–1.
- Lấy LMI từ API lịch sử, nhóm theo vùng và hiển thị theo ngày. Có lựa chọn
  biểu đồ SVG hoặc bảng, giữ số 0 và giá trị trống riêng biệt. Hiển thị lỗi
  tải lịch sử cùng nút thử lại.
- Cho thanh điều hướng công khai xuống hàng ở màn hình hẹp để trang
  nghề nghiệp không tràn ngang.
- Cập nhật [hướng dẫn nghiệm thu](../development/w4-t5-admin-portal.md)
  và [tài liệu chi tiết nghề](../../frontend/src/features/occupations/README.md).

## 3. Khu vực bị ảnh hưởng

- `frontend/src/features/admin/` và `frontend/src/features/occupations/`
- `frontend/src/components/layout/Header.tsx` và `Header.module.css`
- `frontend/.env.example`
- `docs/development/w4-t5-admin-portal.md`
- Backend Taxonomy, `MarketDemandIndicatorRepository` và `AdminTaxonomyPostgresIT`
- [Hợp đồng API tổng](../api/api-contract.md) và [hợp đồng Taxonomy](../api/taxonomy.md)

## 4. Quyết định kỹ thuật

- Gọi API qua Axios client dùng chung. Dùng hộp thoại HTML native để quản lý
  phím Tab, Escape và đưa focus lại nút đã mở hộp thoại.
- Thang điểm nhu cầu 0–100. Số lượng tuyển dụng dùng cùng thang giữa các vùng.
  Frontend lấy toàn bộ chuỗi của một nghề để chuyển vùng tại chỗ.
- Cả ba API đọc đều thiếu tại `6bcb5fb`. Áp dụng patch 01 cho backend và
  patch 02 cho frontend sau khi kiểm tra từng patch bằng `git apply --check`.
  Backend dùng schema hiện có.
- Dùng hai database PostgreSQL cục bộ, `w5_integration` cho Maven và
  `w5_browser` cho nghiệm thu UI. Tài khoản và dữ liệu ghi chỉ thuộc môi trường kiểm thử.

## 5. Kiểm tra và xác thực

| Kiểm tra | Kết quả |
|---|---|
| `git apply --check` và `git apply` | Hai patch đều chạy thành công trên repository tại `6bcb5fb` |
| `npm ci` | Exit 0 khi chạy với quyền truy cập registry. npm audit báo 3 cảnh báo mức vừa và 1 mức cao trong dependency đã khóa |
| `node scripts/test-w4-t5.cjs` | 30/30 ca đạt |
| `npm run build` | TypeScript và Vite build thành công |
| `mvn -B -ntp -f backend/pom.xml -Ppostgres-it verify` | 206/206 unit và 60/60 integration trên PostgreSQL 17, không có ca bỏ qua |
| Chrome qua Playwright và backend thật | A01–A13 đạt. Xem [kết quả từng ca](../development/w4-t5-admin-portal.md#kết-quả-nghiệm-thu-ngày-2026-11-30) |
| `git diff --check` | Exit 0 |

## 6. Công việc tồn đọng

Khi ghép với W5-T3, đối chiếu ba API đọc trên nhánh đích để mỗi endpoint
có một khai báo. Cảnh báo npm thuộc bộ dependency được khóa từ trước tác vụ.
