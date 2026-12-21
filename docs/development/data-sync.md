# Vận hành đồng bộ dữ liệu

## Readiness và cấu hình demo

Admin phân biệt lịch đã lưu, lịch có hiệu lực, nguồn khả dụng và trạng thái bận.
Lưu lịch không bật `CAREERREC_DATA_SYNC_ENABLED` hay cờ provider. Chỉ thời điểm
chạy dự kiến từ máy chủ mới được hiển thị; thông báo lưu không xác nhận đang thu thập.
Cron thông dụng có diễn giải tiếng Việt, biểu thức gốc luôn được giữ. Cron khác vẫn
do máy chủ xác thực (Spring sáu trường, giây bằng 0); lỗi được hiển thị tại form.

Các lệnh sau chỉ dành cho môi trường demo được phép chuẩn bị mới, không chạy trên
demo đang phục vụ. Launcher có thể tạo lại container và lịch đã lưu trước đó có thể
chạy khi bật collector. Không thực thi các lệnh này trong quá trình kiểm tra UI.

```powershell
# Mặc định: tất cả collector tắt
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/start-local-demo.ps1
# Chỉ O*NET: bật cờ tổng + O*NET; TechJobs/publication/sample read vẫn tắt
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/start-local-demo.ps1 -Onet
# Cả hai collector; giữ nguyên hành vi opt-in publication/sample của -TechJobs
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/start-local-demo.ps1 -Onet -TechJobs
```

Khi chạy backend ngoài launcher, đặt `CAREERREC_DATA_SYNC_ENABLED=true` cùng
`CAREERREC_ONET_ENABLED=true` hoặc `CAREERREC_TECHJOBS_ENABLED=true` trước khi khởi động
trong môi trường được phép. Ví dụ cron môi trường: `CAREERREC_DATA_SYNC_CRON=0 0 4 * * *`.
Lịch đã lưu trong Admin được ưu tiên hơn cron môi trường. Không tự bật cờ publication.

Khắc phục nhanh:

- Lưu lịch thành công nhưng chưa có hiệu lực: xem công tắc tổng và số nguồn khả dụng;
  cờ môi trường cần được người vận hành cấu hình tại lần triển khai được phép.
- Nút Đồng bộ bị khóa: đọc lý do ngay dưới nút (đang gửi thao tác, cờ tổng tắt,
  provider tắt hoặc máy chủ đang bận). Chờ lượt đang chạy, không gửi lặp.
- Cron lỗi: dùng sáu trường, giây bằng 0, ví dụ `0 0 3 * * *`; giữ nguyên lỗi từ máy chủ.
- KPI “Đã từng xuất bản” là lịch sử quan sát, gồm cả lượt đã hoàn tác; kiểm tra trạng
  thái có hiệu lực trong lịch sử xuất bản trước khi kết luận dữ liệu đang được dùng.

## Giao diện xem trước và xuất bản

Giao diện chia thành ba thẻ gồm quy trình, dữ liệu được chọn/xem trước và lịch sử.
Stepper phản ánh lựa chọn đã xác nhận, kết quả xem trước, bằng chứng và phản hồi xuất bản thành công.
Bảng lịch sử có vùng cuộn ngang dùng bàn phím trên màn hình hẹp.
Lịch sử chia 10 lượt/trang trong tối đa 20 lượt API trả về; chỉ tải metadata của trang hiện tại.
Mở modal vẫn tải chi tiết riêng. Giới hạn này chặn số request tự động tăng theo toàn bộ danh sách.
Nguồn và phiên bản được đọc từ endpoint chi tiết từng lượt; khi tải lỗi có thao tác thử lại.
Trạng thái xuất bản, nguồn cũ và hoàn tác dựa trên phản hồi máy chủ.
Cảnh báo khi evidence lịch sử chứa O*NET nhưng metadata quan sát chỉ ra TechJobs; giữ nguyên bằng chứng đã lưu.
Nút Nguồn gốc mở hộp thoại bằng chứng và metadata. Nút Hoàn tác mở hộp thoại riêng hiển thị
số bản ghi, nguồn gốc và cảnh báo chỉnh sửa/lượt phụ thuộc trước khi gửi xác nhận tới máy chủ.
Escape đóng hộp thoại khi không có thao tác ghi đang xử lý và trả focus về nút mở.

Kiểm thử UI bằng fixture, không cần kết nối database demo:

```powershell
cd frontend
npm.cmd run build
python -X utf8 -B tests/admin-review-regressions.py
python -X utf8 -B tests/publication-ux.py --output "$env:TEMP\careerrec-publication-ui"
```

