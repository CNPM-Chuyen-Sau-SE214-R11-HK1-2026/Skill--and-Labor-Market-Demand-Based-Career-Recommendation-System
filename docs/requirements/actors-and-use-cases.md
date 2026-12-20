# Actor & Use Case

Hệ thống: **Skill- and Labor Market Demand–Based Career Recommendation System**  
(Hệ thống gợi ý nghề nghiệp dựa trên hồ sơ kỹ năng và nhu cầu thị trường lao động)

---

## 1. Actor

Hệ thống phân biệt rõ giữa **Actor chính** (người trực tiếp vận hành hoặc hưởng lợi từ chức năng cốt lõi) và **Actor hỗ trợ / bên ngoài** (hệ thống bên thứ ba cung cấp dữ liệu nền tảng).

### 1.1. Bảng danh sách Actor

| Actor | Mô tả | Vai trò | Phân loại |
|---|---|---|---|
| **Người dùng / Người học (Job Seeker / Learner)** | Sinh viên, người lao động hoặc người chuyển ngành có nhu cầu định hướng nghề nghiệp dựa trên năng lực thực tế. | Trực tiếp tương tác để khai báo/tải lên hồ sơ kỹ năng; nhận danh sách nghề nghiệp gợi ý; xem chẩn đoán khoảng cách kỹ năng và lộ trình học tập bổ trợ. | **Actor chính** |
| **Chuyên viên dữ liệu & Hướng nghiệp (Labor Data & Career Specialist)** | Chuyên viên nghiệp vụ phụ trách quản lý dữ liệu thị trường việc làm, từ điển kỹ năng và tư vấn định hướng. | Quản lý, kiểm duyệt từ điển kỹ năng (taxonomy); giám sát pipeline làm sạch dữ liệu việc làm; tinh chỉnh trọng số thuật toán gợi ý theo biến động thị trường. | **Actor chính** |
| **Quản trị viên hệ thống (System Administrator)** | Nhân sự quản trị kỹ thuật hệ thống. | Quản lý tài khoản người dùng, phân quyền truy cập, giám sát hiệu năng vận hành và bảo đảm an toàn dữ liệu hệ thống. | **Actor chính** |
| **Hệ thống dữ liệu thị trường & Danh mục chuẩn (External LMI & Taxonomy Service)** | Nền tảng hoặc API bên ngoài cung cấp chuẩn phân loại (O\*NET / ESCO) và thống kê thị trường lao động (BLS, Cổng việc làm). | Cung cấp nguồn cấp dữ liệu (data feed) về taxonomy kỹ năng chuẩn và dữ liệu thống kê nhu cầu việc làm cho hệ thống. | **Actor hỗ trợ / bên ngoài** |
| **Hệ thống tài nguyên đào tạo (External Learning Platform)** | Các nền tảng đào tạo trực tuyến (Coursera, edX) hoặc hệ thống danh mục khóa học (Course Catalog) của nhà trường. | Cung cấp danh mục khóa học, chứng chỉ ngắn hạn (micro-credentials) tương ứng với các kỹ năng cần bồi dưỡng. | **Actor hỗ trợ / bên ngoài** |

---

## 2. Use Case

Hệ thống tập trung vào các chức năng nghiệp vụ cốt lõi, chia thành hai mức độ: **Use Case chính** (nghiệp vụ bắt buộc) và **Use Case hỗ trợ/phụ thuộc**.

### 2.1. Bảng danh sách Use Case

