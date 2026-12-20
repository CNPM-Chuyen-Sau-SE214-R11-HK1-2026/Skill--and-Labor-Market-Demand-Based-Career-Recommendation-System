package com.cnpm.careerrecommendation.module.lmi.dto;

import com.cnpm.careerrecommendation.entity.CandidateProfile;
import com.cnpm.careerrecommendation.entity.MarketDemandIndicator;
import com.cnpm.careerrecommendation.module.lmi.service.MarketDemandIndicatorSelector;
import java.time.LocalDate;

public record MarketEvidence(String origin, String status, String region, LocalDate observationDate,
                             Integer windowDays, boolean fallbackRegion) {
    public static MarketEvidence describe(MarketDemandIndicator indicator, CandidateProfile profile) {
        return describe(indicator, MarketDemandIndicatorSelector.resolvePreferredRegion(profile));
    }

    public static MarketEvidence describe(MarketDemandIndicator indicator, String preferredRegion) {
        if (indicator == null) return new MarketEvidence("NONE", "UNAVAILABLE", null, null, null, false);
        return describe(indicator.getDataOrigin(), indicator.getRegion(), indicator.getSnapshotDate(),
                indicator.getSampleWindowDays(), preferredRegion);
    }

    public static MarketEvidence describe(String origin, String region, LocalDate date, Integer days, String preferredRegion) {
        boolean sampled = region != null && region.startsWith(MarketDemandIndicator.SAMPLE_REGION_PREFIX);
        if (sampled)
            region = region.substring(MarketDemandIndicator.SAMPLE_REGION_PREFIX.length());
        return new MarketEvidence(sampled ? "SAMPLE" : origin == null ? "LEGACY" : origin,
                sampled && MarketDemandIndicator.isStaleSampleDate(date) ? "STALE" : "AVAILABLE", region, date,
                days, preferredRegion != null && !preferredRegion.isBlank()
                && !preferredRegion.strip().equalsIgnoreCase(region));
    }
}
