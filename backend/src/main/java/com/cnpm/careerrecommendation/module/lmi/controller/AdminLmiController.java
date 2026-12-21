package com.cnpm.careerrecommendation.module.lmi.controller;

import com.cnpm.careerrecommendation.module.lmi.dto.LmiImportRequest;
import com.cnpm.careerrecommendation.module.lmi.dto.LmiImportResponse;
import com.cnpm.careerrecommendation.module.lmi.service.LmiIngestionService;
import com.cnpm.careerrecommendation.common.security.AuthenticatedUser;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestHeader;
import com.cnpm.careerrecommendation.module.lmi.service.LmiImportOperations;
import java.util.UUID;

/**
 * Administrative REST controller for batch ingesting Labor Market Information (LMI) indicators.
 * Contract: docs/api/lmi.md
 */
@RestController
@RequestMapping("/api/v1/admin/lmi")
@PreAuthorize("hasRole('ADMIN')")
public class AdminLmiController {

    private final LmiIngestionService lmiIngestionService;
    private final LmiImportOperations operations;

    public AdminLmiController(LmiIngestionService lmiIngestionService, LmiImportOperations operations) {
        this.lmiIngestionService = lmiIngestionService;
        this.operations = operations;
    }

    @PostMapping("/validate")
    public ResponseEntity<Void> validateMarketData(@Valid @RequestBody LmiImportRequest request) {
        lmiIngestionService.validateMarketData(request);
        return ResponseEntity.noContent().build();
    }

    /**
     * Batch import (upsert) labor market demand indicators for one or more occupations.
     * Restricted to {@code ROLE_ADMIN}.
     */
    @PostMapping("/import")
    public ResponseEntity<LmiImportResponse> importMarketData(@Valid @RequestBody LmiImportRequest request,
                                                               @RequestHeader(value = "Idempotency-Key", required = false) UUID key,
                                                               @AuthenticationPrincipal AuthenticatedUser actor) {
        // Existing API clients remain compatible. The Admin UI supplies a fresh key per validated operation.
        LmiImportResponse response = key == null ? lmiIngestionService.importMarketData(request, actor)
                : operations.execute(key, request, actor);
        return ResponseEntity.ok(response);
    }
}
