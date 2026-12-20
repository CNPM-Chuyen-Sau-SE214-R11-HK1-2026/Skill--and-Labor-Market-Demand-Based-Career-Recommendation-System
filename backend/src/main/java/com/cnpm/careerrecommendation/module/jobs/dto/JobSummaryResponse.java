package com.cnpm.careerrecommendation.module.jobs.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record JobSummaryResponse(
        Long id,
        String title,
        Long companyId,
        String companyName,
        String companyIndustry,
        Long occupationId,
        String occupationTitle,
        String location,
        String workMode,
        String experienceLevel,
        BigDecimal salaryMin,
        BigDecimal salaryMax,
        LocalDate applicationDeadline,
        List<JobSkillDto> skills,
        boolean demo,
        Instant createdAt) {
}
