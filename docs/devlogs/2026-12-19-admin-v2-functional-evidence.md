# DevLog Admin Studio V2 — chức năng và minh chứng báo cáo

Ngày 19/12/2026. Nhánh `feature/admin-redesign`, nền `812146d`. Các thay đổi UX phiên trước được giữ trong working tree.

## 1. Mục tiêu

Hoàn tất danh sách LMI, triển khai thống kê quản trị từ dữ liệu thật và chuẩn bị sơ đồ, ảnh cùng ca kiểm tra cho mục 3.4 của báo cáo.

## 2. Thay đổi thực tế

- ADM-GAP-02: LMI có ba mục là danh sách, nhập và lịch sử. Danh sách có bộ lọc tên/mã nghề, vùng, ngày thống kê, phân trang phía máy chủ và chi tiết bản ghi. Bản nháp nhập giữ lại khi đổi mục. Các yêu cầu cũ bị hủy và kết quả bị bỏ qua khi đổi bộ lọc.
- ADM-GAP-03: màn hình Chất lượng dữ liệu có chỉ số thiếu ánh xạ, thiếu LMI, kỹ năng chưa gán, phân bố nhóm nghề/loại kỹ năng, ngày thống kê sớm và mới nhất. Danh sách mục cần bổ sung dùng tìm kiếm, phân trang máy chủ và liên kết tới thao tác tương ứng.
- ADM-GAP-04: Tổng quan so sánh điểm nhu cầu trong đúng một vùng và ngày. Thống kê gợi ý đếm bản ghi và điểm trung bình, xếp hạng nghề đứng đầu theo nhật ký trong kỳ 30 hoặc 90 ngày.
- ADM-GAP-05/06: đã đối chiếu UC06 và UC08. Cài đặt hiển thị kết quả kiểm tra liveness từ API có thật. Trọng số công thức vẫn được định nghĩa trong module gợi ý. Chưa có API chỉnh công thức toàn hệ thống, giám sát job hay nhật ký lỗi cho Admin.
- ADM-GAP-07: xác minh từ dữ liệu Admin qua gợi ý và skill-gap với tài khoản ứng viên fixture.
- Audit mới chụp nhãn đối tượng, email và giá trị trước/sau khi phù hợp. Bản ghi cũ giữ nội dung nguyên thủy. Giao diện chỉ dịch phần vai trò hoặc trạng thái trong nội dung sự kiện.
- Đã sửa lỗi ngày không hợp lệ trả 500 ở API đọc mới và lỗi lịch sử LMI tự làm mới dù đã tắt polling Dashboard. Giữ riêng bộ hẹn giờ cập nhật lời chào.

## 3. Phạm vi ảnh hưởng

API đọc LMI, truy vấn tổng hợp Admin, nội dung audit của sự kiện mới, UI Quản trị, kiểm thử và tài liệu. Không cần migration hoặc sửa công thức gợi ý. Chỉ cập nhật bundle/JAR trong Compose `se214rt1944` đã kiểm tra DSN, port, network và volume. Kịch bản mutation chỉ tạo và thay đổi fixture mới.

## 4. Định nghĩa chỉ số

Nghề chưa có LMI nghĩa là chưa có bản ghi ở bất kỳ vùng hay ngày nào. Độ phủ thời gian dùng min/max của ngày thống kê. Nhóm chưa phân loại được đếm riêng. Một dòng `recommendation_logs` đại diện cho kết quả hạng nhất đã lưu. Chỉ dùng bảng nhật ký cho thống kê lượt đứng đầu, không diễn giải thành lượt xem hay tỷ lệ tuyển dụng.

## 5. Xác minh

- PASS Frontend TypeScript, Vite production build 226 mô-đun và 53/53 kiểm thử Node.
- PASS Maven 279/279 khi bổ sung truy vấn/ghi audit. PASS 51/51 kiểm thử backend tập trung sau khi thêm bộ xử lý tham số. Thay đổi ưu tiên handler cuối được đóng gói, khởi động và kiểm thử HTTP 400 trực tiếp trên acceptance.
- PASS API/PostgreSQL: xác thực 401/403, HTTP 400 cho tham số sai, lọc và phân trang LMI, upsert khớp SQL, xếp hạng cùng vùng/ngày, tổng hợp chất lượng khớp DB và audit email/trạng thái trước-sau.
- PASS React/Edge: xác thực đầu vào LMI, xem trước, xác nhận, lưu, lịch sử và chi tiết ở 1440/1366/768/390 px trong phạm vi kịch bản. PASS giữ phản hồi cũ để xác minh nó không ghi đè bộ lọc mới. PASS màn hình chất lượng, xếp hạng, Audit và phản hồi liveness.
- PASS Edge theo dõi một timer tải Dashboard và lịch sử LMI ở 30/60/120 giây, không lập timer khi tắt. Đổi visibility khi tắt không tải lại chỉ số. Nút làm mới thủ công vẫn hoạt động. Kịch bản đo chu kỳ đăng ký và request, không chờ hết cả ba kỳ.
- PASS PATCH bị giữ đến khi PostgreSQL đã commit, nút xác nhận khóa lúc chờ và mất phản hồi báo kết quả chưa xác nhận. Khi tải lại, dữ liệu đã thay đổi và không có request ghi tự động lần hai. PASS backend từ chối phiên fixture bị mất hiệu lực giữa thao tác ghi, UI về đăng nhập và dữ liệu đích không đổi. NOT RUN chờ JWT hết hạn tự nhiên trong UI.
- PASS ADM-GAP-07 trên API và React. Fixture có điểm nhu cầu 98, độ khớp kỹ năng 95 và điểm phù hợp 96,4. UI nhận đúng nghề do Admin tạo và đúng kỹ năng bắt buộc còn thiếu.
- PASS zoom trang thực 200% trên danh sách và chi tiết LMI. Đặt bằng điều khiển Page zoom gốc của Edge, kiểm tra DPR nhân đôi và chiều rộng CSS còn khoảng một nửa so với 100%. Không tràn trang. Đã trả hồ sơ nghiệm thu về 100%. Các màn hình khác chưa được nghiệm thu zoom 200% trong phiên này.
- PASS `git diff --check`.

## 6. Handoff và việc còn lại

Sơ đồ giao diện, bảng màn hình, ca sử dụng và chú thích nằm trong [tài liệu minh chứng mục 3.4](../development/admin-studio-v2-report-evidence.md). Cần đối chiếu tên chính thức của UC-30/UC-31 với danh mục use case của bản báo cáo. Quyết định tham số UC06 toàn hệ thống, API vận hành UC08 và chính sách lưu audit cần phối hợp với nhóm phụ trách. Bản build acceptance dùng DB và volume hiện có. NOT RUN tạo DB mới hoặc nâng cấp V6→V7 trong phiên này vì không thay migration.
