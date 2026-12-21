# DevLog: Demo job seed 50 V2

* Task/branch: feat/demo-job-seed-50
* Agent: Codex
* Date: 2026-12-21

## 1. Mục tiêu

Phân phối fixture người dùng cho local demo, không thay dữ liệu demo đang phục vụ.

## 2. Thay đổi

Commit fixture nguyên bản Downloads; migration V20 transaction trong location demo riêng.
Giữ mọi trường nội dung/null/deadline, APPROVED/OPEN và is_demo=true. Thêm 8/50/238 hàng.
Không UPDATE/DELETE/TRUNCATE; kiểm tra conflict trước khi chèn và tra FK bằng taxonomy code.
Fallback custom nghề sang SOC-15-1252 nếu thiếu. Không thay UI/API/auth/recommendation.

## 3. Khu vực ảnh hưởng

application-local-demo.yml, db/demo fixture, db/local-demo V20, scripts/tests/demo_jobs50_qa.py,
DEMO_QUICKSTART.md và tài liệu thiết kế database.

## 4. Quyết định

Production không thêm location demo. Dùng tax_code công ty và fixtureKey trong
moderated_by_label của job; khóa bảng trong transaction để kiểm tra/chèn không đua nhau.
Khác nội dung thì báo lỗi thay vì overwrite. Không tạo taxonomy hoặc gia hạn deadline.
Deadline 2027 hết hạn sẽ ẩn theo policy có sẵn. JSON và SQL nhúng giữ cùng nội dung.

## 5. Kiểm tra và xác thực

- Backend package: PASS.
- QA PostgreSQL riêng qa-jobs50-upgrade: V1–19 rồi V20, số mới 8/50/238 PASS;
  so sánh mọi hàng cũ của 10 bảng (companies/jobs/job skills/users/skills/occupations/
  saved jobs/LMI/publications/audit) không đổi: PASS.
- Replay SQL V20: PASS, không thêm bản trùng.
- QA PostgreSQL fresh: mọi migration PASS, 50 tin public; so khớp từng field chi tiết,
  null, kỹ năng required/optional với fixture PASS; UC21 search/filter, UC22 detail,
  UC23 candidate recommendations thật và UC24 save/repeat-save/unsave PASS.
- Focused job visibility/discovery/recommendation/saved/controller regression: PASS.
- git diff --check: PASS.

## 6. Giới hạn

UI rendering tiếng Việt/DEMO/null salary chưa kiểm tra bằng browser trong phiên này;
API có demo=true và trả nguyên location/null. Nhánh custom occupation có sẵn chưa chạy
acceptance riêng; fresh/upgrade đều kiểm tra fallback. Production exclusion kiểm tra
cấu hình location, chưa khởi động môi trường production thật. Không chạm runtime demo.
