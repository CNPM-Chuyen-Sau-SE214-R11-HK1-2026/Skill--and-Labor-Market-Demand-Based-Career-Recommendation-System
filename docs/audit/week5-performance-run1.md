# Báo cáo kiểm thử hiệu năng W5-T6

## 1. Môi trường và phương pháp

- Thời điểm (UTC): 2026-12-03T16:57:34.411779+00:00
- Hệ điều hành máy chạy: Windows-11-10.0.26200-SP0
- Môi trường: Backend + PostgreSQL trên Docker local
- Số request đồng thời cho mỗi API: **50**
- Warm-up: 3 request trước mỗi lượt đo
- Công cụ: Python standard library, ThreadPoolExecutor
- Thời gian đo: Từ lúc gửi HTTP đến khi nhận và đọc phản hồi
- Phép đo bao gồm chi phí mạng localhost và HTTP client
- Tiêu chí đánh giá: 100% HTTP 200 và P95 dưới ngưỡng

## 2. Kết quả benchmark

| API | HTTP 200 | Avg (ms) | P50 (ms) | P95 (ms) | Max (ms) | Ngưỡng P95 | Kết quả |
|---|---:|---:|---:|---:|---:|---:|---|
| Occupation catalog | 50/50 | 239.1 | 253.9 | 347.1 | 359.1 | < 300 ms | FAIL |
| LMI history | 50/50 | 117.9 | 121.1 | 166.7 | 170.0 | < 300 ms | PASS |
| Saved occupations | 50/50 | 134.9 | 135.7 | 207.1 | 212.3 | < 300 ms | PASS |
| Recommendation Top 10 | 50/50 | 418.2 | 438.2 | 582.6 | 589.2 | < 500 ms | FAIL |

## 3. Kết luận

**CHƯA ĐẠT:** Có API vượt ngưỡng P95 hoặc có lỗi HTTP.

Đây là kết quả một lượt benchmark trên Docker local. Cần chạy lặp lại và kiểm tra số lượng SQL query để kết luận riêng về N+1 query.

Báo cáo không chứa mật khẩu hoặc JWT.
