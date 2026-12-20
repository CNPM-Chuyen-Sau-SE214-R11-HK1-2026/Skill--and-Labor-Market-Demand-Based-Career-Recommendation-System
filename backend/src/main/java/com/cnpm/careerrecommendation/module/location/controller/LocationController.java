package com.cnpm.careerrecommendation.module.location.controller;

import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.module.location.dto.ProvinceResponse;
import com.cnpm.careerrecommendation.module.location.dto.WardResponse;
import com.cnpm.careerrecommendation.module.location.service.AdministrativeUnitCatalog;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public read-only endpoints serving Vietnam administrative units (provinces and wards).
 */
@RestController
@RequestMapping("/api/v1/locations")
public class LocationController {

    private final AdministrativeUnitCatalog catalog;

    public LocationController(AdministrativeUnitCatalog catalog) {
        this.catalog = catalog;
    }

    @GetMapping("/provinces")
    public List<ProvinceResponse> listProvinces() {
        return catalog.getProvinces().stream()
                .map(province -> new ProvinceResponse(province.code(), province.name()))
                .toList();
    }

    @GetMapping("/provinces/{code}/wards")
    public List<WardResponse> listWardsByProvince(@PathVariable String code) {
        List<AdministrativeUnitCatalog.WardUnit> wards = catalog.findWardsByProvince(code)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "PROVINCE_NOT_FOUND",
                        "Không tìm thấy tỉnh/thành phố với mã đã yêu cầu."));
        return wards.stream()
                .map(ward -> new WardResponse(ward.code(), ward.name()))
                .toList();
    }
}
