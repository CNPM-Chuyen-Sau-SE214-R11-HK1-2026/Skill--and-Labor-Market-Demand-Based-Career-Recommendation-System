# Ma trận nghiệm thu Admin · UC-26, UC-27, UC-29, UC-30

Theo đặc tả 30 ca sử dụng, báo cáo chuyển sang UC-29 và audit chuyển sang UC-30.
Các mã nằm trong tiêu đề, bằng chứng và trích dẫn PR lịch sử bên dưới vẫn phản ánh
đặc tả tại thời điểm kiểm thử. UC-25 và UC-28 chỉ được kiểm tra tích hợp.

- **Phụ trách** · Đoàn Việt Khang
- **Nhánh** · `feat/admin-uc-completion`, bắt đầu từ `f8b1766` của PR #38. Mốc `main` nghiệm thu cuối là `2da9a01`, đã chứa PR #38 và PR #39.
- **Môi trường** · React production build, Spring Boot và PostgreSQL cô lập. Các ca gắn nhãn fixture dùng dữ liệu thử. Mẫu TechJobs và bản phát hành O*NET live được ghi riêng.

## Quy tắc nghiệp vụ

| Quy tắc | Triển khai và luồng ngoại lệ | Bằng chứng | Kết quả |
|---|---|---|---|
| BR-UC26-01 | Mutation danh mục chỉ dành cho Admin. Duyệt nhóm nghề và nhóm kỹ năng qua cấu trúc có sẵn. | `AdminTaxonomyPostgresIT` · RBAC, nhóm nghề, loại kỹ năng và CRUD. Chromium tạo nghề và xóa bản ghi không có tham chiếu. | PASS |
| BR-UC26-02 | Khóa duy nhất cho cặp nghề–kỹ năng. Gửi gán lại cập nhật một liên kết. Gỡ ánh xạ đang xuất bản trả 409. | `AdminTaxonomyPostgresIT`, `AdminTaxonomyServiceTest` · gán lặp, trọng số, bắt buộc/tùy chọn, mã tham chiếu thiếu và gỡ bị chặn. | PASS |
| BR-UC26-03 | Mã nghề và kỹ năng duy nhất trong từng danh mục. Khoá hàng đích trước khi kiểm tra tham chiếu lúc xoá. | `AdminTaxonomyPostgresIT` · mã trùng; 409 giữ lịch sử gợi ý và kỹ năng ứng viên. | PASS |
| BR-UC27-01 | Xác minh nghề, ngày, điểm 0–100 và trường được hỗ trợ trước khi hiện preview. Trường lương chưa có trong hợp đồng LMI. Khoảng lương nghề vẫn kiểm tra trong danh mục. | `LmiPostgresIT` · trường lạ, điểm sai, số nguyên sai, nghề không tồn tại. Chromium · mã nghề sai bị chặn trước preview. | PASS |
| BR-UC27-02 | Upsert theo nghề–vùng–ngày, giữ ID. Xem trước chỉ đọc. Ghi khi xác nhận. | `LmiPostgresIT` · lặp lại, cập nhật cùng khóa. Chromium · preview 0 dòng được ghi, xác nhận lô gồm 3 dòng, 2 nghề và 2 vùng, có lịch sử nhập. | PASS |
| BR-UC27-03 | Kiểm tra toàn lô và ghi dữ liệu cùng audit trong giao dịch. | `LmiPostgresIT` · lô trộn nghề hợp lệ/không hợp lệ. Chromium · trigger fixture làm lỗi ghi sổ xuất bản, không còn dòng LMI của giao dịch lỗi. | PASS |
| BR-UC30-01 | Dashboard và API thống kê toàn hệ thống dành cho Admin. API dữ liệu theo nghề giữ hợp đồng dùng chung với ứng viên. | `AdminPostgresIT`, `AdminInsightsControllerTest`; Chromium · Candidate bị từ chối đọc `/admin/stats`, số lượt lưu nghề khớp SQL. | PASS |
| BR-UC30-02 | Hiển thị phạm vi, nguồn, đơn vị, kỳ, thời điểm cập nhật. So sánh nghề/vùng/kỳ bằng dữ liệu đồng phạm vi, giới hạn mẫu TechJobs theo kỳ của cùng chuỗi. | `admin-lmi-analytics.test.cjs`, Chromium fixture và Chromium thật · khoảng ngày, trục thời gian, 3 chế độ so sánh, đối chiếu CSV toàn bộ phần đã lọc. | PASS |
| BR-UC30-03 | Trả về trạng thái nạp/lỗi/rỗng; giữ giá trị thiếu và số 0 thật. Dùng số kết quả đã ghi, tránh gán thành lượt hiển thị. | `admin-lmi-analytics.test.cjs` và fixture Chromium · null, số 0, tăng trưởng âm, lỗi nguồn riêng và thử lại. | PASS |
| BR-UC31-01 | Audit tra cứu yêu cầu Admin, sắp mới trước và phân trang có giới hạn. | `AdminAuditControllerTest`, `AdminAuditServiceTest` và Chromium · anonymous/Candidate bị chặn. | PASS |
| BR-UC31-02 | Audit chỉ tra cứu; lọc tác nhân, hành động, loại/mã đích và thời gian. Mốc không hợp lệ bị từ chối. | `AdminAuditServiceTest`, Chromium · lọc đúng 1 sự kiện xuất bản theo ID, từ chối mã vượt giới hạn. | PASS |
| BR-UC31-03 | Lưu tác nhân, hành động, đích, thời điểm và tóm tắt nghiệp vụ. Không lưu khóa nhà cung cấp hoặc payload bí mật vào nhật ký. Ghi lượt thu tay khi bắt đầu, lưu kết quả trong sổ đồng bộ; xuất bản và hoàn tác có audit giao dịch. | `AdminAuditServiceTest`, Chromium · đối chiếu tác nhân/đích, các trường trả về, chạy thu thật và hoàn tác thử nghiệm. | PASS |

