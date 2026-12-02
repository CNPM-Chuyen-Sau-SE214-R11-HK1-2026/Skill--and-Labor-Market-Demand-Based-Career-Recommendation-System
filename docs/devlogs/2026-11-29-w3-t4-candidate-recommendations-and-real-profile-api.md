# DevLog: Triển khai luồng Gợi ý nghề nghiệp, Khoảng cách kỹ năng và kết nối Profile với API thật

* **Mã tác vụ / Task ID:** `feat/w3-t4-candidate-profile-skills` (Candidate Flow Integration & E2E Acceptance)
* **Người thực hiện / Agent:** AI Agent (Antigravity)
* **Ngày thực hiện (Date):** 2026-11-29
* **Nhánh Git (Branch):** `feat/w3-t4-candidate-profile-skills`

---

## 1. Mục tiêu (Objective)

Triển khai và nghiệm thu trọn vẹn luồng ứng viên phía Frontend với backend thật tích hợp W3-T1/W3-T2 (`origin/main`) và PostgreSQL (`VITE_ENABLE_MOCK_API=false`, JWT thật): **Đăng nhập → Mở gợi ý khi chưa có kỹ năng (`400 NO_SKILLS_DECLARED`) → Cập nhật hồ sơ và kỹ năng (`/profile`) → Xem Top 10 gợi ý nghề nghiệp (`/recommendations`) → Xem khoảng cách kỹ năng (`/recommendations/:occupationId/skill-gap`)**.

---

## 2. Thay đổi thực tế (Changes)

* **Mã nguồn (Source Code):**
  * **Tạo mới và chuẩn hóa feature `frontend/src/features/recommendations/` theo DTO thực tế của W3-T1 (`origin/main`):**
    * Khai báo TypeScript DTOs tại `types/recommendation.types.ts` khớp với `RecommendationResponse`, `ScoreBreakdownResponse`, `SkillGapResponse`, `MatchedSkillResponse`, `MissingSkillResponse` (`importanceWeight?: number | null`, `requiredImportance`: `HIGH | MEDIUM | LOW`, `priority`: `CRITICAL | HIGH | MEDIUM | LOW`).
    * Xây dựng `services/recommendationService.ts` dùng `frontend/src/api/client.ts` (`baseURL` có sẵn `/api/v1`, tự đính kèm JWT):
      * Nhận diện chính xác HTTP `400` thiếu kỹ năng bằng mã `NO_SKILLS_DECLARED` (phân biệt với `INVALID_LIMIT` và `INVALID_PARAMETER`).
      * Xác thực cấu trúc phản hồi runtime (`isValidRecommendationItem`, `isValidSkillGapDiagnostic`): response sai cấu trúc ném lỗi để UI hiển thị lỗi tải dữ liệu có thể thử lại; danh sách hợp lệ `[]` hiển thị trạng thái rỗng.
      * Kiểm tra `occupationId` số nguyên dương hợp lệ trước khi gọi API Skill Gap.
    * Xây dựng hooks `useRecommendations.ts` và `useSkillGap.ts` với `AbortController` và `requestIdRef` để bỏ qua phản hồi cũ khi đổi nghề trong lúc đang tải.
    * Xây dựng giao diện `ScoreBar`, `RecommendationCard`, `RecommendationsPage` (loading, empty, retryable error, hướng dẫn HTTP `400 NO_SKILLS_DECLARED` với nút **Cập nhật kỹ năng** dẫn về `/profile`) và `SkillGapPage` (hỗ trợ mở trực tiếp/reload, hiển thị `priority`, `importanceWeight` trực tiếp từ API khi là số hữu hạn — không suy diễn hay điền mặc định, thông báo nhóm rỗng, `404` và lỗi mạng/máy chủ).
    * Đăng ký route tự quét tại `recommendationsRoutes.tsx` với `handle.layout = 'candidate'` và `handle.roles = ['ROLE_CANDIDATE']`.
  * **Gỡ mock và thêm lối vào gợi ý tại `frontend/src/features/profile/`:**
    * Xóa thư mục `frontend/src/features/profile/mocks/` (`profileMockAdapter.ts`, `profileFixtures.ts`).
    * Gỡ cờ `VITE_USE_PROFILE_MOCKS`, `USE_MOCK_DATA`, `isMockApiError`, `isProfileMockModeEnabled`, `ProfileApiError` khỏi `profileService.ts`, `profile.types.ts`, `index.ts` và badge **Mock Mode** khỏi `ProfilePage.tsx` / `ProfilePage.module.css`.
    * Giữ nguyên luồng gọi API thật (W3-T2), xử lý `404 PROFILE_NOT_FOUND` và bổ sung nút **Xem gợi ý nghề nghiệp** dẫn đến `/recommendations`.
  * **Cập nhật `CandidateLayout`:**
    * Bổ sung thanh điều hướng nhanh cho `ROLE_CANDIDATE` trong `CandidateLayout.tsx` và `CandidateLayout.module.css` dẫn giữa **Hồ sơ & Kỹ năng** (`/profile`) và **Gợi ý nghề nghiệp** (`/recommendations`).
