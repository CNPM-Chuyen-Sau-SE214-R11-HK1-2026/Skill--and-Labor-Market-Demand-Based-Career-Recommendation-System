package com.cnpm.careerrecommendation.module.admin.moderation;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.cnpm.careerrecommendation.common.entity.CompanyEntity;
import com.cnpm.careerrecommendation.common.entity.JobPostingEntity;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.common.repository.CompanyRepository;
import com.cnpm.careerrecommendation.common.repository.JobPostingRepository;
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

    @Test
    void listApprovedReturnsDedicatedPublicDtosWithoutInternalFields() {
        CompanyEntity company = new CompanyEntity();
        company.setId(1L);
        company.setName("Acme Corp");
        company.setTaxCode("0101234567");
        company.setContactEmail("secret@acme.vn");
        company.setWebsite("https://acme.vn");
        company.setIndustry("IT");
        company.setLocation("HCM");
        company.setDescription("Tech company");
        company.setDemo(true);
        company.setModerationStatus("APPROVED");

        JobPostingEntity job = new JobPostingEntity();
        job.setId(10L);
        job.setCompany(company);
        job.setTitle("Backend Engineer");
        job.setLocation("HCM");
        job.setWorkMode("HYBRID");
        job.setDescription("Spring Boot");
        job.setRequirements("Java 17");
        job.setDemo(true);
        job.setModerationStatus("APPROVED");

        when(companyRepository.findByModerationStatusOrderByCreatedAtDescIdDesc("APPROVED"))
                .thenReturn(java.util.List.of(company));
        when(jobPostingRepository.findByModerationStatusAndCompanyModerationStatusOrderByCreatedAtDescIdDesc("APPROVED", "APPROVED"))
                .thenReturn(java.util.List.of(job));

        PublicRecruitmentController publicController = new PublicRecruitmentController(service);
        var companies = publicController.listApprovedCompanies();
        assertEquals(1, companies.size());
        assertEquals("Acme Corp", companies.get(0).name());
        assertEquals(true, companies.get(0).demo());

        var jobs = publicController.listApprovedJobs();
        assertEquals(1, jobs.size());
        assertEquals("Backend Engineer", jobs.get(0).title());
        assertEquals(true, jobs.get(0).demo());
    }

    @Test
    void summaryAndListFiltersWorkAndRejectInvalidStatus() {
        when(companyRepository.countByModerationStatus(any())).thenReturn(1L);
        when(jobPostingRepository.countByModerationStatus(any())).thenReturn(2L);
        var summary = service.getSummary();
        assertEquals(1L, summary.companiesPending());
        assertEquals(2L, summary.jobsApproved());

        when(companyRepository.findAllByOrderByCreatedAtDescIdDesc()).thenReturn(java.util.List.of());
        when(companyRepository.findByModerationStatusOrderByCreatedAtDescIdDesc("PENDING")).thenReturn(java.util.List.of());
        when(jobPostingRepository.findAllByOrderByCreatedAtDescIdDesc()).thenReturn(java.util.List.of());
        when(jobPostingRepository.findByModerationStatusOrderByCreatedAtDescIdDesc("HIDDEN")).thenReturn(java.util.List.of());
        assertEquals(0, service.listCompanies(null).size());
        assertEquals(0, service.listCompanies("pending").size());
        assertEquals(0, service.listJobs(null).size());
        assertEquals(0, service.listJobs("hidden").size());

        assertThrows(ApiException.class, () -> service.listCompanies("UNKNOWN"));
    }

    @Test
    void requestChangesWithReasonUpdatesStatus() {
        CompanyEntity company = new CompanyEntity();
        company.setId(3L);
        company.setName("Draft Co");
        when(companyRepository.findById(3L)).thenReturn(Optional.of(company));
        when(companyRepository.saveAndFlush(any(CompanyEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        var res = service.moderateCompany(3L,
                new ModerationDecisionRequest("REQUEST_CHANGES", "Thiếu website"), 99L, "admin@uit.edu.vn");
        assertEquals("NEEDS_CHANGES", res.moderationStatus());
        assertEquals("Thiếu website", res.moderationReason());
    }
}
