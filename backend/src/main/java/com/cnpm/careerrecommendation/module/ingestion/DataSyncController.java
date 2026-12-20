package com.cnpm.careerrecommendation.module.ingestion;

import com.cnpm.careerrecommendation.common.exception.ApiException;
import java.security.Principal;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin/data-sync")
@PreAuthorize("hasRole('ADMIN')")
class DataSyncController {
    private final DataSyncService sync;

    DataSyncController(DataSyncService sync) { this.sync = sync; }

    @GetMapping
    DataSyncService.Overview overview() { return sync.overview(); }

    @PostMapping("/runs")
    @ResponseStatus(HttpStatus.ACCEPTED)
    void run(@RequestBody RunRequest request, Principal principal) {
        if (!sync.submit(request.provider(), principal.getName()))
            throw new ApiException(HttpStatus.CONFLICT, "DATA_SYNC_UNAVAILABLE", "Nguồn đã tắt, chưa cấu hình hoặc đang đồng bộ");
    }

    @GetMapping("/observations")
    List<Map<String, Object>> observations(@RequestParam(defaultValue = "PENDING") String status,
                                          @RequestParam(defaultValue = "9223372036854775807") long before) {
        if (!List.of("PENDING", "APPROVED", "REJECTED").contains(status) || before <= 0)
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PARAMETER", "Bộ lọc dữ liệu nguồn không hợp lệ");
        return sync.observations(status, before);
    }

    @PostMapping("/observations/{id}/review")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void review(@PathVariable long id, @RequestBody ReviewRequest request, Principal principal) {
        if (request.approved() == null)
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PARAMETER", "Thiếu quyết định duyệt");
        if (!sync.review(id, request.approved(), request.occupationId(), request.skillId(), principal.getName()))
            throw new ApiException(HttpStatus.CONFLICT, "DATA_SYNC_REVIEW_CONFLICT", "Ánh xạ chưa hợp lệ hoặc bản ghi đã được duyệt");
    }

    record RunRequest(String provider) {}
    record ReviewRequest(Boolean approved, Long occupationId, Long skillId) {}
}
