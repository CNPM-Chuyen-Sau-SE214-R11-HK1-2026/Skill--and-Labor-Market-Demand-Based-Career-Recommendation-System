# MP-76 / W7-T6 — Kiểm chứng triển khai trước khi chốt phiên bản

## Phạm vi và tính truy vết

- Ngày chạy: 18/12/2026 (UTC+7), khoảng 23:12–23:36.
- Commit mã nguồn **được kiểm thử**: `324496bd69a6d95dc19fdb32c51d5750851f4c37` ([commit](https://github.com/CNPM-Chuyen-Sau-SE214-R11-HK1-2026/Skill--and-Labor-Market-Demand-Based-Career-Recommendation-System/commit/324496bd69a6d95dc19fdb32c51d5750851f4c37)), lấy từ `origin/main`.
- Trạng thái: **PRE-FREEZE — kiểm chứng sơ bộ đạt trong môi trường kiểm soát; chưa phải xác nhận Final Release**. Không tạo tag `v1.1-final-submission` khi mã nguồn chưa được nhóm chốt.
- Máy kiểm thử: Windows 11, PowerShell 5.1, Python 3.12.10, Intel Core i5-1155G7 (4 nhân / 8 luồng). Docker Engine 29.9.2, Compose v5.6.1, 8 CPU logic và khoảng 3,68 GiB RAM cấp cho Docker.
- Làm việc tại Git worktree detached của commit trên. Docker Compose project cô lập: `career-w5t6-cleanverify`. Backend: `http://127.0.0.1:18080`; frontend: `http://127.0.0.1:13000`. PostgreSQL không công bố cổng host trong cấu hình cô lập.
- Chỉ reset volume thử nghiệm. Không reset database của môi trường phát triển chính. Mật khẩu phát sinh và JWT secret không đưa vào bằng chứng.

## 1. Triển khai Docker và CI

Chạy `scripts/reset-demo.ps1 -IsolatedVerify -Clean -ConfirmDataLoss` (gọi `docker compose up -d --build --wait` sau khi xóa riêng volume test).

| Hạng mục | Kết quả |
|---|---|
| Volume thử nghiệm cũ được xóa và tạo lại | PASS |
| PostgreSQL + Spring Boot backend | Healthy / UP |
| Frontend Nginx | HTTP 200 |
| Flyway V1–V6 | 6/6 thành công |
| Docker build | PASS (có sử dụng Docker layer cache; không phải no-cache build) |

CI của commit nguồn: [GitHub Actions run 50091036614](https://github.com/CNPM-Chuyen-Sau-SE214-R11-HK1-2026/Skill--and-Labor-Market-Demand-Based-Career-Recommendation-System/actions/runs/50091036614): cả 3 job thành công. Backend chạy 271 unit/MVC test và 79 PostgreSQL integration test, toàn bộ đạt; job frontend build thành công; job Docker API integration chạy W3–W5 thành công. Kết quả CI và E2E local là hai lần thực thi độc lập, không cộng số lần chạy thành số ca duy nhất.

## 2. Kiểm thử hệ thống

| Bộ kiểm thử | Số kiểm tra đạt | Phạm vi |
|---|---:|---|
| Week 3 (`test-week3-integration.ps1`) | 42/42 | Auth, profile, kỹ năng, LMI, recommendation, skill gap |
| Week 4 (`test-week4-e2e.py`) | 89/89 | API ứng viên và quản trị, taxonomy, dữ liệu thị trường |
| Week 5 mở rộng (`test-week5-e2e.py`) | 114/114 | Lưu nghề, lịch sử LMI/gợi ý, IDOR, Compare 2–4 nghề, các trường hợp lỗi |
| **Tổng kiểm tra riêng biệt** | **245/245** | **100% đạt** |

Lệnh W5 `python -B scripts/test-week5-e2e.py --isolated` tự chạy lại W4 nên báo 203 kiểm tra (89 + 114); không cộng lại 89 lần thứ hai. W3 chỉ thay đổi bản sao chạy ngoài repo để dùng cổng 18080 và thêm `-p career-w5t6-cleanverify --env-file .env -f scripts/docker-compose.clean-verify.yml` vào 3 lệnh `docker compose exec`. Không đổi assertion hoặc mã nguồn gốc. Tài khoản/dữ liệu test tạm đã được cleanup. Đây là kiểm thử tích hợp API, không phải kiểm thử UI trình duyệt; frontend HTTP 200 được kiểm tra riêng.

## 3. Benchmark NFR-06

Phương pháp: chạy 50 request đồng thời cho từng endpoint sau 3 request warm-up (không tính warm-up vào số mẫu). Dùng nguyên `scripts/benchmark-week5.py --isolated` và thay riêng hàm xuất báo cáo để thu thập P50, P95, P99 và error rate; không đổi request, ngưỡng hay cách đo. Với nearest-rank và 50 mẫu thành công, P99 bằng maximum. Số liệu CSV làm tròn 1 chữ số thập phân; error rate = số request lỗi / tổng số request đo × 100%.

**Lượt ban đầu:** 10 container đang hoạt động (3 test, 3 CareerRec chính, 4 MatchaJob); 350/350 HTTP 200, error rate 0%, 6/7 API đạt. Recommendation Top 10 P95 = **600,9 ms**, vượt ngưỡng < 500 ms. Giữ nguyên kết quả thất bại trong CSV.

**Lượt kiểm soát:** tạm dừng 7 container của hai môi trường khác, giữ 3 container nghiệm thu. Thực hiện 3 lượt liên tiếp cùng commit, cùng script, cùng 50 request đồng thời. Sau đo khởi động lại các container đã dừng. Cả 3/3 lượt đạt 7/7 API, 1.050/1.050 HTTP 200, error rate 0%. Không thể quy kết duy nhất nguyên nhân cho tài nguyên vì có thể còn tác động warm-up/cache; kết quả cho thấy hiệu năng nhạy với môi trường đo. Không hạ ngưỡng, không chỉnh thuật toán backend.

### P95 từng lượt kiểm soát (ms)

| API | Lượt 1 | Lượt 2 | Lượt 3 | Ngưỡng (ms) |
|---|---:|---:|---:|---:|
| Occupation catalog | 233.5 | 142.0 | 119.0 | < 300 |
| LMI history | 133.1 | 106.4 | 106.6 | < 300 |
| Saved occupations | 131.7 | 99.6 | 89.1 | < 300 |
| Recommendation Top 10 | 314.0 | 282.1 | 245.4 | < 500 |
| Recommendation Compare 2 | 239.4 | 266.9 | 225.0 | < 500 |
| Recommendation Compare 3 | 244.6 | 193.9 | 172.0 | < 500 |
| Recommendation Compare 4 | 253.8 | 187.2 | 155.6 | < 500 |

### Giá trị lớn nhất của mỗi chỉ số qua 3 lượt kiểm soát (ms)

Bảng bảo thủ: từng P50/P95/P99 là giá trị lớn nhất trong ba lượt của endpoint tương ứng, **không phải percentile gộp của 150 mẫu**. Tất cả endpoint ở cả 3 lượt có error rate 0%.

| API | P50 lớn nhất | P95 lớn nhất | P99 lớn nhất | Ngưỡng P95 | Kết quả |
|---|---:|---:|---:|---:|---|
| Occupation catalog | 156.3 | 233.5 | 236.0 | < 300 | PASS |
| LMI history | 95.3 | 133.1 | 136.9 | < 300 | PASS |
| Saved occupations | 94.3 | 131.7 | 135.0 | < 300 | PASS |
| Recommendation Top 10 | 220.5 | 314.0 | 317.2 | < 500 | PASS |
| Recommendation Compare 2 | 185.3 | 266.9 | 272.0 | < 500 | PASS |
| Recommendation Compare 3 | 171.4 | 244.6 | 250.3 | < 500 | PASS |
| Recommendation Compare 4 | 166.1 | 253.8 | 263.8 | < 500 | PASS |

### Giới hạn và kết luận

NFR-06 đạt **trong cấu hình Docker local được kiểm soát**, tại commit đã nêu, với dữ liệu demo và 50 request đồng thời cho từng API. Chưa khẳng định đạt trong cấu hình tranh chấp tài nguyên (lượt đầu không đạt Top 10), production hoặc tải lớn hơn. Không dùng benchmark này để suy rộng SLA hay độ ổn định dài hạn. Sau khi leader xác nhận Code Freeze, cần chạy lại clean build, W3–W5 và benchmark trên commit nộp cuối nếu mã nguồn thay đổi; lưu bằng chứng theo commit mới; chỉ tạo tag chính thức khi nghiệm thu cuối được xác nhận.

## 4. Bằng chứng

- [Clean build — trích log terminal](clean-build-excerpt.txt)
- [Flyway + 245 kiểm tra E2E — trích log terminal](e2e-excerpt.txt)
- [Benchmark 4 lượt, 28 dòng kết quả (CSV)](benchmark-results.csv)
- [Ba lượt benchmark kiểm soát — trích log terminal](controlled-benchmark-excerpt.txt)

Các tệp log trên là trích đoạn đầu ra đã gửi từ terminal Windows (loại bỏ đường dẫn cá nhân và phần nhập lệnh; không phải log CI giả lập). CSV được tổng hợp từ kết quả terminal, không phải raw latency samples. Log transcript đầy đủ và JSON/CSV gốc được giữ tại máy thực thi. Các số liệu này phục vụ Chương 4 và cập nhật Bảng 1.12 (NFR-06) của báo cáo nhóm.
