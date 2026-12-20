package com.cnpm.careerrecommendation.common.policy;

import com.cnpm.careerrecommendation.common.entity.JobPostingEntity;
import com.cnpm.careerrecommendation.config.ClockConfig;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Objects;
import org.springframework.stereotype.Component;

/**
 * Single source of truth for public job posting eligibility (BR-UC21-01, BR-UC21-02, BR-UC22-03).
 * Uses an injected Clock pinned to the explicit business time zone (Asia/Ho_Chi_Minh).
 */
@Component
public class JobVisibilityPolicy {

    public static final String STATUS_APPROVED = "APPROVED";
    public static final String JOB_STATUS_OPEN = "OPEN";

    private final Clock clock;

    public JobVisibilityPolicy(Clock clock) {
        this.clock = Objects.requireNonNull(clock, "clock must not be null");
    }

    public LocalDate today() {
        return LocalDate.now(clock.withZone(ClockConfig.BUSINESS_ZONE));
    }

    public boolean isPubliclyEligible(JobPostingEntity job) {
        return isPubliclyEligible(job, today());
    }

    public boolean isPubliclyEligible(JobPostingEntity job, LocalDate referenceDate) {
        if (job == null || job.getCompany() == null) {
            return false;
        }
        LocalDate deadline = job.getApplicationDeadline();
        return STATUS_APPROVED.equals(job.getModerationStatus())
                && STATUS_APPROVED.equals(job.getCompany().getModerationStatus())
                && JOB_STATUS_OPEN.equals(job.getJobStatus())
                && (deadline == null || !deadline.isBefore(referenceDate));
    }
}
