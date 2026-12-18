# DevLog — Admin redesign P0/P1 foundation

* **Mã tác vụ:** `admin-redesign-p1`
* **Người thực hiện:** Codex
* **Ngày:** 2026-12-18
* **Nhánh Git:** `main` tại base `324496b`

## 1. Mục tiêu

Đối chiếu thiết kế Admin được duyệt với ứng dụng React, bắt đầu P0 và triển khai
nền giao diện P1 mà không thay router, auth hoặc hợp đồng API.

## 2. Thay đổi thực tế

* Chuyển `AdminLayout` từ header điều hướng ngang tối sang sidebar sáng kiểu công
  cụ quản trị; thêm trạng thái route, drawer mobile, skip link, vùng focus rõ và
  thông tin phiên đăng nhập. Các route/API hiện có không đổi.
* Cập nhật token màu dùng chung sang navy/xanh/nền/viền từ thiết kế đã duyệt;
  tăng vùng nội dung trang Admin và đồng bộ màu focus.
* Chuyển sáu thống kê thật sang trang Tổng quan với loading/error/retry; bỏ tải
  Stats dư khỏi màn Users và để lại lọc, phân trang cùng thao tác tài khoản.
* Ghi rõ đối chiếu mã ADM-01…06 với UC hiện hành, đồng thời nêu giới hạn UC08 về
  monitoring chưa có API. Cập nhật ghi chú kiến trúc về ranh giới layout Admin.
* Tạo [checkpoint tiến độ](../development/admin-redesign-progress.md), ghi audit,
  hiện trạng P2–P5 và bước tiếp theo. Không sửa `mp69-deliverables/` chưa theo dõi.

## 3. Khu vực bị ảnh hưởng

* `frontend/src/layouts/AdminLayout.tsx`
* `frontend/src/layouts/AdminLayout.module.css`
* `frontend/src/styles/variables.css`
* `frontend/src/features/admin/Admin.module.css`
* `frontend/src/features/admin/AdminHome.tsx`
* `frontend/src/features/admin/UsersPage.tsx`
* `docs/requirements/actors-and-use-cases.md`
* `docs/architecture/system-architecture.md`
* `docs/api/api-contract.md`
* `docs/development/admin-redesign-progress.md`

## 4. Quyết định kỹ thuật quan trọng

* Giữ `AdminLayout` hiện hữu trong Router động và dùng `NavLink`, `AuthContext`,
  `logout`; không thay router hoặc tạo app riêng.
* Drawer mobile có backdrop và điều khiển gốc HTML để tránh thư viện UI mới.
* Không tuyên bố có monitoring, crawler hoặc thống kê không có trong API.
* Không cập nhật phân công thành viên cũ trong tài liệu kiến trúc; chỉ ghi ranh
  giới runtime hiện hành.

## 5. Kiểm tra & xác thực

| Lệnh / thao tác | Kết quả thực tế |
|---|---|
| `git status --short --branch`, `git remote -v`, `git log -1 --oneline`, `git diff` | Base `main` tại `324496b`, upstream `origin/main`; phát hiện và giữ nguyên `mp69-deliverables/` chưa theo dõi. |
| Đọc HTML được duyệt, AI rules, API/Admin docs, routing và component hiện có | Đã hoàn tất; xác định màu, shell và các chức năng Admin đang tồn tại. |
| `npm run build` | Không chạy được: `tsc` không được nhận diện. |
| `npm ci`, sau đó `npm run build` | Cài đặt không phục hồi được executable; `typescript`, `vite`, `.bin` rỗng/thiếu; build vẫn không chạy được. |
| `node --test tests/admin-api.test.cjs` | Không khởi tạo được do `Cannot find module 'typescript'`. |
| `git diff --check` | Exit 0. |

Build chưa được xác minh, không có kết luận về compile. Browser/runtime chưa chạy.

## 6. Công việc tồn đọng & Bước tiếp theo

* [ ] Khôi phục npm dependencies trong môi trường registry khả dụng; chạy build.
* [ ] Hoàn thiện LMI validated preview với invalidation khi input thay đổi.
* [ ] Browser smoke ở 1440/768/390px, kiểm tra keyboard/modal và API thật.
* [ ] Cập nhật checkpoint/DevLog với kết quả sau mỗi chặng; chưa gọi Admin hoàn tất.
