package com.cnpm.careerrecommendation.module.jobs.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.cnpm.careerrecommendation.common.entity.CompanyEntity;
import com.cnpm.careerrecommendation.common.entity.JobPostingEntity;
import com.cnpm.careerrecommendation.common.entity.Skill;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.common.policy.JobVisibilityPolicy;
import com.cnpm.careerrecommendation.entity.Occupation;
import com.cnpm.careerrecommendation.module.jobs.dto.JobFilterOptionsResponse.CompanyFilterOption;
import com.cnpm.careerrecommendation.module.jobs.dto.JobFilterOptionsResponse.OccupationFilterOption;
import com.cnpm.careerrecommendation.module.jobs.entity.JobPostingSkill;
import com.cnpm.careerrecommendation.module.jobs.repository.JobDiscoveryRepository;
import com.cnpm.careerrecommendation.module.jobs.repository.JobPostingSkillRepository;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;

@ExtendWith(MockitoExtension.class)
class JobDiscoveryServiceTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 12, 20);
    private static final Clock FIXED_CLOCK =
            Clock.fixed(Instant.parse("2026-12-20T05:00:00Z"), ZoneId.of("Asia/Ho_Chi_Minh"));

    @Mock
    private JobDiscoveryRepository discoveryRepository;

    @Mock
    private JobPostingSkillRepository skillRepository;

    private JobVisibilityPolicy visibilityPolicy;
    private JobDiscoveryService service;

    @BeforeEach
    void setUp() {
        visibilityPolicy = new JobVisibilityPolicy(FIXED_CLOCK);
        service = new JobDiscoveryService(discoveryRepository, skillRepository, visibilityPolicy);
    }

    private JobPostingEntity eligibleJob(Long id, String title) {
        CompanyEntity c = new CompanyEntity();
        c.setId(1L);
        c.setName("KMS Vietnam");
        c.setIndustry("IT");
        c.setLocation("TP. Hồ Chí Minh");
        c.setWebsite("https://kms.example");
        c.setTaxCode("0310123401");
        c.setContactEmail("hr@kms.example");
        c.setModerationStatus("APPROVED");
        c.setDemo(true);

        Occupation o = new Occupation("SOC-15-1254", "Backend Engineer", "IT", null);
        o.setId(20L);

        JobPostingEntity j = new JobPostingEntity();
        j.setId(id);
        j.setCompany(c);
        j.setOccupation(o);
        j.setTitle(title);
        j.setLocation("TP. Hồ Chí Minh");
        j.setWorkMode("REMOTE");
        j.setExperienceLevel("MID");
        j.setSalaryMin(new BigDecimal("20000000"));
        j.setSalaryMax(new BigDecimal("35000000"));
        j.setDescription("Build APIs");
        j.setRequirements("Java 17");
        j.setBenefits("Health insurance");
        j.setApplicationDeadline(TODAY);
        j.setJobStatus("OPEN");
        j.setModerationStatus("APPROVED");
        j.setDemo(true);
        return j;
    }

    private Skill skill(Long id, String code, String name) {
        Skill s = new Skill();
        s.setId(id);
        s.setCode(code);
        s.setName(name);
        return s;
    }

    @Test
    void searchJobsNormalizesFiltersAndBatchLoadsSkills() {
        JobPostingEntity job = eligibleJob(10L, "Java Dev");
        when(discoveryRepository.searchPublicJobs(
                eq(TODAY), eq("Java"), eq(20L), eq(1L), eq("IT"),
                eq("HCM"), eq("REMOTE"), eq("MID"),
                eq(new BigDecimal("15000000")), eq(new BigDecimal("40000000")),
                eq(PageRequest.of(0, 12))))
                .thenReturn(new PageImpl<>(List.of(job), PageRequest.of(0, 12), 1));
        when(skillRepository.findByJobPostingIdInWithSkill(List.of(10L)))
                .thenReturn(List.of(new JobPostingSkill(job, skill(1L, "SK-JAVA", "Java"), true)));

        var page = service.searchJobs(
                "  Java  ", 20L, 1L, " IT ", " HCM ",
                "remote", "mid",
                new BigDecimal("15000000"), new BigDecimal("40000000"),
                "ACTIVE", 0, 12);

        assertEquals(1, page.content().size());
        assertEquals("Java Dev", page.content().get(0).title());
        assertEquals(1, page.content().get(0).skills().size());
        assertEquals("SK-JAVA", page.content().get(0).skills().get(0).code());
    }

    @Test
    void searchJobsValidatesPaginationFiltersStatusAndSalary() {
        assertEquals("INVALID_PAGINATION", assertThrows(ApiException.class,
                () -> service.searchJobs(null, null, null, null, null, null, null, null, null, null, -1, 12))
                .getErrorCode());
        assertEquals("INVALID_PAGINATION", assertThrows(ApiException.class,
                () -> service.searchJobs(null, null, null, null, null, null, null, null, null, null, 0, 51))
                .getErrorCode());
        assertEquals("INVALID_JOB_FILTER", assertThrows(ApiException.class,
                () -> service.searchJobs(null, 0L, null, null, null, null, null, null, null, null, 0, 12))
                .getErrorCode());
        assertEquals("INVALID_JOB_FILTER", assertThrows(ApiException.class,
                () -> service.searchJobs(null, null, null, null, null, "INVALID", null, null, null, null, 0, 12))
                .getErrorCode());
        assertEquals("INVALID_JOB_FILTER", assertThrows(ApiException.class,
                () -> service.searchJobs(null, null, null, null, null, null, "UNKNOWN", null, null, null, 0, 12))
                .getErrorCode());
        assertEquals("INVALID_JOB_FILTER", assertThrows(ApiException.class,
                () -> service.searchJobs(null, null, null, null, null, null, null, null, null, "CLOSED", 0, 12))
                .getErrorCode());
        assertEquals("INVALID_SALARY_RANGE", assertThrows(ApiException.class,
                () -> service.searchJobs(null, null, null, null, null, null, null,
                        new BigDecimal("30000000"), new BigDecimal("20000000"), null, 0, 12))
                .getErrorCode());
        assertEquals("INVALID_SALARY_RANGE", assertThrows(ApiException.class,
                () -> service.searchJobs(null, null, null, null, null, null, null,
                        new BigDecimal("-1"), null, null, 0, 12))
                .getErrorCode());
    }

    @Test
    void getFilterOptionsUsesDistinctProjectionsAndCanonicalEnums() {
        when(discoveryRepository.findDistinctEligibleOccupations(TODAY))
                .thenReturn(List.of(
                        new OccupationFilterOption(21L, "SOC-2", "Zeta Role"),
                        new OccupationFilterOption(20L, "SOC-1", "Alpha Role")));
        when(discoveryRepository.findDistinctEligibleCompanies(TODAY))
                .thenReturn(List.of(
                        new CompanyFilterOption(2L, "VNG", "Gaming"),
                        new CompanyFilterOption(1L, "KMS Vietnam", "IT")));
        when(discoveryRepository.findDistinctEligibleCompanyIndustries(TODAY))
                .thenReturn(List.of("IT", "  ", "Gaming"));
        when(discoveryRepository.findDistinctEligibleOccupationIndustries(TODAY))
                .thenReturn(List.of("it", "FinTech"));
        when(discoveryRepository.findDistinctEligibleLocations(TODAY))
                .thenReturn(List.of("TP. Hồ Chí Minh", "Hà Nội"));
        when(discoveryRepository.findDistinctEligibleWorkModes(TODAY))
                .thenReturn(List.of("onsite", "REMOTE", "UNKNOWN_LEGACY"));
        when(discoveryRepository.findDistinctEligibleExperienceLevels(TODAY))
                .thenReturn(List.of("SENIOR", "intern", "INVALID"));

        var options = service.getFilterOptions();
        assertEquals(List.of("Alpha Role", "Zeta Role"),
                options.occupations().stream().map(OccupationFilterOption::title).toList());
        assertEquals(List.of("KMS Vietnam", "VNG"),
                options.companies().stream().map(CompanyFilterOption::name).toList());
        assertEquals(List.of("FinTech", "Gaming", "IT"), options.industries());
        assertEquals(List.of("Hà Nội", "TP. Hồ Chí Minh"), options.locations());
        assertEquals(List.of("REMOTE", "ONSITE"), options.workModes());
        assertEquals(List.of("INTERN", "SENIOR"), options.experienceLevels());
        verify(discoveryRepository).findDistinctEligibleOccupations(TODAY);
        verify(discoveryRepository).findDistinctEligibleCompanies(TODAY);
        verify(discoveryRepository).findDistinctEligibleWorkModes(TODAY);
        verify(discoveryRepository).findDistinctEligibleExperienceLevels(TODAY);
    }

    @Test
    void getJobDetailReturnsPublicDtoAndHidesIneligibleOrInvalidIds() {
        JobPostingEntity job = eligibleJob(10L, "Java Dev");
        when(discoveryRepository.findByIdWithDetails(10L)).thenReturn(Optional.of(job));
        when(skillRepository.findByJobPostingIdWithSkill(10L))
                .thenReturn(List.of(new JobPostingSkill(job, skill(1L, "SK-JAVA", "Java"), true)));

        var detail = service.getJobDetail(10L);
        assertEquals("Java Dev", detail.title());
        assertEquals("Health insurance", detail.benefits());
        assertEquals("KMS Vietnam", detail.company().name());
        assertEquals(1, detail.skills().size());

        ApiException invalid = assertThrows(ApiException.class, () -> service.getJobDetail(0L));
        assertEquals("INVALID_JOB_ID", invalid.getErrorCode());
        assertEquals(HttpStatus.BAD_REQUEST, invalid.getStatus());

        JobPostingEntity expired = eligibleJob(11L, "Old Job");
        expired.setApplicationDeadline(TODAY.minusDays(1));
        when(discoveryRepository.findByIdWithDetails(11L)).thenReturn(Optional.of(expired));
        ApiException notAvailable = assertThrows(ApiException.class, () -> service.getJobDetail(11L));
        assertEquals("JOB_NOT_AVAILABLE", notAvailable.getErrorCode());
        assertEquals(HttpStatus.NOT_FOUND, notAvailable.getStatus());

        when(discoveryRepository.findByIdWithDetails(any())).thenReturn(Optional.empty());
        assertEquals("JOB_NOT_AVAILABLE",
                assertThrows(ApiException.class, () -> service.getJobDetail(999L)).getErrorCode());
    }
}
