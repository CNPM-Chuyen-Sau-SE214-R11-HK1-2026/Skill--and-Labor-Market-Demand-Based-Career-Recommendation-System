# Nguồn và đồng bộ dữ liệu quản trị

## Hợp đồng

Các endpoint dưới `/api/v1/admin/data-sync` yêu cầu `ROLE_ADMIN`.

| Thao tác | Hợp đồng |
|---|---|
| `GET /` | Trạng thái bật, cờ bận, lịch cron, lần chạy kế tiếp, nguồn và 20 lượt gần nhất. |
| `POST /runs` | Gửi `{"provider":"ONET"}` hoặc `{"provider":"TECHJOBS"}`. Dùng `{}` để yêu cầu các nguồn đang bật. HTTP 202 báo đã tiếp nhận tác vụ, xem lịch sử để biết kết quả. HTTP 409 khi không có nguồn khả dụng hoặc tiến trình tại máy chủ đang bận. |
| `GET /observations` | Lọc `status=PENDING\|APPROVED\|REJECTED`. Tối đa 50 bản ghi, giảm dần theo ID. Dùng ID cuối làm `before` cho trang tiếp theo. |
| `GET /observations/page` | Trả `{items, nextBefore}` cho tối đa 50 kết quả. `status` mặc định `PENDING`. `provider` và `kind` tùy chọn. `q` dài tối đa 120 ký tự, tìm theo chuỗi con trong mã/ID quan sát, mã trong payload, tên nguồn, truy vấn mẫu, tên đối chiếu và mã/tên danh mục đã ánh xạ. Áp dụng bộ lọc trước khi phân trang. Mỗi mục có `source_name` và tên/mã nghề, kỹ năng nội bộ khi ID đã ánh xạ còn tồn tại. |
| `GET /observations/summary` | Tổng hợp toàn hệ thống `total`, `pending`, `approved`, `rejected`, `published` độc lập với trang đang xem. `published` đếm quan sát có bản ghi xuất bản. Xung đột preview không được lưu nên không hiển thị như số tổng toàn cục. |
| `POST /observations/{id}/review` | Gửi `approved` và ID nghề hoặc kỹ năng nội bộ theo loại bản ghi. HTTP 204 khi cập nhật, HTTP 409 khi thiếu ánh xạ hợp lệ hoặc bản ghi đã được duyệt. |
| `POST /observations/bulk-approve` | Gửi `{"ids":[…]}`. Chỉ duyệt lô O*NET có các ánh xạ mã ngoài đã xuất bản. Nếu một dòng thiếu ánh xạ, cả lô bị từ chối. |
| `POST /publications/preview` | Gửi `{"ids":[…]}` để xem mục tiêu, giá trị và lý do theo từng quan sát. Tối đa 50 ID khác nhau. Trả mã xem trước và số thêm, cập nhật, giữ nguyên, xung đột, từ chối. Bước này chỉ đọc. |
| `POST /publications` | Gửi `ids`, `token` từ bản xem trước và `evidence` ghi căn cứ đối chiếu. Máy chủ kiểm tra lại trong giao dịch và trả `id` lượt xuất bản. |
| `GET /publications`, `GET /publications/{id}/items` | Lịch sử và truy xuất nguồn, phiên bản, khóa ngoài, ngày quan sát và ID đích. |
| `POST /publications/{id}/rollback` | Hoàn tác dòng mới hoặc khôi phục giá trị trước khi cập nhật. HTTP 409 nếu đích đã được sửa hoặc còn lượt hay ánh xạ phụ thuộc. Hoàn tác phiên bản mới trước. |

Với `GET /observations/page`, giữ nguyên các bộ lọc khi gửi `before=nextBefore`. `nextBefore=null` là trang cuối, kể cả khi trang đó đủ 50 dòng. Bỏ `before` khi đổi bộ lọc. Tìm kiếm chuẩn hóa Unicode NFC, không phân biệt hoa/thường theo ICU và giữ phân biệt dấu. Giao diện chọn quan sát theo từng trang, bỏ lựa chọn khi đổi bộ lọc hoặc chuyển trang. Bản xem trước chỉ có hiệu lực với lượt lựa chọn hiện tại. Endpoint `GET /observations` vẫn trả mảng như trước.

