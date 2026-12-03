# DevLog: 2026-12-02 — Hiện thực hóa API Chuỗi Thời gian LMI, Chi tiết Quản trị Taxonomy & Kiểm thử Hồi quy (`W5-T3`)

* **Ngày thực hiện:** 2026-12-02
* **Tác vụ / Nhánh:** `W5-T3` / `feat/w5-t3-lmi-history-and-taxonomy-tests`
* **Người thực hiện:** Huỳnh Long Bảo Khanh (hỗ trợ bởi Antigravity AI)

---

## 1. Mục tiêu (Objective)

Hoàn thành đầy đủ các hạng mục của tác vụ **W5-T3**:
1. Cung cấp endpoint công khai `GET /api/v1/occupations/{id}/lmi-history` trả chuỗi thời gian chỉ số thị trường lao động (LMI) thật từ bảng `market_demand_indicators` (lọc tùy chọn theo `region`, sắp xếp tăng dần theo `snapshotDate`) cho biểu đồ LMI của `W5-T5`.
2. Cung cấp hai endpoint đọc chi tiết quản trị (`ROLE_ADMIN`) `GET /api/v1/admin/occupations/{id}` và `GET /api/v1/admin/skills/{id}` trả DTO đầy đủ phục vụ form chỉnh sửa danh mục.
3. Mở rộng negative tests và kiểm thử tích hợp PostgreSQL (`PostgresIT`) cho `module.taxonomy` và `module.lmi`, đảm bảo độ bao phủ kiểm thử đạt `>= 80%` và 100% pass.

---

## 2. Thay đổi thực tế (Changes)

### Mã nguồn Backend
* **`MarketDemandIndicatorRepository`:** Bổ sung 2 phương thức truy vấn theo thứ tự thời gian:
  * `findByOccupationIdOrderBySnapshotDateAscRegionAsc(Long occupationId)`
  * `findByOccupationIdAndRegionOrderBySnapshotDateAsc(Long occupationId, String region)`
* **`OccupationLmiHistoryPoint` (DTO mới):** Record gồm `snapshotDate`, `region`, `demandScore`, `growthRatePct`, `openJobPostingsCount`, `competitiveIndex` (đồng bộ 100% với contract biểu đồ LMI trên Frontend `W5-T5`).
* **`TaxonomyService` & `TaxonomyController`:**
  * Triển khai `getLmiHistory(Long occupationId, String region)` và endpoint công khai `GET /api/v1/occupations/{id}/lmi-history` (validate `id > 0`, chuẩn hóa `region` trim + uppercase tối đa 50 ký tự, trả `404` khi nghề không tồn tại, `200 []` khi chưa có bản ghi LMI).
  * Bổ sung `@ExceptionHandler(MethodArgumentTypeMismatchException.class)` tại `TaxonomyController` để trả `400 INVALID_PARAMETER` khi tham số đường dẫn/truy vấn sai kiểu.
* **`AdminTaxonomyService` & `AdminTaxonomyController`:**
  * Triển khai `getOccupation(Long id)` (`GET /api/v1/admin/occupations/{id}`) và `getSkill(Long id)` (`GET /api/v1/admin/skills/{id}`), bảo vệ bởi `@PreAuthorize("hasRole('ADMIN')")` và rule `/api/v1/admin/**`.

### Kiểm thử tự động
* Mở rộng `TaxonomyServiceTest`, `TaxonomyControllerTest`, `AdminTaxonomyServiceTest`, `AdminTaxonomyControllerTest` cho các endpoint mới và các ca biên/lỗi (ID `<= 0`/sai kiểu, `region > 50` ký tự, trùng mã `409`, trọng số âm/vượt `1.00`, null/empty payload, xung đột ghi đồng thời `409`, phân quyền `401`/`403`).
* Mở rộng `AdminTaxonomyPostgresIT` với kịch bản `readsAdminDetailsAndPublicLmiHistory` kiểm chứng thực tế trên PostgreSQL 16 (RBAC `401`/`403`, đọc chi tiết `200`/`400`/`404`, sắp xếp chuỗi thời gian đa vùng `snapshotDate ASC, region ASC`, lọc `region` không phân biệt hoa/thường và khoảng trắng, giá trị `openJobPostingsCount = 0`).

### Tài liệu chuẩn
* Cập nhật [`docs/api/taxonomy.md`](../api/taxonomy.md) lên phiên bản `1.2.0` (bổ sung mục 3.13 và mục 4, cập nhật liên kết tại mục 2.2).
* Cập nhật bảng chỉ mục [`docs/devlogs/README.md`](./README.md).