| Mã UC | Use Case | Actor thực hiện | Mô tả ngắn & Mục đích | Kết quả đầu ra chính | Phân loại |
|---|---|---|---|---|---|
| **UC01** | Quản lý hồ sơ & Bóc tách kỹ năng cá nhân | Người dùng | Nhập thông tin hoặc tải lên CV (PDF/Word); hệ thống sử dụng NLP/LLM để tự động bóc tách kỹ năng và chuẩn hóa về từ điển O\*NET/ESCO. | Hồ sơ kỹ năng chuẩn hóa (Standardized Profile) | **Use Case chính** |
| **UC02** | Nhận gợi ý nghề nghiệp theo kỹ năng và nhu cầu thị trường | Người dùng | Hệ thống đối chiếu hồ sơ kỹ năng với cơ sở dữ liệu nghề nghiệp, tính toán độ tương thích ($Sim$) kết hợp trọng số nhu cầu thị trường tương lai ($Demand$) để xếp hạng các vị trí phù hợp nhất. | Danh sách nghề nghiệp gợi ý kèm điểm tương thích và chỉ số triển vọng thị trường | **Use Case chính** |
| **UC03** | Xem chẩn đoán khoảng cách kỹ năng (Skill Gap Analysis) | Người dùng | Đối với một nghề nghiệp được chọn, hệ thống phân tích chi tiết mức độ đáp ứng: kỹ năng đã có, kỹ năng còn thiếu ($\Delta$) và các kỹ năng bắc cầu (bridge skills). | Báo cáo chẩn đoán khoảng cách kỹ năng trực quan | **Use Case chính** |
| **UC04** | Xem gợi ý lộ trình đào tạo bổ trợ (Upskilling Pathway) | Người dùng, *Hệ thống tài nguyên đào tạo (hỗ trợ)* | Dựa trên khoảng cách kỹ năng đã chẩn đoán, hệ thống đề xuất các khóa học/chứng chỉ ngắn hạn phù hợp để người dùng bổ sung năng lực còn thiếu. | Danh sách khóa học và lộ trình bồi dưỡng kỹ năng cá nhân hóa | **Use Case chính** |
| **UC05** | Thu nạp & Chuẩn hóa dữ liệu thị trường lao động | Chuyên viên dữ liệu, *Hệ thống LMI bên ngoài (hỗ trợ)* | Thu thập dữ liệu tin tuyển dụng và báo cáo thống kê lao động; thực hiện lọc nhiễu, khử trùng lặp (deduplication) và ánh xạ vào taxonomy chuẩn. | Tập dữ liệu thị trường lao động sạch và cập nhật | **Use Case chính** |
| **UC06** | Cấu hình trọng số gợi ý & Quản lý Taxonomy | Chuyên viên dữ liệu | Điều chỉnh tỉ lệ ưu tiên giữa độ khớp kỹ năng và xu hướng thị trường; bổ sung hoặc cập nhật các kỹ năng mới nổi vào hệ thống ontology. | Bảng tham số thuật toán và từ điển kỹ năng chuẩn hóa | **Use Case chính** |
| **UC07** | Tra cứu thông tin & Xu hướng nghề nghiệp | Người dùng | Cho phép người dùng chủ động tìm kiếm thông tin về một nghề nghiệp cụ thể (mức lương, tốc độ tăng trưởng, bộ kỹ năng yêu cầu) độc lập với hồ sơ cá nhân. | Thông tin tổng quan và xu hướng của nghề nghiệp | **Use Case hỗ trợ** |
| **UC08** | Quản trị tài khoản & Giám sát hệ thống | Quản trị viên hệ thống | Quản lý tài khoản người dùng, giám sát trạng thái hoạt động của các tiến trình xử lý ngầm (background jobs) và nhật ký lỗi. | Báo cáo trạng thái vận hành hệ thống | **Use Case hỗ trợ** |

### 2.2. Phạm vi Admin hiện thực và đối chiếu mã UC

Phạm vi quản trị được triển khai trong ứng dụng hiện tại gồm sáu phân hệ nghiệp vụ;
các mã ADM giúp đối chiếu đặc tả giao diện và không thay thế mã UC hiện hành.
Tính năng giám sát background jobs và nhật ký lỗi trong UC08 chưa có API/surface
được xác minh, nên không được thể hiện như chức năng sẵn có.

