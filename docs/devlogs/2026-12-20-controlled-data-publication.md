# Xuất bản dữ liệu nguồn có kiểm soát

- **Tác vụ** automated-data-ingestion-phase-2
- **Ngày** 2026-12-20
- **Nhánh** `feat/automated-data-ingestion`, nền `0277d52`

## 1. Mục tiêu

Thêm duyệt theo lô, xem trước, xuất bản và hoàn tác sau bước thu thập của Phase 1. Thử một nghề đã có trong CareerRec trước khi mở rộng.

## 2. Thay đổi

Admin có danh sách chọn bản ghi, bước xem trước với mã xác nhận, trường căn cứ đối chiếu, lịch sử và tra cứu nguồn gốc. API xuất bản và hoàn tác có giao dịch, khóa điều phối, hồ sơ audit và kiểm tra thay đổi sau khi xuất bản. Lô đầu chỉ thêm ánh xạ hoặc dòng mới. Tất cả công tắc dùng mẫu mặc định tắt.

## 3. Khu vực ảnh hưởng

- Migration V9 bổ sung sổ xuất bản và khóa nguồn LMI.
- Backend thêm `PublicationService` và các API dưới `/api/v1/admin/data-sync`.
- Frontend bổ sung bảng xem trước, lịch sử nguồn và nhãn audit. Trình duyệt chạy trên Spring Boot và PostgreSQL cô lập qua `frontend/tests/admin-publication-live.py`.
- [Đặc tả API](../api/admin-data-sync.md) và [hướng dẫn vận hành](../development/data-sync.md).

## 4. Quyết định

Xác nhận Software Developers `15-1252.00` theo [hồ sơ O*NET](https://www.onetonline.org/link/summary/15-1252.00) và mô tả nội bộ `SOC-15-1252`, giữ nguyên ID, tên tiếng Việt và liên kết thủ công. Gói 30.3 ghi Reading Comprehension `2.A.1.a` mức IM 3,50, kỳ 08/2025. Thử nghiệm ánh xạ vào một kỹ năng đọc hiểu được chuẩn bị riêng, tạo liên kết tùy chọn với trọng số 0,70. Tệp Software Skills 30.3 xác nhận có ví dụ Apache Maven và Oracle Java cho nghề này. Đây là ví dụ công nghệ, không xác nhận yêu cầu bắt buộc hoặc độ thành thạo.

LMI mẫu mang mã vùng riêng theo nguồn. Bộ gợi ý ưu tiên dữ liệu thủ công trùng vùng, chỉ đọc mẫu cho vùng ưu tiên khi bật cờ. Các điểm số vẫn tính 60/30/10. Danh sách nghề và nghề đã lưu giữ cách hiển thị chỉ số cũ.

## 5. Xác minh

- TechJobs trả HTTP 200 cho truy vấn Software Developer tại TP.HCM, 10 tin trên tổng 59 và có thông báo giới hạn. Không qua cổng xuất bản dữ liệu thật. [Tài liệu TechJobs](https://techjobs.vn/developers).
- Chromium, Spring và PostgreSQL cô lập kiểm tra 3 quan sát O*NET thật được duyệt, xuất bản rồi hoàn tác. Kiểm tra lặp lại yêu cầu xuất bản, chặn bản xem trước cũ, chặn hoàn tác sau sửa tay và rollback toàn giao dịch khi ghi audit chi tiết bị lỗi.
- Mẫu LMI kiểm thử có 20 tin và mốc 20. Cơ sở dữ liệu pilot đổi mã vùng riêng cho ba dòng seed để thử trường hợp không có chỉ số thủ công tại vùng đích. Điểm nhu cầu trước, sau và sau hoàn tác lần lượt là 90, 50 và 90. Điểm so sánh đổi từ 39,3 thành 27,3 khi chỉ thay giá trị nhu cầu.
- Endpoint gợi ý trả điểm nhu cầu thử nghiệm 50. Chromium Candidate hiển thị kỹ năng đọc hiểu ở Skill Gap, kết quả so sánh và lịch sử. Hồ sơ, nghề đã lưu và lịch sử giữ nguyên khi so đối chiếu API. API danh sách LMI Admin trả đúng dòng mẫu đã xuất bản theo vùng nguồn.
- Lượt backend clean verify đã qua 296 unit test, 82 integration test và ngưỡng JaCoCo. Lượt tập trung sau đó qua 14 ca, gồm hai ca mới cho công tắc tắt và ID trùng. Kiểm thử frontend Admin/QA và W4/T5 gồm 67 ca.

## 6. Công việc còn lại

Dữ liệu TechJobs công khai chưa đủ để xuất bản phạm vi thí điểm. Chưa có khóa Jooble Việt Nam hoặc danh sách nhà tuyển dụng Lever được xác nhận phạm vi dùng. Bảng đối chiếu ESCO đã được khảo sát, chưa tích hợp thành nguồn dự phòng tự động. Mở rộng sang cập nhật bản ghi do nguồn sở hữu cần quy tắc ưu tiên và thử nghiệm riêng. Luồng hiện tại giữ chính sách chỉ thêm mới.
