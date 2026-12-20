package com.cnpm.careerrecommendation.module.admin.moderation;

import com.cnpm.careerrecommendation.module.admin.moderation.ModerationDtos.CompanyModerationResponse;
import com.cnpm.careerrecommendation.module.admin.moderation.ModerationDtos.JobModerationResponse;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public read-only endpoints enforcing BR-UC28-01:
 * only APPROVED companies and APPROVED job postings from APPROVED companies are exposed.
 */
@RestController
@RequestMapping("/api/v1/public/recruitment")
public class PublicRecruitmentController {

    private final ModerationService service;

    public PublicRecruitmentController(ModerationService service) {
        this.service = service;
    }

    @GetMapping("/companies")
    public List<CompanyModerationResponse> listApprovedCompanies() {
        return service.listApprovedCompanies();
    }

    @GetMapping("/jobs")
    public List<JobModerationResponse> listApprovedJobs() {
        return service.listApprovedJobs();
    }
}
