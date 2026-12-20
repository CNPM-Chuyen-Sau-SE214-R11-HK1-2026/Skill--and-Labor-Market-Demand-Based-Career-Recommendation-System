package com.cnpm.careerrecommendation.module.admin.moderation;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.module.admin.audit.AdminAuditService;
import com.cnpm.careerrecommendation.module.admin.moderation.ModerationDtos.ModerationDecisionRequest;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class ModerationServiceTest {

    @Mock
    private CompanyRepository companyRepository;

    @Mock
    private JobPostingRepository jobPostingRepository;

    @Mock
    private AdminAuditService auditService;

    @InjectMocks
    private ModerationService service;

    @Test
    void approveCompleteCompanyUpdatesStatusAndAudits() {
        CompanyEntity company = new CompanyEntity();
        company.setId(1L);
        company.setName("Acme Corp");
        company.setTaxCode("0101234567");
        company.setIndustry("IT");
        company.setContactEmail("hr@acme.vn");

        when(companyRepository.findById(1L)).thenReturn(Optional.of(company));
        when(companyRepository.saveAndFlush(any(CompanyEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        var res = service.moderateCompany(1L, new ModerationDecisionRequest("APPROVE", null), 99L, "admin@uit.edu.vn");
        assertEquals("APPROVED", res.moderationStatus());
        assertEquals("admin@uit.edu.vn", res.moderatedByLabel());
        verify(auditService).record(eq(99L), eq("admin@uit.edu.vn"), eq("MODERATION_COMPANY_APPROVE"),
                eq("COMPANY"), eq(1L), any());
    }

    @Test
    void approveIncompleteCompanyIsRejected() {
        CompanyEntity company = new CompanyEntity();
        company.setId(2L);
        company.setName("Incomplete Co");
        when(companyRepository.findById(2L)).thenReturn(Optional.of(company));

        assertThrows(ApiException.class, () ->
                service.moderateCompany(2L, new ModerationDecisionRequest("APPROVE", null), 99L, "admin@uit.edu.vn"));
    }

    @Test
    void rejectWithoutReasonIsRejected() {
        JobPostingEntity job = new JobPostingEntity();
        job.setId(5L);
        job.setTitle("Java Dev");
        when(jobPostingRepository.findById(5L)).thenReturn(Optional.of(job));

        assertThrows(ApiException.class, () ->
                service.moderateJob(5L, new ModerationDecisionRequest("REJECT", "  "), 99L, "admin@uit.edu.vn"));
    }

    @Test
    void hideJobWithReasonUpdatesStatusAndAudits() {
        CompanyEntity company = new CompanyEntity();
        company.setId(1L);
        company.setName("Acme Corp");
        JobPostingEntity job = new JobPostingEntity();
        job.setId(5L);
        job.setCompany(company);
        job.setTitle("Java Dev");
        job.setDescription("Build APIs");
        job.setRequirements("Java 17");

        when(jobPostingRepository.findById(5L)).thenReturn(Optional.of(job));
        when(jobPostingRepository.saveAndFlush(any(JobPostingEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        var res = service.moderateJob(5L, new ModerationDecisionRequest("HIDE", "Tin có dấu hiệu spam"), 99L, "admin@uit.edu.vn");
        assertEquals("HIDDEN", res.moderationStatus());
        assertEquals("Tin có dấu hiệu spam", res.moderationReason());
        verify(auditService).record(eq(99L), eq("admin@uit.edu.vn"), eq("MODERATION_JOB_HIDE"),
                eq("JOB_POSTING"), eq(5L), any());
    }
}
