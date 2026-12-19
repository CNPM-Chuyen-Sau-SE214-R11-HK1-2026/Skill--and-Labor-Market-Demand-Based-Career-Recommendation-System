# DevLog — Tiếp tục Admin, preview LMI và kiểm tra môi trường

* **Mã tác vụ:** `admin-lmi-preview-and-verification`
* **Người thực hiện:** Codex
* **Ngày:** 2026-12-18
* **Nhánh Git:** `codex/admin-redesign-lmi-preview`
* **Base local:** `324496b`; fetch remote chưa cập nhật được.

## 1. Mục tiêu

Tiếp tục từ checkpoint Admin, bảo toàn thay đổi phiên trước, xác minh dependency
và phạm vi P1/P2, hoàn thiện preview LMI đã validate và chuẩn bị kiểm thử tập trung.

## 2. Thay đổi thực tế

* Tạo nhánh `codex/admin-redesign-lmi-preview` từ `main` local, giữ nguyên toàn
  bộ thay đổi chưa commit và `mp69-deliverables/`.
* Khôi phục token `:root` candidate về giá trị trước redesign; đặt token navy,
  xanh, nền, viền Admin trên `.adminWrapper` để không đổi màu trang ứng viên.
* Tạo `lmiPreview.ts`: snapshot dữ liệu parse được đóng băng và so khớp chính xác
  nội dung đầu vào.
* Thay màn LMI bằng luồng nhập/chọn JSON, validate, xem trước bảng, xác nhận và
  POST. Sửa nội dung/chọn file làm mất preview và hộp xác nhận. Revision guard
  ngăn file đọc chậm ghi đè một lựa chọn mới hơn. Chặn gửi trùng; lỗi mạng không
  tự gửi lại và hướng dẫn kiểm tra máy chủ. Số đếm chỉ xuất hiện từ DTO trả về.
* Thêm test tập trung cho JSON hỏng, ngày không tồn tại, giới hạn 500/501,
  snapshot cũ/immutable và lỗi import không retry ở adapter.
* Ghi chú trên màn Taxonomy rằng lọc/phân trang kỹ năng hiện chạy client-side
  trên danh mục tải về.
* Cập nhật checkpoint; không sửa DevLog lịch sử.

## 3. Khu vực bị ảnh hưởng

* `frontend/src/layouts/AdminLayout.module.css`
* `frontend/src/styles/variables.css`
* `frontend/src/features/admin/LmiPage.tsx`
* `frontend/src/features/admin/lmiPreview.ts`
* `frontend/src/features/admin/TaxonomyPage.tsx`
* `frontend/tests/admin-api.test.cjs`
* `frontend/tests/admin-lmi-preview.test.cjs`
* `frontend/src/layouts/AdminLayout.tsx` và `frontend/src/features/admin/AdminHome.tsx`,
  `UsersPage.tsx` là thay đổi P1/P2 có từ phiên trước, không phải phần sửa mới.
* `docs/development/admin-redesign-progress.md`
* `docs/devlogs/2026-12-18-admin-lmi-preview-and-verification.md`

Thay đổi P1/P2 có sẵn trước phiên này vẫn nằm trong working tree và được liệt kê
ở [checkpoint](../development/admin-redesign-progress.md); không ghi nhận là sửa
mới trong phiên tiếp nối.

## 4. Quyết định kỹ thuật quan trọng

* Giữ nguyên parser `parseLmiBatch` hiện có; preview chỉ dùng kết quả parser,
  không phân loại trước bản ghi thành “mới/cập nhật”.
* Snapshot đóng băng cùng chuỗi nguồn là điều kiện bắt buộc trước POST. Request
  được tạo bằng bản sao đúng các item đang hiển thị trong preview.
* Lỗi/timeout không kích hoạt retry tự động vì server có thể đã commit.
* Dependency không cài được do DNS tới registry thất bại; không sửa lockfile,
  không cài TypeScript toàn cục, không đổi registry/TLS/cache.
* Git fetch bị từ chối ghi `.git/FETCH_HEAD`; không pull/merge. Làm việc trên
  nhánh mới từ commit local hiện có.

## 5. Kiểm tra & xác thực

| Lệnh / thao tác | Kết quả thực tế |
|---|---|
| `git fetch origin main` | Không cập nhật remote: `Permission denied` khi ghi `.git/FETCH_HEAD`. |
| `git switch -c codex/admin-redesign-lmi-preview` | Thành công sau khi được cấp quyền tạo ref Git. |
| `node --version`, `npm --version`, `npm config get registry`, `npm config get omit` | Node `v24.15.0`, npm `11.12.1`, registry mặc định `https://registry.npmjs.org/`, omit `null`; lockfile/package khai báo devDependencies. |
| `npm ping --fetch-retries=0 --fetch-timeout=10000` | Thất bại `ENOTFOUND registry.npmjs.org` (`getaddrinfo`). |
| `npm ci --include=dev` | Đã thử trong sandbox và một lần với quyền mạng; không hoàn tất do môi trường registry/DNS, tiến trình bị dừng. Không thử lặp lại. |
| `npm run build` | Bị chặn trước compile: `'tsc' is not recognized`. |
| `node --test tests/admin-api.test.cjs tests/admin-lmi-preview.test.cjs` | Không khởi tạo được: thiếu module `typescript`. Test mới đã được thêm nhưng chưa chạy. |
| `node node_modules/typescript/lib/tsc.js -b` | Không thể compile vì cây TypeScript thiếu `lib.es*.d.ts`; lỗi môi trường cài đặt dở dang. |
| `node node_modules/vite/bin/vite.js build` | Dừng khi spawn esbuild với `spawn EFTYPE`; không phải kết quả build pass/fail của mã nguồn. |
| Smoke qua `typescript.js` cục bộ | 11 assertion đạt: JSON lỗi, ngày không tồn tại, 500/501 mục, snapshot stale/immutable, import lỗi gửi đúng một lần. Đây không thay thế test harness chuẩn. |
| `mvn -B -ntp -f backend/pom.xml -Dtest=AdminServiceTest '-Djacoco.skip=true' test` | BUILD SUCCESS; 22/22 test pass. Bỏ JaCoCo agent cho lần chạy; unit test không kết nối DB. |
| `git diff --check` | Exit 0 sau các cập nhật; cảnh báo Git là chuẩn hóa LF/CRLF trên file nguồn khi Git chạm lại. |

Không có kết luận frontend build, test parser/adapter, trình duyệt hoặc lưu dữ
liệu backend đạt. Backend unit test service là kiểm tra riêng, không phải runtime.

## 6. Công việc tồn đọng & Bước tiếp theo

* [ ] Trên môi trường có DNS tới registry, chạy `npm ci --include=dev` trong
  `frontend/`, sau đó `npm run build` và
  `node --test tests/admin-api.test.cjs tests/admin-lmi-preview.test.cjs`.
* [ ] Sửa lỗi compile/test mới nếu có; kiểm tra preview cũ bị vô hiệu khi sửa
  nội dung hoặc chọn tệp mới.
* [ ] Xác minh P1/P2 và CRUD/Mapping/LMI trong browser với backend/database test
  riêng; không dùng dữ liệu production.
* [ ] Tiếp tục phân trang/lọc Skills, dirty-form guard và hardening modal theo
  checkpoint; chưa đánh dấu P1/P2 hoặc toàn Admin hoàn thành.
