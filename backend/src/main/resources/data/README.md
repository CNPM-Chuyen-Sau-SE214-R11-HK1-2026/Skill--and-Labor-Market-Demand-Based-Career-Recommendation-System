# Dữ liệu đơn vị hành chính Việt Nam (`vn-admin-units.json`)

- **Nguồn:** [thanglequoc/vietnamese-provinces-database](https://github.com/thanglequoc/vietnamese-provinces-database) (phiên bản `v5.2.0`, dữ liệu sau sáp nhập đơn vị hành chính năm 2025).
- **Nội dung:** 34 tỉnh/thành phố trực thuộc Trung ương và 3.321 phường/xã/đặc khu (`vn_only_simplified_json_generated_data_vn_units_minified.json`), giữ nguyên cấu trúc gốc.
- **Giấy phép:** MIT License.
- **Cách sử dụng:** Được nạp một lần lúc khởi động bởi `AdministrativeUnitCatalog` từ classpath `data/vn-admin-units.json` để xác thực hồ sơ ứng viên và phục vụ các endpoint công khai `GET /api/v1/locations/provinces` và `GET /api/v1/locations/provinces/{code}/wards`.
