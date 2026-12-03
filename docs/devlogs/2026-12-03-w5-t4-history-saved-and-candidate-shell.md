# DevLog: W5-T4 — Lịch sử, nghề đã lưu và giao diện ứng viên

* **Mã tác vụ:** W5-T4
* **Người thực hiện:** Codex
* **Ngày thực hiện:** 2026-12-03
* **Nhánh Git:** `feat/w3-t4-candidate-profile-skills`
* **Trạng thái:** Đã triển khai và kiểm tra các phần có API; so sánh chi tiết còn chờ W5-T1.

## 1. Mục tiêu (Objective)

Tiếp tục W5-T4 trên cùng nhánh sau W4-T4: lịch sử gợi ý, lưu/bỏ lưu và danh sách nghề, so sánh nghề, ErrorBoundary, 404, điều hướng và responsive. Người dùng xác nhận W5-T1 chưa có; không tự định nghĩa hợp đồng hoặc tạo kết quả so sánh giả.

## 2. Thay đổi thực tế (Changes)

- Thêm `/recommendations/history`: gọi API thật W4-T1, xác thực `PageResponse`, phân trang 0-indexed trong URL, điểm khớp, số kỹ năng thiếu, thời gian và xem lại Skill Gap. Giải thích phân tích lại sử dụng hồ sơ hiện tại.
- Thêm service W5-T2 và `/profile/saved`: GET mảng không phân trang, POST/DELETE không gửi body, xác thực response và xử lý lỗi.
- Thêm trạng thái nghề đã lưu dùng chung trong CandidateLayout, gắn với token của phiên. Nút lưu/bỏ lưu xuất hiện ở Top 10, Skill Gap và lịch sử; khóa trong lúc gửi, chỉ đổi trạng thái sau thành công. Danh sách được lấy lại khi reload, reset khi đổi tài khoản. Bỏ lưu đã bị tab khác xóa xử lý đúng mã lỗi `SAVED_OCCUPATION_NOT_FOUND`.
- Thêm `/recommendations/compare` ở phạm vi tìm/chọn nghề qua API danh mục thật; lựa chọn không trùng được giữ trong URL, tên nghề phục hồi qua API khi reload. So sánh chi tiết bị khóa và có thông báo chưa khả dụng. Không gọi endpoint compare chưa được xác định.
- Đồng bộ menu Khám phá nghề / Hồ sơ / Gợi ý / Lịch sử / So sánh, có active riêng và xuống dòng trên mobile. Thêm lối vào nghề đã lưu trong Hồ sơ.
- Sửa cảnh báo thay đổi hồ sơ chưa lưu: chuyển sang `/profile/saved` được xem là rời form, chỉ `/profile` và `/profile/skills` được chuyển tab mà không cảnh báo.
- Thêm GlobalErrorBoundary ở App/AppRoutes và `errorElement` tại router root. Thay màn hình 404 đang được router sử dụng bằng giao diện CSS Modules, có liên kết khôi phục. Bổ sung 404 dưới admin.
- Bật `v7_startTransition` trên RouterProvider để xử lý cảnh báo chuyển tiếp của router trong luồng kiểm thử.
- Sửa cụm nút trang Hồ sơ bị tràn 6px ở 375px khi thêm Nghề đã lưu; sửa chip lựa chọn để nút Bỏ chọn không bị ngắt từng ký tự.
- Thêm kịch bản live acceptance và kiểm tra ErrorBoundary. Cập nhật hợp đồng/hướng dẫn hiện trạng, giữ nguyên tài liệu lịch sử W4-T4.

## 3. Khu vực bị ảnh hưởng (Affected Areas)

Các file thuộc W5-T4:

- `frontend/src/features/recommendations/types/history.types.ts`
- `frontend/src/features/recommendations/services/historyService.ts`
- `frontend/src/features/recommendations/hooks/useRecommendationHistory.ts`
- `frontend/src/features/recommendations/pages/RecommendationHistoryPage.tsx`
- `frontend/src/features/recommendations/pages/CompareOccupationsPage.tsx`
- `frontend/src/features/recommendations/pages/RecommendationsPage.tsx`
- `frontend/src/features/recommendations/pages/SkillGapPage.tsx`
- `frontend/src/features/recommendations/components/RecommendationCard.tsx`
- `frontend/src/features/recommendations/recommendationsRoutes.tsx`
- `frontend/src/features/profile/types/savedOccupation.types.ts`
- `frontend/src/features/profile/services/savedOccupationService.ts`
- `frontend/src/features/profile/context/SavedOccupationsContext.tsx`
- `frontend/src/features/profile/components/SaveOccupationButton.tsx`
- `frontend/src/features/profile/components/SaveOccupationButton.module.css`
- `frontend/src/features/profile/pages/SavedOccupationsPage.tsx`
- `frontend/src/features/profile/pages/ProfilePage.tsx`
- `frontend/src/features/profile/pages/ProfilePage.module.css`
- `frontend/src/features/profile/profileRoutes.tsx`
- `frontend/src/layouts/CandidateLayout.tsx`
- `frontend/src/layouts/CandidateLayout.module.css`
- `frontend/src/layouts/CandidateTools.module.css`
- `frontend/src/routes/GlobalErrorBoundary.tsx`
- `frontend/src/routes/NotFoundPage.tsx`
- `frontend/src/routes/ErrorPages.module.css`
- `frontend/src/routes/index.tsx`
- `frontend/src/routes/AppRoutes.tsx`
- `frontend/src/App.tsx` (chỉ nối lớp bảo vệ toàn cục và cờ RouterProvider)
- `frontend/scripts/test-w5-t4-live.cjs`
- `frontend/scripts/test-w5-t4-boundary.cjs`
- [Hợp đồng API](../api/api-contract.md), [Profile](../api/profile.md), [hướng dẫn phát triển](../development/README.md), [hướng dẫn W5-T4](../development/w5-t4-candidate-history-saved.md).