## Hồi quy và phạm vi bằng chứng

- **PASS** · Maven 302 kiểm thử đơn vị, PostgreSQL 82 kiểm thử tích hợp; Flyway cài mới đến V10 và nâng cấp V7 → V10. Ca tập trung kiểm tra cờ tắt, mốc lịch kế tiếp, giả lập lượt đến hạn, trùng dữ liệu và lỗi nguồn. Không thêm migration.
- **PASS** · 75 kiểm thử frontend, TypeScript, Vite production build; cảnh báo bundle vượt ngưỡng 500 kB. Chromium thật ở 1440/768/390 px. Chromium fixture kiểm tra thêm 1024 px, chuột/bàn phím, lỗi từng chuỗi, retry, kiểu đường/cột và CSV.
- **PASS** · Luồng ứng viên trên bộ hiện có gồm xác thực, hồ sơ, khai báo kỹ năng, danh mục, gợi ý, Skill Gap, so sánh, nghề đã lưu và lịch sử. Công thức 60/30/10 không đổi.
- **PASS** · TechJobs TP.HCM: thu 5 tin, 3 khớp, lần chạy kế tiếp báo trùng. Pilot dùng mốc 6 cho 33,33 điểm. 90,00 là dữ liệu nền của ca thử. Hai giá trị không đại diện thống kê toàn quốc. Ba liên kết/ánh xạ từ O*NET 30.3 được kiểm thử xuất bản và hoàn tác. Bản O*NET 31.1 được kiểm chứng bằng bộ tệp chính thức.
- **NOT RUN** · Không có lệnh lint cấu hình trong repo. Chưa nghiệm thu độ chính xác trên các phạm vi TechJobs khác hoặc đồng hồ cron chạy dài ngày. Lịch, cờ tắt và lượt đến hạn đã kiểm tra với fixture.
- **BLOCKED** · Chưa có nguồn tuyển dụng dự phòng đã xác minh quyền và phạm vi tương đương. Không có dữ liệu ứng tuyển được triển khai trong phạm vi này để thống kê.

### Ảnh nghiệm thu

Thư mục bằng chứng của phiên `admin-uc-evidence/real/` chứa `uc26-danh-muc-1440.png`, `uc27-xem-truoc-1440.png`, `uc30-phan-tich-{1440,768,390}.png` và `uc31-nhat-ky-1440.png`. Danh mục và nhập LMI trong ảnh dùng fixture. Thư mục `fixture/` lưu các ảnh kiểm tra ba chế độ so sánh. Các ảnh lưu bên ngoài Git.

