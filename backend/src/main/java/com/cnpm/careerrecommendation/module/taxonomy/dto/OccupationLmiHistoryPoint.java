package com.cnpm.careerrecommendation.module.taxonomy.dto;

import com.cnpm.careerrecommendation.module.lmi.dto.MarketEvidence;
import java.math.BigDecimal;
import java.time.LocalDate;

public record OccupationLmiHistoryPoint(
        LocalDate snapshotDate,
        String region,
        BigDecimal demandScore,
        BigDecimal growthRatePct,
        Integer openJobPostingsCount,
        BigDecimal competitiveIndex,
        MarketEvidence marketEvidence,
        java.time.OffsetDateTime updatedAt
) {
    public OccupationLmiHistoryPoint(LocalDate snapshotDate, String region, BigDecimal demandScore,
            BigDecimal growthRatePct, Integer openJobPostingsCount, BigDecimal competitiveIndex) {
        this(snapshotDate, region, demandScore, growthRatePct, openJobPostingsCount, competitiveIndex, null, null);
    }
}
