package com.cnpm.careerrecommendation.module.ingestion;

import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.common.security.AuthenticatedUser;
import java.security.Principal;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin/data-sync")
@PreAuthorize("hasRole('ADMIN')")
class DataSyncController {
    private final DataSyncService sync;
    private final PublicationService publication;

    DataSyncController(DataSyncService sync, PublicationService publication) {
        this.sync = sync;
        this.publication = publication;
    }

    @GetMapping
    DataSyncService.Overview overview() { return sync.overview(); }

    @PostMapping("/runs")
    @ResponseStatus(HttpStatus.ACCEPTED)
    void run(@RequestBody RunRequest request, @AuthenticationPrincipal AuthenticatedUser actor) {
        if (!sync.submit(request.provider(), actor))
            throw new ApiException(HttpStatus.CONFLICT, "DATA_SYNC_UNAVAILABLE", "Nguồn đã tắt, chưa cấu hình hoặc đang đồng bộ");
    }

    @GetMapping("/observations")
    List<Map<String, Object>> observations(@RequestParam(defaultValue = "PENDING") String status,
                                          @RequestParam(defaultValue = "9223372036854775807") long before) {
        if (!List.of("PENDING", "APPROVED", "REJECTED").contains(status) || before <= 0)
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PARAMETER", "Bộ lọc dữ liệu nguồn không hợp lệ");
        return sync.observations(status, before);
    }

    @GetMapping("/observations/page")
    DataSyncService.ObservationPage observationPage(@RequestParam(defaultValue = "PENDING") String status,
            @RequestParam(defaultValue = "9223372036854775807") long before,
            @RequestParam(defaultValue = "") String provider, @RequestParam(defaultValue = "") String kind,
            @RequestParam(defaultValue = "") String q) {
        String query = q.strip();
        if (!List.of("PENDING", "APPROVED", "REJECTED").contains(status) || before <= 0
                || !(provider.isEmpty() || provider.matches("[A-Z][A-Z0-9_]{0,29}"))
                || !(kind.isEmpty() || List.of("OCCUPATION", "SKILL", "OCCUPATION_SKILL", "SAMPLED_LMI").contains(kind))
                || query.length() > 120) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PARAMETER", "Bộ lọc dữ liệu nguồn không hợp lệ");
        }
        return sync.observationPage(status, before, provider, kind, query);
    }

    @GetMapping("/observations/summary")
    DataSyncService.ObservationSummary observationSummary() { return sync.observationSummary(); }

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

    @PostMapping("/observations/bulk-approve")
    Map<String, Integer> bulk(@RequestBody Batch request, Principal principal) {
        return Map.of("approved", publication.bulkApprove(request.ids(), principal.getName(), sync));
    }

    @PostMapping("/observations/bulk-reject")
    Map<String, Integer> reject(@RequestBody Batch request, @AuthenticationPrincipal AuthenticatedUser actor) {
        return Map.of("rejected", publication.bulkReject(request.ids(), actor, sync));
    }

    @PostMapping("/publications/preview")
    PublicationService.Preview preview(@RequestBody Batch request) { return publication.preview(request.ids()); }

    @PostMapping("/publications")
    Map<String, Long> publish(@RequestBody Publish request, @AuthenticationPrincipal AuthenticatedUser actor) {
        return Map.of("id", publication.publish(request.ids(), request.token(), request.evidence(), actor));
    }

    @GetMapping("/publications")
    List<Map<String, Object>> publications() { return publication.history(); }

    @GetMapping("/publications/{id}/items")
    List<Map<String, Object>> items(@PathVariable long id) { return publication.historyItems(id); }

    @PostMapping("/publications/{id}/rollback")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void rollback(@PathVariable long id, @AuthenticationPrincipal AuthenticatedUser actor) {
        publication.rollback(id, actor);
    }

    record Batch(List<Long> ids) {}
    record Publish(List<Long> ids, String token, String evidence) {}
}
