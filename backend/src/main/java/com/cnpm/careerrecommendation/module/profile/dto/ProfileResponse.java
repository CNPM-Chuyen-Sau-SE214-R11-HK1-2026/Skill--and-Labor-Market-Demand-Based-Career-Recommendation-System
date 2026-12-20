package com.cnpm.careerrecommendation.module.profile.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record ProfileResponse(
        Long id,
        Long userId,
        String headline,
        BigDecimal yearsOfExperience,
        BigDecimal expectedSalaryMin,
        BigDecimal expectedSalaryMax,
        String preferredLocation,
        String workMode,
        String targetIndustry,
        long skillsCount,
        Instant updatedAt,
        String salaryCurrency,
        String salaryPeriod,
        String preferredProvinceCode,
        List<PreferredWardDto> preferredWards,
        List<Long> targetOccupationIds,
        String careerGoal,
        String recommendationPriority) {

    public ProfileResponse(Long id, Long userId, String headline, BigDecimal yearsOfExperience,
                           BigDecimal expectedSalaryMin, BigDecimal expectedSalaryMax,
                           String preferredLocation, String workMode, String targetIndustry,
                           long skillsCount, Instant updatedAt) {
        this(id, userId, headline, yearsOfExperience, expectedSalaryMin, expectedSalaryMax,
                preferredLocation, workMode, targetIndustry, skillsCount, updatedAt,
                "VND", "MONTH", null, List.of(), List.of(), null, "BALANCED");
    }
}