* **Tài liệu chuẩn (Documentation Updates):**
  * Cập nhật ghi chú đối chiếu hợp đồng W3-T1 tại mục 2.4 của [`docs/api/api-contract.md`](../api/api-contract.md).

---

## 3. Khu vực bị ảnh hưởng (Affected Areas)

* `frontend/src/features/recommendations/types/recommendation.types.ts` (mới)
* `frontend/src/features/recommendations/services/recommendationService.ts` (mới)
* `frontend/src/features/recommendations/hooks/useRecommendations.ts` (mới)
* `frontend/src/features/recommendations/hooks/useSkillGap.ts` (mới)
* `frontend/src/features/recommendations/components/ScoreBar.tsx` (mới)
* `frontend/src/features/recommendations/components/ScoreBar.module.css` (mới)
* `frontend/src/features/recommendations/components/RecommendationCard.tsx` (mới)
* `frontend/src/features/recommendations/components/RecommendationCard.module.css` (mới)
* `frontend/src/features/recommendations/pages/RecommendationsPage.tsx` (mới)
* `frontend/src/features/recommendations/pages/RecommendationsPage.module.css` (mới)
* `frontend/src/features/recommendations/pages/SkillGapPage.tsx` (mới)
* `frontend/src/features/recommendations/pages/SkillGapPage.module.css` (mới)
* `frontend/src/features/recommendations/recommendationsRoutes.tsx` (mới)
* `frontend/src/features/recommendations/index.ts` (mới)
* `frontend/src/features/profile/services/profileService.ts` (sửa)
* `frontend/src/features/profile/types/profile.types.ts` (sửa)
* `frontend/src/features/profile/index.ts` (sửa)
* `frontend/src/features/profile/pages/ProfilePage.tsx` (sửa)
* `frontend/src/features/profile/pages/ProfilePage.module.css` (sửa)
* `frontend/src/features/profile/mocks/profileFixtures.ts` (xóa)
* `frontend/src/features/profile/mocks/profileMockAdapter.ts` (xóa)
* `frontend/src/layouts/CandidateLayout.tsx` (sửa)
* `frontend/src/layouts/CandidateLayout.module.css` (sửa)
* `docs/api/api-contract.md` (sửa)
* `docs/devlogs/2026-11-29-w3-t4-candidate-recommendations-and-real-profile-api.md` (mới)

---

## 4. Quyết định kỹ thuật quan trọng (Decisions & Rationale)

