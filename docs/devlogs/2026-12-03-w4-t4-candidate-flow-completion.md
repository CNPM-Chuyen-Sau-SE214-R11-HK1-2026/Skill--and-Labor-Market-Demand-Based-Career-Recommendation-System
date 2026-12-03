# DevLog: Hoàn tất và nghiệm thu W4-T4 với API thật

* **Mã tác vụ:** W4-T4
* **Người thực hiện:** Codex
* **Ngày thực hiện:** 2026-12-03
* **Nhánh Git:** `feat/w3-t4-candidate-profile-skills`

## 1. Mục tiêu (Objective)

Hoàn tất đúng phạm vi W4-T4: Đăng nhập → Hồ sơ & Kỹ năng → Top 10 → Skill Gap với backend thật; nghiệm thu loading, empty, lỗi 400/404, desktop/mobile và build. Không triển khai W5 trong lượt bàn giao này.

## 2. Thay đổi thực tế (Changes)

- Rà soát phần đã có: Recommendations và Profile đều gọi API thật qua client chung; Profile không còn mock adapter/fallback. Giữ nguyên các route tự quét và quyền ứng viên.
- Bổ sung `requiredImportance` cho kỹ năng còn thiếu trong Skill Gap, bên cạnh `priority` và `importanceWeight` đã có.
- Chặn cập nhật state của request Skill Gap đã hủy trong cả nhánh thành công, lỗi và `finally`.
- Đồng bộ giới hạn kinh nghiệm hồ sơ/kỹ năng với API (`0..999.9`, tối đa một chữ số thập phân), dùng validator chung, không tự làm tròn đầu vào và từ chối số không hữu hạn. Đổi bước nhập thành `0.1`.
- Bổ sung xử lý nội dung dài trên trang gợi ý, Skill Gap và hộp thoại kỹ năng; tránh badge nhóm kỹ năng bị ép xuống từng ký tự trên mobile.
- Thêm kịch bản kiểm thử trình duyệt với API thật, ảnh chụp và kết quả JSON ở thư mục cache được Git bỏ qua.
- Gỡ toàn bộ trang lịch sử và route lịch sử do chính lượt triển khai trước vừa thêm, theo phạm vi W4-T4 người dùng xác nhận. Không thay đổi mã W5 hoặc backend.
- Cập nhật hợp đồng và hướng dẫn nghiệm thu tương ứng.

## 3. Khu vực bị ảnh hưởng (Affected Areas)

- `frontend/src/features/profile/components/ProfileEditForm.tsx`
- `frontend/src/features/profile/components/SkillModal.tsx`
- `frontend/src/features/profile/components/SkillModal.module.css`
- `frontend/src/features/profile/utils/experienceValidation.ts`
- `frontend/src/features/recommendations/hooks/useSkillGap.ts`
- `frontend/src/features/recommendations/pages/RecommendationsPage.module.css`
- `frontend/src/features/recommendations/pages/SkillGapPage.tsx`
- `frontend/src/features/recommendations/pages/SkillGapPage.module.css`
- `frontend/scripts/test-w4-t4-live.cjs`
- [Hợp đồng API](../api/api-contract.md)
- [Hợp đồng Profile](../api/profile.md)
- [Hướng dẫn phát triển](../development/README.md)
- [Hướng dẫn nghiệm thu W4-T4](../development/w4-t4-candidate-flow.md)

## 4. Quyết định quan trọng (Decisions & Rationale)

- Kế thừa kiến trúc [ADR-0008](../adr/ADR-0008-frontend-architecture-and-state-management.md), không thêm dependency runtime.
- Dùng Chrome headless qua Playwright, với thao tác chạm ở 375/390/768 px và chuột ở 1366 px; chưa kiểm tra điện thoại vật lý.
- Đóng gói backend từ mã hiện tại và khởi chạy PostgreSQL `postgres:16-alpine` riêng. Flyway V1–V5 chạy thành công. Không sử dụng database làm việc chung.
- Tạo tài khoản ứng viên mới qua API cho mỗi lượt. Đăng nhập bằng giao diện; đối chiếu dữ liệu hiển thị với response backend, kiểm tra JWT thật và `VITE_ENABLE_MOCK_API=false`.
- Kiểm tra loading bằng cách trì hoãn gửi request thật; kiểm tra lỗi mạng bằng chế độ offline. Không thay response bằng fixture.
- Ca empty dùng danh mục nghề được làm trống trong database nghiệm thu riêng, giữ từ điển kỹ năng, sau khi các ca có dữ liệu đã hoàn tất. Kịch bản `--empty` không tự xóa dữ liệu.
- Không commit/push hoặc chuyển nhánh.

## 5. Kiểm tra & Xác thực (Validation Performed)

| Lệnh / Thao tác | Kết quả thực tế |
|---|---|
| `npm run build` tại `frontend/` | PASS, mã thoát 0; `tsc -b && vite build`, 191 module |
| `node scripts/test-w4-t4-live.cjs` | PASS, 52 mục kiểm tra tại 375, 390, 768, 1366 px |
| `node scripts/test-w4-t4-live.cjs --empty` | PASS, 8 mục kiểm tra; backend thật trả `200 []`, hiển thị empty state tại bốn kích thước |
| Đăng nhập, chưa có kỹ năng | Đăng nhập thật; `400 NO_SKILLS_DECLARED`, chuyển sang `/profile` được |
| Hồ sơ và kỹ năng | PUT hồ sơ 200, POST kỹ năng 201; thao tác chạm thành công. Nhập `1.23` bị chặn ở giao diện, `2.5`/`1.5` lưu đúng |
| Top 10 | Thứ tự, tên nghề, điểm tổng hợp, ba thanh điểm, tăng trưởng và giải thích khớp response thật cho cả 10 thẻ |
| Skill Gap | Các nhóm, mức quan trọng, ưu tiên và trọng số khớp response; nhóm bổ trợ rỗng có thông báo; tải lại URL trực tiếp được |
| Loading, offline và thử lại | Hiển thị trạng thái chờ; mất mạng hiển thị lỗi, không có kết quả mock; nối mạng và thử lại thành công |
| Nghề không tồn tại và ID sai | Hiển thị lỗi 404 hoặc thông báo ID không hợp lệ, không lỗi runtime |
| Responsive và ảnh chụp | Trang Hồ sơ, Top 10 và Skill Gap không tràn ngang ở bốn kích thước; đã xem ảnh mobile và tablet, chỉnh badge mobile |
| Runtime / console | Không có lỗi JavaScript hoặc console error ngoài thông báo tài nguyên dự kiến khi chủ động tạo HTTP 400/404/offline |
| `git diff --check` | PASS; Git chỉ cảnh báo quy đổi LF/CRLF theo cấu hình máy |

Ảnh và báo cáo JSON được lưu cục bộ tại `frontend/node_modules/.cache/w4-t4-acceptance/`. Cách chạy lại nằm trong hướng dẫn nghiệm thu; đường dẫn công cụ Playwright/Chrome được truyền qua biến môi trường, không ghi cứng vào mã ứng dụng.

## 6. Công việc tồn đọng (Outstanding Work)

- Không còn phần triển khai W4-T4 chưa hoàn tất theo các tiêu chí đã kiểm tra.
- Chưa kiểm tra trên điện thoại vật lý; mobile/tablet đã kiểm tra bằng Chrome mô phỏng cảm ứng.
- Lịch sử, so sánh và lưu nghề thuộc phạm vi tiếp theo, không nằm trong lượt này.