## Nghiệm thu lại sau tích hợp bản sửa review

- Nền PR #38 được cập nhật lên `010c907`; năm commit UC ban đầu giữ nguyên. PR #39 đặt V11. Bản tích hợp chỉ dùng V8–V10.
- Đã chạy lại toàn bộ 302 ca backend, 82 tích hợp PostgreSQL, 75 frontend, TypeScript và production build. Toàn bộ 12 dòng quy tắc giữ kết quả **PASS** trong phạm vi đã kiểm.
- Chromium chạy ứng dụng thật ở 1440, 768 và 390 px. Kịch bản mở bảng lịch sử và Audit với focus bàn phím, xác minh cuộn ngang ở 768 và 390 px, so sánh hai vùng qua hai mốc, xem tooltip và đối chiếu từng dòng CSV theo vùng–ngày. Năm bản ghi nhập tay là fixture, tách khỏi kết quả TechJobs thật đã ghi trong DevLog cũ.
- Ảnh mới nằm ở thư mục bằng chứng `admin-uc-final-evidence/real/`. Thư mục `candidate/` lưu bố cục nguồn LMI và thẻ gợi ý. Thư mục `fixture/` lưu các chế độ so sánh bằng phản hồi giả lập.
- [DevLog giao bản tích hợp](../devlogs/2026-12-20-admin-uc-final-delivery.md) và [DevLog xử lý review PR #38](../devlogs/2026-12-20-pr38-market-evidence-review.md).

## Nghiệm thu lại với `main` và V11

- PR #38 đã được review độc lập ở `010c907` và gộp tại `7541d41`. PR #39 gộp tại `2da9a01`, mang theo V11. Merge local `3d11c35` đưa cả hai vào nhánh UC. Diff của PR #40 sau khi đổi đích chỉ gồm UC-26, UC-27, UC-30 và UC-31.
- Ca Flyway xác minh cài mới qua V11, nâng V7 qua V8–V10 rồi nâng lên V11 khi đã có quan sát nguồn được duyệt. Đối chiếu nội dung và ID của danh mục, LMI và quan sát trước/sau nâng cấp. Các tệp migration giữ nguyên như `main`.
- Bộ hồi quy cuối đạt **319 kiểm thử backend, 82 tích hợp PostgreSQL và 75 frontend**, TypeScript và production build. Chromium chạy chức năng ứng viên và bốn UC với fixture LMI trên PostgreSQL V11 ở 1440/768/390 px. Các kết quả live TechJobs dùng bằng chứng từ phiên đã xác minh.
- Kết quả chi tiết ở [DevLog nghiệm thu PR #40](../devlogs/2026-12-20-pr40-main-v11-acceptance.md). [Trạng thái CI PR #40](https://github.com/CNPM-Chuyen-Sau-SE214-R11-HK1-2026/Skill--and-Labor-Market-Demand-Based-Career-Recommendation-System/pull/40/checks)

## Bàn giao PR #40

**Tiêu đề** · `feat(admin): complete UC-26, UC-27, UC-30 and UC-31`

- Bảo vệ danh mục đang được tham chiếu và các ánh xạ do nguồn quản lý. Xác minh lô LMI trước bản xem trước, giữ giao dịch upsert và audit hiện có.
- Bổ sung thống kê nghề đã lưu, chất lượng danh mục, lịch sử nhu cầu, so sánh và CSV có phạm vi, nguồn gốc rõ ràng. Audit lọc theo đối tượng và truy vết lượt thu tay.
- PR #40 nhắm vào `main`, giữ mã nguồn đã có từ PR #38 và PR #39. Phần bốn UC giữ mặc định tắt của các cờ nguồn và không thêm migration.
- Minh chứng tại `docs/development/admin-uc-acceptance.md` và [DevLog](../devlogs/2026-12-20-admin-uc-completion-acceptance.md). [API danh mục](../api/taxonomy.md) · [API LMI](../api/lmi.md) · [API audit](../api/admin-observability.md)

## Xử lý review PR #40 tại 6582b88

Kết quả bên dưới thuộc bộ sửa review 6429185662. Các ca ghi dữ liệu dùng PostgreSQL cô lập. Kiểm tra database CareerRec local chỉ đọc và cho kết quả 0 ánh xạ có lượt xuất bản hiệu lực, 0 ánh xạ bị thiếu và 0 chênh lệch snapshot.

| Mục | Sửa đổi và bằng chứng | Trạng thái |
| --- | --- | --- |
| RC-01 | POST, PUT, DELETE dùng chung khóa giao dịch của xuất bản/hoàn tác rồi khóa hàng ánh xạ. PostgreSQL kiểm tra POST chờ khi xuất bản chưa commit, ba đường ghi trả 409, bản ghi và snapshot giữ nguyên, hoàn tác xong CRUD thủ công hoạt động. | PASS |
| RC-02 | Dùng ngày lịch `Asia/Ho_Chi_Minh` cho kỳ 3/6/12/24 tháng. Kiểm thử nửa đêm, 07:00, đổi tháng/năm, kỳ trước và biên lọc dữ liệu. | PASS |
| RC-03 | Kiểm thử tám hành động kiểm duyệt, hai loại đối tượng, tùy chọn lọc và fallback mã lạ. | PASS |
| RC-04 | Controller, service và PostgreSQL kiểm tra lô hợp lệ 204, lô lỗi 400, RBAC 401/403 và dữ liệu không đổi sau xác thực. | PASS |
| RC-05 | PostgreSQL kiểm tra actor Admin, đối tượng, ID, thời gian và nội dung sự kiện thu thủ công bằng provider fixture và audit thật. | PASS |
| RC-06 | PostgreSQL kiểm tra xóa nghề và kỹ năng chưa tham chiếu trả 204 rồi GET 404. Các ca 409 vẫn chạy. | PASS |
| RC-07 | Tóm tắt và cột cập nhật dùng cùng `AuditTime` theo giờ Việt Nam, CSV giữ timestamp ISO. | PASS |
| RC-08 | Dashboard phân biệt đang tải, tải lỗi, thiếu số liệu và số 0. Ca Chromium giả lập phản hồi của API thống kê. | PASS |
| RC-09 | Gộp ba rule CSS của tên nghề trong vùng ngữ cảnh, giữ bố cục xuống dòng trên màn hình hẹp. | PASS |
| RC-10 | Đồng bộ mã 409 của API danh mục và mô tả xóa được bảo vệ trong ADM-02/ADM-03. | PASS |
| RC-11 | Mô tả `reviewed_by`/`reviewed_at` và phạm vi `admin_audit_events` hiện có. | PASS |
| UI-01 | Checkbox và nhãn “Bắt buộc” cùng hàng, nhãn kích hoạt input và phím Space đổi giá trị. | PASS |
| UI-02 | Dùng biểu tượng đồng bộ của hệ SVG hiện có. | PASS |

Xem [DevLog xử lý review](../devlogs/2026-12-20-pr40-review-6429185662.md).
## Nghiệm thu cập nhật ngày 20-12-2026

| Ca sử dụng | Bằng chứng lượt cuối | Phần còn mở |
|---|---|---|
| UC-26 | PASS · PostgreSQL CRUD, bảo vệ ánh xạ và thí điểm O*NET duyệt/xuất bản/hoàn tác 3 quan sát | Đối chiếu đủ ngữ nghĩa cho 10 nghề chưa khớp trực tiếp |
| UC-27 | PASS · API LMI, nhập lô nguyên tử và thí điểm TechJobs HCMC có đối chiếu PostgreSQL | Hủy đồng bộ, CSV import, mở rộng phạm vi mẫu thật |
| UC-30 | PASS · Bộ hồi quy KPI, lọc kỳ, thứ tự thời gian, CSV export và điểm mẫu được kiểm tra qua so sánh nghề | Nghiệm thu trực quan toàn dashboard trong bản demo sạch |
| UC-31 | PASS · PostgreSQL về audit/RBAC, rollback audit khi lô lỗi và test nhãn frontend | Theo dõi các trạng thái hủy khi có hợp đồng hủy |

## Đối chiếu phiên demo theo đặc tả 30 ca

### Checklist đóng PR #51

| Khu vực | Bằng chứng triển khai hoặc nghiệm thu | Khoảng trống cần xác minh riêng |
|---|---|---|
| UC-25 tài khoản | Chromium trên QA kiểm tra tìm kiếm, lọc vai trò, xác nhận khóa/mở, đăng nhập và phân quyền phía máy chủ; SQL đối chiếu trạng thái và audit | Chưa có màn chi tiết riêng trong baseline; thông tin hiện hiển thị trong bảng |
| UC-26 danh mục | CRUD, gán kỹ năng và ràng buộc tham chiếu có ca QA; đối chiếu 12 mã và chốt 3 nghề | Chín nghề chưa có ánh xạ tương đương rõ ràng |
| UC-27 LMI | Nhập, preview, atomic upsert, TechJobs thật và rollback có ca QA; Chromium hủy lượt TechJobs tại điểm chờ ghi, giữ 0 quan sát, chạy lại ghi 1; cron lưu qua tải lại và có đối chiếu SQL | Chưa chạy ca chờ tới giờ cron rồi khởi động lại tiến trình trong lúc đến hạn |
| UC-28 tham số | Công thức mặc định 60/30/10 được giữ; kịch bản gợi ý/so sánh có sẵn | Không tìm thấy màn hình hoặc API ghi cấu hình tham số riêng trong baseline đã kiểm tra |
| UC-29 báo cáo | Lọc, kỳ, biểu đồ, CSV và xử lý trạng thái có ca QA; đã đối chiếu mẫu HCMC tại demo; các route Admin đã kiểm tra tràn ngang tại bốn kích thước | Đối chiếu mọi chỉ số, mọi bộ lọc và chế độ xếp hạng |
| UC-30 nhật ký | V15 phân biệt thành công, hủy, từ chối và lỗi đồng bộ/xuất bản; test SQL, API và lọc trạng thái | Rà soát vòng đời thất bại của những thao tác ngoài đồng bộ/xuất bản |
| Chất lượng dữ liệu | Giữ route và liên kết danh mục | Ca chỉnh dữ liệu rồi xác minh KPI thay đổi |
| Cài đặt | Kiểm tra đăng nhập, hiện mật khẩu, liên kết cài đặt và đăng xuất. Sửa thao tác lưu tùy chọn rời rạc khi người dùng tải lại ngay | Phạm vi cài đặt là tùy chọn trình duyệt; chưa có thay đổi hồ sơ Admin trong màn hình này |
| Kiểm duyệt mở rộng | Giữ route và nghiệp vụ của thành viên khác | Kiểm thử thay đổi trạng thái trong QA với từng loại đối tượng |

UC-27 đã có biểu mẫu thêm từng dòng vào lô cùng với CSV và JSON. Lô vẫn phải
xác thực và xác nhận trước khi ghi. Bảng xem trước tra cứu tên và mã nghề sau
khi máy chủ xác thực. Nếu tra cứu nhãn lỗi, hệ thống hiển thị mã có sẵn hoặc
thông báo thiếu nhãn, đồng thời giữ kết quả xác thực.

| Ca | Bằng chứng mới | Phần chưa nghiệm thu |
|---|---|---|
| UC-25 | PASS · Đăng nhập và phân quyền Admin trên demo. Bảo toàn API tài khoản. | NOT RUN · Mọi thao tác quản lý tài khoản qua trình duyệt |
| UC-26 | PASS · CRUD và bảo vệ tham chiếu trên QA, giữ 4 quan sát O*NET được xuất bản trên demo. | BLOCKED · 10 ánh xạ nghề cần đối chiếu thêm |
| UC-27 | PASS · Nhập CSV qua preview và xác nhận trên PostgreSQL QA, lịch sử nhập, mẫu TechJobs thật đã xuất bản vào demo. | NOT RUN · Hủy chạy, lịch chỉnh qua UI và nhập một dòng độc lập |
| UC-28 | PASS · Kịch bản QA kiểm tra so sánh và các kết quả gợi ý đã lưu sau công bố và hoàn tác mẫu fixture. | NOT RUN · Toàn bộ tích hợp qua giao diện |
| UC-29 | PASS · Chờ tải, lỗi, giá trị rỗng và 0; lọc, biểu đồ, CSV và đối chiếu PostgreSQL trên QA. | NOT RUN · Mọi chỉ số với lô giữ trong demo |
| UC-30 | PASS · Truy vết nhập lô và xuất bản, lọc audit và RBAC trên QA. | NOT RUN · Audit hủy và toàn bộ thất bại giao dịch |
