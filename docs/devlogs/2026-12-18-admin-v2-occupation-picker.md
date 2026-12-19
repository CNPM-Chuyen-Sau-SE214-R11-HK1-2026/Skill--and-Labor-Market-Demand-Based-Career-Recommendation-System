# DevLog bộ chọn nghề Tổng quan

Ngày 2026-12-18. Nhánh `feature/admin-redesign`. Người thực hiện Codex.

## 1. Mục tiêu

Cho phép tìm và chọn nghề trong Tổng quan bằng bàn phím khi danh mục được phân trang.

## 2. Thay đổi thực tế

Tổng quan dùng combobox nghề tái sử dụng với tìm kiếm phân trang, phím mũi tên, Enter và Escape. Nghề đang xem được giữ khi duyệt kết quả mới. Hiển thị riêng trạng thái tải, rỗng và lỗi có thể thử lại. API danh mục bổ sung so khớp mã nghề ở cả truy vấn dữ liệu và truy vấn đếm. Không có migration mới.

Tên tiếng Việt và tiếng Anh được tìm theo nội dung thực tế của trường tên hoặc mô tả. Hỗ trợ bí danh tiếng Anh độc lập cần dữ liệu và hợp đồng được duyệt. Các sửa lỗi danh mục, vùng, audit và biểu tượng từ phiên ổn định trước đã có ở working tree.

## 3. Khu vực ảnh hưởng

`AdminCombobox.tsx`, `AdminHome.tsx`, `Admin.module.css`, `OccupationRepository.java`, hợp đồng API danh mục và checkpoint.

## 4. Quyết định kỹ thuật

Dùng lại endpoint tìm danh mục và DTO hiện có. Giữ kết quả truy vấn riêng với nghề đang xem.

## 5. Xác minh

| Kiểm tra | Kết quả |
|---|---|
| `node node_modules/typescript/bin/tsc -b --pretty false` | PASS |
| `npm.cmd run build` | PASS, 215 module |
| `node --test tests/admin-api.test.cjs tests/admin-lmi-preview.test.cjs tests/w4-t5-model.test.cjs tests/admin-read-scope.test.cjs` với `W4_MODEL_PATH` trỏ đến model Admin | PASS 41/41 |
| `mvn -o -B -ntp -f backend/pom.xml test` | BLOCKED, Spring Boot parent 3.3.4 chưa có trong cache |
| `docker info --format '{{.ServerVersion}}'` | BLOCKED, thiếu pipe `docker_engine` |
| PostgreSQL V7, RBAC, ghi DB, rollback và lưu bền | NOT RUN |
| Trình duyệt có xác thực, ảnh và bàn phím | BLOCKED, chưa có môi trường backend cô lập để nghiệm thu |
| `git diff --check` | FAIL ở hai dòng trống cuối file test kế thừa trong LmiServiceTest.java và AdminTaxonomyServiceTest.java |

## 6. Công việc tồn đọng

Thực hiện checklist trong NEXT_STEPS.md của gói review, kiểm thử thao tác combobox trên trình duyệt và kiểm thử truy vấn bằng PostgreSQL. Hợp đồng aggregate và lưu audit vẫn chờ phê duyệt.