* **Quyết định 1 — Đồng bộ chính xác DTO W3-T1 từ `origin/main`:** Xác nhận trực tiếp cả trên mã nguồn lẫn payload HTTP thực tế: tên trường trọng số là `importanceWeight` (`BigDecimal` → JSON number trong `[0.00, 1.00]`), mã lỗi `400` thiếu kỹ năng là `NO_SKILLS_DECLARED`, `priority` gồm `CRITICAL | HIGH | MEDIUM | LOW`, `requiredImportance` gồm `HIGH | MEDIUM | LOW`.
* **Quyết định 2 — Kiểm tra schema phản hồi ở tầng service:** Xác thực dữ liệu trả về trước khi render để response sai cấu trúc hiển thị lỗi tải dữ liệu có nút **Thử lại**, còn `[]` hợp lệ hiển thị trạng thái rỗng.
* **Quyết định 3 — Không suy diễn trọng số:** `SkillGapPage` chỉ hiển thị `Trọng số: <importanceWeight>` khi API trả số hữu hạn, không suy ra từ `priority` hay điền giá trị mặc định.
* **Quyết định 4 — Tự động tải lại gợi ý khi quay về từ `/profile`:** `useRecommendations` tải dữ liệu mới mỗi khi `RecommendationsPage` mount, bảo đảm thay đổi kỹ năng tại `/profile` được phản ánh ngay khi quay lại `/recommendations`.

---

## 5. Kiểm tra & Xác thực (Validation Performed)

> [!IMPORTANT]
> **Môi trường nghiệm thu:** Backend tích hợp W3-T1/W3-T2 + PostgreSQL 16 (Flyway V1–V5) chạy qua Docker Compose từ worktree tạm của `origin/main` (`http://localhost:8080`), kết hợp Frontend Vite dev server (`http://localhost:5173`, `VITE_ENABLE_MOCK_API=false`, JWT thật).

### 5.1. Build & Kiểm tra tĩnh

| Lệnh / Thao tác kiểm tra | Mục đích kiểm tra | Kết quả thực tế | Ghi chú |
|---|---|---|---|
| `cd frontend; npm run build` | Kiểm tra biên dịch TypeScript (`tsc -b`) và đóng gói production (`vite build`) | **PASS** (exit code `0`) | 188 modules transformed |
| `git grep` tham chiếu mock trong `frontend/` | Xác nhận gỡ sạch adapter, fixtures, cờ `VITE_USE_PROFILE_MOCKS` và badge **Mock Mode** | **PASS** (0 kết quả) | Profile gọi trực tiếp `apiClient` |

### 5.2. Kiểm tra API thật (Node script đối chiếu `scripts/test-week4-e2e.py`)

| Ca kiểm thử API | Endpoint | Kết quả thực tế |
|---|---|---|
| Health check | `GET /api/health` | **PASS** — `200 {"status":"UP"}` |
| Đăng nhập JWT thật | `POST /api/v1/auth/login` | **PASS** — `200`, cấp JWT `ROLE_CANDIDATE` |
| Hồ sơ ứng viên mới | `GET /api/v1/profile` | **PASS** — `404 PROFILE_NOT_FOUND` |
| Gợi ý khi chưa có kỹ năng | `GET /api/v1/recommendations?limit=10` | **PASS** — `400 NO_SKILLS_DECLARED` |
| Tham số `limit` sai | `GET /api/v1/recommendations?limit=999` | **PASS** — `400 INVALID_LIMIT` |
| Lưu hồ sơ & thêm kỹ năng | `PUT /api/v1/profile`, `POST /api/v1/profile/skills` | **PASS** — `200` & `201` |
| Top 10 gợi ý sau khi có kỹ năng | `GET /api/v1/recommendations?limit=10` | **PASS** — `200`, trả 10 nghề kèm `finalScore`, `scoreBreakdown`, `marketGrowth`, `explanation` |
| Chẩn đoán Skill Gap | `GET /api/v1/recommendations/2/skill-gap` | **PASS** — `200`, trả đủ 3 nhóm kèm `priority` (`CRITICAL`) và `importanceWeight` (`0.85`) |
| Nghề không tồn tại | `GET /api/v1/recommendations/999999/skill-gap` | **PASS** — `404 RESOURCE_NOT_FOUND` |

### 5.3. Nghiệm thu trình duyệt E2E (`http://localhost:5173` → `http://localhost:8080`, JWT thật)

