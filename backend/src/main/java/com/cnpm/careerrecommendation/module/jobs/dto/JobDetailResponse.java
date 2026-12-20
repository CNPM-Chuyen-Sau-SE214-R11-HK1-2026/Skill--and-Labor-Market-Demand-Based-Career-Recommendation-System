package com.cnpm.careerrecommendation.module.jobs.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record JobDetailResponse(
        Long id,
        String title,
        Long occupationId,
        String occupationCode,
        String occupationTitle,
        String location,
        String workMode,
        String experienceLevel,
        BigDecimal salaryMin,
        BigDecimal salaryMax,
        String description,
        String requirements,
        String benefits,
        LocalDate applicationDeadline,
        List<JobSkillDto> skills,
        PublicCompanyDetailDto company,
        boolean demo,
        Instant createdAt) {
}
