package com.cnpm.careerrecommendation.module.lmi;

import static org.assertj.core.api.Assertions.assertThat;

import com.cnpm.careerrecommendation.entity.CandidateProfile;
import com.cnpm.careerrecommendation.entity.MarketDemandIndicator;
import com.cnpm.careerrecommendation.entity.Occupation;
import com.cnpm.careerrecommendation.module.lmi.dto.MarketEvidence;
import com.cnpm.careerrecommendation.module.lmi.service.MarketDemandIndicatorSelector;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.test.util.ReflectionTestUtils;

class MarketEvidenceTest {

  private static final ZoneId VIETNAM_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
  private static final LocalDate PUBLISHED_DATE = LocalDate.of(2026, 11, 1);

  private final Occupation occupation =
      new Occupation("SOC-15-1252", "Software Developer", "IT", null);

  @ParameterizedTest(name = "{0}")
  @MethodSource("profileEvidenceCases")
  @DisplayName("Normalizes candidate preferred region before computing fallbackRegion")
  void describesPublishedEvidenceAgainstCandidateProfile(
      String scenario,
      CandidateProfile profile,
      String indicatorRegion,
      String expectedRegion,
      boolean expectedFallback) {
    MarketDemandIndicator indicator = publishedIndicator(indicatorRegion);

    MarketEvidence evidence = MarketEvidence.describe(indicator, profile);

    assertThat(evidence.origin()).isEqualTo("LEGACY");
    assertThat(evidence.status()).isEqualTo("AVAILABLE");
    assertThat(evidence.region()).isEqualTo(expectedRegion);
    assertThat(evidence.observationDate()).isEqualTo(PUBLISHED_DATE);
    assertThat(evidence.fallbackRegion()).isEqualTo(expectedFallback);
  }

  static Stream<Arguments> profileEvidenceCases() {
    return Stream.of(
        Arguments.of(
            "Province code 79 with full province name matches HCMC without fallback",
            profile(MarketDemandIndicatorSelector.PROVINCE_CODE_HCMC, "Thành phố Hồ Chí Minh"),
            MarketDemandIndicator.REGION_HCMC,
            MarketDemandIndicator.REGION_HCMC,
            false),
        Arguments.of(
            "Province code 79 falling back to NATIONAL marks fallbackRegion true",
            profile(MarketDemandIndicatorSelector.PROVINCE_CODE_HCMC, "Thành phố Hồ Chí Minh"),
            MarketDemandIndicator.REGION_NATIONAL,
            MarketDemandIndicator.REGION_NATIONAL,
            true),
        Arguments.of(
            "Non-hub province code 92 maps to NATIONAL without fallback",
            profile("92", "Thành phố Cần Thơ"),
            MarketDemandIndicator.REGION_NATIONAL,
            MarketDemandIndicator.REGION_NATIONAL,
            false),
        Arguments.of(
            "Legacy profile without province code uses preferredLocation HANOI without fallback",
            profile(null, "HANOI"),
            MarketDemandIndicator.REGION_HANOI,
            MarketDemandIndicator.REGION_HANOI,
            false),
        Arguments.of(
            "Null profile never marks fallbackRegion true",
            null,
            MarketDemandIndicator.REGION_NATIONAL,
            MarketDemandIndicator.REGION_NATIONAL,
            false));
  }

  @Test
  @DisplayName("Fresh sampled indicator for province code 79 reports SAMPLE origin without fallback")
  void describesFreshSampledIndicatorWithoutFallback() {
    LocalDate today = LocalDate.now(VIETNAM_ZONE);
    MarketDemandIndicator sampledHcmc =
        new MarketDemandIndicator(
            occupation,
            MarketDemandIndicator.SAMPLE_REGION_PREFIX + MarketDemandIndicator.REGION_HCMC,
            new BigDecimal("86.00"),
            today);
    ReflectionTestUtils.setField(sampledHcmc, "sourceObservationId", 42L);
    ReflectionTestUtils.setField(sampledHcmc, "sampleWindowDays", 7);
    CandidateProfile profile =
        profile(MarketDemandIndicatorSelector.PROVINCE_CODE_HCMC, "Thành phố Hồ Chí Minh");

    MarketEvidence evidence = MarketEvidence.describe(sampledHcmc, profile);

    assertThat(evidence.origin()).isEqualTo("SAMPLE");
    assertThat(evidence.status()).isEqualTo("AVAILABLE");
    assertThat(evidence.region()).isEqualTo(MarketDemandIndicator.REGION_HCMC);
    assertThat(evidence.observationDate()).isEqualTo(today);
    assertThat(evidence.windowDays()).isEqualTo(7);
    assertThat(evidence.fallbackRegion()).isFalse();
  }

  @Test
  @DisplayName("Null indicator reports NONE origin, UNAVAILABLE status, and fallbackRegion false")
  void describesMissingIndicatorAsUnavailable() {
    CandidateProfile profile =
        profile(MarketDemandIndicatorSelector.PROVINCE_CODE_HCMC, "Thành phố Hồ Chí Minh");

    MarketEvidence evidence = MarketEvidence.describe(null, profile);

    assertThat(evidence.origin()).isEqualTo("NONE");
    assertThat(evidence.status()).isEqualTo("UNAVAILABLE");
    assertThat(evidence.region()).isNull();
    assertThat(evidence.observationDate()).isNull();
    assertThat(evidence.windowDays()).isNull();
    assertThat(evidence.fallbackRegion()).isFalse();
  }

  private MarketDemandIndicator publishedIndicator(String region) {
    return new MarketDemandIndicator(
        occupation, region, new BigDecimal("80.00"), PUBLISHED_DATE);
  }

  private static CandidateProfile profile(String provinceCode, String location) {
    CandidateProfile profile = new CandidateProfile();
    profile.setPreferredProvinceCode(provinceCode);
    profile.setPreferredLocation(location);
    return profile;
  }
}
