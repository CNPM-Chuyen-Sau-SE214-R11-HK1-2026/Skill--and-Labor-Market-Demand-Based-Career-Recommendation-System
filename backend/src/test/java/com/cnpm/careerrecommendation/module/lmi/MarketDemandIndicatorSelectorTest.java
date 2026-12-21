package com.cnpm.careerrecommendation.module.lmi;

import static org.assertj.core.api.Assertions.assertThat;

import com.cnpm.careerrecommendation.entity.CandidateProfile;
import com.cnpm.careerrecommendation.entity.MarketDemandIndicator;
import com.cnpm.careerrecommendation.entity.Occupation;
import com.cnpm.careerrecommendation.module.lmi.service.MarketDemandIndicatorSelector;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class MarketDemandIndicatorSelectorTest {

  private final Occupation occupation =
      new Occupation("SOC-15-1252", "Software Developer", "IT", null);

  @Test
  void selectsCanonicalDanangWithoutPolicyChanges() {
    MarketDemandIndicator danang = indicator("DANANG", "0.00");
    MarketDemandIndicator national = indicator("NATIONAL", "80.00");
    assertThat(MarketDemandIndicatorSelector.select(profileWithLocation("DANANG"),
        List.of(national, danang), false)).isSameAs(danang);
  }

  @Test
  @DisplayName("Returns null when indicator list is null or empty")
  void returnsNullForEmptyIndicators() {
    CandidateProfile profile = profileWithLocation("HCMC");
    assertThat(MarketDemandIndicatorSelector.select(profile, null, false)).isNull();
    assertThat(MarketDemandIndicatorSelector.select(profile, List.of(), false)).isNull();
    assertThat(MarketDemandIndicatorSelector.select("HCMC", null, true)).isNull();
    assertThat(MarketDemandIndicatorSelector.select("HCMC", List.of(), true)).isNull();
  }

  @Test
  @DisplayName("Prefers published indicator matching preferred region over NATIONAL")
  void selectsPreferredLocationOverNational() {
    MarketDemandIndicator hanoi = indicator("HANOI", "79.00");
    MarketDemandIndicator national = indicator("NATIONAL", "80.00");
    MarketDemandIndicator hcmc = indicator("HCMC", "82.50");

    MarketDemandIndicator selected =
        MarketDemandIndicatorSelector.select(
            profileWithLocation("  hcmc "), List.of(hanoi, national, hcmc), false);

    assertThat(selected).isSameAs(hcmc);
    assertThat(selected.getRegion()).isEqualTo("HCMC");
    assertThat(selected.getDemandScore()).isEqualByComparingTo("82.50");
  }

  @Test
  @DisplayName("Falls back to NATIONAL when preferred region is absent, blank, or unmatched")
  void fallsBackToNational() {
    MarketDemandIndicator hanoi = indicator("HANOI", "79.00");
    MarketDemandIndicator national = indicator("NATIONAL", "80.00");

    assertThat(
            MarketDemandIndicatorSelector.select(
                profileWithLocation("DANANG"), List.of(hanoi, national), false))
        .isSameAs(national);
    assertThat(
            MarketDemandIndicatorSelector.select(
                profileWithLocation("   "), List.of(hanoi, national), false))
        .isSameAs(national);
    assertThat(
            MarketDemandIndicatorSelector.select(
                (CandidateProfile) null, List.of(hanoi, national), false))
        .isSameAs(national);
  }

  @Test
  @DisplayName("Returns null when only an unrelated region exists and NATIONAL is absent")
  void returnsNullWhenOnlyUnrelatedRegionExists() {
    MarketDemandIndicator hanoi = indicator("HANOI", "79.00");

    assertThat(
            MarketDemandIndicatorSelector.select(
                profileWithLocation("DANANG"), List.of(hanoi), false))
        .isNull();
    assertThat(
            MarketDemandIndicatorSelector.select(
                profileWithProvince("48", "Thành phố Đà Nẵng"), List.of(hanoi), true))
        .isNull();
    assertThat(
            MarketDemandIndicatorSelector.select(
                (CandidateProfile) null, List.of(hanoi), false))
        .isNull();
    assertThat(
            MarketDemandIndicatorSelector.select(
                profileWithLocation("   "), List.of(hanoi), false))
        .isNull();
  }

  @Test
  @DisplayName("Uses fresh sample only when flag is enabled, ignores stale sample, and yields to published region")
  void handlesSampledIndicatorsAccordingToFlagAndFreshness() {
    LocalDate today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
    MarketDemandIndicator freshSample = sampledIndicator("TECHJOBS_HCMC", "88.00", today);
    MarketDemandIndicator staleSample =
        sampledIndicator("TECHJOBS_HCMC", "89.00", today.minusDays(3));
    MarketDemandIndicator national = indicator("NATIONAL", "80.00");
    MarketDemandIndicator publishedHcmc = indicator("HCMC", "84.00");
    CandidateProfile hcmcProfile = profileWithLocation("HCMC");

    assertThat(
            MarketDemandIndicatorSelector.select(
                hcmcProfile, List.of(freshSample, national), true))
        .isSameAs(freshSample);
    assertThat(
            MarketDemandIndicatorSelector.select(
                hcmcProfile, List.of(freshSample, national), false))
        .isSameAs(national);
    assertThat(
            MarketDemandIndicatorSelector.select(
                hcmcProfile, List.of(freshSample, national, publishedHcmc), true))
        .isSameAs(publishedHcmc);
    assertThat(
            MarketDemandIndicatorSelector.select(
                hcmcProfile, List.of(staleSample, national), true))
        .isSameAs(national);
    assertThat(
            MarketDemandIndicatorSelector.select(
                hcmcProfile, List.of(staleSample), true))
        .isNull();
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
                profileWithProvince("79", "Thành phố Hồ Chí Minh"), all, false))
        .isSameAs(hcmc);
    assertThat(
            MarketDemandIndicatorSelector.select(
                profileWithProvince("01", "HCMC"), all, false))
        .isSameAs(hanoi);
    assertThat(
            MarketDemandIndicatorSelector.select(
                profileWithProvince("48", "Thành phố Đà Nẵng"), all, false))
        .isSameAs(danang);
    assertThat(
            MarketDemandIndicatorSelector.select(
                profileWithProvince("92", "HCMC"), all, false))
        .isSameAs(national);
    assertThat(
            MarketDemandIndicatorSelector.select(
                profileWithProvince("79", "Thành phố Hồ Chí Minh"),
                List.of(hanoi, national),
                false))
        .isSameAs(national);
    assertThat(MarketDemandIndicatorSelector.resolveRegionFromProvinceCode(" 79 "))
        .isEqualTo("HCMC");
    assertThat(MarketDemandIndicatorSelector.resolveRegionFromProvinceCode("   ")).isNull();
  }

  @Test
  @DisplayName("resolvePreferredRegion normalizes province code first and falls back to trimmed legacy location")
  void resolvesPreferredRegionFromProfile() {
    assertThat(MarketDemandIndicatorSelector.resolvePreferredRegion(null)).isNull();
    assertThat(
            MarketDemandIndicatorSelector.resolvePreferredRegion(
                profileWithProvince("01", "HCMC")))
        .isEqualTo("HANOI");
    assertThat(
            MarketDemandIndicatorSelector.resolvePreferredRegion(
                profileWithProvince("48", "Thành phố Đà Nẵng")))
        .isEqualTo("DANANG");
    assertThat(
            MarketDemandIndicatorSelector.resolvePreferredRegion(
                profileWithProvince(" 79 ", "Thành phố Hồ Chí Minh")))
        .isEqualTo("HCMC");
    assertThat(
            MarketDemandIndicatorSelector.resolvePreferredRegion(
                profileWithProvince("92", "Thành phố Cần Thơ")))
        .isEqualTo("NATIONAL");
    assertThat(
            MarketDemandIndicatorSelector.resolvePreferredRegion(
                profileWithProvince("   ", "  HANOI  ")))
        .isEqualTo("HANOI");
    assertThat(
            MarketDemandIndicatorSelector.resolvePreferredRegion(
                profileWithLocation("  hcmc  ")))
        .isEqualTo("hcmc");
    assertThat(
            MarketDemandIndicatorSelector.resolvePreferredRegion(
                profileWithLocation("   ")))
        .isNull();
    assertThat(
            MarketDemandIndicatorSelector.resolvePreferredRegion(
                profileWithLocation(null)))
        .isNull();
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

  private MarketDemandIndicator sampledIndicator(
      String region, String demandScore, LocalDate snapshotDate) {
    MarketDemandIndicator sampled =
        new MarketDemandIndicator(occupation, region, new BigDecimal(demandScore), snapshotDate);
    ReflectionTestUtils.setField(sampled, "sourceObservationId", 42L);
    return sampled;
  }
}
