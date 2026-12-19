package com.cnpm.careerrecommendation.module.lmi.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;

public record AdminLmiRecord(
        Long id, Long occupationId, String occupationCode, String occupationTitle, String region,
        LocalDate snapshotDate, BigDecimal demandScore, Integer openJobPostingsCount,
        BigDecimal growthRatePct, BigDecimal competitiveIndex, OffsetDateTime updatedAt
) {}
