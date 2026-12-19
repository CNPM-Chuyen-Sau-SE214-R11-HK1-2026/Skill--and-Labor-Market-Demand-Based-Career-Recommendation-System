package com.cnpm.careerrecommendation.module.lmi.controller;

import com.cnpm.careerrecommendation.common.dto.PageResponse;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.module.lmi.dto.AdminLmiRecord;
import com.cnpm.careerrecommendation.module.lmi.service.AdminLmiReadRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import org.springframework.data.domain.PageRequest;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/lmi")
@PreAuthorize("hasRole('ADMIN')")
@Transactional(readOnly = true)
public class AdminLmiRecordsController {
    private final AdminLmiReadRepository records;

    public AdminLmiRecordsController(AdminLmiReadRepository records) {
        this.records = records;
    }

    @GetMapping("/records")
    public PageResponse<AdminLmiRecord> list(
            @RequestParam(defaultValue = "") String query,
            @RequestParam(defaultValue = "") String region,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate snapshotDate,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        String term = query.trim();
        String area = normalizeRegion(region);
        if (term.length() > 200 || page < 0 || size < 1 || size > 100 || (long) page * size > Integer.MAX_VALUE) {
            throw invalidFilter();
        }
        return PageResponse.from(records.search(term, area, snapshotDate, PageRequest.of(page, size)));
    }

    @GetMapping("/regions")
    public List<String> regions() {
        return records.regions();
    }

    @GetMapping("/ranking")
    public List<AdminLmiRecord> ranking(@RequestParam String region,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate snapshotDate) {
        String area = normalizeRegion(region);
        if (area.isEmpty() || snapshotDate == null) throw invalidFilter();
        return records.ranking(area, snapshotDate, PageRequest.of(0, 10));
    }

    private static String normalizeRegion(String value) {
        String region = value.trim().toUpperCase(Locale.ROOT);
        if (region.length() > 50) throw invalidFilter();
        return region;
    }

    private static ApiException invalidFilter() {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_LMI_FILTER", "Bộ lọc hoặc phân trang LMI không hợp lệ.");
    }
}
