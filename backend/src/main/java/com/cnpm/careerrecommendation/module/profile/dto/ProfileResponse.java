package com.cnpm.careerrecommendation.module.profile.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record ProfileResponse(
        Long id, Long userId, String headline, BigDecimal yearsOfExperience,
        BigDecimal expectedSalaryMin, BigDecimal expectedSalaryMax,
        String preferredLocation, String workMode, String targetIndustry,
        String careerGoal, String recommendationPriority,
        long skillsCount, Instant updatedAt) {

    public ProfileResponse(Long id, Long userId, String headline, BigDecimal yearsOfExperience,
                           BigDecimal expectedSalaryMin, BigDecimal expectedSalaryMax,
                           String preferredLocation, String workMode, String targetIndustry,
                           long skillsCount, Instant updatedAt) {
        this(id, userId, headline, yearsOfExperience, expectedSalaryMin, expectedSalaryMax,
                preferredLocation, workMode, targetIndustry, null, "BALANCED", skillsCount, updatedAt);
    }
}
