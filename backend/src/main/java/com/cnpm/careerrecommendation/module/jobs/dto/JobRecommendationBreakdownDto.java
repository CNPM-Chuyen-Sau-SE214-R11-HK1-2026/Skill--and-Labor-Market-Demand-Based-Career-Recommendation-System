package com.cnpm.careerrecommendation.module.jobs.dto;

public record JobRecommendationBreakdownDto(
        double skillMatchPct,
        double occupationAlignPct,
        double preferenceMatchPct,
        String formula,
        boolean skillCapApplied) {
}
