package com.cnpm.careerrecommendation.module.jobs.dto;

import com.cnpm.careerrecommendation.common.entity.CompanyEntity;
import com.cnpm.careerrecommendation.common.entity.JobPostingEntity;
import com.cnpm.careerrecommendation.entity.Occupation;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

/**
 * Bookmark response for UC-24.
 * When available == false (P0-02), all job/company fields remain null and are omitted from JSON
 * so hidden, rejected, closed, or expired content is never leaked.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record SavedJobResponse(
        Long jobId,
        boolean available,
        Instant savedAt,
        String title,
        Long companyId,
        String companyName,
        String location,
        String workMode,
        String experienceLevel,
        BigDecimal salaryMin,
        BigDecimal salaryMax,
        LocalDate applicationDeadline,
        Long occupationId,
        String occupationTitle,
        Boolean demo) {

    public static SavedJobResponse available(JobPostingEntity job, Instant savedAt) {
        CompanyEntity c = job.getCompany();
        Occupation o = job.getOccupation();
        return new SavedJobResponse(
                job.getId(),
                true,
                savedAt,
                job.getTitle(),
                c == null ? null : c.getId(),
                c == null ? null : c.getName(),
                job.getLocation(),
                job.getWorkMode(),
                job.getExperienceLevel(),
                job.getSalaryMin(),
                job.getSalaryMax(),
                job.getApplicationDeadline(),
                o == null ? null : o.getId(),
                o == null ? null : o.getTitle(),
                job.isDemo());
    }

    public static SavedJobResponse redacted(Long jobId, Instant savedAt) {
        return new SavedJobResponse(
                jobId,
                false,
                savedAt,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null);
    }
}