Bản ghi lưu nguồn, URL, khóa ngoài, phiên bản hoặc ngày lấy mẫu, kỳ quan sát gốc khi có, ánh xạ nội bộ, lượt thu thập và quyết định duyệt. Lịch sử lưu người yêu cầu, kết quả và số bản ghi mới, trùng, xung đột. Mỗi quyết định duyệt lưu người thực hiện và thời điểm. Phiên bản bất biến, nên lượt chạy không sửa bản ghi cũ. Khóa duy nhất chống ghi lại cùng phiên bản. Các lượt lỗi giữ nguyên dữ liệu đã duyệt.

## Phương pháp và phạm vi

- O*NET® 30.3, Bộ Lao động Hoa Kỳ, Employment and Training Administration (USDOL/ETA), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). CareerRec chọn các dòng mức quan trọng `IM`, bỏ dòng khuyến nghị ẩn hoặc đánh dấu không liên quan, chuyển sang cấu trúc lưu trữ riêng. [Điều khoản cơ sở dữ liệu O*NET](https://www.onetcenter.org/license_db.html).
- Khóa O*NET-SOC và mã phần tử được giữ riêng. Quản trị viên xác nhận ánh xạ bằng ID nội bộ. Ánh xạ đã duyệt trước đó chỉ được điền làm gợi ý khi có bản ghi mới tương ứng. Mức quan trọng nguồn 1–5 được giữ nguyên.
- TechJobs.vn cung cấp các tin IT đang mở trong phạm vi một truy vấn, thành phố và nghề được cấu hình. Chỉ tiếp nhận tổng đếm khi tập kết quả hoàn chỉnh, mã tin duy nhất và tổng ổn định giữa các trang. Phản hồi bị giới hạn, bất thường hoặc rỗng khiến lượt thu thập thất bại. Không lưu nội dung hoặc danh sách tin. [Tài liệu API và điều khoản TechJobs.vn](https://techjobs.vn/developers).
- Điểm mẫu là `100 × số tin / (số tin + mốc tham chiếu)` khi đã cấu hình mốc dương. Điểm 50 có nghĩa là số tin bằng mốc tham chiếu. Khi thiếu mốc, điểm là `null`. Chỉ tính tăng trưởng khi duyệt và mẫu đã duyệt của cửa sổ ngay trước có cùng nguồn, nghề, truy vấn, thành phố, mốc tham chiếu, độ dài cửa sổ và số tin khác 0. Không suy ra mức lương, mức cạnh tranh hoặc chỉ số toàn quốc.
- Duyệt và xuất bản là hai thao tác riêng. Nghề và kỹ năng được xuất bản dưới dạng ánh xạ nguồn tới bản ghi hiện hữu, giữ tên, mô tả và ID nội bộ. Quan hệ mới chỉ được thêm khi cả hai ánh xạ đã hoạt động. Mức quan trọng O*NET chia 5 và làm tròn hai chữ số để ra trọng số bổ trợ. Cờ bắt buộc luôn tắt vì mức quan trọng không chứng minh kỹ năng bắt buộc.
- Một phiên bản O*NET mới hơn có thể cập nhật trọng số của liên kết do cùng mã nguồn sở hữu. ID liên kết, đích ánh xạ và cờ bắt buộc được giữ nguyên. Nếu dữ liệu hiện tại lệch ảnh chụp của lần xuất bản đang hiệu lực, bản xem trước trả xung đột. Gửi lại cùng mã xem trước trả ID đang hoạt động. Xuất bản và hoàn tác diễn ra trong giao dịch và được ghi audit Admin.
- Mẫu LMI đủ điều kiện lưu ở chuỗi `TECHJOBS_<vùng>`, có khóa quan sát nguồn. Khu vực nhập LMI thủ công giữ nguyên, riêng tiền tố này dành cho xuất bản. Gợi ý chỉ xét mẫu khi công tắc đọc mẫu bật và vùng ưu tiên khớp chính xác. Chỉ số thủ công cùng vùng được ưu tiên, sau đó mới đến mẫu và chỉ số không phải mẫu theo thứ tự hiện hành. Công thức vẫn là 60/30/10.

## Phiên bản và nguồn gốc

- Giao diện hiện gắn nhãn TechJobs.vn cho `origin=SAMPLE` vì chuỗi tuyển dụng mẫu duy nhất được xuất bản dùng tiền tố `TECHJOBS_`. `marketEvidence` hiện chưa có trường tên nhà cung cấp. Khi bổ sung một nguồn mẫu khác, cần đưa tên nguồn đã xác minh vào hợp đồng trước khi hiển thị chung.

- O*NET 31.1 có bộ đọc JSON cho danh mục nghề, kỹ năng thiết yếu và kỹ năng chuyển đổi. Khi tải lỗi, có thể đọc trọn bộ dự phòng đúng bản phát hành, kiểm tra SHA-256 từng tệp và ghi rõ trong lịch sử lượt chạy.
- Quan sát TechJobs lưu phạm vi truy vấn, thành phố, khoảng ngày, tên chức danh đã đối chiếu, tổng tin nguồn và mã kiểm tra của tập ID đã đếm. Chỉ tin khớp chức danh mới tính vào mẫu. Tăng trưởng chỉ tính giữa hai cửa sổ cùng cấu hình liền kề và không chồng lấn. Mẫu quá hai ngày theo giờ Việt Nam không đủ điều kiện xuất bản mới hoặc dùng để chấm điểm gợi ý.
- API gợi ý, so sánh nghề, lịch sử LMI theo nghề và danh sách LMI Admin bổ sung `marketEvidence` gồm `origin`, `status`, `region`, `observationDate`, `windowDays` và `fallbackRegion`. Nguồn có thể là `LEGACY`, `MANUAL`, `SAMPLE` hoặc `NONE`. Trạng thái có thể là `AVAILABLE`, `STALE` hoặc `UNAVAILABLE`. Mọi trường dữ liệu hiện có giữ nguyên. `fallbackRegion` mô tả khu vực thực tế dùng để tính điểm khi khác khu vực ưu tiên, không biểu thị việc chuyển provider.

### Từ chối quan sát theo lô

`POST /observations/bulk-reject` yêu cầu quyền Admin và nhận `{"ids":[1,2]}`
với 1–50 ID duy nhất. Phản hồi chứa trường `rejected` bằng số quan sát đã từ chối.
Nếu một ID không còn chờ duyệt hoặc không tồn tại, phản hồi 409 và toàn bộ lô
được hoàn tác. Mỗi quyết định thành công ghi actor, thời điểm và ID quan sát
trong audit, cùng giao dịch với cập nhật trạng thái.

### Lịch và hủy lượt đồng bộ

- `POST /schedule` nhận `{"enabled":true,"expression":"0 0 3 * * *"}`.
  Trả cấu hình và mốc UTC tiếp theo. Múi giờ nghiệp vụ là Việt Nam. Cron
  không hợp lệ trả 400. Cấu hình tồn tại sau khởi động lại.
- `POST /runs/{id}/cancel` trả 202 khi chuyển từ `RUNNING` sang
  `CANCEL_REQUESTED`, hoặc 409 nếu lượt không còn hủy được. Worker chốt
  `CANCELLED` sau rollback; không ghi thành công nếu yêu cầu hủy thắng.
- Các thao tác trên chỉ dành cho Admin. Audit ghi kết quả `SUCCESS`, `FAILED`,
  `REJECTED` hay `CANCELLED` và không đưa payload hay thông tin xác thực vào nội dung.
