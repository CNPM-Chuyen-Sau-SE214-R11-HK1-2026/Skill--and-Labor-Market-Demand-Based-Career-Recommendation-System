package com.cnpm.careerrecommendation.module.admin.moderation;

import com.cnpm.careerrecommendation.common.security.AuthenticatedUser;
import com.cnpm.careerrecommendation.module.admin.moderation.ModerationDtos.CompanyModerationResponse;
import com.cnpm.careerrecommendation.module.admin.moderation.ModerationDtos.JobModerationResponse;
import com.cnpm.careerrecommendation.module.admin.moderation.ModerationDtos.ModerationDecisionRequest;
import com.cnpm.careerrecommendation.module.admin.moderation.ModerationDtos.ModerationSummaryResponse;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/moderation")
@PreAuthorize("hasRole('ADMIN')")
public class AdminModerationController {

    private final ModerationService service;

    public AdminModerationController(ModerationService service) {
        this.service = service;
    }

    @GetMapping("/summary")
    public ModerationSummaryResponse getSummary() {
        return service.getSummary();
    }

    @GetMapping("/companies")
    public List<CompanyModerationResponse> listCompanies(@RequestParam(required = false) String status) {
        return service.listCompanies(status);
    }

    @PostMapping("/companies/{companyId}/decision")
    public CompanyModerationResponse moderateCompany(
            @PathVariable Long companyId,
            @Valid @RequestBody ModerationDecisionRequest request,
            @AuthenticationPrincipal AuthenticatedUser admin) {
        return service.moderateCompany(companyId, request, admin.userId(), admin.email());
    }

    @GetMapping("/jobs")
    public List<JobModerationResponse> listJobs(@RequestParam(required = false) String status) {
        return service.listJobs(status);
    }

    @PostMapping("/jobs/{jobId}/decision")
    public JobModerationResponse moderateJob(
            @PathVariable Long jobId,
            @Valid @RequestBody ModerationDecisionRequest request,
            @AuthenticationPrincipal AuthenticatedUser admin) {
        return service.moderateJob(jobId, request, admin.userId(), admin.email());
    }
}
