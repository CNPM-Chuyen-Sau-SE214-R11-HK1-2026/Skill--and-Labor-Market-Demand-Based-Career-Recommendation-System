package com.cnpm.careerrecommendation.module.lmi;

import static org.assertj.core.api.Assertions.assertThat;

import com.cnpm.careerrecommendation.entity.CandidateProfile;
import com.cnpm.careerrecommendation.entity.MarketDemandIndicator;
import com.cnpm.careerrecommendation.entity.Occupation;
import com.cnpm.careerrecommendation.module.lmi.service.MarketDemandSelectionPolicy;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.test.util.ReflectionTestUtils;

class MarketDemandSelectionPolicyTest {

  private final ApplicationContextRunner contextRunner =
      new ApplicationContextRunner().withUserConfiguration(MarketDemandSelectionPolicy.class);

  private final Occupation occupation =
      new Occupation("SOC-15-1252", "Software Developer", "IT", null);

  @Test
  @DisplayName("Defaults sampledDemandEnabled to false when Spring property is unset")
  void defaultsToFalseWhenPropertyUnset() {
    contextRunner.run(
        context -> {
          assertThat(context).hasSingleBean(MarketDemandSelectionPolicy.class);
          MarketDemandSelectionPolicy policy = context.getBean(MarketDemandSelectionPolicy.class);
          assertThat(policy.isSampledDemandEnabled()).isFalse();
        });
  }

  @Test
  @DisplayName("Binds CAREERREC_RECOMMENDATION_SAMPLE_ENABLED=true and selects fresh sample")
  void bindsTruePropertyAndSelectsFreshSample() {
    CandidateProfile profile = new CandidateProfile();
    profile.setPreferredLocation("HCMC");
    MarketDemandIndicator freshSample =
        sampled("TECHJOBS_HCMC", "88.00", LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")));
    MarketDemandIndicator national =
        new MarketDemandIndicator(
            occupation, "NATIONAL", new BigDecimal("76.00"), LocalDate.of(2026, 11, 1));

    contextRunner
        .withPropertyValues("CAREERREC_RECOMMENDATION_SAMPLE_ENABLED=true")
        .run(
            context -> {
              MarketDemandSelectionPolicy policy =
                  context.getBean(MarketDemandSelectionPolicy.class);
              assertThat(policy.isSampledDemandEnabled()).isTrue();
              assertThat(policy.select(profile, List.of(freshSample, national)))
                  .isSameAs(freshSample);
            });
  }

  @Test
  @DisplayName("Binds CAREERREC_RECOMMENDATION_SAMPLE_ENABLED=false and selects NATIONAL")
  void bindsFalsePropertyAndSelectsNational() {
    CandidateProfile profile = new CandidateProfile();
    profile.setPreferredLocation("HCMC");
    MarketDemandIndicator freshSample =
        sampled("TECHJOBS_HCMC", "88.00", LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")));
    MarketDemandIndicator national =
        new MarketDemandIndicator(
            occupation, "NATIONAL", new BigDecimal("76.00"), LocalDate.of(2026, 11, 1));

    contextRunner
        .withPropertyValues("CAREERREC_RECOMMENDATION_SAMPLE_ENABLED=false")
        .run(
            context -> {
              MarketDemandSelectionPolicy policy =
                  context.getBean(MarketDemandSelectionPolicy.class);
              assertThat(policy.isSampledDemandEnabled()).isFalse();
              assertThat(policy.select(profile, List.of(freshSample, national)))
                  .isSameAs(national);
            });
  }

  private MarketDemandIndicator sampled(
      String region, String demandScore, LocalDate snapshotDate) {
    MarketDemandIndicator indicator =
        new MarketDemandIndicator(occupation, region, new BigDecimal(demandScore), snapshotDate);
    ReflectionTestUtils.setField(indicator, "sourceObservationId", 42L);
    return indicator;
  }
}
