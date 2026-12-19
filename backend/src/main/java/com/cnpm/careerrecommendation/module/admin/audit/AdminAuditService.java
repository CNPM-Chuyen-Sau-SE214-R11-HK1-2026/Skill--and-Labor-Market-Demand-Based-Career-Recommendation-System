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
        repository.saveAndFlush(new AdminAuditEvent(actorId, safe(actorLabel, 150), safe(action, 60), safe(type, 40),
                id == null ? null : safe(String.valueOf(id), 80), safe(summary, 500)));
    }
    @Transactional(readOnly = true)
    public PageResponse<AdminAuditEvent> search(String action, String actor, Instant from, Instant to, String outcome, int page, int size) {
        if (page < 0 || size < 1 || size > 100 || (long) page * size > Integer.MAX_VALUE || (from != null && to != null && !from.isBefore(to)))
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PARAMETER", "Bộ lọc nhật ký hoặc phân trang không hợp lệ");
        if (outcome != null && !outcome.isBlank() && !"SUCCESS".equalsIgnoreCase(outcome.trim()))
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PARAMETER", "Kết quả nhật ký không hợp lệ");
        return PageResponse.from(repository.search(blank(action), blank(actor), from, to,
                PageRequest.of(page, size, Sort.by(Sort.Order.desc("occurredAt"), Sort.Order.desc("id")))));
    }
    private static String blank(String s) { return s == null || s.isBlank() ? null : s.trim(); }
    private static String safe(String s, int limit) { if (s == null) return ""; String v=s.replaceAll("[\\r\\n\\t]", " ").trim(); return v.length() > limit ? v.substring(0, limit) : v; }
}
