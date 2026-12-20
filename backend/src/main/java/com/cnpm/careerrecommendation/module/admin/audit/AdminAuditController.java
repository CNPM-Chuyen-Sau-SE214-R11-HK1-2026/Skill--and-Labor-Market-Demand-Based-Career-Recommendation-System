package com.cnpm.careerrecommendation.module.admin.audit;

import com.cnpm.careerrecommendation.common.dto.PageResponse;
import java.time.Instant;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin/audit-events")
@PreAuthorize("hasRole('ADMIN')")
public class AdminAuditController {
    private final AdminAuditService service;
    public AdminAuditController(AdminAuditService service) { this.service = service; }
    @GetMapping public PageResponse<AdminAuditEvent> search(@RequestParam(required=false) String action,
            @RequestParam(required=false) String actor,
            @RequestParam(required=false) String targetType,
            @RequestParam(required=false) String targetId,
            @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE_TIME) Instant to,
            @RequestParam(required=false) String outcome,
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="20") int size) {
        return service.search(action, actor, targetType, targetId, from, to, outcome, page, size);
    }
}
