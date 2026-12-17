# Báo cáo kiểm thử hiệu năng W5-T6

## 1. Môi trường và phương pháp

- Thời điểm (UTC): 2026-12-08T15:20:56.465093+00:00
- Hệ điều hành máy chạy: Windows-11-10.0.26300-SP0
- Môi trường: Backend 127.0.0.1:18080 + PostgreSQL trong Docker project riêng (kết quả ngày 08/12/2026)
- Số request đồng thời cho mỗi API: **50**
- Warm-up: 3 request trước mỗi lượt đo
- Công cụ: Python standard library, ThreadPoolExecutor
- Thời gian đo: Từ lúc gửi HTTP đến khi nhận và đọc phản hồi
- Phép đo bao gồm chi phí mạng localhost và HTTP client
- Tiêu chí đánh giá: 100% HTTP 200 và P95 dưới ngưỡng

## 2. Kết quả benchmark

| API | HTTP 200 | Avg (ms) | P50 (ms) | P95 (ms) | Max (ms) | Ngưỡng P95 | Kết quả |
|---|---:|---:|---:|---:|---:|---:|---|
| Occupation catalog | 50/50 | 189.2 | 185.5 | 295.4 | 299.1 | < 300 ms | PASS |
| LMI history | 50/50 | 159.0 | 172.6 | 214.1 | 222.2 | < 300 ms | PASS |
| Saved occupations | 50/50 | 105.7 | 112.6 | 142.1 | 147.2 | < 300 ms | PASS |
| Recommendation Top 10 | 50/50 | 335.9 | 336.8 | 506.8 | 511.9 | < 500 ms | FAIL |
| Recommendation Compare 2 | 50/50 | 196.5 | 206.4 | 297.6 | 308.9 | < 500 ms | PASS |
| Recommendation Compare 3 | 50/50 | 234.7 | 234.9 | 358.4 | 370.6 | < 500 ms | PASS |
| Recommendation Compare 4 | 50/50 | 186.7 | 175.3 | 288.5 | 305.6 | < 500 ms | PASS |

## 3. Kết luận

**CHƯA ĐẠT:** Có API vượt ngưỡng P95 hoặc có lỗi HTTP.

Đây là kết quả một lượt benchmark trên Docker local. Cần chạy lặp lại và kiểm tra số lượng SQL query để kết luận riêng về N+1 query.

Báo cáo không chứa mật khẩu hoặc JWT.

---

## 4. Tổng hợp ba lần benchmark

Mỗi lần benchmark thực hiện 50 request đồng thời cho mỗi API,
tổng cộng 200 request/lần và 600 request trong ba lần.

### Kết quả P95 (ms)

| API | Lần 1 | Lần 2 | Lần 3 | Ngưỡng |
|---|---:|---:|---:|---:|
| Occupation Catalog | 347.1 | 250.9 | 193.5 | < 300 |
| LMI History | 166.7 | 184.4 | 193.4 | < 300 |
| Saved Occupations | 207.1 | 211.3 | 194.5 | < 300 |
| Recommendation Top 10 | 582.6 | 370.9 | 346.4 | < 500 |

### Đánh giá

- Lần 1: 2/4 API đạt ngưỡng.
- Lần 2: 4/4 API đạt ngưỡng.
- Lần 3: 4/4 API đạt ngưỡng.
- Tổng cộng: 600/600 request HTTP 200.
- Hai lần liên tiếp gần nhất đạt toàn bộ ngưỡng P95.

Kết quả cho thấy hệ thống đạt mục tiêu hiệu năng trong hai lần
đo gần nhất. Tuy nhiên, lần đầu còn vượt ngưỡng nên chưa thể
khẳng định hiệu năng luôn ổn định dưới mọi điều kiện tải.

### Giới hạn kiểm thử

- Benchmark được thực hiện trên môi trường Docker local.
- Kết quả phụ thuộc tài nguyên máy và tải hệ thống.
- Chưa có bằng chứng độc lập về số lượng SQL query hoặc N+1.
- Cần kiểm thử lại khi W5-T1 hoàn thiện Recommendation Engine.

### Bằng chứng

- `week5-performance-run1.md`
- `week5-performance-run2.md`
- `week5-performance-run3.md`
