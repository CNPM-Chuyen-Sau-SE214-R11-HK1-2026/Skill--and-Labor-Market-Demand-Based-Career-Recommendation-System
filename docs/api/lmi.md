# Đặc tả Hợp đồng REST API Phân hệ Dữ liệu Thị trường Lao động LMI (`/api/v1/admin/lmi`)

Import manual/CSV/JSON chuẩn hóa tên Việt tương đương thành `NATIONAL`, `HCMC`,
`HANOI`, `DANANG` trước xác thực và upsert (ví dụ “Đà Nẵng” → `DANANG`).
Vùng tùy chỉnh giữ quy tắc trim/uppercase hiện có; tiền tố vùng mẫu vẫn bị từ chối.
Không viết lại dữ liệu đã lưu hoặc thay đổi chính sách chọn vùng recommendation.
Liên kết từ nghề mới chỉ điền sẵn mã nghề trong biểu mẫu manual, không thay JSON/tệp
hiện tại và không tự ghi dữ liệu. Người dùng vẫn kiểm tra preview và xác nhận nhập.

Kiểm tra PR57 bằng `node frontend/scripts/test-w4-t5.cjs` (compile strict và đặt
`W4_MODEL_PATH` tự động); test trực tiếp `node --test frontend/tests/w4-t5-model.test.cjs`
cũng nạp model nguồn trong bộ nhớ khi không có biến này, giữ nguyên các assertions.
`frontend/tests/pr57-fullstack-qa.py` chỉ dành cho container PostgreSQL QA riêng tên
`qa-pr57-20261221`, database `qa_pr57`, cổng 15497 và backend QA 18097. Script khởi động
backend riêng, tắt collector/publication, tạo dữ liệu QA mới mỗi lần chạy và dừng backend
khi kết thúc; không dùng hoặc reset database demo. Frontend acceptance cần build với
`VITE_API_BASE_URL=http://127.0.0.1:18097/api/v1`; UI QA phục vụ ở 18997.

* **Phiên bản:** 1.0.0 (Tuần 3 — `W3-T3`)
* **Chủ sở hữu hợp đồng (Owner):** Huỳnh Long Bảo Khanh (`W3-T3`)
* **Giao thức:** HTTPS / RESTful JSON
* **Đường dẫn cơ sở (Base URL):** `/api/v1`
* **Chuẩn định dạng:** JSON (`Content-Type: application/json; charset=utf-8`), khóa `camelCase`
* **Xác thực & Phân quyền:** Yêu cầu JWT Bearer Token với vai trò **`ROLE_ADMIN`** (`@PreAuthorize("hasRole('ADMIN')")`)

---

## 1. Quy tắc Phân quyền & Toàn vẹn Dữ liệu

### Lịch sử nhu cầu trên Dashboard quản trị

Dashboard đọc danh sách vùng từ `GET /api/v1/occupations/{id}/lmi-regions` và lịch sử từng cặp nghề/vùng từ `GET /api/v1/occupations/{id}/lmi-history?region=…`. Bộ lọc ngày xử lý trên phản hồi đầy đủ của từng chuỗi. Chuỗi toàn quốc và chuỗi địa phương được hiển thị riêng.

- Bốn chỉ số lấy trực tiếp từ phản hồi lịch sử. Bảng và CSV giữ giá trị thiếu dưới dạng ô trống hoặc nhãn “Chưa có”, tùy định dạng.
- So sánh kỳ dùng hai khoảng liền nhau có cùng số ngày, gồm cả ngày đầu và cuối. Biểu đồ căn theo số ngày kể từ đầu kỳ. Ngày hiển thị khi xem chi tiết và trong CSV là ngày quan sát gốc.
- Độ phủ theo tháng đếm số tháng có ít nhất một điểm nhu cầu chia cho số tháng lịch mà khoảng lọc đi qua. Đường nối ngắt khi chỉ số bị thiếu hoặc hai quan sát cách nhau hơn một tháng lịch. API không công bố lịch phát hành chi tiết hơn cho từng nguồn.
- KPI dùng quan sát hợp lệ gần nhất của từng chỉ số. Phần trăm thay đổi tin tuyển dụng được bỏ qua khi quan sát trước bằng 0 hoặc thiếu. Trường tăng trưởng lưu trữ được hiển thị riêng.

* Endpoint quản trị `/api/v1/admin/lmi/**` từ chối mọi yêu cầu chưa đăng nhập (`401 Unauthorized`) và mọi tài khoản không có vai trò `ROLE_ADMIN` (`403 Forbidden`).

### Đọc dữ liệu thị trường toàn hệ thống