Các thay đổi W4-T4 chưa commit từ lượt trước được giữ nguyên; xem [DevLog W4-T4](2026-12-03-w4-t4-candidate-flow-completion.md).

## 4. Quyết định quan trọng (Decisions & Rationale)

- Không chuyển nhánh, commit/push hoặc ghép backend vào nhánh frontend.
- Dùng hợp đồng W5-T2 từ `origin/feat/w5-t2-saved-occupations` tại `ff6960dbfc24c31e733e3437f31fa32fb3f5d496`. Xuất riêng backend vào thư mục cache được Git bỏ qua, đóng gói và chạy với PostgreSQL mới để kiểm tra thực tế; không dùng database làm việc chung.
- Backend trong nhánh frontend hiện tại chưa có controller lưu nghề. Cần bản triển khai backend có W5-T2; frontend hiển thị lỗi API và cho thử lại nếu endpoint chưa khả dụng, không fallback mock.
- W5-T1 chưa có theo xác nhận trực tiếp của người dùng. Không đặt giới hạn so sánh hoặc DTO giả; chỉ hoàn thiện việc tìm/chọn dựa trên API danh mục đã có, giữ phần so sánh chi tiết là công việc còn chờ.
- Trạng thái lưu nằm trong feature Profile và được cung cấp ở layout, tránh mỗi nút tự tải hoặc giữ trạng thái riêng lệch nhau. Không lưu danh sách nghề vào localStorage.
- Chỉ thêm CSS Modules và React Context theo ADR-0008; không thay đổi dependency runtime. CSS của các trang ứng viên mới dùng chung trong `layouts/`.
- ErrorBoundary xử lý lỗi render; lỗi API được xử lý tại trang. Kiểm thử lỗi render dùng trang probe riêng trong trình duyệt, không thêm route thử lỗi vào sản phẩm.

## 5. Kiểm tra & Xác thực (Validation Performed)

| Lệnh / Thao tác | Kết quả thực tế |
|---|---|
| `npm run build` tại `frontend/` | PASS, mã thoát 0; TypeScript + Vite, 204 module |
| `node scripts/test-w5-t4-live.cjs` | PASS, 60 mục; 375, 768, 1366 px, thao tác chạm ở mobile/tablet |
| `node scripts/test-w4-t4-live.cjs` | PASS, 52 mục hồi quy; 375, 390, 768, 1366 px |
| `node scripts/test-w5-t4-boundary.cjs` | PASS, 3 ca: global render error, router render error, route 404 |
| Lịch sử | GET thật; empty, lỗi mạng/thử lại, đối chiếu điểm/số kỹ năng/thời gian, 10 mục mỗi trang, trang sau và reload giữ URL, mở lại Skill Gap |
| Lưu nghề | POST thật 200 và DELETE thật 204, request không body; khóa nút trong lúc gửi; đồng bộ sang Skill Gap; lưu bền sau reload; lỗi DELETE giữ nghề và thử lại thành công |
| Hồ sơ chưa lưu | Cảnh báo khi sang Nghề đã lưu; Ở lại giữ dữ liệu; Rời khỏi không lưu điều hướng đúng |
| Phiên đăng nhập | Route riêng tư yêu cầu đăng nhập; đổi sang tài khoản khác không thấy danh sách của người trước |
| So sánh đang chờ | Tìm/chọn và phục hồi lựa chọn bằng danh mục thật; nút so sánh chi tiết bị khóa; không phát request API compare |
| Responsive và console | Không tràn ngang ở các kích thước trên; không có lỗi JS, warning hoặc HTTP lỗi ngoài ca 404 hồ sơ mới được dự kiến và các lần chủ động offline |
| ErrorBoundary/404 | Có màn hình khôi phục, vừa 375px, không đưa thông báo lỗi nội bộ lên giao diện; các lỗi render probe là lỗi cố ý tạo trong test |
| `node --check` cho hai script W5 | PASS |
| `git diff --check` | PASS; chỉ có cảnh báo quy đổi LF/CRLF của Git theo cấu hình máy |

Ảnh và kết quả JSON: `frontend/node_modules/.cache/w5-t4-acceptance/`. Ảnh hồi quy W4 ở thư mục cache W4. Đã xem ảnh mobile của danh sách nghề đã lưu, lịch sử và trang chọn nghề; sửa và kiểm tra lại các lỗi responsive phát hiện.

## 6. Công việc tồn đọng (Outstanding Work)

- **W5-T1:** Chờ endpoint/hợp đồng chính thức; sau đó thêm service/DTO, giới hạn lựa chọn, bảng kết quả và nghiệm thu compare thật. W5-T4 chưa hoàn tất toàn bộ cho đến khi phần này đạt.
- Backend chạy cùng frontend cần có W5-T2 (đã kiểm thử theo nhánh nêu trên). Lượt này không ghép backend vì phạm vi sở hữu frontend.
- Chưa kiểm tra điện thoại vật lý; đã kiểm tra bằng Chrome mô phỏng cảm ứng.
- Chưa commit hoặc push các thay đổi W4-T4/W5-T4.
