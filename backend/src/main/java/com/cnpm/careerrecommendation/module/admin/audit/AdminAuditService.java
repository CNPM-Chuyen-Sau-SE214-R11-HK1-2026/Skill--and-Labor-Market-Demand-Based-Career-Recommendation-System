package com.cnpm.careerrecommendation.module.admin.audit;

import com.cnpm.careerrecommendation.common.dto.PageResponse;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import java.time.Instant;
import org.springframework.http.HttpStatus;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminAuditService {
    private final AdminAuditRepository repository;
    public AdminAuditService(AdminAuditRepository repository) { this.repository = repository; }
    @Transactional
    public void record(Long actorId, String actorLabel, String action, String type, Object id, String summary) {
        recordOutcome(actorId, actorLabel, action, type, id, summary, Outcome.SUCCESS);
    }
    public enum Outcome { SUCCESS, FAILED, REJECTED, CANCELLED }

    @Transactional
    public void recordOutcome(Long actorId, String actorLabel, String action, String type, Object id,
                              String summary, Outcome outcome) {
        var event = new AdminAuditEvent(actorId, safe(actorLabel, 150), safe(action, 60), safe(type, 40),
                id == null ? null : safe(String.valueOf(id), 80), safe(summary, 500));
        event.setOutcome(outcome.name());
        repository.saveAndFlush(event);
    }
    @Transactional(readOnly = true)
    public PageResponse<AdminAuditEvent> search(String action, String actor, String targetType, String targetId,
            Instant from, Instant to, String outcome, int page, int size) {
        if (page < 0 || size < 1 || size > 100 || (long) page * size > Integer.MAX_VALUE
                || (from != null && to != null && !from.isBefore(to))
                || tooLong(action, 60) || tooLong(actor, 150) || tooLong(targetType, 40) || tooLong(targetId, 80))
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PARAMETER", "Bộ lọc nhật ký hoặc phân trang không hợp lệ");
        String result = blank(outcome);
        if (result != null) {
            try {
                result = Outcome.valueOf(result.toUpperCase(java.util.Locale.ROOT)).name();
            } catch (IllegalArgumentException e) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PARAMETER", "Kết quả nhật ký không hợp lệ");
            }
        }
        return PageResponse.from(repository.search(blank(action), blank(actor), blank(targetType), blank(targetId), from, to, result,
                PageRequest.of(page, size, Sort.by(Sort.Order.desc("occurredAt"), Sort.Order.desc("id")))));
    }
    private static boolean tooLong(String value, int limit) { return value != null && value.strip().length() > limit; }
    private static String blank(String s) { return s == null || s.isBlank() ? null : s.trim(); }
    private static String safe(String s, int limit) { if (s == null) return ""; String v=s.replaceAll("[\\r\\n\\t]", " ").trim(); return v.length() > limit ? v.substring(0, limit) : v; }
}
