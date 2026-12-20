package com.cnpm.careerrecommendation.module.jobs.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.cnpm.careerrecommendation.common.entity.CompanyEntity;
import com.cnpm.careerrecommendation.common.entity.JobPostingEntity;
import com.cnpm.careerrecommendation.common.entity.Skill;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.common.policy.JobVisibilityPolicy;
import com.cnpm.careerrecommendation.common.repository.JobPostingRepository;
import com.cnpm.careerrecommendation.entity.CandidateProfile;
import com.cnpm.careerrecommendation.entity.UserSkill;
import com.cnpm.careerrecommendation.module.jobs.dto.JobRecommendationStatus;
import com.cnpm.careerrecommendation.module.jobs.entity.JobPostingSkill;
import com.cnpm.careerrecommendation.module.jobs.repository.JobPostingSkillRepository;
import com.cnpm.careerrecommendation.module.profile.repository.SavedOccupationRepository;
import com.cnpm.careerrecommendation.repository.CandidateProfileRepository;
import com.cnpm.careerrecommendation.repository.UserSkillRepository;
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

@ExtendWith(MockitoExtension.class)
class JobRecommendationServiceTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 12, 20);
    private static final Clock FIXED_CLOCK =
            Clock.fixed(Instant.parse("2026-12-20T05:00:00Z"), ZoneId.of("Asia/Ho_Chi_Minh"));

    @Mock private JobPostingRepository jobPostingRepository;
    @Mock private JobPostingSkillRepository jobPostingSkillRepository;
    @Mock private UserSkillRepository userSkillRepository;
    @Mock private CandidateProfileRepository candidateProfileRepository;
    @Mock private SavedOccupationRepository savedOccupationRepository;

    private JobRecommendationService service;

    @BeforeEach
    void setUp() {
        service = new JobRecommendationService(
                jobPostingRepository, jobPostingSkillRepository, userSkillRepository,
                candidateProfileRepository, savedOccupationRepository,
                new JobVisibilityPolicy(FIXED_CLOCK), new JobRecommendationEngine());
    }

    private JobPostingEntity eligibleJob(Long id, String title) {
        CompanyEntity c = new CompanyEntity();
        c.setId(1L);
        c.setName("Acme");
        c.setIndustry("IT");
        c.setModerationStatus("APPROVED");

        JobPostingEntity j = new JobPostingEntity();
        j.setId(id);
        j.setCompany(c);
        j.setTitle(title);
        j.setLocation("TP. Hồ Chí Minh");
        j.setWorkMode("HYBRID");
        j.setJobStatus("OPEN");
        j.setModerationStatus("APPROVED");
        return j;
    }

    @Test
    void validatesUserIdLimitAndTargetOccupationId() {
        assertEquals("UNAUTHORIZED",
                assertThrows(ApiException.class, () -> service.recommendJobs(null, 10, null)).getErrorCode());
        assertEquals("INVALID_LIMIT",
                assertThrows(ApiException.class, () -> service.recommendJobs(1L, 0, null)).getErrorCode());
        assertEquals("INVALID_LIMIT",
                assertThrows(ApiException.class, () -> service.recommendJobs(1L, 51, null)).getErrorCode());
        assertEquals("INVALID_JOB_FILTER",
                assertThrows(ApiException.class, () -> service.recommendJobs(1L, 10, 0L)).getErrorCode());

        // Valid limit boundaries: 1 and 50 succeed
        when(jobPostingRepository.findPubliclyEligibleJobs(TODAY)).thenReturn(List.of());
        assertEquals(JobRecommendationStatus.NO_ACTIVE_JOBS, service.recommendJobs(1L, 1, null).status());
        assertEquals(JobRecommendationStatus.NO_ACTIVE_JOBS, service.recommendJobs(1L, 50, null).status());
    }

    @Test
    void returnsNoActiveJobsWhenCatalogEmpty() {
        when(jobPostingRepository.findPubliclyEligibleJobs(TODAY)).thenReturn(List.of());
        var res = service.recommendJobs(1L, 10, null);
        assertEquals(JobRecommendationStatus.NO_ACTIVE_JOBS, res.status());
        assertTrue(res.items().isEmpty());
    }

    @Test
    void returnsInsufficientProfileForBioOnlyOrHeadlineOnly() {
        when(jobPostingRepository.findPubliclyEligibleJobs(TODAY)).thenReturn(List.of(eligibleJob(1L, "Java Dev")));
        when(userSkillRepository.findByUserId(1L)).thenReturn(List.of());
        when(savedOccupationRepository.findAllOwned(1L)).thenReturn(List.of());

        CandidateProfile bioOnly = new CandidateProfile();
        bioOnly.setBio("Hello world");
        when(candidateProfileRepository.findByUserId(1L)).thenReturn(Optional.of(bioOnly));
        assertEquals(JobRecommendationStatus.INSUFFICIENT_PROFILE, service.recommendJobs(1L, 10, null).status());

        CandidateProfile headlineOnly = new CandidateProfile();
        headlineOnly.setHeadline("Student");
        when(candidateProfileRepository.findByUserId(1L)).thenReturn(Optional.of(headlineOnly));
        assertEquals(JobRecommendationStatus.INSUFFICIENT_PROFILE, service.recommendJobs(1L, 10, null).status());
    }

    @Test
    void returnsNoMatchWhenActiveJobsExistButZeroEvidenceMatches() {
        JobPostingEntity job = eligibleJob(1L, "Java Dev");
        Skill java = new Skill();
        java.setId(1L);
        java.setCode("SK-JAVA");
        java.setName("Java");

        Skill python = new Skill();
        python.setId(2L);
        python.setCode("SK-PY");
        python.setName("Python");

        UserSkill us = new UserSkill();
        us.setSkill(python);
        us.setProficiencyLevel("ADVANCED");

        when(jobPostingRepository.findPubliclyEligibleJobs(TODAY)).thenReturn(List.of(job));
        when(userSkillRepository.findByUserId(1L)).thenReturn(List.of(us));
        when(candidateProfileRepository.findByUserId(1L)).thenReturn(Optional.empty());
        when(savedOccupationRepository.findAllOwned(1L)).thenReturn(List.of());
        when(jobPostingSkillRepository.findByJobPostingIdInWithSkill(any()))
                .thenReturn(List.of(new JobPostingSkill(job, java, true)));

        var res = service.recommendJobs(1L, 10, null);
        assertEquals(JobRecommendationStatus.NO_MATCH, res.status());
        assertTrue(res.items().isEmpty());
    }

    @Test
    void returnsSuccessWhenMatchedSkillEvidenceExists() {
        JobPostingEntity job = eligibleJob(1L, "Java Dev");
        Skill java = new Skill();
        java.setId(1L);
        java.setCode("SK-JAVA");
        java.setName("Java");

        UserSkill us = new UserSkill();
        us.setSkill(java);
        us.setProficiencyLevel("ADVANCED");

        when(jobPostingRepository.findPubliclyEligibleJobs(TODAY)).thenReturn(List.of(job));
        when(userSkillRepository.findByUserId(1L)).thenReturn(List.of(us));
        when(candidateProfileRepository.findByUserId(1L)).thenReturn(Optional.empty());
        when(savedOccupationRepository.findAllOwned(1L)).thenReturn(List.of());
        when(jobPostingSkillRepository.findByJobPostingIdInWithSkill(any()))
                .thenReturn(List.of(new JobPostingSkill(job, java, true)));

        var res = service.recommendJobs(1L, 10, null);
        assertEquals(JobRecommendationStatus.SUCCESS, res.status());
        assertEquals(1, res.items().size());
        assertEquals(60.0, res.items().get(0).finalScore());
    }
}