| Endpoint | Kết quả |
|---|---|
| `GET /api/v1/admin/lmi/records` | `PageResponse` của các bản ghi đã lưu. `query` tìm chuỗi trong tên hoặc mã nghề, không phân biệt hoa thường. `region` là mã vùng khớp chính xác sau khi chuẩn hóa, `snapshotDate` là ngày thống kê chính xác (`YYYY-MM-DD`). Mỗi bộ lọc đều có thể bỏ trống. `page` tính từ 0, `size` mặc định 20 và trong khoảng 1–100. Sắp xếp ngày thống kê giảm dần, rồi ID giảm dần. |
| `GET /api/v1/admin/lmi/regions` | Danh sách mã vùng hiện có trong toàn bộ LMI. |
| `GET /api/v1/admin/lmi/ranking?region=HANOI&snapshotDate=2026-12-01` | Tối đa 10 bản ghi cùng vùng và ngày, sắp theo điểm nhu cầu giảm dần, mã nghề và ID tăng dần khi bằng điểm. Hai tham số đều bắt buộc. Trả mảng rỗng nếu không có dữ liệu phù hợp. |

Mỗi bản ghi trả ID, ID/mã/tên nghề, vùng, ngày thống kê, điểm nhu cầu thang 0–100, số tin tuyển dụng tính theo tin, tăng trưởng phần trăm, chỉ số cạnh tranh và thời gian cập nhật. Giữ nguyên giá trị 0 và `null` trong dữ liệu. Tham số sai định dạng hoặc không hợp lệ trả HTTP 400. Các API đọc không thay đổi bản ghi hay phát sinh audit.
* Cơ chế **Upsert theo khóa tự nhiên** `(occupation_id, region, snapshot_date)` trên bảng `market_demand_indicators` (`uq_market_demand_occ_region_date`). Nếu bản ghi theo bộ ba khóa này đã tồn tại thì cập nhật các chỉ số; nếu chưa có thì chèn mới.
* Toàn bộ lô nạp chạy trong **một transaction nguyên tử (`@Transactional`)**: nếu bất kỳ phần tử nào sai định dạng, ngoài miền giá trị hoặc trỏ tới nghề nghiệp không tồn tại, toàn bộ lô được rollback và trả về `400 Bad Request` (`ErrorResponse`).

---

## 2. Danh mục Endpoint Chi tiết

`POST /api/v1/admin/lmi/validate` nhận cùng lô JSON như `/import`, xác minh giá trị, mã nghề và ID nghề trong giao dịch chỉ đọc. Trả `204` nếu hợp lệ hoặc lỗi theo cùng quy tắc kiểm tra của `/import`. Giao diện dùng kết quả này trước khi mở bản xem trước. `/import` kiểm tra lại toàn bộ lô trước khi ghi. Hai thao tác từ chối trường ngoài hợp đồng, kể cả trường lương chưa có định nghĩa trong dữ liệu LMI.

### 2.1. `POST /api/v1/admin/lmi/import`

Header tùy chọn `Idempotency-Key: <UUID>` xác định một thao tác nhập cho Admin hiện tại.
Admin UI tạo khóa khi xác thực preview, giữ khóa khi thử lại cùng payload và tiêu thụ preview sau thành công.
Khóa giao dịch PostgreSQL tuần tự hóa các yêu cầu đồng thời. Payload, kết quả, cập nhật nghiệp vụ và audit
cùng commit; lỗi rollback toàn bộ. Phát lại cùng khóa/payload trả nguyên kết quả đã lưu, gồm timestamp,
không thêm audit. Dùng lại khóa với payload khác trả `409 LMI_OPERATION_MISMATCH`.
Lần nhập chủ động tiếp theo dùng khóa mới và có thể cập nhật cùng natural key.
Client cũ không gửi header vẫn dùng hợp đồng upsert cũ và không có bảo đảm replay theo thao tác.

Bổ sung bộ lọc server cho `GET /records`:
`origin=LEGACY|MANUAL|SAMPLE|SYNTHETIC`,
`verification=PUBLISHED_SAMPLE|UNVERIFIED`; rỗng nghĩa là không lọc.
Sai mã trả 400. PUBLISHED_SAMPLE chỉ mô tả mẫu đã xuất bản, không chứng nhận thống kê chính thức.
`GET /records/{id}/provenance` dành riêng Admin trả metadata nguồn, mẫu, thời điểm thu thập và bằng chứng
publication khi có. Metadata thiếu là null; ID không tồn tại trả 404.