---

## 3. Khu vực bị ảnh hưởng (Affected Areas)

* **Trong diff PR hiện tại (sau khi rebase lên `main` `d89cafc` có sẵn phần endpoint từ PR #23 `W5-T5`):**
  * `backend/src/main/java/com/cnpm/careerrecommendation/module/taxonomy/controller/TaxonomyController.java`
  * `backend/src/test/java/com/cnpm/careerrecommendation/module/taxonomy/TaxonomyServiceTest.java`
  * `backend/src/test/java/com/cnpm/careerrecommendation/module/taxonomy/TaxonomyControllerTest.java`
  * `backend/src/test/java/com/cnpm/careerrecommendation/module/taxonomy/AdminTaxonomyServiceTest.java`
  * `backend/src/test/java/com/cnpm/careerrecommendation/module/taxonomy/AdminTaxonomyControllerTest.java`
  * `backend/src/test/java/com/cnpm/careerrecommendation/module/taxonomy/AdminTaxonomyPostgresIT.java`
  * `docs/api/taxonomy.md`
  * `docs/devlogs/README.md`
  * `docs/devlogs/2026-12-02-w5-t3-lmi-history-and-taxonomy-tests.md`
* **Các thành phần nền đã đồng bộ trên `main` (`d89cafc`):** `MarketDemandIndicatorRepository.java`, `OccupationLmiHistoryPoint.java`, `TaxonomyService.java`, `AdminTaxonomyService.java`, `AdminTaxonomyController.java`.

---

## 4. Quyết định kỹ thuật (Decisions & Rationale)

* **Đồng bộ 100% contract DTO với `W5-T5` (PR #23):** Giữ đúng tên trường và kiểu dữ liệu trong `OccupationLmiHistoryPoint` (`snapshotDate`, `region`, `demandScore`, `growthRatePct`, `openJobPostingsCount`, `competitiveIndex`) và tái sử dụng `AdminOccupationResponse` / `AdminSkillResponse` để khi `W5-T3` và `W5-T5` đồng bộ/rebase không phát sinh thay đổi breaking trên Frontend.
* **Không chỉnh sửa `SecurityConfig.java`, `backend/pom.xml`, hay migration `V1`–`V5`:** Tuân thủ tuyệt đối ranh giới sở hữu độc quyền của `W5-T3` và tránh xung đột với PR #24 (`W5-T2`). Quy tắc `permitAll` cho `GET /api/v1/occupations/**` và `hasRole("ADMIN")` cho `/api/v1/admin/**` đã có sẵn trên `main`.

---

## 5. Kiểm tra & Xác thực (Validation Performed)

Chạy xác minh trọn bộ sau khi rebase lên `main` (`d89cafc`, sau PR #23) bằng Docker `maven:3.9.9-eclipse-temurin-17` kết nối container `postgres:16-alpine` sạch (Flyway V1–V5 + Hibernate `validate`):
```powershell
mvn -Ppostgres-it clean org.jacoco:jacoco-maven-plugin:0.8.12:prepare-agent verify org.jacoco:jacoco-maven-plugin:0.8.12:report
```
* **Unit & Controller Tests (Surefire):** **216/216 PASS** (`0` failures, `0` errors, `0` skipped).
* **PostgreSQL Integration Tests (Failsafe `-Ppostgres-it`):** **60/60 PASS** (`0` failures, `0` errors, `0` skipped, gồm 3/3 ca `AdminTaxonomyPostgresIT` và toàn bộ `LmiPostgresIT`).
* **Độ bao phủ JaCoCo (LINE / INSTRUCTION):**
  * `module.taxonomy`: **95.05% LINE** (`461/485`) / **94.47% INST** (`controller`: 96.97%, `service`: 94.54%, `dto`: 100.00%) — đạt `>= 80%`.
  * `module.lmi`: **94.97% LINE** (`170/179`) / **95.43% INST** (`controller`: 100.00%, `service`: 94.74%, `dto`: 100.00%) — đạt `>= 80%`.
* **Kết quả build:** `BUILD SUCCESS` (đã dọn container PostgreSQL test sau khi hoàn tất).

---

## 6. Công việc tồn đọng (Outstanding Work)

* Đã rebase nhánh `feat/w5-t3-lmi-history-and-taxonomy-tests` lên `main` (`d89cafc`, sau khi PR #23 `W5-T5` được merge), loại bỏ toàn bộ mã nguồn trùng lặp và xác minh xanh 100% cả unit test, PostgreSQL IT và coverage. Sẵn sàng push (`--force-with-lease`) và tạo Pull Request vào `main`.