| Mã đối chiếu | Nghiệp vụ Admin | Use Case liên quan | Trạng thái mã nguồn |
|---|---|---|---|
| ADM-01 | Tổng quan, sáu thống kê, lịch sử LMI và analytics quản trị | UC08 (một phần) | Sáu KPI, chuỗi nghề/vùng/kỳ, xếp hạng LMI theo vùng/ngày thống nhất và analytics từ recommendation log. Không có uptime/monitoring được xác minh. |
| ADM-02 | CRUD nghề nghiệp | UC06, UC07 | Admin chỉ xóa nghề chưa được tham chiếu. Nghề đang có ánh xạ, LMI, lịch sử gợi ý, lượt lưu hoặc quan sát nguồn trả `409 OCCUPATION_IN_USE`. |
| ADM-03 | CRUD danh mục kỹ năng | UC06, UC01 | Admin chỉ xóa kỹ năng chưa được tham chiếu. Kỹ năng đang dùng trong ánh xạ, hồ sơ ứng viên hoặc quan sát nguồn trả `409 SKILL_IN_USE`. |
| ADM-04 | Ánh xạ kỹ năng nghề, trọng số, bắt buộc | UC06, UC02, UC03 | Có API đọc/gán/sửa/gỡ; thay đổi không làm đổi công thức thuật toán. |
| ADM-05 | Nhập batch LMI dạng JSON | UC05 | Có endpoint import envelope `{ items: [...] }`; không có crawler trong luồng này. |
| ADM-06 | Lọc, phân trang, khóa/mở khóa và đổi role | UC08 (một phần) | Có API Users/Admin; backend giữ quyền kiểm tra thao tác. |
| ADM-07 | Quan sát hoạt động gần đây và nhật ký kiểm toán Admin (A06) | UC08 (mở rộng được phê duyệt) | Đếm tài khoản enabled có tương tác xác thực trong 5 phút; audit thành công cho các mutation Admin được hỗ trợ. Không phải online presence tức thời, log vận hành hay nhật ký lỗi. |

### 2.3. Ma trận UX hardening Admin 18/12/2026

| Yêu cầu | Trạng thái | Bằng chứng / giới hạn |
|---|---|---|
| UX-01 hover không gạch chân | Đã triển khai | Selector admin scoped; cần kiểm tra computed style thực trên browser. |
| UX-02 title/favicon/logo CareerRec | Đã triển khai | Title route-driven, mark SVG nguyên bản; mark là lựa chọn thiết kế đề xuất, chờ review hình ảnh. |
| UX-03 lời chào theo thời gian/name | Đã triển khai | 05–10 sáng, 11–13 trưa, 14–17 chiều, giờ khác tối; cần browser kiểm tra biên. |
| UX-04 refresh 30 giây | Đã triển khai | Stats/activity/audit/LMI dùng khóa chống chồng request, pause tab ẩn, abort cleanup; refresh option static không poll. Cần fake-timer/browser acceptance. |
| UX-05 KPI và hierarchy | Đã triển khai | 6 số stats thật + activity riêng, không có trend giả. |
| UX-06 activity quan sát thật | Đã triển khai | Heartbeat visible interaction, server throttle 60 giây, distinct account, 5 phút, dọn marker >15 phút. |
| UX-07 A06 audit trail | Đã triển khai | Success mutation events trong transaction; API Admin read-only, trang lọc/phân trang và preview; test transaction DB thật còn cần môi trường cô lập. |
| UX-08 bản trình bày tiếng Việt | Một phần | KPI/chart/audit có localization; còn rà soát toàn bộ dialog/table/status hiện có và enum chưa phủ đủ. |
| UX-09 dropdown/combobox | Một phần | Overview nghề có tìm kiếm và phân trang server, vùng/period; dialog cũ còn native select. |
| UX-10 sidebar | Đã triển khai, QA trình duyệt còn thiếu | Collapse có nút rõ ràng, resize/localStorage, mobile focus loop/restore/backdrop; cần browser keyboard/resize QA. |
| UX-11 bảng | Một phần | Audit/LMI compact, localized/null; các bảng CRUD cần QA nhất quán. |
| UX-12 nhập tệp LMI | Đã triển khai | Drop zone, filename/size/remove được giữ sau khi đọc tệp, vẫn giữ validate-preview-confirm và one-shot POST. |
| UX-13 breadcrumb/title route | Một phần | Route, tab query taxonomy, đồng bộ Back/Forward và deep links; các chi tiết CRUD vẫn là dialog nên không tạo crumb giả. Trang home dùng route `/`. |

