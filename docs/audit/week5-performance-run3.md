# Báo cáo kiểm thử hiệu năng W5-T6

## 1. Môi trường và phương pháp

- Thời điểm (UTC): 2026-12-03T17:05:32.282713+00:00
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
| Occupation catalog | 50/50 | 122.4 | 121.7 | 193.5 | 199.0 | < 300 ms | PASS |
| LMI history | 50/50 | 126.6 | 135.6 | 193.4 | 200.6 | < 300 ms | PASS |
| Saved occupations | 50/50 | 137.4 | 152.0 | 194.5 | 196.7 | < 300 ms | PASS |
| Recommendation Top 10 | 50/50 | 232.1 | 221.8 | 346.4 | 353.4 | < 500 ms | PASS |

## 3. Kết luận

**PASS:** Tất cả API đạt ngưỡng P95 đã chọn.

Đây là kết quả một lượt benchmark trên Docker local. Cần chạy lặp lại và kiểm tra số lượng SQL query để kết luận riêng về N+1 query.

Báo cáo không chứa mật khẩu hoặc JWT.
