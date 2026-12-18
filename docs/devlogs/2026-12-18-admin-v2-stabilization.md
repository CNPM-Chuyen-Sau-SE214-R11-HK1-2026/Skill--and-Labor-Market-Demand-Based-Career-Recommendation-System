# DevLog ổn định Admin V2

Ngày 2026-12-18. Nhánh `feature/admin-redesign`. Người thực hiện Codex.

## 1. Mục tiêu

Sửa rủi ro thao tác sai danh mục, biểu đồ lịch sử ghép nhiều vùng và thông báo rỗng khi API lỗi.

## 2. Thay đổi thực tế

- Danh mục lấy loại thực thể từ URL. Kết quả gắn với lần điều hướng, loại, truy vấn, trang và lượt tải lại. Hủy yêu cầu cũ khi phạm vi đổi. Hộp thoại lưu loại và hàng đã chọn, nên ID trùng giữa hai danh mục vẫn gọi đúng endpoint.
- Tổng quan chỉ tải lịch sử khi nghề và vùng khớp danh sách vùng đã tải. Hiển thị riêng trạng thái tải vùng, danh sách rỗng và lỗi có nút thử lại. Lỗi audit và số tài khoản tương tác hiển thị độc lập. Mốc làm mới gắn với lần tải KPI thành công.
- Sidebar dùng khóa SVG có kiểu TypeScript cho các biểu tượng điều hướng, tìm kiếm, thu gọn, mở rộng và đăng xuất.
- API, schema và migration V7 tiếp tục theo hợp đồng checkpoint. Activity đếm một marker trên mỗi tài khoản enabled có tương tác trong 5 phút. Backend giới hạn cập nhật 60 giây trên cùng tài khoản. Audit SUCCESS ghi trong cùng giao dịch với thao tác quản trị. Các đặc tính này cần xác nhận trên PostgreSQL cô lập.

## 3. Khu vực bị ảnh hưởng

Danh mục, Tổng quan, khung Admin, kiểm thử phạm vi yêu cầu, [checkpoint](../development/admin-redesign-progress.md).

## 4. Quyết định kỹ thuật

Gắn trạng thái kết quả với phạm vi truy vấn và lần điều hướng. Ghi nhớ loại thực thể ở thời điểm mở hộp thoại. Giữ hợp đồng đọc hiện tại và đợi phê duyệt API tổng hợp.

## 5. Xác minh

| Kiểm tra | Kết quả |
|---|---|
| Build production và TypeScript qua `npm.cmd run build` | PASS. |
| `node --test tests/admin-api.test.cjs tests/admin-lmi-preview.test.cjs tests/w4-t5-model.test.cjs tests/admin-read-scope.test.cjs` với `W4_MODEL_PATH` trỏ đến model Admin | PASS 41/41, gồm 3 ca mới. |
| `mvn -o -B -ntp -f backend/pom.xml test` | BLOCKED. Spring Boot parent 3.3.4 chưa có trong cache. Phiên trước Maven Central trả Permission denied. |
| `docker info --format '{{.ServerVersion}}'` | BLOCKED. Thiếu named pipe `docker_engine`. |
| PostgreSQL mới và nâng cấp, RBAC, CRUD, rollback | NOT RUN. |
| Trình duyệt React có xác thực và ảnh nghiệm thu | BLOCKED. Chưa có backend cô lập chạy được. Môi trường Edge đã lỗi ở checkpoint trước. |
| `git diff --check` toàn working tree | FAIL do hai dòng trống cuối tệp có sẵn trong `LmiServiceTest.java` và `AdminTaxonomyServiceTest.java`. |

## 6. Công việc tồn đọng

Nghiệm thu DB và trình duyệt theo NEXT_STEPS.md trong ZIP. Hoàn thiện combobox và kiểm thử vòng đời polling.