---

## 3. Quan hệ tổng quát

### 3.1. Phân định vai trò và phạm vi nghiệp vụ
* **Người dùng (Job Seeker / Learner)** là trung tâm của luồng nghiệp vụ thụ hưởng giá trị: Đi từ việc chuẩn hóa năng lực cá nhân (**UC01**), nhận gợi ý nghề nghiệp có triển vọng cao (**UC02**), hiểu rõ thiếu hụt năng lực (**UC03**) và nhận lộ trình khắc phục (**UC04**).
* **Chuyên viên dữ liệu (Labor Data Specialist)** bảo đảm chất lượng của tri thức hệ thống: Đảm bảo dữ liệu thị trường không bị nhiễu bởi tin ảo (**UC05**) và đảm bảo thuật toán không thiên lệch bằng việc kiểm soát trọng số và từ điển chuẩn (**UC06**).
* **Các tác nhân bên ngoài (External Services)** đóng vai trò nguồn cấp (data provider) phục vụ cho quá trình thu nạp dữ liệu và gợi ý khóa học mà không can thiệp trực tiếp vào quyết định của người dùng.

### 3.2. Sơ đồ quan hệ Use Case tổng quát

```mermaid
flowchart LR
    subgraph Primary_Actors["Actor chính"]
        User["Người dùng / Người học<br/>(Job Seeker / Learner)"]
        DataAdmin["Chuyên viên dữ liệu<br/>(Labor Data Specialist)"]
        SysAdmin["Quản trị viên<br/>(System Admin)"]
    end

    subgraph Core_Use_Cases["Use Case chính"]
        UC01["UC01: Quản lý hồ sơ & Bóc tách kỹ năng"]
        UC02["UC02: Gợi ý nghề nghiệp theo kỹ năng & thị trường"]
        UC03["UC03: Xem chẩn đoán khoảng cách kỹ năng"]
        UC04["UC04: Xem gợi ý lộ trình đào tạo bổ trợ"]
        UC05["UC05: Thu nạp & Chuẩn hóa dữ liệu thị trường"]
        UC06["UC06: Cấu hình trọng số & Quản lý Taxonomy"]
    end

    subgraph Support_Use_Cases["Use Case hỗ trợ"]
        UC07["UC07: Tra cứu thông tin & Xu hướng nghề"]
        UC08["UC08: Quản trị tài khoản & Giám sát hệ thống"]
    end

    subgraph External_Actors["Actor hỗ trợ / bên ngoài"]
        ExtLMI["Hệ thống LMI & Taxonomy bên ngoài"]
        ExtEdu["Hệ thống tài nguyên đào tạo"]
    end

    %% Tương tác của Người dùng
    User --> UC01
    User --> UC02
    User --> UC03
    User --> UC04
    User --> UC07

    %% Phụ thuộc nội bộ giữa các Use Case chính
    UC01 -.->|Cung cấp hồ sơ| UC02
    UC02 -.->|Chọn nghề mục tiêu| UC03
    UC03 -.->|Chuyển giao khoảng cách Delta| UC04

    %% Tương tác của Chuyên viên dữ liệu
    DataAdmin --> UC05
    DataAdmin --> UC06
    UC05 -.->|Cập nhật dữ liệu sạch| UC02
    UC06 -.->|Điều chỉnh tham số| UC02

    %% Tương tác của Quản trị viên
    SysAdmin --> UC08

    %% Tác nhân bên ngoài
    ExtLMI -.->|Cung cấp nguồn dữ liệu thô| UC05
    ExtEdu -.->|Cung cấp danh mục khóa học| UC04
```
