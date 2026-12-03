# W5-T6 - Clean Reset Verification

## 1. Muc tieu

Xac minh he thong co the khoi dong tu PostgreSQL rong,
tu dong thuc hien Flyway V1-V6 va giu nguyen moi truong chinh.

## 2. Moi truong kiem thu

- Docker Compose project: career-w5t6-cleanverify
- Compose file: scripts/docker-compose.clean-verify.yml
- Backend test: http://127.0.0.1:18080
- Frontend test: http://127.0.0.1:13000
- PostgreSQL: volume rieng, khong mo cong ra host
- Backend chinh: http://127.0.0.1:8080

## 3. Quy trinh

1. Kiem tra cau hinh Docker Compose.
2. Khoi dong ba service tren moi truong rieng.
3. Xac minh Flyway V1-V6 tren PostgreSQL moi.
4. Chay reset-demo.ps1 voi IsolatedVerify, Clean va ConfirmDataLoss.
5. Xac minh volume test cu bi xoa va volume moi duoc tao.
6. Kiem tra lai Flyway va Health API sau reset.

## 4. Ket qua

| Hang muc | Ket qua |
|---|---|
| Docker Compose config | PASS |
| PostgreSQL test | Healthy |
| Backend test | Healthy |
| Frontend test | Up |
| Xoa volume test | PASS |
| Tao volume test moi | PASS |
| Flyway V1 | PASS |
| Flyway V2 | PASS |
| Flyway V3 | PASS |
| Flyway V4 | PASS |
| Flyway V5 | PASS |
| Flyway V6 | PASS |
| Successful migrations | 6/6 |
| Backend test Health API | UP |
| Backend chinh Health API | UP |

## 5. An toan du lieu

- Clean Reset chi duoc phep trong che do IsolatedVerify.
- Thao tac Clean yeu cau ConfirmDataLoss.
- Moi truong test su dung Docker project va volume rieng.
- Khong chay lenh xoa volume tren moi truong chinh.
- Backend chinh van hoat dong sau qua trinh reset.

## 6. Ket luan

PASS: Clean Reset tren moi truong Docker doc lap.

Database moi khoi tao thanh cong Flyway V1-V6.
Backend test va backend chinh deu tra ve Health UP.

Gioi han: Chua kiem tra toan ven du lieu database chinh
bang doi chieu du lieu truoc va sau. Frontend chua co
healthcheck ung dung rieng.