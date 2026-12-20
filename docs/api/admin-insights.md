# Thống kê quản trị và chất lượng dữ liệu

Các API đọc dưới `/api/v1/admin` dành cho `ROLE_ADMIN`. Kết quả tính từ PostgreSQL ở thời điểm truy vấn.

| API | Tập dữ liệu và quy tắc tính |
|---|---|
| `GET /stats` | Tổng toàn hệ thống tại lúc đọc, gồm tài khoản, hồ sơ, danh mục, LMI, bản ghi kết quả gợi ý và `totalSavedOccupations` là số cặp tài khoản – nghề vẫn được lưu. |
| `GET /data-quality` | Đếm nghề không có ánh xạ kỹ năng, nghề không có bất kỳ bản ghi LMI nào và kỹ năng không gắn với nghề. Mỗi đối tượng thiếu được đếm một lần; bản ghi LMI có giá trị 0 vẫn được tính là có dữ liệu. Phân bố dùng nhóm nghề và loại kỹ năng hiện có. Nghề chưa được xếp nhóm nằm trong mục riêng. |
| `GET /data-quality/issues?issue=…&query=…&page=0&size=20` | Tra cứu mục cần bổ sung theo tên/mã. `issue` là `OCCUPATION_WITHOUT_SKILLS`, `OCCUPATION_WITHOUT_LMI` hoặc `SKILL_WITHOUT_OCCUPATIONS`. Trả `PageResponse`, thứ tự mã rồi ID. Tổng số được tính theo bộ lọc, độc lập với kích thước trang. |
| `GET /analytics/recommendations?days=30` | Kỳ 30 hoặc 90 ngày, từ mốc UTC bao gồm đến mốc UTC loại trừ. Đếm các dòng `recommendation_logs` còn lưu, trung bình điểm và tối đa 10 nghề đứng đầu nhiều nhất. Mỗi dòng hiện đại diện cho kết quả hạng nhất của lần hệ thống ghi được nhật ký. Không đọc JSON snapshot hay danh tính ứng viên. |

Độ phủ LMI gồm số bản ghi và ngày thống kê sớm nhất, mới nhất. Hai mốc mang giá trị `null` khi chưa có bản ghi. Giao diện không gắn nhãn dữ liệu cũ khi chưa có ngưỡng được duyệt. Mốc `generatedAt` cho biết thời điểm tổng hợp. Khi chưa có kết quả gợi ý, trung bình là `null`, danh sách đứng đầu là mảng rỗng và số bản ghi là 0.

Dashboard tách kết quả gợi ý đã lưu khỏi lượt hiển thị. Xếp hạng và so sánh khác nghề hoặc khu vực không dùng chuỗi mẫu TechJobs từ giao diện vì mốc tham chiếu được cấu hình theo phạm vi truy vấn. Chuỗi mẫu có thể so sánh theo kỳ của chính nó.

## Ranh giới UC06 và UC08

- UC06: thao tác với trọng số kỹ năng của từng nghề đã có trong ánh xạ. Công thức gợi ý hiện cố định trong `RecommendationEngine` với 60% kỹ năng, 30% nhu cầu và 10% sở thích. Thay đổi trọng số toàn hệ thống cần nhóm phụ trách gợi ý xác nhận cách phiên bản hóa công thức, hiệu lực và audit. Hiện chưa có API hay công cụ cấu hình trọng số toàn hệ thống.
- UC08: Settings kiểm tra `GET /api/health` khi mở trang hoặc khi người dùng yêu cầu. Endpoint chỉ xác nhận API đang phản hồi. Audit hành chính, tương tác gần đây và liveness là các nguồn riêng. Chưa có API thời gian hoạt động, trạng thái job hoặc nhật ký lỗi dành cho Admin.
