# DevLog · Hoàn thiện UC Admin

- **Mã tác vụ** · admin-uc-completion
- **Phụ trách** · Đoàn Việt Khang
- **Ngày** · 2026-12-20
- **Nhánh** · `feat/admin-uc-completion`

## 1. Mục tiêu

Hoàn thiện danh mục, nhập LMI, phân tích và nhật ký theo UC-26, UC-27, UC-30 và UC-31.

## 2. Thay đổi thực tế

API chặn xoá danh mục đang được tham chiếu và gỡ ánh xạ đang xuất bản. Màn hình nhập LMI xác minh trên máy chủ trước khi mở preview. Dashboard tái sử dụng biểu đồ từ `2b0e41a`, bổ sung thống kê nghề đã lưu, chất lượng danh mục, kỳ và thông tin nguồn cho bảng, điểm biểu đồ và CSV. Audit bổ sung lọc đối tượng và liên kết lượt thu tay với người thực hiện.

## 3. Khu vực ảnh hưởng

`module/taxonomy`, `module/lmi`, `module/admin`, `module/ingestion`, giao diện `frontend/src/features/admin` và kịch bản Chromium. Tài liệu thay đổi ở [ma trận nghiệm thu](../development/admin-uc-acceptance.md).

## 4. Quyết định

PR #38 đang mở nên dùng `f8b1766` làm nền. Nhánh phân tích nguồn vẫn giữ nguyên. Dùng V8–V10 hiện hữu để quản lý quan sát, không thêm migration. Nghiệm thu thật chạy trên PostgreSQL cô lập với cờ thí điểm chỉ đặt theo tiến trình.

## 5. Xác minh

- `mvn.cmd -B -ntp -Ppostgres-it -f backend/pom.xml clean verify` · PASS 302 đơn vị, 82 tích hợp.
- Failsafe ca nâng cấp và thu theo lịch trong `DataSyncPostgresIT` · PASS; fixture mô phỏng tick, lỗi nguồn và lượt trùng.
- `node --test tests/admin-*.test.cjs tests/qa-fixes.test.cjs tests/occupation-comparison-hook.test.cjs`, `node scripts/test-w4-t5.cjs`, `tsc -b` và `npm.cmd run build` · PASS 75 kiểm thử frontend, TypeScript và production build.
- `python frontend/tests/admin-publication-live.py <gói-O*NET-30.3> <log-backend> --techjobs` với `CAREERREC_ADMIN_UC_EVIDENCE` · PASS ở ba kích thước. Tài khoản trong ảnh là fixture. Một lượt chạy đầu cần sửa bộ định vị khu vực của bài kiểm thử, rồi luồng thật đạt.
- `python frontend/tests/admin-lmi-browser.py <thư-mục-fixture>` · PASS trên bốn kích thước. [Ma trận chi tiết](../development/admin-uc-acceptance.md).

## 6. Công việc còn lại

Review các commit local và đợi PR #38 trước khi gửi thay đổi chồng trên `main`. Không bật lịch hoặc xuất bản thử nghiệm ngoài môi trường cô lập khi chưa có phê duyệt. Nhà cung cấp thay thế, ngưỡng tham chiếu chính thức và các vùng TechJobs khác chưa được nghiệm thu.