Mở **Nguồn & đồng bộ dữ liệu** trong Admin. Tất cả nguồn và công tắc tổng mặc định tắt. Đặt `CAREERREC_DATA_SYNC_ENABLED=true` và bật riêng nguồn đã xác minh trong môi trường được phép. Để lịch tự động chạy, cấu hình `CAREERREC_DATA_SYNC_CRON` theo cú pháp Spring gồm sáu trường, giờ Việt Nam. Ví dụ `0 0 4 * * *` chạy lúc 04:00. Dấu `-` tắt lịch và vẫn cho phép chạy tay khi công tắc tổng và nguồn đã bật.

- **O*NET** mặc định dùng 30.3. Đặt `CAREERREC_ONET_VERSION=31.1` để lấy ba bảng JSON chính thức. Dự phòng tùy chọn với `CAREERREC_ONET_FALLBACK_DIR` và `CAREERREC_ONET_FALLBACK_HASHES` (ba SHA-256 cách nhau bằng dấu phẩy, thứ tự `occupation_data.json`, `essential_skills.json`, `transferable_skills.json`). Tải và xác minh cả bộ ngoài ứng dụng. Nếu chạy Docker, mount chỉ đọc bộ đã xác minh và chỉ định đường dẫn trong container. Lịch sử lượt chạy ghi khi đã dùng bộ dự phòng.
- **TechJobs** cần thành phố `hcm`, `hanoi` hoặc `da-nang`, truy vấn đã đối chiếu với một ID nghề nội bộ, và tùy chọn mốc tin tham chiếu. Nếu được cấp khóa, đặt `TECHJOBS_API_KEY` qua môi trường. Mỗi lượt giới hạn ba trang khách hoặc mười trang xác thực. Lượt lấy thiếu dữ liệu không tạo quan sát.
- **Jooble** yêu cầu khóa theo quốc gia. Chưa xác minh được đăng ký và quyền dùng khóa Việt Nam cho bộ dữ liệu này. [Hướng dẫn API Jooble](https://help.jooble.org/en/support/solutions/articles/60001448238).
- **Lever** có API đọc các tin đã công bố theo doanh nghiệp. Chưa có danh sách doanh nghiệp Việt Nam và phạm vi được phép dùng để tạo một chuỗi so sánh phù hợp. [Tài liệu Lever Postings API](https://github.com/lever/postings-api).
- **ESCO** có gói tải chính thức, hiện chưa có adapter trong ứng dụng. Mã và ngữ nghĩa ESCO cần đối chiếu riêng trước khi hỗ trợ. [Trang tải ESCO](https://esco.ec.europa.eu/en/use-esco/download).
- **Cục Thống kê Việt Nam** dùng làm đối chiếu bối cảnh vĩ mô. Chỉ tiêu điều tra lao động khác số tin đăng trong một mẫu tuyển dụng IT. [Thông cáo lao động, việc làm quý III/2026](https://www.nso.gov.vn/tin-tuc-thong-ke/2026/10/thong-cao-bao-chi-ve-tinh-hinh-lao-dong-viec-lam-quy-iii-va-9-thang-nam-2026/).

Bộ đồng bộ chạy nền, khóa advisory PostgreSQL loại trừ lượt song song giữa các tiến trình và dùng giao dịch để ghi trọn lượt. Lỗi 429 giữ thời gian chờ theo `Retry-After`, lỗi mạng và 5xx có số lần thử hữu hạn. Bộ điều phối chỉ dùng dự phòng trong cùng nhóm tương thích. Hai nguồn hiện có khác loại dữ liệu, nên không dự phòng cho nhau.

Chạy kiểm tra với cơ sở dữ liệu cô lập. Bộ IT mới nhận `INGESTION_TEST_DATABASE_URL` trỏ vào `sync_isolated` trên localhost. Biến `ONET_VALIDATION_ARCHIVE` tùy chọn trỏ vào gói 30.3 tải từ nguồn chính thức để chạy kiểm tra định dạng bằng dữ liệu thật. Bộ Chromium `python frontend/tests/admin-data-sync-browser.py` dùng production build với API giả lập.

## Xuất bản có kiểm soát

Bật `CAREERREC_DATA_PUBLICATION_ENABLED` để cho phép thao tác xuất bản tay. Có thể xem trước khi công tắc tắt. Hệ thống hiện không lập lịch xuất bản. Duyệt ánh xạ nghề và kỹ năng rồi xuất bản các ánh xạ trước khi duyệt và xuất bản quan hệ. Chỉ chọn lô nhỏ và kiểm tra các xung đột trong bản xem trước.

Mẫu TechJobs còn cần `CAREERREC_DATA_SAMPLE_PUBLICATION_ENABLED=true` và `CAREERREC_DATA_VERIFIED_SAMPLE_SCOPE` bằng chính xác mã ngoài của phạm vi đã kiểm tra, gồm ID nghề, thành phố, mốc tham chiếu và truy vấn theo nghề. Người xuất bản ghi căn cứ về độ đầy đủ, định nghĩa, phạm vi và ánh xạ nghề. Công tắc đọc mẫu cho recommendation là `CAREERREC_RECOMMENDATION_SAMPLE_ENABLED`, mặc định tắt. Đóng công tắc đồng bộ dừng truy cập nguồn ngoài. Đóng công tắc đọc mẫu khôi phục cách chọn dữ liệu gợi ý thông thường. Giao diện Admin hỗ trợ hoàn tác từng lượt.

Thử nghiệm trình duyệt thực dùng `frontend/tests/admin-publication-live.py`, gói O*NET 30.3 đã tải, một file log riêng, PostgreSQL thử nghiệm cổng 15487 và production build với `VITE_API_BASE_URL=http://127.0.0.1:18087/api/v1`. Script tạo cơ sở dữ liệu thử có tên ngẫu nhiên, khởi động Spring Boot ở cổng 18087 và dừng riêng backend đó khi kết thúc. Script sử dụng O*NET thật cho thí điểm taxonomy và fixture cho kiểm tra điểm LMI.

ESCO cung cấp [bảng đối chiếu nghề với O*NET chính thức](https://esco.ec.europa.eu/en/use-esco/other-crosswalks). Bảng có cả ánh xạ rộng, hẹp và gần, nên cần chọn ánh xạ phù hợp trước khi dùng. Bảng đối chiếu nghề không xác nhận trọng số kỹ năng tương đương. Chưa bật ESCO làm nguồn dự phòng.

## Thí điểm TechJobs tại TP. Hồ Chí Minh

Đối chiếu mã nội bộ cho nghề Software Developer. Dùng truy vấn `Software Developer`, thành phố `hcm`, cửa sổ `CAREERREC_TECHJOBS_WINDOW_DAYS=7` và tên chức danh `CAREERREC_TECHJOBS_TITLE_ALIASES=full stack developer|software developer`. Chuỗi xác minh để xuất bản có cấu trúc `idNghề:thànhPhố:mốcThamChiếu:sốNgày:SHA256(tênĐãChuẩnHoá):truyVấn`. Cách an toàn là sao chép mã ngoài hiển thị ở quan sát đã đối chiếu. Mỗi nguồn và phạm vi giữ chuỗi riêng. Mẫu đại diện cho tin IT đang mở trong tập kết quả của nguồn, với khung thời gian và chức danh đã xác minh. Mốc tham chiếu trong kiểm thử là tham số thí điểm.

Để kiểm thử live, dùng lệnh trình duyệt ở trên với tham số thứ ba `--techjobs`; script gọi API TechJobs công khai trong hạn mức khách và không lưu dữ liệu tin riêng lẻ. Không đặt lại lịch hoặc cờ hoạt động của hệ thống đang phục vụ. Chỉ bật cờ thí điểm trong môi trường được phép.

Phiên bản V10 giữ nguồn gốc bản ghi và ảnh trước cập nhật. Để hoàn tác trọng số do nguồn quản lý, hoàn tác từ phiên bản mới nhất. Nếu có xung đột với chỉnh sửa thủ công hoặc ánh xạ hiện có, xem lại dữ liệu và giữ bản ghi hiện hành. Migration nâng cấp giữ mẫu có cờ nguồn đã biết, còn dữ liệu lịch sử chưa có bằng chứng phân loại tiếp tục hiển thị là dữ liệu có sẵn.

## Đối chiếu danh mục V3 và chuẩn bị dữ liệu trình diễn

Đã đối chiếu theo bảng `Occupation Data.txt` của [O*NET 30.3](https://www.onetcenter.org/dl_files/database/db_30_3_text.zip).
Mã `SOC-*` do CareerRec seed là mã nội bộ. Bảng dưới đây ghi kết quả so sánh phần mã
và tên, chưa cấp quyền tự động duyệt cho bất kỳ bản ghi nào.

| Nghề nội bộ | Kết quả đối chiếu |
|---|---|
| Software Developer, 15-1252 | Khớp trực tiếp với Software Developers, 15-1252.00 |
| Data Scientist, 15-2051 | Khớp trực tiếp với Data Scientists, 15-2051.00 |
| Frontend Engineer, 15-1253 | Mã khớp nghề kiểm thử phần mềm, cần đối chiếu lại |
| Backend Engineer, 15-1254 | Mã khớp Web Developers, cần đối chiếu phạm vi công việc |
| Fullstack Developer, 15-1255 | Mã khớp nghề thiết kế giao diện và thiết kế trò chơi, cần đối chiếu lại |
| QA / Automation Test Engineer, 15-1251 | Mã khớp Computer Programmers, cần đối chiếu lại |
| Mobile Developer, DevOps, Cloud Architect, Security Engineer, Data Engineer, AI/ML Engineer | Phần mã V3 không có mục tương ứng trực tiếp trong gói 30.3. Giữ chờ duyệt |

V3/V4 là dữ liệu seed trình diễn, kể cả các điểm nhu cầu và giá trị lương seed.
Chỉ gắn nguồn ngoài khi có bản ghi nguồn và bằng chứng xuất bản. Dữ liệu nhập thủ công
giữ nguồn thủ công. Dữ liệu cũ thiếu nguồn giữ nhãn dữ liệu có sẵn. Các mục lương,
tăng trưởng và cạnh tranh thiếu bằng chứng tiếp tục để trống.

Để chuẩn bị một lô trình diễn, tải gói đúng phiên bản từ O*NET, bật đồng bộ thủ công
trên PostgreSQL QA cô lập, lọc theo mã nghề đã đối chiếu rồi duyệt và xuất bản ánh xạ
nghề/kỹ năng trước khi duyệt quan hệ. Bản xem trước cho biết xung đột và lô phải có
bằng chứng. Trọng số quan hệ dùng importance hợp lệ trong khoảng 1–5 chia cho 5
và làm tròn tới hai chữ số thập phân. Kỹ năng bổ sung được ghi là tùy chọn.

Điểm nhu cầu thí điểm dùng `100 × số tin khớp / (số tin khớp + mốc tham chiếu)`.
Mốc phải dương và có bằng chứng riêng cho phạm vi. Mốc 6 trong script chỉ phục vụ
kiểm thử. Khi thiếu mốc đã thẩm định, không suy diễn điểm thị trường cho khu vực mới.

Để tái hiện thí điểm PostgreSQL/Chromium hiện có trên Windows, dùng PostgreSQL riêng
cổng 15487 với user kiểm thử `sync_test`, build frontend và chạy:

```powershell
$env:CAREERREC_PUBLICATION_TEST_PORT = '18088'
$env:VITE_API_BASE_URL = 'http://127.0.0.1:18088/api/v1'
Push-Location frontend
npm run build
Pop-Location
python frontend/tests/admin-publication-live.py <onet-30-3-zip> <local-log-path> --techjobs
```

Đặt `PGPASSWORD` của PostgreSQL kiểm thử trong phiên terminal. Bỏ `--techjobs` để
dùng fixture LMI khi nguồn ngoài không khả dụng. Script tạo một DB thử nghiệm riêng.
Khi thí điểm thủ công, hoàn tác từ lịch sử xuất bản theo thứ tự mới nhất trước.

### Giữ dữ liệu đã xuất bản trong demo

Khởi động Compose demo với `-VerifiedData` hoặc `-TechJobs` theo README. Script
`scripts/publish-demo-onet.py` chỉ ghi vào dự án `careerrec-local-demo` sau khi đối
chiếu project, profile, cổng, DB và SHA-256 gói. Lô nhỏ chỉ chứa hai nghề có mã
và nghĩa khớp trực tiếp. Lượt chạy thứ hai đối chiếu nội dung và ánh xạ đang có.
Mâu thuẫn, dữ liệu bị từ chối và preview không hợp lệ làm dừng lượt xử lý.

Khi thêm `--techjobs`, script gọi bộ thu hiện có và chỉ công bố quan sát đủ dữ
liệu thuộc phạm vi thí điểm đã cấu hình. Chỉ số đã công bố còn trong DB khi
nguồn lỗi. Ứng dụng tiếp tục áp dụng quy tắc suy giảm theo tuổi quan sát.
Dùng DB QA khác khi thử hoàn tác.

### Lịch qua Admin và hủy lượt

Trong **Nguồn & đồng bộ dữ liệu**, nhập cron sáu trường với giây bằng `0`
(ví dụ `0 0 3 * * *`), chọn **Bật lịch tự động** rồi lưu. Lịch tính theo
`Asia/Ho_Chi_Minh` và tồn tại sau khi khởi động lại. Khi chưa lưu lịch Admin,
hệ thống dùng cron môi trường hiện có (mặc định tắt). Công tắc môi trường vẫn
là điều kiện chạy. Mỗi mốc chỉ được một tiến trình nhận. Mốc đã qua được gộp
thành tối đa một lượt; khi đang có đồng bộ, không xếp chồng lượt tự động.

Nút **Hủy lượt** nhận yêu cầu nếu lượt còn `RUNNING`. Khi đang đợi nguồn trả
lời, trạng thái là `CANCEL_REQUESTED`. Hủy được kiểm tra trước và trong ghi lô,
và lần cập nhật có điều kiện cuối cùng quyết định giữa commit và rollback.
Lượt đã hoàn tất trả 409 khi hủy. Khóa chạy được thả khi worker kết thúc.
Lịch sử lưu actor hủy và chỉ chốt `CANCELLED` sau khi không còn giao dịch ghi.

### Đối chiếu bổ sung O*NET 30.3

Nguồn là bảng Occupation Data và Essential Skills trong gói 30.3 ghim SHA-256.
Mã bên trái là mã nội bộ, không dùng như mã nếu chưa đối chiếu nghĩa.

| Mã CareerRec | Nghề | Kết quả |
|---|---|---|
| SOC-15-1252 | Software Developer | Khớp 15-1252.00 Software Developers |
| SOC-15-1253 | Frontend Engineer | 15-1254.00 Web Developers có giao thoa; chưa đủ bằng chứng tương đương |
| SOC-15-1254 | Backend Engineer | 15-1252.00 có phạm vi rộng hơn; giữ riêng |
| SOC-15-1255 | Fullstack Developer | 15-1254.00 có giao thoa; mã trùng 15-1255.00 là nghề thiết kế giao diện |
| SOC-15-1256 | Mobile Application Developer | 15-1252.00 rộng hơn; không có mã chuyên biệt tương đương trong gói |
| SOC-15-1251 | QA / Automation Test Engineer | Khớp nhiệm vụ thiết kế và thực thi kiểm thử của 15-1253.00 Software Quality Assurance Analysts and Testers |
| SOC-15-1257 | DevOps Engineer | Giao thoa cả 15-1244.00 và 15-1252.00; không chốt một mã |
| SOC-15-1258 | Cloud Solutions Architect | 15-1241.00 chỉ bao phủ phần kiến trúc mạng; chưa đủ căn cứ |
| SOC-15-1259 | Security Engineer | 15-1212.00 tập trung phân tích/an toàn; chưa đủ căn cứ tương đương công việc kỹ sư |
| SOC-15-2051 | Data Scientist | Khớp 15-2051.00 Data Scientists |
| SOC-15-2052 | Data Engineer | 15-1243.00/15-1243.01 chỉ bao phủ một phần kiến trúc/kho dữ liệu |
| SOC-15-1260 | AI/ML Engineer | 15-1221.00 thiên về nghiên cứu; chưa đủ bằng chứng tương đương |

Reading Comprehension cho QA dùng điểm IM 4,00 của `15-1253.00:2.A.1.a`,
chuẩn hóa thành 0,80 và lưu dạng tùy chọn. Liên kết phần mềm hiện có giữ 0,70.
Bootstrap không sửa trọng số hay ID kỹ năng kỹ thuật đã tồn tại.

Thăm dò TechJobs ngày 20-12-2026 dùng cửa sổ 7 ngày, giới hạn 10 và định dạng
chi tiết. Mọi tổng đều nằm trong một trang; số mã khác nhau bằng số tin nhận.

| Truy vấn | HCMC | Hà Nội | Đà Nẵng |
|---|---|---|---|
| Software Developer | Phạm vi demo đã nghiệm thu, 3/5 tin qua đối chiếu | 2/2 tin đúng thành phố, chưa thẩm định mốc | 0 tin, không dựng quan sát |
| Data Scientist | 2/2 tin đúng thành phố | 1/1 tin đúng thành phố | 0 tin |
| QA Engineer | 3/3 tin đúng thành phố | 1/2 tin đúng thành phố, loại lô | 0 tin |

Đây là thống kê phản hồi truy vấn và độ đầy đủ địa lý. Chưa xác minh danh sách
chức danh và mốc tham chiếu riêng cho các phạm vi mới nên chưa tính hoặc xuất
bản thêm điểm nhu cầu. Mốc 6 của mẫu Software Developer HCMC vẫn là mốc thí điểm.
