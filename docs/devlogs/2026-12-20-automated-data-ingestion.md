# Đồng bộ nhiều nguồn với dữ liệu chờ duyệt

- **Tác vụ** automated-data-ingestion
- **Ngày** 2026-12-20
- **Nhánh** `feat/automated-data-ingestion`, nền `615b634`

## 1. Mục tiêu

Thu thập dữ liệu phân loại nghề và mẫu tuyển dụng Việt Nam để quản trị viên đối chiếu và duyệt ánh xạ với dữ liệu CareerRec.

## 2. Thay đổi

Thêm adapter gói O*NET 30.3 và API TechJobs.vn, điều phối nền với lịch cấu hình, khóa PostgreSQL, giới hạn và chờ khi nguồn quá tải. Thêm màn hình Admin hiển thị nguồn, lần đồng bộ, provenance và quyết định duyệt. Công tắc tổng và từng nguồn mặc định tắt.

## 3. Khu vực ảnh hưởng

- `backend/.../module/ingestion/`, migration `V8__external_data_ingestion.sql` và kiểm thử nhà cung cấp, phân quyền, Flyway.
- `frontend/src/features/admin/DataSyncPage.tsx`, route Admin, menu và kiểm thử Chromium.
- Cấu hình môi trường Docker và [đặc tả API](../api/admin-data-sync.md), [hướng dẫn vận hành](../development/data-sync.md), [ADR đề xuất](../decisions/ADR-2026-12-20-external-data-staging.md).

## 4. Quyết định

Dữ liệu được duyệt lưu trong vùng nguồn tham chiếu độc lập. Mẫu TechJobs không dùng làm dữ liệu toàn quốc. Giữ nguyên các bản ghi do nhóm quản lý, luồng nhập LMI và công thức gợi ý. Lịch sử lưu người yêu cầu chạy và từng quyết định duyệt.

## 5. Xác minh

- O*NET tải chỉ đọc và kiểm tra schema thực tế. Bộ đọc chấp nhận 1.016 nghề, 35 kỹ năng và 31.290 quan hệ, sau lọc chỉ số IM và các dòng được phép dùng.
- TechJobs gọi chỉ đọc. Truy vấn React tại TP.HCM trả tổng 139 và có thông báo giới hạn. Truy vấn COBOL cùng khu vực trả đủ 3 bản ghi và không có thông báo giới hạn. Hai phản hồi chỉ phục vụ xác minh, chưa xuất bản quan sát thị trường.
- Production build frontend và Chromium tại 1440, 768 và 390 px với API giả lập. Kiểm tra đồng bộ tay, duyệt ánh xạ và cập nhật sau khi duyệt.
- Kiểm thử Node Admin và QA 37 ca, W4/T5 30 ca. Docker daemon chưa chạy nên bộ thử dữ liệu dùng PostgreSQL 17.10 cô lập ở cổng 15487.
- PASS Maven `-Ppostgres-it verify` với 295 unit test, 82 integration test và các ngưỡng JaCoCo hiện hữu. Đã kiểm tra Flyway mới đến V8, nâng từ V7, phân quyền API, từ chối lượt cùng lúc, lọc trùng, rollback và giữ danh mục. Một lần chạy trước dùng chung DB giữa thử nâng cấp và bộ Auth làm truy vấn metadata thấy hai schema. Lần cuối dùng hai DB cô lập riêng biệt.
- PASS lưu 32.341 quan sát từ gói O*NET tải thật vào trạng thái chờ duyệt. Ví dụ provenance của quan hệ `11-1011.00:2.A.1.a` là bản 30.3, bảng Essential Skills, kỳ 08/2023, điểm gốc 4,12 và chưa có ID nghề nội bộ.
- Hồi quy gồm hồ sơ, nghề đã lưu, recommendation, taxonomy, nhập LMI và các API Admin hiện có. Các ca Chromium mới sử dụng API giả lập. Chưa chạy kịch bản trình duyệt toàn hệ thống trước và sau khi duyệt dữ liệu thật.

## 6. Công việc còn lại

Chưa nối dữ liệu đã duyệt vào dataset nghiệp vụ. Cần xác nhận cách đối chiếu nghề và phạm vi dùng điểm mẫu trước khi mở bước đó. ESCO, Jooble và Lever chưa có adapter vận hành. Chưa có cặp nguồn tương thích để kiểm tra dự phòng trực tiếp với hai nhà cung cấp thật.
