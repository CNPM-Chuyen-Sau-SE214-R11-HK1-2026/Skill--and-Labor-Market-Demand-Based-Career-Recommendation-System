package com.cnpm.careerrecommendation.module.admin.moderation;

import com.cnpm.careerrecommendation.module.admin.moderation.ModerationDtos.PublicCompanyResponse;
import com.cnpm.careerrecommendation.module.admin.moderation.ModerationDtos.PublicJobResponse;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public read-only endpoints enforcing BR-UC28-01:
 * only APPROVED companies and APPROVED job postings from APPROVED companies are exposed,
 * using dedicated public DTOs without internal moderation metadata or contact emails.
 */
@RestController
@RequestMapping("/api/v1/public/recruitment")
public class PublicRecruitmentController {

    private final ModerationService service;

    public PublicRecruitmentController(ModerationService service) {
        this.service = service;
    }

    @GetMapping("/companies")
    public List<PublicCompanyResponse> listApprovedCompanies() {
        return service.listApprovedCompanies();
    }

    @GetMapping("/jobs")
    public List<PublicJobResponse> listApprovedJobs() {
        return service.listApprovedJobs();
    }
}