| Ca kiểm thử UI | Kết quả thực tế | Chi tiết quan sát |
|---|---|---|
| 1. Đăng nhập ứng viên mới (`1280x800`) | **PASS** | `ui-e2e-candidate@example.com` đăng nhập JWT thật (`200 OK`), chuyển về `/dashboard`, 0 lỗi console |
| 2. `/recommendations` khi chưa có kỹ năng | **PASS** | Nhận `400 NO_SKILLS_DECLARED`, hiển thị thẻ hướng dẫn & nút **Cập nhật kỹ năng**, bấm chuyển đúng đến `/profile` |
| 3. Lưu hồ sơ & thêm kỹ năng tại `/profile` | **PASS** | Không còn badge **Mock Mode**; `404 PROFILE_NOT_FOUND` cho phép tạo mới; `PUT /api/v1/profile` (`200`) + toast thành công; thêm kỹ năng `Java` (`201`); bấm **Xem gợi ý nghề nghiệp** chuyển về `/recommendations` |
| 4. Top 10 gợi ý nghề nghiệp (`1280x800`) | **PASS** | Tải dữ liệu mới (`200 OK`), hiển thị 10 thẻ xếp hạng `#1`..`#10` đúng thứ tự backend (`#1`: `QA / Automation Test Engineer`, `finalScore: 46.8`, 3 thanh điểm `20%` / `82.5` / `100%`, `marketGrowth: +9.4%`, `explanation` và liên kết Skill Gap) |
| 5. Skill Gap & tải lại trực tiếp (`/recommendations/1/skill-gap`) | **PASS** | F5 reload trực tiếp vẫn tải `200 OK`; hiển thị `matchPercentage` (`20%`), 3 nhóm kỹ năng, badge `priority`, `Trọng số` (`0.80`, `0.85`, `0.80`, `0.75`), thông báo nhóm rỗng dưới `Kỹ năng bổ trợ còn thiếu (0)` và liên kết quay lại `/recommendations` |
| 6. Nghề không tồn tại (`/recommendations/999999/skill-gap`) | **PASS** | Nhận `404`, hiển thị `404 Not Found` / `"Không tìm thấy nghề nghiệp yêu cầu"` và liên kết quay về `/recommendations` hoạt động |
| 7. Lỗi mạng & khôi phục (`1280x800`) | **PASS** | Dừng backend (`docker stop`) → bấm **Tải lại gợi ý** → `net::ERR_CONNECTION_REFUSED`, hiển thị alert `"Không thể kết nối đến máy chủ. Vui lòng kiểm tra đường truyền và thử lại."` + nút **Thử lại**; bật lại backend → bấm **Thử lại** → tải lại đủ 10 thẻ |
| 8. Bố cục Desktop (`1280x800`) | **PASS** | Không tràn ngang, các thẻ và form căn chỉnh sạch sẽ |
| 9. Bố cục Mobile (`390x844`) | **PARTIAL** | Toàn bộ nội dung của `/profile`, `/recommendations`, `/recommendations/1/skill-gap` xếp dọc vừa khung `375px` (không tràn). Tuy nhiên `<header>` dùng chung (`frontend/src/components/layout/Header.module.css`, ngoài phạm vi task) bị tràn ngang trên mobile (`right=522.91px > 375px`) và wrap 4 dòng đè nhẹ lên thanh sub-nav |
| 10. Trạng thái danh sách gợi ý rỗng `[]` | **CHƯA KÍCH HOẠT LIVE** | CSDL seed V3–V4 luôn có >10 nghề nên API thật trả 10 nghề khi đã có kỹ năng; nhánh `recommendations.length === 0` và validator mảng rỗng đã được xác minh qua mã nguồn (cần test riêng trên DB rỗng nghề nếu muốn kích hoạt live) |

---

## 6. Công việc tồn đọng & Bước tiếp theo (Outstanding Work)

* [ ] **Sửa responsive cho `<header>` dùng chung (`frontend/src/components/layout/Header.module.css`):** Xử lý tình trạng nav/user section bị tràn ngang ở viewport mobile `390px` (nằm ngoài phạm vi chỉnh sửa của task hiện tại).
* [ ] Khi merge nhánh `feat/w3-t4-candidate-profile-skills` vào `main`, xử lý xung đột nhẹ tại `docs/api/api-contract.md` (do `origin/main` đã bổ sung mục `GET /api/v1/recommendations/history`).
