# DevLog: Occupation creation flow hotfix

* Task: UC-12–14, UC-26–27
* Agent: Codex
* Date: 2026-12-21
* Branch: fix/occupation-creation-flow

## 1. Mục tiêu

Làm rõ tạo nghề, các bước bổ sung tùy chọn, tên vùng và dữ liệu thiếu/nguồn gốc.

## 2. Thay đổi thực tế

Luồng sau tạo dùng ID trả về; gán kỹ năng bằng dialog cũ, nhập LMI có mã nghề manual
điền sẵn và xem chi tiết. Không tự nhập LMI hoặc tạo lại nghề. Làm rõ lương VND/tháng,
trọng số và bắt buộc/tùy chọn. Chuẩn hóa alias vùng ở parser UI và ingestion backend.
Bỏ nguồn WEF cố định, dùng origin và snapshot đã lưu; lương/LMI thiếu giữ null.

## 3. Khu vực ảnh hưởng

Admin taxonomy dialogs/page/API, LMI page/model/parser, LmiRegion/IngestionService,
TaxonomyService/DTO, trang chi tiết/biểu đồ nghề, regression tests và hai tài liệu API.
Không sửa schema, recommendation, provider flags, publication hoặc mp69-deliverables.
Đã kiểm tra PR #55/#56; chỉ thay vùng/preselection trong LmiPage, không sửa bảng preview.

## 4. Quyết định

Giữ tên khóa API và kiểu nullable đã được frontend hỗ trợ. Không đổi đơn vị lương.
Giữ các guard submit, preview bất biến, xác thực server, audit, idempotency, transaction.
Không chạy live provider/demo database. Chuẩn hóa vùng mới không viết lại dữ liệu cũ.

## 5. Kiểm tra và xác thực

- TypeScript và Vite build: PASS (cảnh báo bundle size hiện hữu).
- Frontend LMI preview + admin read scope: 12 tests PASS.
- Chromium fixture `occupation-creation-flow.py`: PASS tạo nghề, lương giữ đơn vị,
  kỹ năng bắt buộc/tùy chọn trên detail, manual Đà Nẵng → payload DANANG, và submit lặp
  chỉ tạo một nghề/hai mapping khác nhau/một import. Mọi API đều mock.
- Backend unit taxonomy/admin taxonomy/LMI/region/selector chạy riêng, không dùng DB demo.
- `git diff --check`: PASS.
- Lần gọi w4-t5-model ban đầu thiếu W4_MODEL_PATH nên không chạy được; không coi là PASS.

## 6. Tồn đọng

Chưa chạy full-stack DB integration tạo nghề → mapping → import → đọc history trên DB
cô lập. Chọn DANANG kiểm tra bằng unit selector, chưa nghiệm thu browser Candidate với
DB thật. CI remote báo riêng. PR Draft để checkpoint các acceptance chưa đủ bằng chứng.
