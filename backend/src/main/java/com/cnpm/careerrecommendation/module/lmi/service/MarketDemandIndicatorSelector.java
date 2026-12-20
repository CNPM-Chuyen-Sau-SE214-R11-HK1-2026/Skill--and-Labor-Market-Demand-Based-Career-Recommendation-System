package com.cnpm.careerrecommendation.module.lmi.service;

import com.cnpm.careerrecommendation.entity.CandidateProfile;
import com.cnpm.careerrecommendation.entity.MarketDemandIndicator;
import java.util.List;
import java.util.Map;

/**
 * Shared rule for choosing a single latest {@link MarketDemandIndicator} snapshot for a candidate:
 * prioritize region derived from {@code preferredProvinceCode}, preserve backward compatibility
 * with legacy {@code preferredLocation}, fall back to {@code NATIONAL}, then fall back to the
 * first indicator in the provided list (newest snapshot across regions).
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

  public static MarketDemandIndicator select(
      CandidateProfile profile, List<MarketDemandIndicator> indicators) {
    return select(profile, indicators, false);
  }

  /**
   * Picks the indicator for a candidate. Sampled indicators are ignored unless {@code
   * sampledDemandEnabled} is set, in which case a fresh sample for the candidate's location is
   * used only when no published indicator matches that location.
   */
  public static MarketDemandIndicator select(
      CandidateProfile profile,
      List<MarketDemandIndicator> indicators,
      boolean sampledDemandEnabled) {
    if (indicators == null || indicators.isEmpty()) {
      return null;
    }
    String location = null;
    if (profile != null) {
      String regionFromProvince = resolveRegionFromProvinceCode(profile.getPreferredProvinceCode());
      location = regionFromProvince != null ? regionFromProvince : profile.getPreferredLocation();
    }
    return select(location, indicators, sampledDemandEnabled);
  }

  public static MarketDemandIndicator select(
      String preferredLocation, List<MarketDemandIndicator> indicators) {
    return select(preferredLocation, indicators, false);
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
    return indicators.stream()
        .filter(MarketDemandIndicatorSelector::isPublished)
        .findFirst()
        .orElse(null);
  }

  private static boolean isPublished(MarketDemandIndicator indicator) {
    return indicator != null && !indicator.isSampled();
  }

  private static boolean regionEquals(MarketDemandIndicator indicator, String region) {
    return indicator.getRegion() != null && region.equalsIgnoreCase(indicator.getRegion().trim());
  }
}
