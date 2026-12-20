package com.cnpm.careerrecommendation.module.lmi;

import static org.assertj.core.api.Assertions.assertThat;

import com.cnpm.careerrecommendation.entity.CandidateProfile;
import com.cnpm.careerrecommendation.entity.MarketDemandIndicator;
import com.cnpm.careerrecommendation.entity.Occupation;
import com.cnpm.careerrecommendation.module.lmi.service.MarketDemandIndicatorSelector;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class MarketDemandIndicatorSelectorTest {

  private final Occupation occupation = new Occupation("SOC-15-1252", "Software Developer", "IT", null);

  @Test
  @DisplayName("Returns null when indicator list is null or empty")
  void returnsNullForEmptyIndicators() {
    CandidateProfile profile = profileWithLocation("HCMC");
    assertThat(MarketDemandIndicatorSelector.select(profile, null)).isNull();
    assertThat(MarketDemandIndicatorSelector.select(profile, List.of())).isNull();
  }

  @Test
  @DisplayName("Prefers candidate preferredLocation ignoring case and whitespace")
  void selectsPreferredLocationFirst() {
    MarketDemandIndicator hanoi = indicator("HANOI", "79.00");
    MarketDemandIndicator national = indicator("NATIONAL", "80.00");
    MarketDemandIndicator hcmc = indicator("HCMC", "82.50");

    MarketDemandIndicator selected =
        MarketDemandIndicatorSelector.select(
            profileWithLocation("  hcmc "), List.of(hanoi, national, hcmc));

    assertThat(selected).isSameAs(hcmc);
    assertThat(selected.getRegion()).isEqualTo("HCMC");
    assertThat(selected.getDemandScore()).isEqualByComparingTo("82.50");
  }

  @Test
  @DisplayName("Falls back to NATIONAL when preferredLocation is absent, blank, or unmatched")
  void fallsBackToNational() {
    MarketDemandIndicator hanoi = indicator("HANOI", "79.00");
    MarketDemandIndicator national = indicator("NATIONAL", "80.00");

    assertThat(
            MarketDemandIndicatorSelector.select(
                profileWithLocation("DANANG"), List.of(hanoi, national)))
        .isSameAs(national);
    assertThat(
            MarketDemandIndicatorSelector.select(
                profileWithLocation("   "), List.of(hanoi, national)))
        .isSameAs(national);
    assertThat(
            MarketDemandIndicatorSelector.select((CandidateProfile) null, List.of(hanoi, national)))
        .isSameAs(national);
  }

  @Test
  @DisplayName("Falls back to first latest indicator when neither preferredLocation nor NATIONAL exists")
  void fallsBackToFirstIndicator() {
    MarketDemandIndicator newestOther = indicator("HANOI", "79.00");
    MarketDemandIndicator olderOther = indicator("DANANG", "70.00");

    assertThat(
            MarketDemandIndicatorSelector.select(
                profileWithLocation("HCMC"), List.of(newestOther, olderOther)))
        .isSameAs(newestOther);
    assertThat(
            MarketDemandIndicatorSelector.select(
                (CandidateProfile) null, List.of(newestOther, olderOther)))
        .isSameAs(newestOther);
  }

  @Test
  @DisplayName("Maps preferredProvinceCode to LMI region and prioritizes it over legacy preferredLocation")
  void selectsRegionFromPreferredProvinceCode() {
    MarketDemandIndicator hanoi = indicator("HANOI", "79.00");
    MarketDemandIndicator danang = indicator("DANANG", "74.00");
    MarketDemandIndicator hcmc = indicator("HCMC", "85.00");
    MarketDemandIndicator national = indicator("NATIONAL", "80.00");
    List<MarketDemandIndicator> all = List.of(hanoi, danang, hcmc, national);

    assertThat(
            MarketDemandIndicatorSelector.select(
                profileWithProvince("79", "Thành phố Hồ Chí Minh"), all))
        .isSameAs(hcmc);
    assertThat(
            MarketDemandIndicatorSelector.select(
                profileWithProvince("01", "HCMC"), all))
        .isSameAs(hanoi);
    assertThat(
            MarketDemandIndicatorSelector.select(
                profileWithProvince("48", "Thành phố Đà Nẵng"), all))
        .isSameAs(danang);
    assertThat(
            MarketDemandIndicatorSelector.select(
                profileWithProvince("92", "HCMC"), all))
        .isSameAs(national);
    assertThat(
            MarketDemandIndicatorSelector.select(
                profileWithProvince("79", "Thành phố Hồ Chí Minh"), List.of(hanoi, national)))
        .isSameAs(national);
    assertThat(MarketDemandIndicatorSelector.resolveRegionFromProvinceCode(" 79 "))
        .isEqualTo("HCMC");
    assertThat(MarketDemandIndicatorSelector.resolveRegionFromProvinceCode("   ")).isNull();
  }

  private CandidateProfile profileWithLocation(String location) {
    CandidateProfile profile = new CandidateProfile();
    profile.setPreferredLocation(location);
    return profile;
  }

  private CandidateProfile profileWithProvince(String provinceCode, String location) {
    CandidateProfile profile = new CandidateProfile();
    profile.setPreferredProvinceCode(provinceCode);
    profile.setPreferredLocation(location);
    return profile;
  }

  private MarketDemandIndicator indicator(String region, String demandScore) {
    return new MarketDemandIndicator(
        occupation, region, new BigDecimal(demandScore), LocalDate.of(2026, 11, 1));
  }
}
