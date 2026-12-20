package com.cnpm.careerrecommendation.module.ingestion;

import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.common.security.AuthenticatedUser;
import com.cnpm.careerrecommendation.module.admin.audit.AdminAuditService;
import com.cnpm.careerrecommendation.module.admin.audit.AdminAuditService.Outcome;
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
    private final AdminAuditService audit;

    DataSyncController(DataSyncService sync, PublicationService publication, AdminAuditService audit) {
        this.sync = sync;
        this.publication = publication;
        this.audit = audit;
    }

    @GetMapping
    DataSyncService.Overview overview() { return sync.overview(); }

    @PostMapping("/schedule")
    DataSyncService.Schedule schedule(@RequestBody ScheduleRequest request,
                                     @AuthenticationPrincipal AuthenticatedUser actor) {
        if (request.enabled() == null)
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PARAMETER", "Thiếu trạng thái lịch đồng bộ");
        return sync.saveSchedule(request.enabled(), request.expression(), actor);
    }

    @PostMapping("/runs/{id}/cancel")
    @ResponseStatus(HttpStatus.ACCEPTED)
    void cancel(@PathVariable long id, @AuthenticationPrincipal AuthenticatedUser actor) {
        if (!sync.cancel(id, actor)) {
            audit.recordOutcome(actor.userId(), actor.email(), "DATA_SYNC_CANCEL_REQUESTED", "DATA_SYNC_RUN", id,
                    "Yêu cầu hủy bị từ chối vì lượt không còn chạy", Outcome.REJECTED);
            throw new ApiException(HttpStatus.CONFLICT, "DATA_SYNC_NOT_RUNNING", "Lượt đồng bộ không còn có thể hủy");
        }
    }

    record ScheduleRequest(Boolean enabled, String expression) {}

    @PostMapping("/runs")
    @ResponseStatus(HttpStatus.ACCEPTED)
    void run(@RequestBody RunRequest request, @AuthenticationPrincipal AuthenticatedUser actor) {
        if (!sync.submit(request.provider(), actor)) {
            audit.recordOutcome(actor.userId(), actor.email(), "DATA_SYNC_STARTED", "DATA_SYNC_RUN", null,
                    "Yêu cầu chạy bị từ chối vì nguồn chưa sẵn sàng hoặc đã có lượt đang chạy", Outcome.REJECTED);
            throw new ApiException(HttpStatus.CONFLICT, "DATA_SYNC_UNAVAILABLE", "Nguồn đã tắt, chưa cấu hình hoặc đang đồng bộ");
        }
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
        try {
            return Map.of("id", publication.publish(request.ids(), request.token(), request.evidence(), actor));
        } catch (RuntimeException error) {
            auditPublicationError(actor, "DATA_PUBLICATION_CREATED", null, error);
            throw error;
        }
    }

    @GetMapping("/publications")
    List<Map<String, Object>> publications() { return publication.history(); }

    @GetMapping("/publications/{id}/items")
    List<Map<String, Object>> items(@PathVariable long id) { return publication.historyItems(id); }

    @PostMapping("/publications/{id}/rollback")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void rollback(@PathVariable long id, @AuthenticationPrincipal AuthenticatedUser actor) {
        try {
            publication.rollback(id, actor);
        } catch (RuntimeException error) {
            auditPublicationError(actor, "DATA_PUBLICATION_ROLLED_BACK", id, error);
            throw error;
        }
    }

    private void auditPublicationError(AuthenticatedUser actor, String action, Long id, RuntimeException error) {
        try {
            audit.recordOutcome(actor.userId(), actor.email(), action, "DATA_PUBLICATION", id,
                    "Thao tác không hoàn tất; không ghi nội dung yêu cầu",
                    error instanceof ApiException ? Outcome.REJECTED : Outcome.FAILED);
        } catch (RuntimeException auditError) {
            error.addSuppressed(auditError);
        }
    }

    record Batch(List<Long> ids) {}
    record Publish(List<Long> ids, String token, String evidence) {}
}
