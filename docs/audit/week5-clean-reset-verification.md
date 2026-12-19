# W5-T6 — Biên bản xác minh Clean Reset

## 1. Mục tiêu

Xác minh hệ thống có thể khởi động từ PostgreSQL rỗng, tự thực hiện Flyway V1–V6 và giữ nguyên môi trường phát triển chính.

## 2. Môi trường kiểm thử

- Docker Compose project độc lập: `career-w5t6-cleanverify`.
- Compose file: `scripts/docker-compose.clean-verify.yml`.
- Backend thử nghiệm: http://127.0.0.1:18080.
- Frontend thử nghiệm: http://127.0.0.1:13000.
- PostgreSQL: volume riêng, không mở cổng ra máy host.
- Backend chính: http://127.0.0.1:8080.

## 3. Quy trình đã thực hiện trong W5-T6

1. Kiểm tra cấu hình Docker Compose.
2. Khởi động ba dịch vụ trên project Docker riêng.
3. Xác minh Flyway V1–V6 trên PostgreSQL thử nghiệm.
4. Chạy `reset-demo.ps1` với `-IsolatedVerify -Clean -ConfirmDataLoss` trong môi trường thử nghiệm.
5. Xác minh volume thử nghiệm cũ bị xóa và volume mới được tạo.
6. Kiểm tra lại Flyway và Health API sau reset.

## 4. Kết quả W5-T6 đã ghi nhận

| Hạng mục | Kết quả |
|---|---|
| Docker Compose config | PASS |
| PostgreSQL thử nghiệm | Healthy |
| Backend thử nghiệm | Healthy |
| Frontend thử nghiệm | Up |
| Xóa volume thử nghiệm | PASS |
| Tạo volume thử nghiệm mới | PASS |
| Flyway V1–V6 | 6/6 PASS |
| Backend thử nghiệm Health API | UP |
| Backend chính Health API | UP |

## 5. An toàn dữ liệu

- Clean Reset chỉ được phép trong chế độ `-IsolatedVerify`.
- Thao tác `-Clean` phải đi cùng `-ConfirmDataLoss`.
- Môi trường thử nghiệm dùng project Docker và volume riêng.
- Không thực hiện thao tác xóa volume trên môi trường chính.
- Backend chính vẫn hoạt động sau quá trình xác minh W5.

## 6. Kết luận và giới hạn W5-T6

**PASS:** Clean Reset của môi trường Docker độc lập. Database mới áp dụng Flyway V1–V6; Backend thử nghiệm và Backend chính đều trả về Health `UP`.

Giới hạn: Chưa đối chiếu dữ liệu PostgreSQL chính trước/sau ở mức bản ghi. Frontend chưa có healthcheck ứng dụng riêng.

## 7. Xác minh bổ sung khi xử lý audit W6-T6 (08/12/2026)

- `-IsolatedVerify -CheckOnly`: PASS, cấu hình hợp lệ và không thay đổi dữ liệu.
- `-IsolatedVerify` không kèm `-Clean`: PASS, Backend và PostgreSQL thử nghiệm Healthy; biến `W4_DEMO_ACCOUNTS_ENABLED` được khôi phục đúng giá trị gốc sau khi chạy.
- `-IsolatedVerify -CheckOnly` trong thư mục tạm **không có `.env`**: PASS, script báo lỗi an toàn, không tự tạo file cấu hình; thư mục tạm đã dọn.
- Tương thích PowerShell 7 (`pwsh`): **CHƯA KIỂM CHỨNG** vì máy kiểm thử chưa cài `pwsh`; không ghi là PASS.
- Không chạy lại thao tác `-Clean` trong W6-T6, để tránh xóa dữ liệu thử nghiệm ngoài nhu cầu.
