# DevLog: W5-T6 — E2E, Benchmark, CI và Clean Reset (ghi bổ sung)

* **Mã tác vụ:** W5-T6 / PR #28
* **Người thực hiện:** Phan Nguyễn Thông (có hỗ trợ từ ChatGPT)
* **Ngày ghi nhận:** 2026-12-08 (bổ sung hồ sơ lịch sử W5-T6 sau audit)
* **Nhánh lịch sử:** `test/w5-t6-e2e-performance-ci` (PR #28 đã merge ngày 07/12/2026)

---

## 1. Mục tiêu (Objective)

Ghi nhận công việc W5-T6 đã bàn giao: tự động hóa kiểm thử từ W4 sang W5, benchmark 50 request đồng thời cho từng API, tích hợp CI và thử nghiệm Clean Reset trên một Docker Compose project độc lập.

## 2. Thay đổi thực tế (Changes)

- Thêm `scripts/test-week5-e2e.py`, kế thừa kiểm thử W4 và bao phủ Saved Occupations, LMI History, Recommendation History và bảo vệ quyền sở hữu (IDOR).
- Thêm `scripts/benchmark-week5.py`, báo cáo hiệu năng và ba lần đo lưu trong `docs/audit/`.
- Mở rộng `.github/workflows/ci.yml` chạy kiểm thử W5.
- Thêm `scripts/reset-demo.ps1` và `scripts/docker-compose.clean-verify.yml` để xác minh Docker riêng và khôi phục dữ liệu thử nghiệm có xác nhận.
- Thêm tài liệu tại README và báo cáo Clean Reset. Những thiếu sót được kiểm toán PR #28 ghi nhận được xử lý trong W6-T6 (MP-70), không coi như đã hoàn thành từ W5.

## 3. Khu vực bị ảnh hưởng (Affected Areas)

- `scripts/test-week5-e2e.py`
- `scripts/benchmark-week5.py`
- `scripts/reset-demo.ps1`
- `scripts/docker-compose.clean-verify.yml`
- `.github/workflows/ci.yml`
- `README.md`
- `docs/audit/week5-performance-report.md`
- `docs/audit/week5-performance-run1.md`
- `docs/audit/week5-performance-run2.md`
- `docs/audit/week5-performance-run3.md`
- `docs/audit/week5-clean-reset-verification.md`

## 4. Quyết định kỹ thuật quan trọng (Decisions & Rationale)

- Dùng Python standard library để chạy HTTP E2E và đo hiệu năng, tránh phụ thuộc ngoài.
- Dùng tài khoản thử nghiệm có email duy nhất và dọn sau mỗi lượt kiểm tra.
- Dùng Docker project và PostgreSQL volume riêng cho Clean Reset, không xóa dữ liệu chính.
- Lưu kết quả benchmark ba lần làm bằng chứng lịch sử, không suy diễn đây là bảo đảm hiệu năng cho mọi lần chạy.

## 5. Kiểm tra & Xác thực (Validation Performed)

| Thao tác kiểm tra W5-T6 | Kết quả đã ghi nhận | Ghi chú |
|---|---|---|
| E2E W4 + W5 | 158/158 kiểm tra PASS | Kết quả của công việc W5 đã ghi nhận trước đây |
| CI sau khi push W5-T6 | 3/3 job PASS | PR #28 đã merge; không phải kết quả CI W6-T6 |
| Benchmark 3 lượt, 50 concurrent/API | 600/600 HTTP 200 | Lượt 1: 2/4 API đạt P95; lượt 2 và 3: 4/4 |
| Clean Reset Docker độc lập | Flyway V1–V6, 6/6 PASS | Chi tiết tại báo cáo Clean Reset |

## 6. Công việc tồn đọng & Bước tiếp theo (Outstanding Work)

- Các lỗi audit PR #28 được xử lý tại task Jira `MP-70` (W6-T6).
- Kiểm thử Compare chỉ được bổ sung sau khi PR #29 merge vào main.
- Các giới hạn benchmark Docker local và xác minh SQL/N+1 cần được tiếp tục ghi nhận trung thực.
