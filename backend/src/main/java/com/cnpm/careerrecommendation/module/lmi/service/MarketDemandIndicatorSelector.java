package com.cnpm.careerrecommendation.module.lmi.service;

import com.cnpm.careerrecommendation.entity.CandidateProfile;
import com.cnpm.careerrecommendation.entity.MarketDemandIndicator;
import java.util.List;
import java.util.Map;

/**
 * Shared rule for choosing a single latest {@link MarketDemandIndicator} snapshot for a candidate:
 * 1) published indicator matching the candidate's preferred region (derived from {@code
 * preferredProvinceCode}, or falling back to legacy {@code preferredLocation}), 2) fresh sampled
 * indicator for that preferred region when {@code sampledDemandEnabled} is enabled, 3) published
 * {@code NATIONAL} indicator, or 4) {@code null} when neither the preferred region nor {@code
 * NATIONAL} is available (never falling back to an unrelated region).
 */
public final class MarketDemandIndicatorSelector {

  public static final String PROVINCE_CODE_HANOI = "01";
  public static final String PROVINCE_CODE_DANANG = "48";
  public static final String PROVINCE_CODE_HCMC = "79";

  private static final Map<String, String> PROVINCE_CODE_TO_REGION =
      Map.of(
          PROVINCE_CODE_HANOI, MarketDemandIndicator.REGION_HANOI,
          PROVINCE_CODE_DANANG, MarketDemandIndicator.REGION_DANANG,
          PROVINCE_CODE_HCMC, MarketDemandIndicator.REGION_HCMC);

  private MarketDemandIndicatorSelector() {}

  public static String resolveRegionFromProvinceCode(String provinceCode) {
    if (provinceCode == null || provinceCode.isBlank()) {
      return null;
    }
    return PROVINCE_CODE_TO_REGION.getOrDefault(
        provinceCode.trim(), MarketDemandIndicator.REGION_NATIONAL);
  }

  /**
   * Resolves the normalized preferred LMI region for a candidate: maps {@code
   * preferredProvinceCode} when present, otherwise falls back to the trimmed legacy {@code
   * preferredLocation} (or {@code null} when absent or blank).
   */
  public static String resolvePreferredRegion(CandidateProfile profile) {
    if (profile == null) {
      return null;
    }
    String regionFromProvince = resolveRegionFromProvinceCode(profile.getPreferredProvinceCode());
    if (regionFromProvince != null) {
      return regionFromProvince;
    }
    String legacyLocation = profile.getPreferredLocation();
    if (legacyLocation == null || legacyLocation.isBlank()) {
      return null;
    }
    return legacyLocation.trim();
  }

  /**
   * Picks the indicator for a candidate following the precedence: published preferred region, fresh
   * sampled preferred region (only when {@code sampledDemandEnabled} is {@code true}), published
   * {@code NATIONAL}, otherwise {@code null}.
   */
  public static MarketDemandIndicator select(
      CandidateProfile profile,
      List<MarketDemandIndicator> indicators,
      boolean sampledDemandEnabled) {
    if (indicators == null || indicators.isEmpty()) {
      return null;
    }
    return select(resolvePreferredRegion(profile), indicators, sampledDemandEnabled);
  }

  public static MarketDemandIndicator select(
      String preferredLocation,
      List<MarketDemandIndicator> indicators,
      boolean sampledDemandEnabled) {
    if (indicators == null || indicators.isEmpty()) {
      return null;
    }
    if (preferredLocation != null && !preferredLocation.isBlank()) {
      String normalizedLocation = preferredLocation.trim();
      for (MarketDemandIndicator indicator : indicators) {
        if (isPublished(indicator) && regionEquals(indicator, normalizedLocation)) {
          return indicator;
        }
      }
      if (sampledDemandEnabled) {
        String sampleRegion = MarketDemandIndicator.SAMPLE_REGION_PREFIX + normalizedLocation;
        for (MarketDemandIndicator indicator : indicators) {
          if (indicator != null
              && indicator.isSampled()
              && !indicator.isSampleStale()
              && regionEquals(indicator, sampleRegion)) {
            return indicator;
          }
        }
      }
    }
    for (MarketDemandIndicator indicator : indicators) {
      if (isPublished(indicator) && regionEquals(indicator, MarketDemandIndicator.REGION_NATIONAL)) {
        return indicator;
      }
    }
    return null;
  }

  private static boolean isPublished(MarketDemandIndicator indicator) {
    return indicator != null && !indicator.isSampled();
  }

  private static boolean regionEquals(MarketDemandIndicator indicator, String region) {
    return indicator.getRegion() != null && region.equalsIgnoreCase(indicator.getRegion().trim());
  }
}
