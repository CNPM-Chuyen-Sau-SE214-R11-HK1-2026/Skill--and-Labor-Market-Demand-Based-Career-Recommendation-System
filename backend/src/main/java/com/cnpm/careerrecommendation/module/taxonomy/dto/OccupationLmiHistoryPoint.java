package com.cnpm.careerrecommendation.module.taxonomy.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record OccupationLmiHistoryPoint(
        LocalDate snapshotDate,
        String region,
        BigDecimal demandScore,
        BigDecimal growthRatePct,
        Integer openJobPostingsCount,
        BigDecimal competitiveIndex
) {
}
