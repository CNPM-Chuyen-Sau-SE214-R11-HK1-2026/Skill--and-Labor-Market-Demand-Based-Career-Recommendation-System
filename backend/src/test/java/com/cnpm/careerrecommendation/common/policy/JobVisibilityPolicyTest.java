package com.cnpm.careerrecommendation.common.policy;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.cnpm.careerrecommendation.common.entity.CompanyEntity;
import com.cnpm.careerrecommendation.common.entity.JobPostingEntity;
import com.cnpm.careerrecommendation.config.ClockConfig;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;

class JobVisibilityPolicyTest {

    private static final Instant FIXED_INSTANT = Instant.parse("2026-12-20T18:00:00Z"); // 2026-12-21 in Asia/Ho_Chi_Minh

    private JobPostingEntity eligibleJob(LocalDate deadline) {
        CompanyEntity company = new CompanyEntity();
        company.setId(1L);
        company.setModerationStatus("APPROVED");

        JobPostingEntity job = new JobPostingEntity();
        job.setId(10L);
        job.setCompany(company);
        job.setModerationStatus("APPROVED");
        job.setJobStatus("OPEN");
        job.setApplicationDeadline(deadline);
        return job;
    }

    @Test
    void todayUsesExplicitBusinessTimeZone() {
        Clock utcClock = Clock.fixed(FIXED_INSTANT, ZoneOffset.UTC);
        JobVisibilityPolicy policy = new JobVisibilityPolicy(utcClock);
        // 18:00Z on Dec 20 is 01:00+07 on Dec 21 in Asia/Ho_Chi_Minh
        assertEquals(LocalDate.of(2026, 12, 21), policy.today());
        assertEquals(ClockConfig.BUSINESS_ZONE.getId(), "Asia/Ho_Chi_Minh");
    }

    @Test
    void approvesOpenNonExpiredJobsIncludingNullAndTodayDeadline() {
        Clock clock = Clock.fixed(FIXED_INSTANT, ClockConfig.BUSINESS_ZONE);
        JobVisibilityPolicy policy = new JobVisibilityPolicy(clock);
        LocalDate today = policy.today();

        assertTrue(policy.isPubliclyEligible(eligibleJob(null)));
        assertTrue(policy.isPubliclyEligible(eligibleJob(today)));
        assertTrue(policy.isPubliclyEligible(eligibleJob(today.plusDays(1))));
        assertFalse(policy.isPubliclyEligible(eligibleJob(today.minusDays(1))));
    }

    @Test
    void rejectsClosedUnapprovedOrHiddenCompanyJobs() {
        Clock clock = Clock.fixed(FIXED_INSTANT, ClockConfig.BUSINESS_ZONE);
        JobVisibilityPolicy policy = new JobVisibilityPolicy(clock);

        assertFalse(policy.isPubliclyEligible(null));

        JobPostingEntity noCompany = eligibleJob(null);
        noCompany.setCompany(null);
        assertFalse(policy.isPubliclyEligible(noCompany));

        JobPostingEntity closed = eligibleJob(null);
        closed.setJobStatus("CLOSED");
        assertFalse(policy.isPubliclyEligible(closed));

        JobPostingEntity pendingJob = eligibleJob(null);
        pendingJob.setModerationStatus("PENDING");
        assertFalse(policy.isPubliclyEligible(pendingJob));

        JobPostingEntity hiddenCompany = eligibleJob(null);
        hiddenCompany.getCompany().setModerationStatus("HIDDEN");
        assertFalse(policy.isPubliclyEligible(hiddenCompany));
    }
}
