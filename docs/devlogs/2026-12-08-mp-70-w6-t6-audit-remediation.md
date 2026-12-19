# DevLog: MP-70 — W6-T6 khắc phục audit PR #28 và mở rộng Compare

* **Mã tác vụ:** Jira MP-70 / W6-T6
* **Người thực hiện:** Phan Nguyễn Thông (có hỗ trợ từ ChatGPT)
* **Ngày thực hiện:** 2026-12-08
* **Nhánh Git:** `fix/w6-t6-pr28-audit-compare`

---

## 1. Mục tiêu (Objective)

Khắc phục 4 phát hiện Medium và 3 phát hiện Low sau audit PR #28; mở rộng kiểm thử E2E và benchmark cho `GET /api/v1/recommendations/compare` sau khi PR #29 đã merge. Hoàn thiện bằng chứng kiểm thử và tài liệu theo `AI_RULES.md`.

## 2. Thay đổi thực tế (Changes)

- Mở rộng `scripts/test-week5-e2e.py`: Compare 2–4 nghề, xác nhận thứ tự và cấu trúc dữ liệu; kiểm tra HTTP 400, 401, 403, 404, tình huống không có kỹ năng; bỏ thông báo `PENDING`.
- Thêm `--skip-week4` và chỉnh `.github/workflows/ci.yml` để bộ W4 không chạy lặp hai lần trong job integration.
- Sửa `scripts/benchmark-week5.py`: thêm nghề đã lưu và xác minh danh sách có dữ liệu, benchmark Compare 2–4 nghề, giữ Mục 4 của báo cáo cũ khi cập nhật kết quả; hỗ trợ `--isolated`.
- Sửa `scripts/reset-demo.ps1`: khôi phục `$env:W4_DEMO_ACCOUNTS_ENABLED` trong `finally`, gọi trực tiếp `init-env.ps1`, báo lỗi an toàn khi `-CheckOnly` mà thiếu `.env`.
- Sửa tiếng Việt có dấu trong Mục 8 `README.md` và báo cáo Clean Reset; bổ sung DevLog W5-T6 bị thiếu và DevLog W6-T6 này.
- Loại bỏ dòng trống trước shebang và `import os` không dùng trong hai script Python.

- **Cập nhật theo review PR #31 (17/12/2026):** tăng cường các assertion FR-18 (thứ tự đảo, không ghi recommendation_logs, chống giả mạo userId, mã lỗi/ưu tiên HTTP 404); bổ sung tùy chọn CLI `--isolated`, kiểm tra sai tham số và thông báo biến môi trường còn thiếu. Đồng bộ hướng dẫn chuẩn `docs/development/README.md`.

## 3. Khu vực bị ảnh hưởng (Affected Areas)

- `docs/development/README.md` (bổ sung sau review PR #31)
- `.github/workflows/ci.yml`
- `scripts/test-week5-e2e.py`
- `scripts/benchmark-week5.py`
- `scripts/reset-demo.ps1`
- `README.md`
- `docs/audit/week5-performance-report.md`
- `docs/audit/week5-clean-reset-verification.md`
- `docs/devlogs/2026-12-08-w5-t6-e2e-performance-ci-retrospective.md`
- `docs/devlogs/2026-12-08-mp-70-w6-t6-audit-remediation.md`

## 4. Quyết định kỹ thuật quan trọng (Decisions & Rationale)

- Dùng `--skip-week4` trong CI để vẫn duy trì lượt W4 độc lập mà không chạy hai lần; chạy script W5 trực tiếp vẫn có thể bao gồm W4.
- Đo HTTP thực tế, không sửa ngưỡng khi P95 không đạt; ghi nhận rõ kết quả 6/7 thay vì báo cáo sai PASS.
- Dùng Docker project riêng cho E2E và benchmark kiểm chứng local; không dùng Clean Reset để tránh xóa dữ liệu khi không cần.
- Sao lưu và khôi phục Mục 4 báo cáo hiệu năng trước khi sửa nhận diện tiêu đề; không xóa bằng chứng W5.

## 5. Kiểm tra & Xác thực (Validation Performed)

| Lệnh / Thao tác | Kết quả thực tế | Ghi chú |
|---|---|---|
| Build Docker riêng và Health API `18080` | PASS, Backend Health `UP` | Backend, PostgreSQL Healthy |
| Kiểm thử Compare thủ công | 8/8 PASS | HTTP 200/400/401/403 |
| E2E W5 local với `--skip-week4` | 105/105 PASS | Gồm Compare, HTTP 200/400/401/403/404; không chạy lại W4 |
| Benchmark local 7 trường hợp | 350/350 HTTP 200; 6/7 đạt P95 | Top 10 P95 506,8 ms, vượt ngưỡng 500 ms |
| Saved Occupations benchmark | PASS, dữ liệu không rỗng | Đã seed và xác minh trước khi đo |
| Kiểm tra bản báo cáo sau khôi phục | PASS | Mục 4 khôi phục nguyên vẹn; đủ 3 dòng Compare |
| Kiểm tra cú pháp hai script Python | PASS | Không báo lỗi cú pháp |
| `reset-demo.ps1 -IsolatedVerify -CheckOnly` | PASS | Không thay đổi dữ liệu |
| `reset-demo.ps1 -IsolatedVerify` và khôi phục biến môi trường | PASS | Backend/PostgreSQL Healthy; giá trị gốc được phục hồi |
| Thiếu `.env` ở thư mục tạm với `-CheckOnly` | PASS | Báo lỗi an toàn, thư mục tạm đã dọn |
| Git diff --check | PASS | Chỉ có cảnh báo chuyển đổi LF/CRLF, không có lỗi whitespace |
| GitHub Actions trên commit `17e536d` (PR #31) | **3/3 PASS** | Run `48107472774`, W4 89/89, W5-T2 33/33, W5 105/105; các thay đổi tiếp theo vẫn cần CI mới |

## 6. Công việc tồn đọng & Bước tiếp theo (Outstanding Work)

- [x] **CI trên PR #31:** 3/3 job PASS cho commit `17e536d`, run `48107472774` (W4 89/89, W5-T2 33/33, W5 105/105).
- [ ] **Sau review PR #31 (17/12/2026):** cần xác nhận lại toàn bộ CI cho commit bổ sung trước khi merge.
- [ ] **PowerShell 7 chưa kiểm chứng:** lệnh `pwsh` không có trên máy hiện tại, ghi nhận là SKIP.
- [ ] **Benchmark Top 10 P95 vượt ngưỡng:** 506,8 ms so với ngưỡng 500 ms. Cần đo lại/đánh giá khi cần; không thay đổi kết quả đo gốc.
- [ ] Rà soát cuối, cập nhật Jira MP-70 và PR theo kết quả thực tế.