V18 đánh dấu SYNTHETIC cho seed V4 chỉ khi khớp toàn bộ giá trị và chưa sửa timestamp.
LEGACY còn lại giữ nghĩa chưa đủ bằng chứng. MANUAL mô tả phương thức nhập, không xác minh nguồn gốc.
SAMPLE là chuỗi TechJobs tách vùng `TECHJOBS_*`, có giới hạn mẫu và mốc chuẩn hóa thí điểm.
* **Mã thao tác (Operation ID):** `importMarketData`
* **Mô tả:** Nạp theo lô (batch upsert) chỉ số nhu cầu thị trường lao động LMI theo nghề nghiệp, khu vực và kỳ thống kê.
* **Quyền truy cập:** `ROLE_ADMIN`
* **Header:** `Authorization: Bearer <JWT_ACCESS_TOKEN>`

#### Request Body (`LmiImportRequest`)
```json
{
  "items": [
    {
      "occupationId": 1,
      "occupationCode": "SOC-15-1252",
      "region": "HCMC",
      "demandScore": 88.50,
      "growthRatePct": 12.40,
      "openJobPostingsCount": 1250,
      "competitiveIndex": 2.80,
      "snapshotDate": "2026-11-01"
    }
  ]
}
```

#### Đặc tả các trường trong `items[]` (`LmiBatchItemDto`)
* Giới hạn kích thước lô: `1` đến `500` bản ghi cho mỗi yêu cầu.

| Trường | Kiểu JSON | Bắt buộc | Quy tắc kiểm tra & Mặc định |
| :--- | :--- | :---: | :--- |
| `occupationId` | `Integer` (Long) | Có điều kiện | Số nguyên dương (`> 0`, không nhận số thập phân). Bắt buộc cung cấp ít nhất `occupationId` hoặc `occupationCode`. Nếu truyền cả hai thì phải trỏ tới cùng một nghề nghiệp. |
| `occupationCode` | `String` | Có điều kiện | Tối đa `50` ký tự, khớp `occupations.code` (vd: `"SOC-15-1252"`). |
| `region` | `String` | Tùy chọn | Tối đa `50` ký tự (vd: `"NATIONAL"`, `"HCMC"`, `"HANOI"`, `"DANANG"`). Mặc định `"NATIONAL"` nếu bỏ trống; tự động trim và chuyển chữ hoa. |
| `demandScore` | `Number` | Bắt buộc | Thập phân `NUMERIC(5,2)` trong khoảng `[0.00, 100.00]`, tối đa 2 chữ số thập phân. |
| `growthRatePct` | `Number` | Tùy chọn | Thập phân `NUMERIC(5,2)` trong khoảng `[-999.99, 999.99]`. |
| `openJobPostingsCount` | `Integer` | Tùy chọn | Số nguyên không âm (`>= 0`, không nhận số thập phân). Bỏ trống giữ `null` (chưa có dữ liệu); số 0 tường minh được giữ nguyên. Áp dụng từ V19. |
| `competitiveIndex` | `Number` | Tùy chọn | Thập phân `NUMERIC(3,2)` trong khoảng `[0.00, 9.99]`. |
| `snapshotDate` | `String` (Date) | Bắt buộc | Ngày thống kê theo định dạng ISO-8601 `YYYY-MM-DD`. |

*(Lưu ý: Hệ thống bật `spring.jackson.deserialization.fail-on-unknown-properties=true`, các trường ngoài hợp đồng sẽ bị từ chối với HTTP `400 Bad Request`.)*

#### Phản hồi thành công (`200 OK` — `LmiImportResponse`)
```json
{
  "totalRecordsProcessed": 1,
  "recordsInserted": 1,
  "recordsUpdated": 0,
  "timestamp": "2026-11-19T12:00:00Z"
}
```

#### Mã lỗi dự kiến (`ErrorResponse`)
* `400 Bad Request` (`Bad Request` / `INVALID_LMI_REQUEST`): Danh sách `items` rỗng, thiếu trường bắt buộc, `demandScore` ngoài `[0, 100]`, `openJobPostingsCount < 0`, hoặc có trường JSON không hợp lệ.
* `400 Bad Request` (`INVALID_OCCUPATION`): `occupationId` hoặc `occupationCode` không tồn tại trong bảng `occupations`, hoặc không khớp nhau khi truyền cả hai.
* `401 Unauthorized`: Thiếu hoặc sai JWT token.
* `403 Forbidden`: Tài khoản không có vai trò `ROLE_ADMIN`.
* `409 Conflict` (`LMI_CONCURRENT_CONFLICT`): Xung đột ghi đồng thời trên khóa duy nhất `uq_market_demand_occ_region_date`.
