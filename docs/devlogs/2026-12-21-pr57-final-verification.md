# DevLog: PR57 final verification

* Task: PR57 finalization
* Agent: Codex
* Date: 2026-12-21
* Branch: fix/occupation-creation-flow

## 1. Mục tiêu

Hòa nhập main chứa #55/#56, sửa setup W4_MODEL_PATH, nghiệm thu full-stack QA.

## 2. Thay đổi thực tế

Giải quyết hai conflict LmiPage, giữ params mã nghề lẫn pagination state; giữ
occupation hai dòng/numeric alignment của #55 lẫn nhãn vùng Việt của #57.
Không đổi immutable preview, slice chỉ dùng render, import dùng toàn bộ items và key cũ.
Test W4 trực tiếp nạp cùng model trong bộ nhớ; wrapper strict compile vẫn hoạt động.
Thêm harness full-stack riêng, không sửa tính năng sản phẩm ngoài giải quyết conflict.

## 3. Khu vực ảnh hưởng

LmiPage.tsx, w4-t5-model.test.cjs, pr57-fullstack-qa.py, tài liệu API LMI và DevLog này.
Các tệp #55/#56 được tích hợp theo lịch sử main, không tự viết lại nội dung của PR đó.

## 4. Quyết định

Dùng container mới qa-pr57-20261221 trên localhost15497/database qa_pr57; backend
riêng localhost18097, collector/publication tắt. Không reset/drop DB hoặc restart demo.
Mỗi lần chạy tạo email/mã nghề QA mới; chỉ xác minh/cấp role cho user QA của lần chạy.
Mapping POST hiện là upsert: test xác minh một hàng duy nhất thay vì đòi HTTP409.
Không đổi assertion gốc trong W4; dùng realm hiện tại để deepStrictEqual đúng prototype.

## 5. Kiểm tra và xác thực

- W4 wrapper: 30/30 PASS. Direct W4 + preview + read scope: 42/42 PASS.
- TypeScript và production build: PASS, cảnh báo bundle size hiện hữu.
- Unit backend taxonomy/admin taxonomy/LMI/region/selector: PASS 50 tests.
- Chromium mock preview500: PASS pagination, full500 payload, bốn độ rộng, sticky scroll.
- Chromium mock creation: PASS lương/mapping/manual DANANG và guard repeated submit.
- Real PostgreSQL + Spring + Chromium: PASS tạo nghề/lương, required/optional mapping,
  Guest/Candidate detail, LMI Đà Nẵng qua validation/import thành DANANG, SQL persistence,
  public history, manual evidence, null/zero, Candidate chọn vùng và recommendation score tăng.
- Duplicate occupation code bị chặn; mapping gọi lặp giữ một hàng; import cùng UUID trả
  cùng kết quả và chỉ có một bản ghi LMI. Không gọi provider ngoài.
- `git diff --check`: PASS.

## 6. Tồn đọng

Full-stack ghi dữ liệu qua REST thật, Guest/Candidate UI đọc thật. Thao tác ghi qua UI
và double-click UI kiểm tra bằng mock riêng; chưa stress-test concurrent UI trên DB thật.
Giữ Draft để reviewer quyết định đủ bằng chứng nghiệm thu. Không chờ CI vô hạn.
