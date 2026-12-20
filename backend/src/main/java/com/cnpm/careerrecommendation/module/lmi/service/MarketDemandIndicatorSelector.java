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
    if (indicators == null || indicators.isEmpty()) {
      return null;
    }
    if (profile != null) {
      String regionFromProvince = resolveRegionFromProvinceCode(profile.getPreferredProvinceCode());
      if (regionFromProvince != null) {
        return select(regionFromProvince, indicators);
      }
      return select(profile.getPreferredLocation(), indicators);
    }
    return select((String) null, indicators);
  }

  public static MarketDemandIndicator select(
      String preferredLocation, List<MarketDemandIndicator> indicators) {
    if (indicators == null || indicators.isEmpty()) {
      return null;
    }
    if (preferredLocation != null && !preferredLocation.isBlank()) {
      String normalizedLocation = preferredLocation.trim();
      for (MarketDemandIndicator indicator : indicators) {
        if (indicator != null
            && indicator.getRegion() != null
            && normalizedLocation.equalsIgnoreCase(indicator.getRegion().trim())) {
          return indicator;
        }
      }
    }
    for (MarketDemandIndicator indicator : indicators) {
      if (indicator != null
          && indicator.getRegion() != null
          && MarketDemandIndicator.REGION_NATIONAL.equalsIgnoreCase(indicator.getRegion().trim())) {
        return indicator;
      }
    }
    return indicators.get(0);
  }
}
