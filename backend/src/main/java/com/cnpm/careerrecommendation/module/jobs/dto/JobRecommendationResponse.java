package com.cnpm.careerrecommendation.module.jobs.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record JobRecommendationResponse(
        int rank,
        Long jobId,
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
        boolean demo,
        Instant createdAt,
        double finalScore,
        JobRecommendationBreakdownDto scoreBreakdown,
        List<JobSkillDto> matchedSkills,
        List<JobSkillDto> missingSkills,
        List<String> contributingCriteria,
        List<String> unmatchedOrMissingNotes) {
}
