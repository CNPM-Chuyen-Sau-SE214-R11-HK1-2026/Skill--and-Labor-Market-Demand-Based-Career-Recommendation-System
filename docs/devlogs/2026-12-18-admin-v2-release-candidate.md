# DevLog chuẩn bị release candidate Admin V2

Ngày 2026-12-18. Nhánh `feature/admin-redesign`. Người thực hiện Codex.

## 1. Mục tiêu

Chốt các sửa nhỏ đã xác nhận và kiểm tra các luồng Admin còn thiếu.

## 2. Thay đổi thực tế

Nhánh `feature/admin-redesign`, HEAD và remote `main` cùng `324496bd69a6d95dc19fdb32c51d5750851f4c37` theo `git ls-remote`. Tập thay đổi vẫn nằm trong working tree. V7 không đụng số migration trên revision main đã kiểm tra. API và dữ liệu audit gốc giữ nguyên.

- Audit tìm theo nhãn người thực hiện đã lưu. Từ ngày lấy đầu ngày địa phương, đến ngày lấy đầu ngày kế tiếp loại trừ, gửi UTC. Từ chối khoảng đảo. Dữ liệu cũ cùng bộ lọc có nhãn riêng khi tải lại lỗi; lỗi và dữ liệu rỗng có trạng thái riêng.
- Việt hóa trạng thái truy cập, mô tả đổi vai trò và yêu cầu bắt buộc của ánh xạ ngay ở lớp trình bày. Phân biệt tài khoản được phép truy cập với tài khoản tương tác trong năm phút.
- Auth đồng bộ trạng thái qua sự kiện storage giữa các tab. Giữ hợp đồng JWT, hủy phiên và giới hạn activity hiện có.
- Kiểm thử ghi chỉ dùng Compose `se214rt1944`, DB `se214_runtime_acceptance`, volume `se214rt1944_postgres_data`, cổng loopback 13000 và 18080 đã đối chiếu.

## 3. Khu vực ảnh hưởng

Audit, Người dùng, đồng bộ phiên frontend và tài liệu observability.

## 4. Quyết định kỹ thuật

Dùng biên ngày theo lịch địa phương. Việt hóa mô tả ở giao diện. Nghe sự kiện storage của khóa phiên để tab khác cập nhật sau logout hoặc thay tài khoản.

## 5. Xác minh

| Hạng mục | Kết quả |
|---|---|
| Maven đầy đủ `mvn -B -ntp -f backend/pom.xml test` | PASS 279/279. |
| TypeScript, build production và hồi quy Admin | PASS. `node node_modules/typescript/bin/tsc -b --pretty false`, `npm.cmd run build` với VITE_API_BASE_URL trỏ cổng 18080, 47/47 test Node. Build cuối dùng dependency cục bộ vì Docker Hub trả TLS handshake timeout; bundle được đưa vào frontend cô lập đã xác minh. Bốn ca mới bao phủ biên ngày, đổi giờ, khoảng đảo và formatter. |
| API/PostgreSQL | PASS theo script cô lập. RBAC, CRUD, mapping, LMI, activity, các mốc thời gian audit và rollback. Không chạy lại migration V6 vì backend/migration không đổi. |
| Trình duyệt phiên này | PASS người dùng khóa/mở, đổi vai trò hai chiều, chặn thao tác trên bản thân, hủy và reload; CRUD nghề và kỹ năng; gán/sửa/gỡ ánh xạ; audit trên UI và DB; file picker hợp lệ/lỗi, thay/xóa/chọn lại, xác nhận và hủy; logout ở hai tab. Kiểm thử qua React, ghi vào DB fixture và đối chiếu bản ghi. Có ảnh preview mới và chín ảnh checkpoint. |
| Trình duyệt kế thừa | PASS giới hạn 1440/768/390, chín ảnh thật gói final-acceptance. Bằng chứng được đóng kèm và ghi rõ thời điểm. |
| Zoom 200% thật | BLOCKED trong chế độ Edge headless được dùng. |
| Hiển thị tab và chu kỳ đọc | PASS tab thật ẩn 32,5 giây không poll hoặc gửi heartbeat. Hiện lại tải thống kê một lần, không tạo heartbeat. |
| Backend mất kết nối giữa phiên, 401 trong thao tác UI và feedback pending khi giữ mạng chậm | NOT RUN trọn ca phiên này. |
| Git | PASS `git diff --check`, chỉ cảnh báo xuống dòng. Manifest gồm cả file untracked. |

## 6. Công việc tồn đọng

Theo NEXT_STEPS.md. Chưa đủ bằng chứng để mở PR sẵn sàng merge.
