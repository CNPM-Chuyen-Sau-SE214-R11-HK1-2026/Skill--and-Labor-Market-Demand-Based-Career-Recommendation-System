# Nguồn và đồng bộ dữ liệu quản trị

## Hợp đồng

Các endpoint dưới `/api/v1/admin/data-sync` yêu cầu `ROLE_ADMIN`.

| Thao tác | Hợp đồng |
|---|---|
| `GET /` | Trạng thái bật, cờ bận, lịch cron, lần chạy kế tiếp, nguồn và 20 lượt gần nhất. |
| `POST /runs` | Gửi `{"provider":"ONET"}` hoặc `{"provider":"TECHJOBS"}`. Dùng `{}` để yêu cầu các nguồn đang bật. HTTP 202 báo đã tiếp nhận tác vụ, xem lịch sử để biết kết quả. HTTP 409 khi không có nguồn khả dụng hoặc tiến trình tại máy chủ đang bận. |
| `GET /observations` | Lọc `status=PENDING\|APPROVED\|REJECTED`. Tối đa 50 bản ghi, giảm dần theo ID. Dùng ID cuối làm `before` cho trang tiếp theo. |
| `POST /observations/{id}/review` | Gửi `approved` và ID nghề hoặc kỹ năng nội bộ theo loại bản ghi. HTTP 204 khi cập nhật, HTTP 409 khi thiếu ánh xạ hợp lệ hoặc bản ghi đã được duyệt. |

Bản ghi lưu nguồn, URL, khóa ngoài, phiên bản hoặc ngày lấy mẫu, kỳ quan sát gốc khi có, ánh xạ nội bộ, lượt thu thập và quyết định duyệt. Lịch sử lưu người yêu cầu, kết quả và số bản ghi mới, trùng, xung đột. Mỗi quyết định duyệt lưu người thực hiện và thời điểm. Phiên bản bất biến, nên lượt chạy không sửa bản ghi cũ. Khóa duy nhất chống ghi lại cùng phiên bản. Các lượt lỗi giữ nguyên dữ liệu đã duyệt.

## Phương pháp và phạm vi

- O*NET® 30.3, Bộ Lao động Hoa Kỳ, Employment and Training Administration (USDOL/ETA), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). CareerRec chọn các dòng mức quan trọng `IM`, bỏ dòng khuyến nghị ẩn hoặc đánh dấu không liên quan, chuyển sang cấu trúc lưu trữ riêng. [Điều khoản cơ sở dữ liệu O*NET](https://www.onetcenter.org/license_db.html).
- Khóa O*NET-SOC và mã phần tử được giữ riêng. Quản trị viên xác nhận ánh xạ bằng ID nội bộ. Ánh xạ đã duyệt trước đó chỉ được điền làm gợi ý khi có bản ghi mới tương ứng. Mức quan trọng nguồn 1–5 được giữ nguyên.
- TechJobs.vn cung cấp các tin IT đang mở trong phạm vi một truy vấn, thành phố và nghề được cấu hình. Chỉ tiếp nhận tổng đếm khi tập kết quả hoàn chỉnh, mã tin duy nhất và tổng ổn định giữa các trang. Phản hồi bị giới hạn, bất thường hoặc rỗng khiến lượt thu thập thất bại. Không lưu nội dung hoặc danh sách tin. [Tài liệu API và điều khoản TechJobs.vn](https://techjobs.vn/developers).
- Điểm mẫu là `100 × số tin / (số tin + mốc tham chiếu)` khi đã cấu hình mốc dương. Điểm 50 có nghĩa là số tin bằng mốc tham chiếu. Khi thiếu mốc, điểm là `null`. Chỉ tính tăng trưởng khi duyệt và mẫu ngày trước đã duyệt có cùng nguồn, nghề, truy vấn, thành phố, mốc tham chiếu và số tin khác 0. Không suy ra mức lương, mức cạnh tranh hoặc chỉ số toàn quốc.
- Bản đã duyệt có thể tra cứu trên trang Admin như một bộ dữ liệu tham chiếu riêng. Luồng gợi ý, danh mục và bảng LMI đang phục vụ ứng dụng tiếp tục dùng dữ liệu hiện hữu.
